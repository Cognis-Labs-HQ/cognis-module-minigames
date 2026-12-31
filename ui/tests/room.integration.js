import test from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { roomConnection, renderRoom, renderRoomRoster } from "../reuse/room.js";
import { editTiles, answerControls } from "../games/boards.js";
import { participantTutorial, tutorial } from "../games/tutorial.js";

const { document } = parseHTML("<main></main>");
globalThis.document = document;
const root = document.querySelector("main");
const translate = (key) => key;

test("room styling distinguishes leaving, removal and hard difficulty", () => {
    const room = {
        title: { en: "Test" },
        mode: "choice",
        difficulty: "standard",
        code: "AABBCCDD",
        style: "race",
        round: 1,
        total: 2,
        deadline: Date.now() + 10000,
        ranking: [
            { seat: 1, points: 100 },
            { seat: 2, points: 0 },
        ],
        board: { prompt: "one", options: ["1", "2"] },
    };
    for (const phase of ["lobby", "playing", "reveal", "finished"]) {
        for (const host of [true, false]) {
            const feedback =
                phase === "reveal"
                    ? { prompt: "one", answer: "1", correct: true }
                    : null;
            renderRoom(
                root,
                { ...room, phase, host, seat: host ? 1 : 2, feedback },
                translate,
                "en",
            );
            const leave = root.querySelector(".minigames-leave");
            assert.equal(leave.dataset.action, "leave");
            assert.equal(leave.textContent, host ? "end" : "leave");
            assert.equal(leave.classList.contains("btn-cancel"), host);
            assert.equal(leave.classList.contains("btn-neutral"), !host);
            assert.equal(leave.classList.contains("btn-confirm"), false);
            assert.equal(
                root.querySelectorAll(".btn-cancel").length,
                host
                    ? 1 +
                          Number(phase !== "finished") +
                          Number(phase === "lobby")
                    : 0,
            );
        }
    }
});

test("Territory offers only owned or adjacent hexes and locks the board after submission", () => {
    const cells = [
        { row: 0, column: -2, owner: 1, defense: 2 },
        { row: 0, column: -1, owner: 0, defense: 0 },
        { row: 0, column: 0, owner: 0, defense: 0, objective: true },
        { row: 0, column: 1, owner: 0, defense: 0 },
        { row: 0, column: 2, owner: 2, defense: 2 },
    ];
    const room = {
        phase: "playing",
        code: "AABBCCDD",
        title: { en: "Territory" },
        mode: "choice",
        difficulty: "standard",
        style: "territory",
        round: 1,
        total: 10,
        deadline: Date.now() + 10000,
        seat: 1,
        team: 1,
        resources: 0,
        map: { cells, victory: [1, 1], sudden: false },
        ranking: [{ seat: 1, points: 0, team: 1 }],
        board: { prompt: "one", options: ["1", "2"] },
    };
    const selectable = (snapshot) => {
        renderRoom(root, snapshot, translate, "en");
        return [...root.querySelectorAll(".minigames-hex:not([disabled])")].map(
            (control) => Number(control.value),
        );
    };
    assert.deepEqual(selectable(room), [0, 1]);
    for (const guide of [
        tutorial("/games"),
        tutorial("/games/minigames/squares/choice", "choice"),
        participantTutorial("/share/room", () => false),
        participantTutorial("/share/room", () => true),
    ]) {
        const step = guide.steps.find(
            (candidate) => candidate.id === "territory-plan",
        );
        assert.equal(step.bodyKey, "module.minigames.guide.territory.plan");
        assert.equal(step.targetMatch, "first");
        assert.deepEqual(
            [...root.querySelectorAll(step.selector)].map((control) =>
                Number(control.value),
            ),
            [0, 1],
        );
        assert.equal(step.when({ targetAvailable: true }), true);
        assert.equal(step.when({ targetAvailable: false }), false);
    }

    assert.deepEqual(selectable({ ...room, team: 2 }), [3, 4]);
    assert.deepEqual(selectable({ ...room, submitted: true }), []);
    assert.deepEqual(
        selectable({ ...room, map: { ...room.map, sudden: true } }),
        [],
    );
    const expanded = cells.map((cell, index) =>
        index === 1 ? { ...cell, owner: 1 } : cell,
    );
    assert.deepEqual(
        selectable({ ...room, map: { ...room.map, cells: expanded } }),
        [0, 1, 2],
    );
});

