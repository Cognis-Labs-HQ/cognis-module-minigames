import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate as tick } from "node:timers/promises";

export function registerParticipantTests({
    page,
    root,
    window,
    resources,
    roomLogs,
    roomToasts,
    setParticipation,
    getGuide,
    getGuideOptions,
}) {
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
            setParticipation((command) => {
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
            });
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
                        shareId: "share-id",
                    },
                });
                assert.equal(getGuideOptions().allowGuest, true);
                assert.equal(getGuideOptions().minRole, undefined);
                assert.equal(getGuide().automatic, false);
                assert.equal(getGuide().page, "/share/abc");
                assert.equal(getGuideOptions().signal.aborted, false);
                assert.equal(getGuide().visibleWhen, ".minigames-room");
                assert.ok(
                    getGuide()
                        .steps.filter((step) =>
                            step.when({ targetAvailable: true }),
                        )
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
                for (const step of getGuide().steps) {
                    const available = Boolean(
                        root.querySelector(step.selector),
                    );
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
                setParticipation(null);
                resources["offline-state.js"] = { isOffline: () => false };
                window.location.pathname = "/games";
                assert.equal(getGuide(), null);
                assert.equal(root.children.length, 0);
            }
        });
    }
}

export function createParticipantHarness() {
    let callback;
    const roomLogs = [],
        roomToasts = [];
    const harness = {
        roomLogs,
        roomToasts,
        options: null,
        request: (command) => callback(command),
        log: (...args) => roomLogs.push(args),
        toast: (...args) => {
            roomToasts.push(args);
            return () => {};
        },
        setParticipation: (value) => {
            callback = value;
        },
        getGuideOptions: () => harness.options,
    };
    return harness;
}
