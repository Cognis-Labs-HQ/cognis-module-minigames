import test from "node:test";
import assert from "node:assert/strict";
import { bootstrapModule } from "../../bootstrap.js";
import { createFlowRuntime } from "./flow-runtime-fake.js";
import workshop from "../../data/games/workshop.json" with { type: "json" };
import japanese from "../../data/games/japanese.json" with { type: "json" };
import english from "../../data/games/english.json" with { type: "json" };
import { validatePack } from "../catalog/validate.js";

function fixture() {
    const runtime = createFlowRuntime();
    const definitions = new Map();
    const values = new Map();
    const errors = [];
    const contracts = {
        define(id, contract) {
            assert.ok(!definitions.has(id));
            definitions.set(id, {
                id,
                ...contract,
                owner: "module:" + id.split(":")[0],
            });
        },
        list: () =>
            Array.from(definitions.values()).filter((entry) =>
                values.has(entry.id),
            ),
        resolve(id, version) {
            assert.equal(definitions.get(id).version, version);
            return values.get(id);
        },
    };
    function contribute(id, pack, version = 1) {
        const name = id + ":gamePack";
        contracts.define(name, { version });
        values.set(name, pack);
        return () => {
            values.delete(name);
            definitions.delete(name);
        };
    }
    const routes = {};
    function enable() {
        bootstrapModule({
            ...runtime,
            moduleId: "minigames",
            moduleRoot: "/modules/minigames",
            getCapability: (key) =>
                ({
                    "system:contracts": contracts,
                    "auth:requireAuth": (request, response, role) => {
                        assert.equal(role, "user");
                        return request.user;
                    },
                })[key],
            contributePublicCapability: (id, value) => values.set(id, value),
            log: (level, event) => errors.push([level, event]),
            registerStaticDirectory: (prefix, path) => (routes.static = path),
            registerSpaRoute: (route) => (routes.page = route),
            registerNavbarPlugin: (plugin) => (routes.navbar = plugin),
            registerCapabilityProvider: (provider) =>
                (routes.provider = provider),
            registerDisposer(dispose) {
                routes.dispose = dispose;
            },
            router: {
                post(path, handler, options) {
                    routes.rooms = { path, handler, options };
                },
                get(path, handler, options) {
                    routes.api = { path, handler, options };
                },
            },
        });
    }
    async function request(query = "", user = true) {
        const response = {
            writeHead(status) {
                this.status = status;
            },
            end(body) {
                this.body = JSON.parse(body);
            },
        };
        await routes.api.handler(
            { url: routes.api.path + query, user },
            response,
        );
        return response;
    }
    return {
        enable,
        routes,
        request,
        contribute,
        errors,
        executions: runtime.executions,
    };
}

test("user routes authorize before executing the staged read", async () => {
    const host = fixture();
    host.enable();
    const { page, api, navbar, provider } = host.routes;
    assert.equal(page.base, "/games");
    assert.match("/games/minigames/roman/match", new RegExp(page.pattern));
    assert.equal(navbar.scriptUrl, "/static/modules/minigames/navbar.js");
    assert.deepEqual(provider.providesCapabilities, ["minigames:client"]);
    assert.equal(api.path, "/api/v1/modules/minigames/games");
    for (const route of [page, navbar, api.options])
        assert.equal(route.access.minRole, "user");
    assert.equal((await host.request("", false)).body, undefined);
    assert.deepEqual(host.executions, []);
    const response = await host.request();
    assert.equal(response.status, 200);
    assert.equal(response.body.data.length, 5);
    assert.ok(
        response.body.data.every((game) => !Object.hasOwn(game, "pairs")),
    );
    assert.deepEqual(host.executions, [
        "minigames:read:validate",
        "minigames:read:resolve",
        "minigames:read:present",
    ]);
    assert.equal((await host.request("?game=../bad")).status, 400);
    assert.equal((await host.request("?game=missing/deck")).status, 404);
});

test("providers load in either order and disappear or reactivate without stale games", async () => {
    const host = fixture();
    const remove = host.contribute("english-learning", english);
    host.enable();
    host.contribute("japanese-learning", japanese);
    host.contribute("future", english, 2);
    host.contribute("broken", { games: [{}] });
    const games = (await host.request()).body.data;
    assert.equal(games.length, 7);
    assert.ok(games.some((entry) => entry.key === "japanese-learning/kana"));
    assert.deepEqual(host.errors, [["error", "minigames.pack.invalid"]]);
    const query = "?game=english-learning%2Fpast-tense";
    assert.deepEqual(
        (await host.request(query)).body.data.pairs,
        english.games[0].pairs,
    );
    remove();
    assert.equal((await host.request(query)).status, 404);
    host.contribute("english-learning", english);
    assert.equal((await host.request(query)).status, 200);
});

