import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { parseHTML } from "linkedom";
import { setImmediate as tick } from "node:timers/promises";
import { createFlowRuntime } from "../../api/tests/flow-runtime-fake.js";
import { mountProvider } from "../provider.js";
import { createSessions } from "../../api/progression/sessions.js";
import builtins from "../../data/games/builtin.json" with { type: "json" };
import japanese from "../../data/games/japanese.json" with { type: "json" };

const runtime = createFlowRuntime();
const controller = new AbortController();
const { document, window } = parseHTML(
    "<html><body><main></main></body></html>",
);
const root = document.querySelector("main");
const strings = new Map(
    [
        ...readFileSync(
            new URL("../languages/en/strings.xml", import.meta.url),
            "utf8",
        ).matchAll(/<string name="([^"]+)">([^<]*)</g),
    ].map((match) => [match[1], match[2]]),
);
const game = { ...japanese.games[0], rounds: 2, key: "japanese-learning/kana" };
let available = true;
let verifiedSessions;
let lostAction;
const sentActions = [];
let catalog = [game];
let navigationLink, search, direct, guide;
let destroyed = 0;
const resources = {
    "offline-state.js": { isOffline: () => false },
    "escape-html.js": {
        escapeHtml(value) {
            const text = document.createElement("div");
            text.textContent = value;
            return text.innerHTML;
        },
    },
    "api-client.js": {
        async apiFetch(url, { signal, body }) {
            if (url.endsWith("/progression")) {
                const command = JSON.parse(body);
                if (command.action === "dashboard")
                    return Response.json({ data: { best: {}, boosters: [] } });
                const action = command.turn.action;
                sentActions.push(action);
                const result = await verifiedSessions.play(
                    "alice",
                    command.turn,
                );
                if (action === lostAction) {
                    lostAction = null;
                    throw new Error("response_lost");
                }
                return Response.json({ data: result });
            }
            signal.throwIfAborted();
            if (url.endsWith("?game=japanese-learning%2Fkana"))
                return available
                    ? Response.json({ data: game })
                    : new Response(null, { status: 404 });
            assert.equal(url, "/api/v1/modules/minigames/games");
            return Response.json({ data: available ? catalog : [] });
        },
    },
    "page-composer/index.js": {
        createPageComposer(target, options) {
            assert.ok(!options.pageContext.title.includes("<"));
            return {
                init() {
                    target.innerHTML = options.elements[0].render();
                    options.onRender();
                },
                destroy() {
                    destroyed++;
                    target.replaceChildren();
                },
            };
        },
    },
    "page-entry.js": {
        mountWhenDirect(handler) {
            direct = handler;
        },
    },
    "i18n.js": {
        createI18n: () => ({
            locale: "en",
            translate(key) {
                assert.ok(strings.has(key), key);
                return strings.get(key);
            },
        }),
    },
    "search-util/popup.js": {
        registerSearchIndex(id, provider) {
            assert.equal(id, "minigames");
            search = provider;
            return () => {
                search = null;
            };
        },
    },
};
const registry = new Map(
    Object.entries({
        "ui:reuse": { importModule: (path) => resources[path] },
        "ui:log": () => {},
        "ui:showToast": () => () => {},
        "ui:navbarLinks": {
            contribute(id, link) {
                navigationLink = link;
                return () => {
                    navigationLink = null;
                };
            },
        },
        "ui:tutorials": {
            mountPage({ definitions, i18n }) {
                guide = definitions[0];
                for (const step of guide.steps) i18n.translate(step.bodyKey);
                return () => {
                    guide = null;
                };
            },
        },
    }),
);
const ctx = {
    signal: controller.signal,
    capabilities: {
        get: (key) => registry.get(key),
        contribute: (id, value) => registry.set(id, value),
    },
    registerFlow: (id, stages) => runtime.registerFlow({ id, stages }),
    extendFlow: runtime.flow.extend,
    runFlow: runtime.flow.run,
};
globalThis[Symbol.for("cognis.uiCtx")] = ctx;
globalThis.document = document;
globalThis.window = window;
window.location = { pathname: "/games" };
await mountProvider(ctx);
const navbar = await import("../navbar.js");
const page = await import("../app.js");
const client = registry.get("minigames:client");

