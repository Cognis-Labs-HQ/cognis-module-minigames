import { registerKickDraftTests } from "./fixtures/kick-draft.js";
import { registerHostedControlsTests } from "./fixtures/hosted-controls.js";
import { registerHostingTests } from "./fixtures/hosting.js";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { parseHTML } from "linkedom";
import { setImmediate as tick } from "node:timers/promises";
import { createFlowRuntime } from "../../api/tests/flow-runtime-fake.js";
import { mountProvider } from "../provider.js";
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
let catalog = [game];
let navigationLink, search, direct, guide;
let destroyed = 0;
let participation, guideOptions, hosting;
const roomLogs = [];
const roomToasts = [];
const resources = {
    "escape-html.js": {
        escapeHtml(value) {
            const text = document.createElement("div");
            text.textContent = value;
            return text.innerHTML;
        },
    },
    "api-client.js": {
        async apiFetch(url, { signal, body }) {
            if (url.endsWith("/rooms")) return hosting(JSON.parse(body));
            if (url.endsWith("/participation"))
                return participation(JSON.parse(body));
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
        "ui:navbarLinks": {
            contribute(id, link) {
                navigationLink = link;
                return () => {
                    navigationLink = null;
                };
            },
        },
        "ui:log": (...args) => roomLogs.push(args),
        "ui:showToast": (...args) => roomToasts.push(args),
        "ui:tutorials": {
            mountPage(options) {
                const { definitions, i18n } = options;
                guideOptions = options;
                guide = definitions[0];
                for (const step of guide.steps) i18n.translate(step.bodyKey);
                return () => {
                    guide = null;
                    guideOptions = null;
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
registerHostedControlsTests({
    registry,
    getGuide: () => guide,
    page,
    root,
    window,
    setParticipation: (value) => {
        participation = value;
    },
    setHosting: (value) => {
        hosting = value;
    },
});
registerHostingTests({
    page,
    root,
    window,
    registry,
    setHosting: (value) => {
        hosting = value;
    },
    toasts: roomToasts,
});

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

for (const mode of ["recall", "tiles"]) {
    test(`shared ${mode} participant preserves answer draft and guide across plans and quiet retries`, async (context) => {
        context.mock.timers.enable({ apis: ["setTimeout"] });
        const lifetime = new AbortController();
        const actions = [];
        let failures = 0;
        let nextRound = false;
        let terminal = false;
        const room = {
            phase: "playing",
            round: 1,
            total: 3,
            title: { en: "Bastion" },
            seat: 2,
            code: "AABBCCDD",
            difficulty: "standard",
            mode,
            style: "bastion",
            board:
                mode === "recall"
                    ? { prompt: "question" }
                    : { prompt: "word", pieces: ["a", "b"] },
            remainingMs: 10000,
            ranking: [{ seat: 2, points: 0, hits: 0 }],
            fort: {
                health: 100,
                shield: 0,
                enemy: 10,
                required: 1,
                defeated: 0,
            },
            ready: true,
            target: "attack",
        };
        participation = (command) => {
            actions.push(command);
            if (command.action === "plan") room.target = command.value;
            if (command.action === "poll" && terminal)
                return Response.json(
                    { error: { code: "unavailable" } },
                    { status: 403 },
                );
            if (command.action === "poll" && failures++ < 2)
                return Response.json(
                    { error: { code: "error" } },
                    { status: 503 },
                );
            if (nextRound && command.action === "plan") room.round++;
            return Response.json({ data: room });
        };
        resources["offline-state.js"] = {
            isOffline: () => true,
            recheckConnectivity: async () => {},
        };
        window.location.pathname = "/share/abc";
        roomLogs.length = 0;
        roomToasts.length = 0;
        try {
            await page.mount(root, {
                signal: lifetime.signal,
                shareContext: {
                    resourceType: "minigamesRoom",
                    payload: { code: room.code, invitation: "invitation" },
                },
            });
            assert.equal(guideOptions.allowGuest, true);
            assert.equal(guideOptions.minRole, undefined);
            assert.equal(guide.automatic, false);
            assert.equal(guide.page, "/share/abc");
            assert.equal(guideOptions.signal.aborted, false);
            assert.equal(guide.visibleWhen, ".minigames-room");
            assert.ok(
                guide.steps
                    .filter((step) => step.when({ targetAvailable: true }))
                    .every((step) =>
                        [
                            "room",
                            "lobby",
                            "strategy",
                            "territory-plan",
                            "bastion-role",
                            "plan",
                            "answer",
                            "boost",
                            "ranking",
                            "leave",
                        ].includes(step.id),
                    ),
            );
            for (const step of guide.steps) {
                const available = Boolean(root.querySelector(step.selector));
                assert.equal(
                    step.when({ targetAvailable: available }),
                    available &&
                        [
                            "room",
                            "lobby",
                            "strategy",
                            "territory-plan",
                            "bastion-role",
                            "plan",
                            "answer",
                            "boost",
                            "ranking",
                            "leave",
                        ].includes(step.id),
                );
                assert.equal(step.interaction, "free");
            }
            const selector =
                mode === "recall" ? ".minigames-input" : ".minigames-word";
            const draft = root.querySelector(selector);
            if (mode === "recall") draft.value = "unfinished";
            else {
                root.querySelector(".minigames-piece").click();
                await tick();
            }
            const timer = root.querySelector(".minigames-timer");
            [...root.querySelectorAll(".minigames-plan")]
                .find((control) => control.value === "repair")
                .click();
            await tick();
            assert.equal(root.querySelector(selector), draft);
            assert.equal(root.querySelector(".minigames-timer"), timer);
            assert.equal(
                mode === "recall" ? draft.value : draft.textContent,
                mode === "recall" ? "unfinished" : "a",
            );
            assert.equal(
                [...root.querySelectorAll(".minigames-plan")]
                    .find((control) => control.value === "repair")
                    .getAttribute("aria-pressed"),
                "true",
            );
            for (const delay of [950, 3100, 3100]) {
                context.mock.timers.tick(delay);
                await tick();
            }
            assert.equal(roomLogs.length, 2);
            assert.equal(roomToasts.length, 0);
            assert.equal(root.querySelector(selector), draft);
            nextRound = true;
            [...root.querySelectorAll(".minigames-plan")]
                .find((control) => control.value === "shield")
                .click();
            await tick();
            assert.notEqual(root.querySelector(selector), draft);
            terminal = true;
            context.mock.timers.tick(950);
            await tick();
            assert.equal(roomToasts.length, 1);
            assert.equal(roomLogs.length, 3);
            assert.equal(root.querySelector(".minigames-room"), null);
            assert.deepEqual(
                actions.map(({ action }) => action),
                ["join", "plan", "poll", "poll", "poll", "plan", "poll"],
            );
        } finally {
            lifetime.abort();
            page.unmount(root);
            participation = null;
            window.location.pathname = "/games";
            assert.equal(guide, null);
            assert.equal(root.children.length, 0);
        }
    });
}
registerKickDraftTests({
    page,
    root,
    window,
    setHosting: (value) => {
        hosting = value;
    },
    setParticipation: (value) => {
        participation = value;
    },
});
test("legacy host still renders the Games navbar, catalogue and both shared roles", async () => {
    const resource = resources["i18n.js"];
    const createI18n = resource.createI18n;
    const original = window.location.pathname;
    resource.createI18n = () => ({ locale: "en", t: createI18n().translate });
    const dispose = await navbar.mountProvider(ctx);
    try {
        window.location.pathname = "/games";
        await page.mount(root);
        assert.equal(
            navigationLink.label,
            strings.get("module.minigames.name"),
        );
        assert.ok(root.querySelector(".minigames-card"));
        const [{ items }] = await search();
        assert.ok(items[0].modes.includes("choice"));
        assert.ok(
            items[0].description.includes(
                strings.get("module.minigames.choice"),
            ),
        );
        for (const host of [true, false]) {
            const room = {
                code: "AABBCCDD",
                phase: "lobby",
                host,
                seat: host ? 1 : 2,
                difficulty: "standard",
                mode: "recall",
                style: "bastion",
                title: { en: "Bastion" },
                ranking: [
                    { seat: 1, points: 0 },
                    { seat: 2, points: 0 },
                ],
                round: 0,
                total: 2,
                capacity: 24,
                minimum: 2,
                remainingMs: 0,
            };
            participation = () => Response.json({ data: room });
            window.location.pathname = "/share/legacy";
            await page.mount(root, {
                shareContext: {
                    resourceType: "minigamesRoom",
                    payload: { code: room.code, invitation: "legacy" },
                },
            });
            assert.ok(root.querySelector(".minigames-room"));
            assert.ok(root.querySelector(".minigames-plan"));
            assert.equal(Boolean(root.querySelector(".minigames-start")), host);
            assert.equal(guide.id, "participant");
        }
    } finally {
        page.unmount(root);
        dispose();
        participation = null;
        window.location.pathname = original;
        resource.createI18n = createI18n;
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