test("pack validation rejects ambiguous, unsafe and unplayable data atomically", () => {
    const game = english.games[0];
    for (const change of [
        { id: "../bad" },
        { title: { ja: "例" } },
        { modes: ["bad"] },
        { modes: ["choice", "choice"] },
        { rounds: 100 },
        { pairs: [["a", "a"]] },
        {
            pairs: [
                ["a", "A"],
                ["a", "B"],
            ],
        },
        {
            pairs: [
                ["a", "A"],
                ["b", " A "],
            ],
        },
        { tags: [""] },
    ]) {
        assert.throws(
            () => validatePack({ id: "test", games: [{ ...game, ...change }] }),
            /invalid_game_pack/,
        );
    }
    assert.throws(
        () => validatePack({ id: "test", games: [game, game] }),
        /invalid_game_pack/,
    );
});

test("room route checks authentication, bounded JSON and executes registered stages", async () => {
    const host = fixture();
    host.enable();
    const route = host.routes.rooms;
    assert.equal(route.options.access.minRole, "user");
    assert.equal(route.path, "/api/v1/modules/minigames/rooms");
    async function request(body, user) {
        const input = Object.assign([body], {
            user,
            headers: { "content-type": "application/json" },
        });
        const response = {
            writeHead(status) {
                this.status = status;
            },
            end(payload) {
                this.body = JSON.parse(payload);
            },
        };
        await route.handler(input, response);
        return response;
    }
    const actor = { sub: "private" };
    assert.equal((await request("{}", null)).body, undefined);
    assert.equal((await request("{}", {})).status, 403);
    assert.equal((await request("{", actor)).status, 400);
    assert.equal((await request(" ".repeat(5000), actor)).status, 400);
    assert.deepEqual(host.executions, []);
    const body = JSON.stringify({
        action: "create",
        style: "team",
        key: "minigames/roman",
        mode: "choice",
        difficulty: "easy",
    });
    const response = await request(body, actor);
    assert.equal(response.status, 200);
    assert.equal(response.body.data.host, true);
    assert.deepEqual(host.executions, [
        "minigames:room:validate",
        "minigames:room:execute",
        "minigames:room:audit",
    ]);
    assert.equal(
        (
            await request(
                JSON.stringify({
                    action: "start",
                    code: response.body.data.code,
                    actor: "private",
                }),
                { sub: "other" },
            )
        ).status,
        400,
    );
    host.routes.dispose();
    assert.equal((await request(body, actor)).status, 400);
});

test("provider pictures stay inside owned static paths and target rectangles fit", () => {
    const targets = { book: [50, 50, 20, 10], pen: [20, 10, 10, 10] };
    const game = {
        id: "desk",
        title: "Desk",
        pairs: [
            ["Read", "book"],
            ["Write", "pen"],
        ],
        modes: ["mystery"],
    };
    function pack(image, spots = targets) {
        return validatePack({
            id: "english",
            games: [{ ...game, scene: { image, targets: spots } }],
        });
    }
    assert.equal(
        pack("art/desk.webp").games[0].scene.image,
        "/static/modules/english/art/desk.webp",
    );
    for (const path of [
        "../desk.svg",
        "https://example.com/desk.png",
        "art/desk.js",
        "/other.png",
        "art/a%2fb.png",
    ])
        assert.throws(() => pack(path), /invalid_game_pack/);
    assert.throws(
        () => pack("desk.jpg", { ...targets, pen: [0, 0, 50, 50] }),
        /invalid_game_pack/,
    );
    assert.throws(
        () => pack("desk.jpg", { book: targets.book }),
        /invalid_game_pack/,
    );
});

test("the authoring workshop publishes six optional decks with stable independent keys", async () => {
    const host = fixture();
    host.enable();
    const dispose = host.contribute("workshop", workshop);
    const catalog = (await host.request()).body.data;
    const games = catalog.filter((entry) => entry.key.startsWith("workshop/"));
    assert.equal(games.length, 6);
    for (const game of games) {
        const result = await host.request(
            "?game=" + encodeURIComponent(game.key),
        );
        assert.equal(result.status, 200);
        assert.ok(result.body.data.pairs.length >= game.rounds);
    }
    dispose();
    assert.equal((await host.request("?game=workshop/compass")).status, 404);
});