test("browser contract resolves preferred, English and missing titles", async () => {
    const load = (locale) => client.load({ locale, signal: controller.signal });
    assert.equal((await load("ja-JP"))[0].title, "ひらがな");
    assert.equal((await load("de"))[0].title, "Hiragana");
    const original = game.title;
    game.title = { ja: "ひらがな" };
    await assert.rejects(load("de"), /missing_game_title/);
    game.title = original;
});

function trackStep(id) {
    const step = guide.steps.find((candidate) => candidate.id === id);
    const target = root.querySelector(step.selector);
    assert.ok(target, id);
    assert.equal(step.highlightNext, false);
    assert.equal(step.interaction, "target");
    let advanced = false;
    target.addEventListener(step.advance.event, (event) => {
        if (step.advance.accept(event)) advanced = true;
    });
    return () => advanced;
}

function visibleSteps(completed = [], skipped = []) {
    return guide.steps
        .filter(
            (step) =>
                (step.dependsOn ?? []).every((id) => completed.includes(id)) &&
                step.when({
                    targetAvailable: Boolean(root.querySelector(step.selector)),
                    completed,
                    skipped,
                }),
        )
        .map((step) => step.id);
}

test("tutorial follows accepted answers through feedback, all remaining rounds, results and replay", async () => {
    window.location.pathname = "/games/japanese-learning/kana/choice";
    await page.mount(root);
    assert.deepEqual(visibleSteps(), [
        "back",
        "mechanics",
        "count",
        "levels",
        "formats",
    ]);
    const launched = trackStep("formats");
    root.querySelector(".minigames-launch").click();
    await tick();
    assert.ok(launched());
    assert.deepEqual(visibleSteps([], ["controls"]), [
        "back",
        "pause",
        "controls",
    ]);
    const answered = trackStep("controls");
    root.querySelector(".minigames-answer").click();
    await tick();
    assert.ok(answered());
    assert.deepEqual(visibleSteps([], ["next"]), [
        "back",
        "pause",
        "progress",
        "feedback",
        "next",
    ]);
    const continued = trackStep("next");
    root.querySelector(".minigames-next").click();
    await tick();
    assert.ok(continued());
    assert.ok(visibleSteps(["next"]).includes("complete"));
    const finished = trackStep("complete");
    root.querySelector(".minigames-answer").click();
    await tick();
    assert.equal(finished(), false);
    root.querySelector(".minigames-next").click();
    await tick();
    assert.ok(finished());
    assert.deepEqual(visibleSteps(), ["back", "progress", "result", "restart"]);
    root.querySelector(".minigames-restart").click();
    await tick();
    assert.deepEqual(visibleSteps(), ["back", "pause", "controls", "progress"]);
    page.unmount(root);
    assert.equal(guide, null);
});

test("a timed round advances on expiry but not on an empty submission", async (context) => {
    context.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1000 });
    window.location.pathname = "/games/japanese-learning/kana/recall";
    await page.mount(root);
    [...root.querySelectorAll(".minigames-level")]
        .find((button) => button.value === "expert")
        .click();
    await tick();
    root.querySelector(".minigames-launch").click();
    await tick();
    const answered = trackStep("controls");
    const form = root.querySelector(".minigames-form");
    form.dispatchEvent(
        new window.Event("submit", { bubbles: true, cancelable: true }),
    );
    await tick();
    assert.equal(answered(), false);
    assert.ok(
        root
            .querySelector(".minigames-timer")
            .textContent.endsWith(strings.get("module.minigames.seconds")),
    );
    context.mock.timers.tick(10000);
    await tick();
    assert.ok(answered());
    assert.ok(visibleSteps().includes("feedback"));
    page.unmount(root);
});

