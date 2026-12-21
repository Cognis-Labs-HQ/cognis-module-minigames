import test from "node:test";
import assert from "node:assert/strict";
import { parseHTML } from "linkedom";
import { roomConnection, renderRoom } from "../reuse/room.js";
import { editTiles, answerControls } from "../games/boards.js";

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
        report: assert.fail,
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