test("undoing to an empty word keeps repeated tiles independently playable", () => {
    const pieces = ["a", "b", "a"];
    root.replaceChildren(answerControls({ board: { pieces } }, translate));
    for (const index of [0, 2]) editTiles(root, "piece", String(index), pieces);
    for (let i = 0; i < 2; i++) editTiles(root, "undo", "", pieces);
    const submit = root.querySelector(".minigames-answer");
    assert.equal(submit.disabled, true);
    for (const index of [1, 0, 2])
        editTiles(root, "piece", String(index), pieces);
    assert.equal(submit.value, "baa");
    assert.equal(submit.disabled, false);
});

test("room polling preserves input through team boosts and stops on page abort", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const lifetime = new AbortController();
    const data = {
        phase: "playing",
        round: 1,
        total: 2,
        title: { en: "Test" },
        seat: 2,
        code: "AABBCCDD",
        difficulty: "standard",
        mode: "recall",
        style: "team",
        board: { prompt: "question" },
        remainingMs: 1000,
        ranking: [{ seat: 2, points: 0, hits: 0 }],
        teamHits: 0,
        goal: 3,
    };
    const actions = [];
    let bonus;
    const connection = roomConnection({
        signal: lifetime.signal,
        client: {
            async room({ command }) {
                actions.push(command.action);
                return {
                    ...data,
                    boosted: command.action === "poll",
                    remainingMs: command.action === "poll" ? 6000 : 1000,
                };
            },
        },
        render: () => renderRoom(root, connection.current(), translate, "en"),
        renderRoster: () =>
            renderRoomRoster(root, connection.current(), translate),
        report: assert.fail,
        recover: assert.fail,
        onBoost: (remaining) => (bonus = remaining),
    });
    await connection.send({ action: "join", code: data.code });
    const input = root.querySelector("input");
    input.value = "unfinished";
    context.mock.timers.tick(950);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(bonus, 6000);
    assert.equal(root.querySelector("input").value, "unfinished");
    lifetime.abort();
    context.mock.timers.tick(2000);
    assert.deepEqual(actions, ["join", "poll"]);
});

test("peer reconnect updates the ranking without discarding the current recall or tile draft", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    for (const mode of ["recall", "word"]) {
        const lifetime = new AbortController();
        const room = {
            phase: "playing",
            round: 1,
            total: 3,
            title: { en: "Test" },
            seat: 1,
            code: "AABBCCDD",
            difficulty: "standard",
            mode,
            style: "team",
            board:
                mode === "recall"
                    ? { prompt: "question" }
                    : { prompt: "word", pieces: ["a", "b"] },
            remainingMs: 10000,
            ranking: [
                { seat: 1, points: 0, hits: 0, connected: true },
                { seat: 2, points: 0, hits: 0, connected: true },
            ],
            teamHits: 0,
            goal: 5,
        };
        const connection = roomConnection({
            signal: lifetime.signal,
            client: {
                async room({ command }) {
                    return {
                        ...room,
                        ranking: room.ranking.map((entry) => ({
                            ...entry,
                            connected:
                                entry.seat === 1 || command.action !== "poll",
                        })),
                    };
                },
            },
            render: () =>
                renderRoom(root, connection.current(), translate, "en"),
            renderRoster: () =>
                renderRoomRoster(root, connection.current(), translate),
            report: assert.fail,
            recover: assert.fail,
            onBoost: assert.fail,
        });
        await connection.send({ action: "join", code: room.code });
        const control = root.querySelector(
            mode === "recall" ? ".minigames-input" : ".minigames-word",
        );
        if (mode === "recall") control.value = "unfinished";
        else editTiles(root, "piece", "0", room.board.pieces);
        context.mock.timers.tick(950);
        await new Promise((resolve) => setImmediate(resolve));
        lifetime.abort();
        assert.ok(
            root.querySelector(
                mode === "recall" ? ".minigames-input" : ".minigames-word",
            ) === control,
            "the active answer control remains mounted",
        );
        assert.equal(
            mode === "recall" ? control.value : control.textContent,
            mode === "recall" ? "unfinished" : "a",
        );
        assert.match(
            root.querySelector(".minigames-ranking").textContent,
            /reconnecting/,
        );
    }
});