for (const [difficulty, style, delay] of [
    ["easy", "btn-confirm", 4000],
    ["standard", "btn-neutral", 2500],
    ["expert", "btn-cancel", 1500],
]) {
    test(
        difficulty +
            " preserves the remaining feedback time on tab hide and resumes once",
        async (context) => {
            context.mock.timers.enable({
                apis: ["Date", "setTimeout"],
                now: 1000,
            });
            available = true;
            window.location.pathname = "/games/japanese-learning/kana/choice";
            await page.mount(root);
            const control = [...root.querySelectorAll(".minigames-level")].find(
                (entry) => entry.value === difficulty,
            );
            assert.ok(control.classList.contains(style));
            control.click();
            await tick();
            root.querySelector(".minigames-launch").click();
            await tick();
            root.querySelector(".minigames-answer").click();
            await tick();
            context.mock.timers.tick(500);
            const panel = root.querySelector(".minigames-panel");
            let running = true;
            panel.getAnimations = () => [
                {
                    playState: "running",
                    pause() {
                        running = false;
                    },
                    play() {
                        running = true;
                    },
                },
            ];
            const prototype = Object.getPrototypeOf(
                document.createElement("dialog"),
            );
            prototype.showModal = function () {
                this.open = true;
            };
            prototype.close = function () {
                this.open = false;
            };
            document.hidden = true;
            document.dispatchEvent(new window.Event("visibilitychange"));
            await tick();
            assert.equal(running, false);
            context.mock.timers.tick(60000);
            await tick();
            assert.ok(root.querySelector(".minigames-feedback"));
            document.hidden = false;
            root.querySelector(".minigames-resume").click();
            await tick();
            assert.equal(running, true);
            context.mock.timers.tick(delay - 501);
            await tick();
            assert.ok(root.querySelector(".minigames-feedback"));
            context.mock.timers.tick(1);
            await tick();
            assert.ok(root.querySelector(".minigames-answer"));
            page.unmount(root);
            delete prototype.showModal;
            delete prototype.close;
        },
    );
}

test("a lost automatic next response reconciles without replaying the turn", async (context) => {
    context.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1000 });
    game.verified = true;
    verifiedSessions = createSessions(
        { read: () => game },
        { settle: assert.fail },
    );
    sentActions.length = 0;
    window.location.pathname = "/games/japanese-learning/kana/choice";
    try {
        await page.mount(root);
        root.querySelector(".minigames-launch").click();
        await tick();
        root.querySelector(".minigames-answer").click();
        await tick();
        assert.ok(root.querySelector(".minigames-feedback"));
        lostAction = "next";
        context.mock.timers.tick(2500);
        await tick();
        context.mock.timers.tick(3000);
        await tick();
        assert.ok(root.querySelector(".minigames-answer"));
        assert.deepEqual(sentActions, ["launch", "answer", "next", "state"]);
    } finally {
        page.unmount(root);
        delete game.verified;
        verifiedSessions.dispose();
        lostAction = null;
    }
});

test("Roman Numerals and Perfect Squares appear once with every mechanic indexed", async () => {
    catalog = builtins.games
        .filter((entry) => ["roman", "squares"].includes(entry.id))
        .map((entry) => ({
            ...entry,
            key: "minigames/" + entry.id,
            tags: [],
            rounds: entry.pairs.length,
        }));
    window.location.pathname = "/games";
    const dispose = await navbar.mountProvider(ctx);
    try {
        await page.mount(root);
        const [{ items }] = await search();
        assert.equal(items.length, 2);
        const cards = [...root.querySelectorAll(".minigames-card")];
        assert.equal(cards.length, 2);
        for (const entry of catalog) {
            const item = items.find(
                (result) => result.label === entry.title.en,
            );
            assert.equal(
                cards.filter((card) => card.href === item.url).length,
                1,
            );
            for (const mode of entry.modes)
                assert.ok(
                    item.searchText.includes(
                        strings.get("module.minigames." + mode),
                    ),
                );
        }
    } finally {
        page.unmount(root);
        dispose();
        catalog = [game];
    }
});

test("verified catalogue shows earned progress and handles matchmaking readiness and cancellation", async () => {
    const calls = [];
    const originalProgression = client.progression;
    client.progression = async ({ command }) => {
        calls.push(command.action);
        if (command.action === "dashboard")
            return {
                level: 2,
                earned: 15,
                required: 200,
                xp: 115,
                best: { [game.key]: 100 },
                games: [],
                challenges: [],
                achievements: [],
                boosters: [],
                ranked: {
                    visible: false,
                    boards: [
                        {
                            month: "2026-12",
                            format: "duel",
                            rows: [{ rank: 1, self: false, rating: 1016 }],
                        },
                    ],
                },
            };
        if (command.action === "enqueue")
            return {
                format: command.format,
                rating: 1000,
                confirm: true,
                remaining: 30,
            };
        return {};
    };
    game.verified = true;
    window.location.pathname = "/games";
    try {
        await page.mount(root);
        assert.match(
            root.querySelector(".minigames-dashboard").textContent,
            /1016 Elo/,
        );
        root.querySelector(".minigames-enqueue").click();
        await tick();
        assert.ok(root.querySelector(".minigames-ready"));
        root.querySelector(".minigames-cancel").click();
        await tick();
        assert.deepEqual(calls, ["dashboard", "queue", "enqueue", "cancel"]);
    } finally {
        page.unmount(root);
        delete game.verified;
        client.progression = originalProgression;
    }
});

