import { shareFlows, shareCapabilities } from "./fixtures/share.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bootstrapModule } from "../../bootstrap.js";
import { createFlowRuntime } from "./flow-runtime-fake.js";
import workshop from "../../data/games/workshop.json" with { type: "json" };
import japanese from "../../data/games/japanese.json" with { type: "json" };
import english from "../../data/games/english.json" with { type: "json" };
import { validatePack } from "../catalog/validate.js";

function fixture(share = false) {
    const runtime = createFlowRuntime();
    if (share)
        for (const [id, stages] of Object.entries(shareFlows))
            runtime.registerFlow({ id, stages });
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
    function contribute(id, pack, version = 1, kind = "gamePack") {
        const name = id + ":" + kind;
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
                share && shareCapabilities.includes(key)
                    ? () => {}
                    : {
                          "system:contracts": contracts,
                          "auth:requireAuth": (request, response, role) => {
                              assert.equal(role, "user");
                              return request.user;
                          },
                      }[key],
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
    assert.equal(response.body.data.length, 19);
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

test("expanded numeric library is advertised and playable through the catalog", async () => {
    const host = fixture();
    host.enable();
    const catalog = (await host.request()).body.data;
    for (const [id, prompt, answer] of [
        ["powers-of-two", "2^8", "256"],
        ["binary-numbers", "1010₂", "10"],
        ["metric-length", "1 km", "1000 m"],
    ]) {
        const key = "minigames/" + id;
        assert.ok(catalog.find((entry) => entry.key === key));
        const result = await host.request("?game=" + encodeURIComponent(key));
        assert.equal(result.status, 200);
        assert.ok(
            result.body.data.pairs.some(
                ([question, solution]) =>
                    question === prompt && solution === answer,
            ),
        );
        assert.deepEqual(Object.keys(result.body.data.title).sort(), [
            "de",
            "en",
            "id",
            "ja",
        ]);
    }
});

test("science and practical conversion decks contain accurate complete pairs", async () => {
    const host = fixture();
    host.enable();
    const games = (await host.request()).body.data;
    const expected = new Map([
        [
            "atomic-numbers",
            "H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca"
                .split(" ")
                .map((symbol, index) => [symbol, String(index + 1)]),
        ],
        [
            "hexadecimal",
            [
                "A",
                "B",
                "C",
                "D",
                "E",
                "F",
                "10",
                "1F",
                "20",
                "2A",
                "40",
                "64",
                "80",
                "FF",
            ].map((hex) => [hex + "₁₆", String(Number.parseInt(hex, 16))]),
        ],
        [
            "metric-capacity",
            [
                ["250 mL", "0.25 L"],
                ["500 mL", "0.5 L"],
                ["750 mL", "0.75 L"],
                ["1 L", "1000 mL"],
                ["1.25 L", "1250 mL"],
                ["1.5 L", "1500 mL"],
                ["2 L", "2000 mL"],
                ["3 L", "3000 mL"],
                ["5 L", "5000 mL"],
                ["4 dm³", "4 L"],
                ["1 cm³", "1 mL"],
                ["2 m³", "2000 L"],
            ],
        ],
    ]);
    const millilitres = (quantity) => {
        const [number, unit] = quantity.split(" ");
        return (
            Number(number) *
            { mL: 1, L: 1000, "cm³": 1, "dm³": 1000, "m³": 1000000 }[unit]
        );
    };
    const capacities = expected.get("metric-capacity");
    for (const [prompt, answer] of capacities)
        assert.equal(millilitres(prompt), millilitres(answer));
    assert.equal(
        new Set(capacities.map(([, answer]) => millilitres(answer))).size,
        capacities.length,
    );
    for (const [id, pairs] of expected) {
        const key = "minigames/" + id;
        assert.ok(games.some((game) => game.key === key));
        const response = await host.request("?game=" + encodeURIComponent(key));
        assert.equal(response.status, 200);
        assert.deepEqual(response.body.data.pairs, pairs);
        assert.equal(response.body.data.rounds, 10);
        assert.deepEqual(Object.keys(response.body.data.title).sort(), [
            "de",
            "en",
            "id",
            "ja",
        ]);
    }
});

test("logic tables and polygon identification have independent correct solutions and valid scene targets", async () => {
    const host = fixture();
    host.enable();
    const logic = (await host.request("?game=minigames%2Flogic-tables")).body
        .data;
    const inputs = [
        [0, 0],
        [0, 1],
        [1, 0],
        [1, 1],
    ];
    const gates = [
        ["AND", (inputA, inputB) => inputA & inputB],
        ["NAND", (inputA, inputB) => 1 - (inputA & inputB)],
        ["OR", (inputA, inputB) => inputA | inputB],
        ["NOR", (inputA, inputB) => 1 - (inputA | inputB)],
        ["XOR", (inputA, inputB) => inputA ^ inputB],
        ["XNOR", (inputA, inputB) => 1 - (inputA ^ inputB)],
        ["A", (inputA) => inputA],
        ["B", (_, inputB) => inputB],
        ["NOT A", (inputA) => 1 - inputA],
        ["NOT B", (_, inputB) => 1 - inputB],
        ["A → B", (inputA, inputB) => Number(!inputA || inputB)],
        ["B → A", (inputA, inputB) => Number(!inputB || inputA)],
    ];
    assert.deepEqual(
        logic.pairs,
        gates.map(([label, calculate]) => [
            label + " · AB: 00 01 10 11",
            inputs
                .map(([inputA, inputB]) => calculate(inputA, inputB))
                .join(""),
        ]),
    );
    assert.equal(logic.rounds, 10);
    assert.equal(new Set(logic.pairs.map(([, answer]) => answer)).size, 12);
    const geometry = (await host.request("?game=minigames%2Fpolygon-sides"))
        .body.data;
    assert.equal(
        geometry.scene.image,
        "/static/modules/minigames/assets/polygons.svg",
    );
    const svg = readFileSync(
        new URL("../../ui/assets/polygons.svg", import.meta.url),
        "utf8",
    );
    const shapes = [
        ...svg.matchAll(/<polygon id="polygon-(\d+)" points="([^"]+)"/g),
    ];
    assert.equal(shapes.length, 8);
    for (const [, count, points] of shapes) {
        const vertices = points
            .split(" ")
            .map((point) => point.split(",").map(Number));
        assert.equal(vertices.length, Number(count));
        assert.ok(
            geometry.pairs.some(
                ([prompt, answer]) =>
                    prompt === "n = " + count && answer === count,
            ),
        );
        const [left, top, width, height] = geometry.scene.targets[count];
        for (const [vertexX, vertexY] of vertices) {
            assert.ok(Math.abs(vertexX / 8 - left) < width / 2);
            assert.ok(Math.abs(vertexY / 4.8 - top) < height / 2);
        }
    }
    assert.equal(geometry.rounds, 8);
});

test("providers load in either order and disappear or reactivate without stale games", async () => {
    const host = fixture();
    const remove = host.contribute("english-learning", english);
    host.enable();
    host.contribute("japanese-learning", japanese);
    host.contribute("future", english, 2);
    host.contribute("broken", { games: [{}] });
    const games = (await host.request()).body.data;
    assert.equal(games.length, 21);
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
    const host = fixture(true);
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

test("all workshop modes are available on enable without external providers", async () => {
    const host = fixture();
    host.enable();
    const catalog = (await host.request()).body.data;
    assert.equal(catalog.flatMap((game) => game.modes).length, 58);
    for (const deck of workshop.games) {
        const key = "minigames/" + deck.id;
        const entries = catalog.filter((game) => game.key === key);
        assert.equal(entries.length, 1);
        assert.deepEqual(entries[0].modes, deck.modes);
        const result = await host.request("?game=" + encodeURIComponent(key));
        assert.equal(result.status, 200);
        assert.deepEqual(result.body.data.pairs, deck.pairs);
    }
});

test("authenticated catalogue routes ignore submitted identity, exclude Share principals, and keep private answers out of browse metadata", async () => {
    const host = fixture();
    const seen = [];
    const remove = host.contribute(
        "language",
        {
            async read(actor) {
                seen.push(actor);
                return {
                    games: [
                        {
                            id: "library-private",
                            title: "Private Practice",
                            modes: ["recall"],
                            pairs: [
                                ["first", actor.accountId],
                                ["second", "example"],
                            ],
                        },
                    ],
                };
            },
        },
        1,
        "gameSource",
    );
    host.enable();
    const alice = { sub: "alice", role: "user" };
    const bob = { sub: "bob", role: "teacher" };
    const key = "?game=language%2Flibrary-private&accountId=bob&role=admin";
    const detail = await host.request(key, alice);
    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.pairs[0][1], "alice");
    assert.equal(detail.body.data.soloOnly, true);
    assert.deepEqual(seen[0], { accountId: "alice", role: "user" });
    assert.equal((await host.request(key, bob)).body.data.pairs[0][1], "bob");
    const browse = (await host.request("", alice)).body.data.find(
        (game) => game.id === "library-private",
    );
    assert.equal(browse.soloOnly, true);
    assert.equal(browse.pairs, undefined);
    assert.equal(
        (await host.request(key, { ...alice, purpose: "share" })).status,
        404,
    );
    remove();
    assert.equal((await host.request(key, alice)).status, 404);
});

test("runtime artwork lives under assets and all registered scene and stylesheet paths exist", async () => {
    const { existsSync, readdirSync } = await import("node:fs");
    const root = new URL("../../", import.meta.url);
    assert.equal(existsSync(new URL("ui/art/", root)), false);
    const files = readdirSync(new URL("ui/assets/", root));
    assert.ok(files.includes("polygons.svg"));
    const host = fixture();
    host.enable();
    try {
        const game = (await host.request("?game=minigames%2Fpolygon-sides"))
            .body.data;
        assert.equal(host.routes.static, "/modules/minigames/ui");
        assert.ok(
            existsSync(
                new URL("ui/" + game.scene.image.split("/minigames/")[1], root),
            ),
        );
        const stylesheet = readFileSync(
            new URL("ui/styles/games.css", root),
            "utf8",
        );
        for (const [, url] of stylesheet.matchAll(
            /url\("\.\.\/(assets\/[^"]+)"\)/g,
        ))
            assert.ok(existsSync(new URL("ui/" + url, root)), url);
    } finally {
        host.routes.dispose();
    }
});

test("authorized Library detail returns every valid pair beyond the static pack limit", async () => {
    const host = fixture();
    const alice = { sub: "alice", role: "user" };
    const bob = { sub: "bob", role: "user" };
    const pairs = Array.from({ length: 1501 }, (_, index) => [
        "prompt-" + index,
        "answer-" + index,
    ]);
    const remove = host.contribute(
        "language",
        {
            async read(actor) {
                return {
                    games:
                        actor.accountId === "alice"
                            ? [
                                  {
                                      id: "library-large",
                                      title: "Large authorized deck",
                                      modes: ["recall"],
                                      pairs,
                                  },
                              ]
                            : [],
                };
            },
        },
        1,
        "gameSource",
    );
    host.enable();
    try {
        const key = "?game=language%2Flibrary-large";
        const detail = await host.request(key, alice);
        assert.equal(detail.status, 200);
        assert.equal(detail.body.data.soloOnly, true);
        assert.deepEqual(detail.body.data.pairs, pairs);
        assert.equal((await host.request(key, bob)).status, 404);
        assert.equal(
            (await host.request(key, { ...alice, purpose: "share" })).status,
            404,
        );
        const metadata = (await host.request("", alice)).body.data.find(
            (game) => game.id === "library-large",
        );
        assert.equal(metadata.pairs, undefined);
    } finally {
        remove();
        host.routes.dispose();
    }
});