test("ranked results announce the current player's outcome", () => {
    const room = {
        title: { en: "Test" },
        mode: "choice",
        difficulty: "standard",
        code: "AABBCCDD",
        style: "race",
        phase: "finished",
        round: 10,
        total: 10,
        ranking: [
            { seat: 1, points: 100, team: 1 },
            { seat: 2, points: 0, team: 2 },
        ],
        ranked: "duel",
        seat: 2,
        team: 2,
    };
    for (const [ranked, winner, label] of [
        ["duel", 1, "rank.loss"],
        ["duel", 2, "rank.win"],
        ["duel", 0, "draw"],
        ["territory", 1, "rank.team.loss"],
        ["territory", 2, "rank.team.win"],
    ]) {
        renderRoom(root, { ...room, ranked, winner }, translate, "en");
        assert.equal(
            root.querySelector(".minigames-finished").textContent,
            label,
        );
    }
    for (const winner of [0, 1, 2]) {
        renderRoom(
            root,
            { ...room, ranked: "territory", winner, forfeited: true },
            translate,
            "en",
        );
        assert.equal(
            root.querySelector(".minigames-finished").textContent,
            "rank.forfeit",
        );
    }
});

test("transient room polling failures recover without dropping the current seat or replaying writes", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const lifetime = new AbortController();
    const data = {
        phase: "playing",
        round: 1,
        total: 3,
        code: "AABBCCDD",
        title: { en: "Test" },
        seat: 2,
        difficulty: "standard",
        mode: "recall",
        style: "team",
        board: { prompt: "question" },
        remainingMs: 10000,
        ranking: [{ seat: 2, points: 0, hits: 0 }],
        teamHits: 0,
        goal: 3,
    };
    const actions = [];
    let recovered = 0;
    let logged = 0;
    const connection = roomConnection({
        signal: lifetime.signal,
        client: {
            async room({ command }) {
                actions.push(command.action);
                if (actions.length === 2)
                    throw Object.assign(new Error("upstream unavailable"), {
                        roomCode: "error",
                    });
                if (actions.length === 3)
                    throw new Error("offline_operation_unavailable");
                return data;
            },
        },
        render: () => {
            if (connection.current())
                renderRoom(root, connection.current(), translate, "en");
            else root.replaceChildren();
        },
        renderRoster: assert.fail,
        report(error, notify) {
            if (notify === false) logged++;
        },
        async recover() {
            recovered++;
        },
        onBoost: assert.fail,
    });
    await connection.send({ action: "join", code: data.code });
    const input = root.querySelector(".minigames-input");
    input.value = "draft";
    for (const delay of [950, 3100, 3100]) {
        context.mock.timers.tick(delay);
        await new Promise((resolve) => setImmediate(resolve));
    }
    const seat = connection.current()?.seat;
    lifetime.abort();
    assert.equal(seat, 2);
    assert.equal(recovered, 2);
    assert.equal(logged, 2);
    assert.deepEqual(actions, ["join", "poll", "poll", "poll"]);
    assert.equal(root.querySelector(".minigames-input").value, "draft");
});

test("lobby roster polling preserves the active controls and updates capacity and start", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const lifetime = new AbortController();
    const room = {
        phase: "lobby",
        code: "AABBCCDD",
        title: { en: "Room" },
        seat: 1,
        host: true,
        mode: "recall",
        style: "team",
        difficulty: "standard",
        invitation: "existing-share",
        capacity: 8,
        minimum: 2,
        round: 0,
        total: 3,
        remainingMs: 0,
        ranking: [{ seat: 1, points: 0, connected: true }],
    };
    const connection = roomConnection({
        signal: lifetime.signal,
        client: {
            async room({ command }) {
                return {
                    ...room,
                    ranking:
                        command.action === "poll"
                            ? [
                                  ...room.ranking,
                                  { seat: 2, points: 0, connected: true },
                              ]
                            : room.ranking,
                };
            },
        },
        render: () => renderRoom(root, connection.current(), translate, "en"),
        renderRoster: () =>
            renderRoomRoster(root, connection.current(), translate),
        report: assert.fail,
        recover: assert.fail,
        onBoost: assert.fail,
    });
    await connection.send({ action: "join", code: room.code });
    const findControl = () =>
        [...root.querySelectorAll('button[data-action="settings"]')].find(
            (button) => button.value === "expert",
        );
    const control = findControl();
    assert.ok(control);
    const share = root.querySelector(".minigames-share");
    const start = root.querySelector(".minigames-start");
    assert.equal(start.disabled, true);
    context.mock.timers.tick(950);
    await new Promise((resolve) => setImmediate(resolve));
    lifetime.abort();
    assert.ok(findControl() === control, "difficulty control stays mounted");
    assert.ok(
        root.querySelector(".minigames-share") === share,
        "share trigger stays mounted",
    );
    assert.ok(
        root.querySelector(".minigames-start") === start,
        "start control stays mounted",
    );
    assert.equal(start.disabled, false);
    assert.match(root.querySelector(".minigames-seats").textContent, /^2 \/ 8/);
    assert.equal(root.querySelectorAll(".minigames-ranking li").length, 2);
});