test("ranked queue polling recovers after a lost status response without repeating writes", async (context) => {
    context.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 1000 });
    const calls = [];
    const notices = [];
    const originalProgression = client.progression;
    const originalLog = registry.get("ui:log");
    const originalToast = registry.get("ui:showToast");
    registry.set("ui:log", () => {});
    const dismissed = [];
    registry.set("ui:showToast", (message) => {
        notices.push(message);
        return () => dismissed.push(message);
    });
    let reads = 0;
    let accepted = false;
    client.progression = async ({ command }) => {
        calls.push(command.action);
        if (command.action === "dashboard")
            return {
                level: 1,
                earned: 0,
                required: 100,
                xp: 0,
                best: {},
                games: [],
                challenges: [],
                achievements: [],
                boosters: [],
                ranked: { visible: false, boards: [] },
            };
        if (command.action === "enqueue")
            return {
                format: "duel",
                rating: 1000,
                confirm: true,
                remaining: 30,
            };
        if (command.action === "ready") {
            accepted = true;
            throw new Error("network_unavailable");
        }
        if (command.action === "queue") {
            reads++;
            if (reads === 1) return {};
            if (reads < 4) throw new Error("network_unavailable");
            return {
                format: "duel",
                rating: 1000,
                confirm: true,
                ready: accepted,
                remaining: 20,
            };
        }
        return {};
    };
    game.verified = true;
    window.location.pathname = "/games";
    try {
        await page.mount(root);
        root.querySelector(".minigames-enqueue").click();
        await tick();
        assert.equal(
            notices[0],
            strings.get("module.minigames.rank.ready.notice"),
        );
        const ready = root.querySelector(".minigames-ready");
        const cancel = root.querySelector(".minigames-cancel");
        context.mock.timers.tick(1500);
        await tick();
        assert.equal(notices.length, 2);
        assert.equal(
            root.querySelector(".minigames-queue-status").getAttribute("role"),
            "status",
        );
        assert.equal(root.querySelector(".minigames-ready").disabled, true);
        assert.ok(root.querySelector(".minigames-ready") === ready);
        assert.ok(root.querySelector(".minigames-cancel") === cancel);
        context.mock.timers.tick(3000);
        await tick();
        assert.equal(reads, 3);
        assert.equal(notices.length, 2);
        context.mock.timers.tick(3000);
        await tick();
        assert.equal(reads, 4);
        assert.equal(root.querySelector(".minigames-queue-status"), null);
        assert.equal(root.querySelector(".minigames-ready").disabled, false);
        assert.ok(root.querySelector(".minigames-ready") === ready);
        assert.ok(root.querySelector(".minigames-cancel") === cancel);
        assert.match(
            root.querySelector(".minigames-estimate").textContent,
            /20/,
        );
        assert.equal(calls.filter((action) => action === "enqueue").length, 1);
        root.querySelector(".minigames-ready").click();
        await tick();
        assert.equal(notices.length, 3);
        context.mock.timers.tick(3000);
        await tick();
        assert.equal(reads, 5);
        assert.equal(root.querySelector(".minigames-ready").disabled, true);
        assert.equal(calls.filter((action) => action === "ready").length, 1);
        assert.deepEqual(dismissed, [
            strings.get("module.minigames.rank.ready.notice"),
        ]);
        page.unmount(root);
        context.mock.timers.tick(6000);
        await tick();
        assert.equal(reads, 5);
    } finally {
        page.unmount(root);
        delete game.verified;
        client.progression = originalProgression;
        registry.set("ui:log", originalLog);
        registry.set("ui:showToast", originalToast);
    }
});

