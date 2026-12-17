import assert from "node:assert/strict";
import test from "node:test";
import { createRooms } from "../rooms/index.js";
import english from "../../data/games/english.json" with { type: "json" };

function setup(style = "race") {
    let now = 100;
    const game = {
        ...english.games[0],
        modes: ["choice", "match", "memory"],
        rounds: 2,
    };
    const service = createRooms({ read: () => game }, () => now);
    const command = {
        action: "create",
        style,
        key: "english/verbs",
        mode: "choice",
        difficulty: "expert",
    };
    const host = service.run("host-account", command);
    const send = (actor, action, options = {}) =>
        service.run(actor, { action, code: host.code, ...options });
    const answer = (board) => new Map(game.pairs).get(board.prompt);
    return {
        send,
        answer,
        host,
        command,
        service,
        elapse: (ms) => (now += ms),
    };
}

test("room membership, invitation, owner, capacity and lifecycle boundaries", () => {
    const { send, host, command, service, elapse } = setup();
    assert.match(host.code, /^[0-9A-F]{8}$/);
    assert.throws(() => send("outsider", "poll"), /unavailable/);
    assert.throws(() => send("host-account", "start"), /waiting/);
    for (const mode of ["unknown", "match", "memory"])
        assert.throws(
            () => service.run("host-account", { ...command, mode }),
            /invalid/,
        );
    for (let i = 0; i < 7; i++) send("guest" + i, "join");
    assert.throws(() => send("overflow", "join"), /capacity/);
    assert.equal(send("guest0", "join").seat, 2);
    assert.throws(() => send("guest0", "start"), /waiting/);
    send("guest0", "leave");
    assert.equal(send("overflow", "join").ranking.length, 8);
    send("host-account", "leave");
    assert.throws(() => send("guest1", "poll"), /unavailable/);
    const fresh = service.run("host-account", command);
    elapse(601000);
    assert.throws(
        () => send("host-account", "poll", { code: fresh.code }),
        /unavailable/,
    );
    service.dispose();
    assert.throws(() => service.run("host-account", command), /invalid/);
});

test("race uses a common board, locks each guess and scores on the server clock", () => {
    const { send, elapse, answer } = setup();
    send("guest", "join");
    const first = send("host-account", "start");
    assert.equal(first.remainingMs, 10000);
    assert.deepEqual(send("guest", "poll").board, first.board);
    assert.ok(!JSON.stringify(first).includes("host-account"));
    assert.equal(first.board.answer, undefined);
    assert.throws(() => send("late", "join"), /unavailable/);
    const value = answer(first.board);
    const locked = send("guest", "answer", { value, round: 1, points: 999 });
    assert.equal(locked.board, undefined);
    assert.equal(locked.ranking[0].points, 0);
    send("guest", "answer", { value: "wrong", round: 1 });
    assert.equal(send("guest", "join").submitted, true);
    assert.throws(() => send("guest", "boost", { round: 1 }), /invalid/);
    elapse(5000);
    const reveal = send("host-account", "answer", { value, round: 1 });
    assert.equal(reveal.phase, "reveal");
    assert.equal(reveal.feedback.answer, value);
    assert.deepEqual(
        reveal.ranking.map((player) => player.points),
        [150, 125],
    );
    elapse(3500);
    const second = send("guest", "answer", { round: 1, value });
    assert.equal(second.round, 2);
    assert.equal(second.submitted, false);
    elapse(10001);
    const late = send("guest", "answer", {
        round: 2,
        value: answer(second.board),
    });
    assert.equal(late.feedback.expired, true);
    elapse(3500);
    const result = send("guest", "poll");
    assert.equal(result.phase, "finished");
    assert.equal(result.ranking[0].seat, 2);
    assert.equal(result.ranking[0].hits, 1);
});

test("co-op shares a target and grants a single time extension per round", () => {
    const { send, answer, elapse } = setup("team");
    send("guest", "join");
    const first = send("host-account", "start");
    assert.equal(first.goal, 3);
    assert.throws(() => send("guest", "boost", { round: 1 }), /invalid/);
    const value = answer(first.board);
    send("guest", "answer", { value, round: 1 });
    assert.equal(send("guest", "boost", { round: 1 }).remainingMs, 15000);
    assert.throws(() => send("guest", "boost", { round: 1 }), /invalid/);
    elapse(12000);
    assert.equal(
        send("host-account", "answer", { value, round: 1 }).teamHits,
        2,
    );
    elapse(3500);
    const second = send("guest", "poll");
    send("guest", "answer", { round: 2, value: answer(second.board) });
    const result = send("host-account", "answer", { round: 2, value: "wrong" });
    assert.equal(result.goal, result.teamHits);
});