for (const host of [true, false]) {
    test(`shared ${host ? "owner" : "participant"} uses the correct endpoint after server seat recognition`, async () => {
        const lifetime = new AbortController();
        const requests = [];
        const room = {
            host,
            phase: "lobby",
            code: "AABBCCDD",
            difficulty: "standard",
            round: 0,
            remainingMs: 0,
            ranking: [],
        };
        const connection = roomConnection({
            signal: lifetime.signal,
            shared: true,
            client: {
                async room({ command, shared }) {
                    requests.push([command.action, shared]);
                    return command.action === "leave" ? null : room;
                },
            },
            render() {},
        });
        try {
            await connection.send({ action: "join", code: room.code });
            if (host) {
                await connection.send({ action: "settings", value: "easy" });
                await connection.send({ action: "kick", value: 2 });
                await connection.send({ action: "start" });
            } else await connection.send({ action: "plan", value: "shield" });
            await connection.send({ action: "leave" });
            await connection.send({ action: "join", code: room.code });
            assert.deepEqual(
                requests,
                host
                    ? [
                          ["join", true],
                          ["settings", false],
                          ["kick", false],
                          ["start", false],
                          ["leave", false],
                          ["join", true],
                      ]
                    : [
                          ["join", true],
                          ["plan", true],
                          ["leave", true],
                          ["join", true],
                      ],
            );
        } finally {
            lifetime.abort();
        }
    });
}

test("normal host tutorials select concrete controls for multi-button groups", () => {
    const room = {
        phase: "lobby",
        code: "AABBCCDD",
        title: { en: "Room" },
        seat: 1,
        host: true,
        mode: "recall",
        style: "bastion",
        difficulty: "standard",
        invitation: "existing-share",
        capacity: 24,
        minimum: 2,
        round: 0,
        total: 5,
        remainingMs: 0,
        role: "attack",
        ranking: [1, 2, 3].map((seat) => ({
            seat,
            points: 0,
            connected: true,
        })),
    };
    renderRoom(root, room, translate, "en");
    for (const guide of [
        tutorial("/games"),
        tutorial("/games/minigames/squares/recall", "recall"),
    ]) {
        for (const id of ["settings", "bastion-role", "kick"]) {
            const step = guide.steps.find((step) => step.id === id);
            const controls = root.querySelectorAll(step.selector);
            assert.ok(controls.length > 1);
            assert.equal(step.targetMatch, "first");
            assert.equal(step.when({ targetAvailable: true }), true);
            assert.equal(step.when({ targetAvailable: false }), false);
        }
    }
});

test("Bastion guides select actual role and wave action controls only in their applicable phase", () => {
    const room = {
        phase: "lobby",
        code: "AABBCCDD",
        title: { en: "Room" },
        mode: "recall",
        style: "bastion",
        difficulty: "standard",
        host: false,
        seat: 2,
        round: 0,
        total: 5,
        remainingMs: 10000,
        capacity: 24,
        minimum: 2,
        ranking: [{ seat: 2, points: 0, connected: true }],
        role: "repair",
        board: { prompt: "one" },
    };
    const guides = [
        tutorial("/games"),
        tutorial("/games/minigames/squares/recall", "recall"),
        participantTutorial("/share/room", () => false),
        participantTutorial("/share/room", () => true),
    ];
    for (const phase of ["lobby", "playing", "reveal", "finished"]) {
        for (const submitted of [false, true]) {
            renderRoom(root, { ...room, phase, submitted }, translate, "en");
            for (const guide of guides) {
                for (const [id, applicable, key] of [
                    ["bastion-role", phase === "lobby", "guide.bastion.role"],
                    ["plan", phase === "playing" && !submitted, "guide.plan"],
                ]) {
                    const step = guide.steps.find(
                        (candidate) => candidate.id === id,
                    );
                    const controls = root.querySelectorAll(step.selector);
                    assert.equal(controls.length, applicable ? 3 : 0);
                    assert.equal(
                        step.when({ targetAvailable: controls.length > 0 }),
                        applicable,
                    );
                    assert.equal(step.targetMatch, "first");
                    assert.equal(step.interaction, "free");
                    assert.equal(step.bodyKey, "module.minigames." + key);
                }
            }
        }
    }
});