test("new science, conversion, logic and geometry games use the existing topic facets and one catalog entry each", async () => {
    const topics = new Map([
        ["atomic-numbers", "Science"],
        ["hexadecimal", "Mathematics"],
        ["metric-capacity", "Mathematics"],
        ["logic-tables", "Mathematics"],
        ["polygon-sides", "Mathematics"],
    ]);
    catalog = builtins.games
        .filter((entry) => topics.has(entry.id))
        .map((entry) => ({
            ...entry,
            key: "minigames/" + entry.id,
            rounds: Math.min(10, entry.pairs.length),
        }));
    window.location.pathname = "/games";
    const dispose = await navbar.mountProvider(ctx);
    try {
        await page.mount(root);
        const [{ items }] = await search();
        assert.equal(items.length, 5);
        const cards = [...root.querySelectorAll(".minigames-card")];
        assert.equal(cards.length, 5);
        for (const entry of catalog) {
            const card = cards.find((candidate) =>
                candidate.href.includes("/" + entry.id + "/"),
            );
            assert.ok(card);
            assert.deepEqual(JSON.parse(card.dataset.properties).topic, [
                topics.get(entry.id),
            ]);
            assert.ok(card.querySelector(".minigames-art").textContent.trim());
        }
        const topic = root.querySelector('[data-name="topic"]');
        [...topic.options].find(
            (option) => option.value === "Science",
        ).selected = true;
        topic.dispatchEvent(new window.Event("change", { bubbles: true }));
        assert.equal(
            root.querySelectorAll(".minigames-card:not([hidden])").length,
            1,
        );
        assert.match(
            root.querySelector(".minigames-card:not([hidden])").href,
            /atomic-numbers/,
        );
    } finally {
        page.unmount(root);
        dispose();
        catalog = [game];
    }
});

test("mechanic and player filters open a compatible mechanic directly", async () => {
    catalog = builtins.games
        .filter((entry) => ["roman", "squares"].includes(entry.id))
        .map((entry) => ({
            ...entry,
            key: "minigames/" + entry.id,
            tags: [],
            rounds: entry.pairs.length,
        }));
    window.location.pathname = "/games";
    const dispose = await navbar.mountProvider(ctx);
    try {
        await page.mount(root);
        function selectFacet(name, value) {
            const select = root.querySelector('[data-name="' + name + '"]');
            [...select.options].find(
                (option) => option.value === value,
            ).selected = true;
            select.dispatchEvent(new window.Event("change", { bubbles: true }));
        }

        selectFacet("mechanic", "memory");
        let cards = [...root.querySelectorAll(".minigames-card:not([hidden])")];
        assert.equal(cards.length, 1);
        assert.equal(cards[0].href, "/games/minigames/roman/memory");
        selectFacet("players", "2");
        assert.equal(
            root.querySelectorAll(".minigames-card:not([hidden])").length,
            0,
        );
        selectFacet("mechanic", "choice");
        cards = [...root.querySelectorAll(".minigames-card:not([hidden])")];
        assert.equal(cards.length, 2);
        assert.ok(cards.every((card) => card.href.endsWith("/choice")));
        selectFacet("players", "");
        selectFacet("mechanic", "");
        assert.equal(
            root.querySelector('[href="/games/minigames/roman/choice"]').hidden,
            false,
        );
    } finally {
        page.unmount(root);
        dispose();
        catalog = [game];
    }
});

test("a quick answer during an in-flight strategy choice is submitted once after the plan", async () => {
    const oldRoom = client.room;
    const calls = [];
    let finishPlan;
    const room = {
        phase: "playing",
        title: { en: "Bastion" },
        code: "AABBCCDD",
        round: 2,
        total: 5,
        style: "bastion",
        mode: "choice",
        difficulty: "standard",
        remainingMs: 25000,
        seat: 2,
        ranking: [{ seat: 2, points: 0, role: "attack" }],
        board: { prompt: "H", options: ["1", "2"] },
        fort: { health: 100, shield: 0, enemy: 2, required: 1, defeated: 1 },
        role: "attack",
        ready: 3,
    };
    client.room = async ({ command }) => {
        calls.push({
            action: command.action,
            value: command.value,
            round: command.round,
        });
        if (command.action === "plan") {
            await new Promise((resolve) => (finishPlan = resolve));
            return { ...room, target: "attack" };
        }
        if (command.action === "answer")
            return { ...room, submitted: true, board: undefined };
        return room;
    };
    window.location.pathname = "/share/strategy";
    try {
        await page.mount(root, {
            shareContext: {
                resourceType: "minigamesRoom",
                payload: { code: room.code, invitation: "synthetic" },
            },
        });
        [...root.querySelectorAll('button[data-action="plan"]')]
            .find((button) => button.value === "attack")
            .click();
        assert.ok(finishPlan);
        [...root.querySelectorAll('button[data-action="answer"]')]
            .find((button) => button.value === "1")
            .click();
        [...root.querySelectorAll('button[data-action="answer"]')]
            .find((button) => button.value === "2")
            .click();
        assert.deepEqual(
            calls.map((entry) => entry.action),
            ["join", "plan"],
        );
        finishPlan();
        await tick();
        assert.deepEqual(
            calls.map((entry) => entry.action),
            ["join", "plan", "answer"],
        );
        assert.deepEqual(calls.at(-1), {
            action: "answer",
            value: "1",
            round: 2,
        });
    } finally {
        page.unmount(root);
        client.room = oldRoom;
    }
});

