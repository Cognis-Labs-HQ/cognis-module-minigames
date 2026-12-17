import test from "node:test";
import assert from "node:assert/strict";
import { bootstrapModule } from "../../bootstrap.js";
import { createFlowRuntime } from "./flow-runtime-fake.js";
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
            router: {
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
    assert.equal(response.body.data.length, 3);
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
    assert.equal(games.length, 5);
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
