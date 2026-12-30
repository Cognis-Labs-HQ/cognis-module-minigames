import assert from "node:assert/strict";
import test from "node:test";
import { createRooms } from "../rooms/index.js";
import english from "../../data/games/english.json" with { type: "json" };

function setup(style = "race", rounds = 2) {
    let now = 100;
    const game = {
        ...english.games[0],
        modes: ["choice", "match", "memory"],
        rounds,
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
        service.run(
            actor,
            { action, code: host.code, ...options },
            action === "join"
                ? {
                      invitation: service.run("host-account", {
                          action: "poll",
                          code: host.code,
                      }).invitation,
                  }
                : undefined,
        );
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

test("account cleanup removes its casual seats and closes its hosted rooms without removing unrelated guests", async () => {
    const game = { ...english.games[0], modes: ["choice"], rounds: 2 };
    const revoked = [];
    const service = createRooms(
        { read: () => game },
        () => 100,
        (owner, id) => revoked.push({ owner, id }),
    );
    const host = service.run("account:host", {
        action: "create",
        style: "team",
        key: "english/verbs",
        mode: "choice",
        difficulty: "easy",
    });
    const join = { action: "join", code: host.code };
    const poll = { action: "poll", code: host.code };
    service.run("account:member", join, { invitation: host.invitation });
    service.run("guest:unrelated", join, { invitation: host.invitation });
    await service.removeAccount("member");
    assert.throws(() => service.run("account:member", poll), /unavailable/);
    assert.equal(service.run("account:host", poll).ranking.length, 2);
    assert.equal(service.run("guest:unrelated", poll).seat, 3);
    await service.removeAccount("host");
    assert.throws(() => service.run("guest:unrelated", poll), /unavailable/);
    assert.deepEqual(revoked, [{ owner: "account:host", id: host.invitation }]);
    service.dispose();
});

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
    assert.throws(() => send("overflow", "join"), /capacity/);
    send("host-account", "kick", { value: 2 });
    assert.equal(send("overflow", "join").ranking.length, 8);
    send("host-account", "leave");
    elapse(60001);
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

for (const removal of ["leave", "kick"]) {
    test(`co-op keeps completed hits on ${removal} and can still reach its original goal`, () => {
        const { send, answer, elapse } = setup("team");
        send("guest", "join");
        const first = send("host-account", "start");
        const value = answer(first.board);
        send("guest", "answer", { value, round: 1 });
        assert.equal(
            send("host-account", "answer", { value, round: 1 }).teamHits,
            2,
        );
        if (removal === "leave") send("guest", "leave");
        else send("host-account", "kick", { value: 2 });
        assert.throws(() => send("guest", "poll"), /unavailable/);
        const remaining = send("host-account", "poll");
        assert.equal(remaining.teamHits, 2);
        assert.equal(remaining.ranking.length, removal === "leave" ? 2 : 1);
        if (removal === "leave")
            assert.equal(
                remaining.ranking.find((entry) => entry.seat === 2).away,
                true,
            );
        assert.equal(remaining.goal, 3);
        elapse(3500);
        const second = send("host-account", "poll");
        const reveal = send("host-account", "answer", {
            value: answer(second.board),
            round: 2,
        });
        assert.equal(reveal.teamHits, reveal.goal);
        elapse(3500);
        const result = send("host-account", "poll");
        assert.equal(result.phase, "finished");
        assert.equal(result.teamHits, 3);
    });
}

for (const correct of [true, false]) {
    test(`co-op banks only an accepted correct pending submission on departure: ${correct}`, () => {
        const { send, answer } = setup("team");
        send("guest", "join");
        const first = send("host-account", "start");
        const value = answer(first.board);
        send("guest", "answer", { value: correct ? value : "wrong", round: 1 });
        send("guest", "leave");
        assert.equal(send("guest", "leave"), null);
        assert.throws(() => send("guest", "poll"), /unavailable/);
        const reveal = send("host-account", "answer", { value, round: 1 });
        assert.equal(reveal.teamHits, correct ? 2 : 1);
    });
}

test("co-op keeps anonymous earned hits when an account is deleted", async () => {
    const { send, answer, service, elapse } = setup("team");
    send("account:member", "join");
    const first = send("host-account", "start");
    const value = answer(first.board);
    send("account:member", "answer", { value, round: 1 });
    send("host-account", "answer", { value, round: 1 });
    await service.removeAccount("member");
    assert.throws(() => send("account:member", "poll"), /unavailable/);
    const remaining = send("host-account", "poll");
    assert.equal(remaining.teamHits, 2);
    assert.equal(remaining.ranking.length, 1);
    assert.ok(!JSON.stringify(remaining).includes("account:member"));
    elapse(3500);
    const second = send("host-account", "poll");
    assert.equal(
        send("host-account", "answer", {
            value: answer(second.board),
            round: 2,
        }).teamHits,
        remaining.goal,
    );
});

test("explicit leave reserves the same seat and locked answer, while late polls cannot reclaim it", () => {
    const { send, answer, elapse } = setup("team", 5);
    send("guest", "join");
    send("other", "join");
    const first = send("host-account", "start");
    const value = answer(first.board);
    send("guest", "answer", { value, round: 1 });
    send("guest", "leave");
    assert.throws(() => send("guest", "poll"), /unavailable/);
    const away = send("host-account", "poll").ranking.find(
        (entry) => entry.seat === 2,
    );
    assert.equal(away.connected, false);
    assert.equal(away.away, true);
    elapse(1);
    const resumed = send("guest", "join");
    assert.equal(resumed.seat, 2);
    assert.equal(resumed.submitted, true);
    assert.equal(resumed.board, undefined);
    assert.equal(resumed.ranking.find((entry) => entry.seat === 2).away, false);
    send("host-account", "answer", { value, round: 1 });
    assert.equal(send("other", "answer", { value, round: 1 }).teamHits, 3);
    elapse(3500);
    const second = send("host-account", "poll");
    send("guest", "leave");
    send("host-account", "answer", { value: answer(second.board), round: 2 });
    const reveal = send("other", "answer", {
        value: answer(second.board),
        round: 2,
    });
    assert.equal(reveal.phase, "reveal");
    assert.equal(reveal.teamHits, 5);
});

test("an explicitly departed seat expires at 60 seconds even on repeated leave", () => {
    const { send, answer, elapse } = setup("team", 5);
    send("guest", "join");
    const first = send("host-account", "start");
    const value = answer(first.board);
    send("guest", "answer", { value, round: 1 });
    send("host-account", "answer", { value, round: 1 });
    send("guest", "leave");
    elapse(30000);
    send("host-account", "poll");
    elapse(29999);
    send("guest", "leave");
    assert.equal(send("host-account", "poll").ranking.length, 2);
    elapse(1);
    const remaining = send("host-account", "poll");
    assert.equal(remaining.ranking.length, 1);
    assert.equal(remaining.teamHits, 2);
    assert.throws(() => send("guest", "join"), /unavailable/);
});

test("a reserved lobby seat cannot satisfy minimum until its owner returns", () => {
    const { send } = setup();
    const first = send("guest", "join");
    send("guest", "leave");
    assert.throws(() => send("host-account", "start"), /waiting/);
    assert.equal(send("guest", "join").seat, first.seat);
    assert.equal(send("host-account", "start").phase, "playing");
});

for (const reconnect of [false, true]) {
    test(`co-op counts only present players at start without forfeiting reserved seats (reconnect: ${reconnect})`, () => {
        const { send, answer, elapse } = setup("team");
        send("present", "join");
        const reserved = send("away", "join");
        send("away", "leave");
        const first = send("host-account", "start");
        assert.equal(first.ranking.length, 3);
        assert.equal(
            first.ranking.find((entry) => entry.seat === reserved.seat).away,
            true,
        );
        assert.equal(first.goal, 3);
        if (reconnect) {
            const resumed = send("away", "join");
            assert.equal(resumed.seat, reserved.seat);
            assert.equal(resumed.goal, 3);
            send("away", "answer", { value: answer(first.board), round: 1 });
        }
        send("present", "answer", { value: answer(first.board), round: 1 });
        const reveal = send("host-account", "answer", {
            value: answer(first.board),
            round: 1,
        });
        assert.equal(reveal.teamHits, reconnect ? 3 : 2);
        assert.equal(reveal.goal, 3);
        if (reconnect) send("away", "leave");
        elapse(3500);
        const second = send("host-account", "poll");
        send("present", "answer", { value: answer(second.board), round: 2 });
        const finalReveal = send("host-account", "answer", {
            value: answer(second.board),
            round: 2,
        });
        assert.equal(finalReveal.teamHits, reconnect ? 5 : 4);
        assert.equal(finalReveal.goal, 3);
        elapse(3500);
        const finished = send("host-account", "poll");
        assert.equal(finished.phase, "finished");
        assert.ok(finished.teamHits >= finished.goal);
    });
}

test("co-op retains earned hits when a stale guest seat expires", () => {
    const { send, answer, elapse } = setup("team", 5);
    send("guest", "join");
    const first = send("host-account", "start");
    const value = answer(first.board);
    send("guest", "answer", { value, round: 1 });
    send("host-account", "answer", { value, round: 1 });
    elapse(30000);
    send("host-account", "poll");
    elapse(29999);
    const before = send("host-account", "poll");
    assert.equal(before.teamHits, 2);
    assert.equal(before.ranking.length, 2);
    elapse(1);
    const after = send("host-account", "poll");
    assert.equal(after.teamHits, 2);
    assert.equal(after.ranking.length, 1);
    assert.equal(after.goal, before.goal);
    assert.throws(() => send("guest", "poll"), /unavailable/);
});

test("codes alone cannot admit, old invitations are sealed at capacity and removals survive rotation", () => {
    const { host, service, send, elapse } = setup();
    const join = {
        action: "join",
        code: host.code,
        invitation: host.invitation,
    };
    const grant = { invitation: host.invitation };
    assert.throws(() => service.run("intruder", join), /unavailable/);
    for (let i = 0; i < 7; i++) service.run("participant" + i, join, grant);
    assert.equal(send("host-account", "poll").invitation, null);
    assert.throws(() => send("participant0", "kick", { value: 1 }), /invalid/);
    const fresh = send("host-account", "kick", { value: 2 });
    assert.throws(() => service.run("another", join, grant), /unavailable/);
    assert.throws(
        () =>
            service.run("participant0", join, { invitation: fresh.invitation }),
        /unavailable/,
    );
    elapse(59999);
    assert.equal(send("participant1", "poll").seat, 3);
    elapse(1);
    assert.throws(() => send("participant1", "poll"), /unavailable/);
});

test("Bastion wave pressure and contributor minimum ignore reserved away seats", () => {
    const { send, answer, elapse } = setup("bastion", 5);
    send("host-account", "settings", { value: "standard" });
    for (let index = 1; index <= 23; index++) send("guest" + index, "join");
    for (let index = 2; index <= 23; index++) send("guest" + index, "leave");
    const first = send("host-account", "start");
    assert.equal(first.ranking.length, 24);
    assert.equal(first.fort.required, 1);
    assert.equal(first.fort.enemy, 2);
    send("guest1", "answer", { value: answer(first.board), round: 1 });
    const reveal = send("host-account", "answer", {
        value: answer(first.board),
        round: 1,
    });
    assert.equal(reveal.fort.health, 100);
    assert.equal(reveal.fort.defeated, 1);
    const resumed = send("guest2", "join");
    assert.equal(resumed.seat, 3);
    elapse(2500);
    const next = send("host-account", "poll");
    assert.equal(next.round, 2);
    assert.equal(next.fort.required, 1);
    assert.equal(next.fort.enemy, 3);
});

test("Territory balances present players before assigning reconnectable away seats", (context) => {
    context.mock.method(crypto, "getRandomValues", (samples) => {
        samples.fill(0);
        return samples;
    });
    const { send } = setup("territory", 10);
    const present = new Set([2, 4, 6]);
    for (let index = 1; index <= 23; index++) send("guest" + index, "join");
    for (let index = 1; index <= 23; index++)
        if (!present.has(index)) send("guest" + index, "leave");
    const started = send("host-account", "start");
    assert.equal(started.ranking.length, 24);
    const active = started.ranking.filter((entry) => !entry.away);
    assert.equal(active.filter((entry) => entry.team === 1).length, 2);
    assert.equal(active.filter((entry) => entry.team === 2).length, 2);
    assert.equal(
        started.ranking.filter((entry) => entry.team === 1).length,
        12,
    );
    assert.equal(
        started.ranking.filter((entry) => entry.team === 2).length,
        12,
    );
    const reserved = started.ranking.find((entry) => entry.seat === 2);
    const resumed = send("guest1", "join");
    assert.equal(resumed.seat, reserved.seat);
    assert.equal(resumed.team, reserved.team);
});

test("Bastion players choose a role before the fort exists and retain it through the first wave", () => {
    const { send, answer } = setup("bastion", 5);
    send("guest", "join");
    assert.throws(() => send("guest", "plan", { value: "unknown" }), /invalid/);
    const shield = send("guest", "plan", { value: "shield" });
    assert.equal(shield.phase, "lobby");
    assert.equal(shield.role, "shield");
    assert.equal(
        shield.ranking.find((entry) => entry.seat === shield.seat).role,
        "shield",
    );
    assert.equal(
        send("host-account", "plan", { value: "repair" }).role,
        "repair",
    );
    const state = send("host-account", "start");
    assert.equal(state.role, "repair");
    const guest = send("guest", "poll");
    assert.equal(guest.role, "shield");
    assert.equal(
        send("guest", "plan", { value: "shield", round: 1 }).target,
        "shield",
    );
    send("host-account", "plan", { value: "repair", round: 1 });
    for (const actor of ["host-account", "guest"])
        send(actor, "answer", { value: answer(state.board), round: 1 });
    const reveal = send("guest", "poll");
    assert.equal(
        reveal.ranking.find((entry) => entry.seat === guest.seat).contribution,
        3,
    );
    assert.equal(reveal.ready, 3);
});

test("Territory rejects distant sectors and permits the home and connected frontier", () => {
    const { send } = setup("territory", 10);
    for (const actor of ["guest-a", "guest-b", "guest-c"]) send(actor, "join");
    const state = send("host-account", "start");
    const home = state.map.cells.findIndex((cell) => cell.owner === state.team);
    const opposingHome = state.map.cells.findIndex(
        (cell) => cell.owner && cell.owner !== state.team,
    );
    const frontier = state.map.cells.findIndex(
        (cell) => cell.row === 0 && cell.column === (state.team === 1 ? -1 : 1),
    );
    const distant = state.map.cells.findIndex(
        (cell) => cell.row === 0 && cell.column === 0,
    );
    for (const value of [opposingHome, distant, -1, 0.5])
        assert.throws(
            () => send("host-account", "plan", { round: 1, value }),
            /invalid/,
        );
    assert.equal(
        send("host-account", "plan", { round: 1, value: home }).target,
        home,
    );
    assert.equal(
        send("host-account", "plan", { round: 1, value: frontier }).target,
        frontier,
    );
});

for (const style of ["territory", "bastion"]) {
    test(
        style +
            " fills 24 seats, accepts only one simultaneous answer per player and settles on server time",
        async () => {
            const { host, service, send, answer, elapse } = setup(style, 5);
            const players = [
                "host-account",
                ...Array.from({ length: 23 }, (_, index) => "player" + index),
            ];
            const admission = await Promise.allSettled(
                [...players.slice(1), "overflow"].map(async (actor) =>
                    service.run(
                        actor,
                        { action: "join", code: host.code },
                        { invitation: host.invitation },
                    ),
                ),
            );
            assert.equal(
                admission.filter((entry) => entry.status === "fulfilled")
                    .length,
                23,
            );
            assert.equal(admission.at(-1).reason.message, "capacity");
            let state = send("host-account", "start");
            if (style === "territory") {
                assert.equal(
                    state.ranking.filter((entry) => entry.team === 1).length,
                    12,
                );
                assert.equal(state.map.cells.length, 19);
            }
            for (
                let round = 1;
                round <= (style === "territory" ? 11 : 5);
                round++
            ) {
                assert.equal(state.round, round);
                if (style === "bastion")
                    assert.equal(state.fort.boss, round === 5);
                const value = answer(state.board);
                await Promise.all(
                    players.map(async (actor) => {
                        const current = send(actor, "poll");
                        if (style === "territory" && round <= 10) {
                            const target = current.map.cells.findIndex(
                                (cell) => cell.owner === current.team,
                            );
                            send(actor, "plan", { round, value: target });
                        }
                        send(actor, "answer", {
                            round,
                            value:
                                round === 11 && current.team === 2
                                    ? "wrong"
                                    : value,
                        });
                        send(actor, "answer", { round, value: "wrong" });
                    }),
                );
                const reveal = send("host-account", "poll");
                assert.equal(reveal.phase, "reveal");
                assert.equal(reveal.remainingMs, 1500);
                assert.equal(reveal.ranking[0].hits, round);
                elapse(1500);
                state = send("host-account", "poll");
            }
            assert.equal(state.phase, "finished");
            if (style === "territory") assert.equal(state.map.winner, 1);
            else
                assert.ok(
                    state.ranking.every((entry) => entry.contribution > 0),
                );
        },
    );
}