test("a strategy update preserves an unfinished recall answer and never queues it into a later round", async () => {
    const oldRoom = client.room;
    const actions = [];
    let finishPlan;
    let advance = false;
    const room = {
        phase: "playing",
        title: { en: "Bastion" },
        code: "AABBCCDD",
        round: 2,
        total: 5,
        style: "bastion",
        mode: "recall",
        difficulty: "standard",
        remainingMs: 25000,
        seat: 2,
        ranking: [{ seat: 2, points: 0, role: "attack" }],
        board: { prompt: "H" },
        fort: { health: 100, shield: 0, enemy: 2, required: 1, defeated: 1 },
        role: "attack",
        ready: 3,
    };
    client.room = async ({ command }) => {
        actions.push(command.action);
        if (command.action === "plan") {
            await new Promise((resolve) => (finishPlan = resolve));
            return advance
                ? { ...room, round: 3, board: { prompt: "He" } }
                : { ...room, target: "shield" };
        }
        return room;
    };
    window.location.pathname = "/share/strategy";
    try {
        await page.mount(root, {
            shareContext: {
                resourceType: "minigamesRoom",
                payload: { code: room.code, invitation: "synthetic" },
            },
        });
        const draft = root.querySelector(".minigames-input");
        draft.value = "unfinished";
        const plan = () =>
            [...root.querySelectorAll('button[data-action="plan"]')].find(
                (button) => button.value === "shield",
            );
        plan().click();
        finishPlan();
        await tick();
        assert.ok(root.querySelector(".minigames-input") === draft);
        assert.equal(draft.value, "unfinished");
        assert.equal(plan().getAttribute("aria-pressed"), "true");
        advance = true;
        plan().click();
        root.querySelector(".minigames-form").dispatchEvent(
            new window.Event("submit", { bubbles: true, cancelable: true }),
        );
        finishPlan();
        await tick();
        assert.deepEqual(actions, ["join", "plan", "plan"]);
        assert.equal(root.querySelector(".minigames-prompt").textContent, "He");
        assert.equal(root.querySelector(".minigames-input").value, "");
    } finally {
        page.unmount(root);
        client.room = oldRoom;
    }
});

test("the active shared room registers only its own live view for suspension", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const originalRoom = client.room;
    let lease;
    const actions = [];
    registry.set("offline:registerLiveView", (target, options) => {
        assert.equal(target, root);
        assert.equal(options.active(), false);
        assert.equal(options.view(), root.querySelector(".minigames-panel"));
        lease = options;
    });
    client.room = async ({ command }) => {
        actions.push(command.action);
        return {
            phase: "lobby",
            mode: "choice",
            code: "AABBCCDD",
            difficulty: "standard",
            style: "team",
            title: { en: "Test" },
            seat: 2,
            round: 0,
            total: 3,
            host: false,
            capacity: 8,
            minimum: 2,
            ranking: [{ seat: 2, points: 0, hits: 0 }],
        };
    };
    window.location.pathname = "/share/synthetic";
    try {
        await page.mount(root, {
            shareContext: {
                resourceType: "minigamesRoom",
                payload: { code: "AABBCCDD", invitation: "synthetic" },
            },
        });
        assert.ok(lease);
        assert.equal(lease.active(), true);
        assert.equal(lease.view(), root.querySelector(".minigames-panel"));
        assert.deepEqual(actions, ["join"]);
    } finally {
        page.unmount(root);
        registry.delete("offline:registerLiveView");
        client.room = originalRoom;
    }
    assert.equal(lease.signal.aborted, true);
    context.mock.timers.tick(3000);
    assert.deepEqual(actions, ["join"]);
});

test("private practice reloads authorized content on launch and refuses a revoked deck", async () => {
    const previous = { ...game };
    const actions = sentActions.length;
    window.location.pathname = "/games/japanese-learning/kana/choice";
    Object.assign(game, { soloOnly: true, verified: false });
    try {
        await page.mount(root);
        assert.equal(root.querySelectorAll(".minigames-launch").length, 1);
        assert.ok(visibleSteps().includes("privatepractice"));
        game.pairs = [
            ["new class prompt", "first"],
            ["new personal prompt", "second"],
        ];
        root.querySelector(".minigames-launch").click();
        await tick();
        assert.ok(
            root
                .querySelector(".minigames-prompt")
                .textContent.startsWith("new "),
        );
        assert.equal(sentActions.length, actions);
        page.unmount(root);
        await page.mount(root);
        available = false;
        root.querySelector(".minigames-launch").click();
        await tick();
        assert.ok(root.querySelector(".minigames-missing"));
        assert.equal(root.querySelector(".minigames-answer"), null);
    } finally {
        page.unmount(root);
        available = true;
        Object.assign(game, previous);
        delete game.soloOnly;
        delete game.verified;
    }
});

test("search and direct browse launch the same CTX games, even after remount", async () => {
    window.location.pathname = "/games";
    const initialDestructions = destroyed;
    const initialExecutions = runtime.executions.length;
    const dispose = await navbar.mountProvider(ctx);
    assert.deepEqual(navigationLink, { label: "Games", href: "/games" });
    const [{ items }] = await search();
    await direct(root);
    assert.equal(guide.id, "browse");
    assert.deepEqual(
        [...root.querySelectorAll("a")].map((link) => link.href),
        items.map((item) => item.url),
    );
    const filter = root.querySelector(".minigames-filter");
    filter.value = "typed";
    filter.dispatchEvent(new window.Event("input", { bubbles: true }));
    assert.equal(root.querySelectorAll("a:not([hidden])").length, 1);
    assert.equal(items.length, 1);
    assert.ok(items[0].searchText.includes("Typed recall"));
    window.location.pathname = "/games/japanese-learning/kana/choice";
    game.title = { en: "<em>Practice</em>" };
    await page.mount(root);
    assert.equal(destroyed, initialDestructions + 1);
    assert.equal(guide.id, "play");
    root.querySelector('[data-action="level"]').click();
    await tick();
    root.querySelector('[data-action="launch"]').click();
    await tick();
    assert.equal(root.querySelectorAll(".minigames-answer").length, 3);
    root.querySelector(".minigames-answer").click();
    await tick();
    assert.ok(root.querySelector(".minigames-feedback"));
    assert.equal(
        runtime.executions
            .slice(initialExecutions)
            .filter((stage) => stage === "minigames:play:apply").length,
        2,
    );
    root.querySelector(".minigames-next").click();
    await tick();
    assert.ok(root.querySelector(".minigames-answer"));
    for (const mode of ["match", "recall"]) {
        window.location.pathname = "/games/japanese-learning/kana/" + mode;
        await page.mount(root);
        root.querySelector('[data-action="launch"]').click();
        await tick();
        const answered = trackStep("controls");
        if (mode === "match") {
            assert.ok(root.querySelector(".minigames-answer").disabled);
            root.querySelector(".minigames-select").click();
            await tick();
            assert.equal(answered(), false);
            const answer = root.querySelector(".minigames-answer");
            assert.equal(answer.disabled, false);
            answer.click();
        } else {
            const input = root.querySelector(".minigames-input");
            input.dispatchEvent(new window.Event("change", { bubbles: true }));
            assert.equal(answered(), false);
            input.value = "wrong";
            root.querySelector(".minigames-form").dispatchEvent(
                new window.Event("submit", { bubbles: true, cancelable: true }),
            );
        }
        await tick();
        assert.ok(answered());
        assert.ok(root.querySelector(".minigames-feedback"));
    }
    page.unmount(root);
    assert.equal(guide, null);
    available = false;
    assert.deepEqual((await search())[0].items, []);
    await page.mount(root);
    assert.ok(root.querySelector(".minigames-missing"));
    controller.abort();
    assert.equal(root.innerHTML, "");
    dispose();
    assert.equal(navigationLink, null);
    assert.equal(search, null);
    await assert.rejects(
        client.load({ signal: controller.signal, locale: "en" }),
        { name: "AbortError" },
    );
});
