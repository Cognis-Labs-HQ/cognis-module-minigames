import assert from "node:assert/strict";
import test from "node:test";
import { createSessions } from "../progression/sessions.js";
import { createRewards, progress } from "../progression/rewards.js";
import { createQueues, balance } from "../progression/queues.js";
import { ratingStore, season, elo } from "../progression/ratings.js";
import { finishMatch, settleMatch } from "../progression/matches.js";
import { createRooms, RoomError } from "../rooms/index.js";
import { registerProgression } from "../progression/index.js";
import { createFlowRuntime } from "./flow-runtime-fake.js";
import { registerProgressionRoutes } from "../routes/progression/index.js";
import { registerRoomRoutes } from "../routes/rooms/index.js";
import { validatePack } from "../catalog/validate.js";
import builtins from "../../data/games/builtin.json" with { type: "json" };

const pack = validatePack({ id: "minigames", games: builtins.games });
const catalog = {
    read: (key) => pack.games.find((game) => "minigames/" + game.id === key),
};
const start = {
    action: "launch",
    key: "minigames/roman",
    mode: "choice",
    difficulty: "expert",
    rounds: 2,
};
const answers = new Map(catalog.read(start.key).pairs);

test("solo sessions reject a foreign seat and ignore replayed answers and client scores", async () => {
    let submissions = 0;
    const receipts = new Map();
    const definitions = [];
    const rewards = createRewards({
        getCapability: (key) =>
            ({
                "engagement:achievements": {
                    register: (definition) => definitions.push(definition),
                },
                "engagement:ledger": {
                    history: async () => [...receipts.values()],
                    redeemBooster: () => assert.fail("unearned booster"),
                },
                "engagement:recordActivity": async (activity) => {
                    submissions++;
                    assert.equal(activity.events.length, 2);
                    assert.ok(activity.events.every((entry) => entry.correct));
                    assert.equal(activity.difficulty, 1.5);
                    assert.equal(activity.scopes.reward, "");
                    if (!receipts.has(activity.activityId))
                        receipts.set(activity.activityId, {
                            activity,
                            score: { xp: 125, appliedModifiers: [] },
                            awards: definitions.filter((entry) =>
                                entry.evaluate(activity),
                            ),
                        });
                    return receipts.get(activity.activityId);
                },
            })[key],
    });
    const sessions = createSessions(catalog, rewards);
    const play = (command) => sessions.play("alice", command);
    let turn = await play({ ...start, booster: "forged" });
    await assert.rejects(
        sessions.play("bob", { action: "next", session: turn.session }),
        /unavailable/,
    );
    for (let i = 0; i < 2; i++) {
        const command = {
            session: turn.session,
            action: "answer",
            value: answers.get(turn.state.board.prompt),
            score: 9000,
        };
        turn = await play(command);
        assert.equal((await play(command)).state.score, i + 1);
        const next = { action: "next", session: turn.session };
        [turn] = await Promise.all([play(next), play(next)]);
    }
    assert.equal(receipts.size, 1);
    assert.equal(submissions, 1);
    assert.equal(turn.state.rewards.level, 2);
    assert.deepEqual(
        turn.state.rewards.awards.map((entry) => entry.id),
        ["first", "perfect", "hard"],
    );
    sessions.dispose();
    await assert.rejects(
        play({ session: turn.session, action: "next" }),
        /unavailable/,
    );
});

test("solo state recovery returns current revision without replaying an action", async () => {
    const sessions = createSessions(catalog, { settle: assert.fail });
    const launched = await sessions.play("alice", start);
    const answered = await sessions.play("alice", {
        action: "answer",
        value: answers.get(launched.state.board.prompt),
        session: launched.session,
    });
    const recovery = { action: "state", session: launched.session };
    await assert.rejects(sessions.play("bob", recovery), /unavailable/);
    for (let i = 0; i < 2; i++) {
        const recovered = await sessions.play("alice", recovery);
        assert.deepEqual(recovered.session, answered.session);
        assert.deepEqual(recovered.state, answered.state);
    }
    const next = await sessions.play("alice", {
        action: "next",
        session: answered.session,
    });
    assert.equal(next.state.completed, 1);
    assert.equal(next.state.feedback, null);
    sessions.dispose();
});

test("deprovisioning abandons the current solo session without blocking a later fresh session", async () => {
    const sessions = createSessions(catalog, { settle: assert.fail });
    const previous = await sessions.play("alice", start);
    await sessions.removeAccount("alice");
    await assert.rejects(
        sessions.play("alice", { action: "next", session: previous.session }),
        /unavailable/,
    );
    const fresh = await sessions.play("alice", start);
    assert.notEqual(fresh.session.id, previous.session.id);
    sessions.dispose();
});

test("UTC daily and Monday objectives reset, consumed milestone rewards stay spent", () => {
    const before = Date.parse("2026-12-20T23:59:59Z");
    const history = Array.from({ length: 5 }, () => ({
        activity: {
            completedAt: new Date(before).toISOString(),
            events: [{ correct: true }],
            scopes: {
                key: "roman",
                level: "expert",
                streak: "5",
                style: "race",
            },
        },
        score: { xp: 60, appliedModifiers: [] },
        awards: [],
    }));
    const sunday = progress(history, before);
    assert.equal(sunday.level, 3);
    assert.equal(sunday.required, 300);
    assert.equal(sunday.challenges.filter((entry) => entry.weekly).length, 5);
    assert.equal(sunday.challenges.filter((entry) => !entry.weekly).length, 3);
    assert.ok(sunday.boosters.some((entry) => entry.id === "milestone-5"));
    history[4].score.appliedModifiers = [
        { id: "module:minigames:milestone-5" },
    ];
    const monday = progress(history, before + 1000);
    assert.ok(
        monday.challenges.every(
            (entry) =>
                !entry.count &&
                !sunday.challenges.some((previous) => previous.id === entry.id),
        ),
    );
    assert.equal(monday.boosters.length, 0);
});

function ratingDatabase() {
    const records = new Map();
    const database = {
        async ensureTable(definition) {
            assert.equal(definition.name, "minigames_ranked_results");
        },
        transaction: (callback) => callback(database),
        async executeCommand(command) {
            if (command.option === "INSERT") {
                const row = command.values;
                const key = [row.account_id, row.competition, row.season].join(
                    "/",
                );
                records.set(key, {
                    ...row,
                    ...records.get(key),
                    ...command.conflict.update,
                });
                return { rowCount: 1 };
            }
            if (command.option === "DELETE") {
                for (const [key, row] of records)
                    if (
                        command.where.every(
                            ({ column, value }) => row[column] === value,
                        )
                    )
                        records.delete(key);
                return {};
            }
            return {
                rows: [...records.values()].filter((row) =>
                    command.where.every(
                        ({ column, value }) => row[column] === value,
                    ),
                ),
            };
        },
    };
    return { records, database };
}

function rankedFixture() {
    let now = Date.parse("2026-12-21T12:00:00Z");
    const clock = () => now;
    const { records, database } = ratingDatabase();
    const store = ratingStore({
        getCapability: (key) =>
            key === "db:executor"
                ? database
                : key === "engagement:leaderboards"
                  ? () => assert.fail("no public query")
                  : undefined,
    });
    const rooms = createRooms(
        catalog,
        clock,
        undefined,
        (room) => settleMatch(room, null, queues),
        assert.fail,
    );
    const queues = createQueues(store, rooms, clock);
    const command = (actor, action, format = "duel") =>
        queues.command(actor, { action, format });
    return {
        command,
        rooms,
        records,
        store,
        elapse: (amount) => {
            now += amount;
        },
    };
}

test("concurrent queues are independent, readiness creates hostless matches, abandonment settles once", async () => {
    const { command, rooms, records, store } = rankedFixture();
    await command("later", "enqueue");
    assert.deepEqual(await command("later", "cancel"), {});
    const players = Array.from({ length: 10 }, (_, index) => "account" + index);
    await Promise.all(
        players.map((actor, index) =>
            command(actor, "enqueue", index < 2 ? "duel" : "territory"),
        ),
    );
    for (const actor of players)
        assert.ok((await command(actor, "queue")).confirm);
    await Promise.all(players.map((actor) => command(actor, "ready")));
    const { code } = await command(players[0], "queue");
    assert.notEqual(code, (await command(players[2], "queue")).code);
    const play = (index, action) =>
        rooms.run("account:" + players[index], { action, code });
    assert.equal(play(0, "poll").host, false);
    assert.throws(() => play(0, "kick"), /invalid/);
    play(0, "leave");
    assert.equal(play(1, "poll").phase, "finished");
    await Promise.all([
        rooms.completion("account:" + players[1], code),
        rooms.completion("account:" + players[1], code),
    ]);
    assert.equal(records.size, 2);
    assert.equal(await store.rating(players[0], "duel", "2026-12"), 984);
    assert.equal(await store.rating(players[1], "duel", "2026-12"), 1016);
    assert.equal(await store.rating(players[1], "territory", "2026-12"), 1000);
    assert.equal(await store.rating(players[1], "duel", "2027-01"), 1000);
    assert.equal(season(Date.parse("2027-01-01T00:00:00Z")), "2027-01");
    assert.equal(elo(1000, 1000, 0.5), 1000);
    const teams = balance(
        [900, 1000, 950, 1050, 1100, 1200, 1150, 1250].map((rating) => ({
            rating,
        })),
    );
    assert.equal(teams.filter((entry) => entry.team === 1).length, 4);
    assert.equal(
        teams.reduce(
            (sum, entry) =>
                sum + (entry.team === 1 ? entry.rating : -entry.rating),
            0,
        ),
        0,
    );
});

function deprovisionFixture() {
    const { records, database } = ratingDatabase();
    const runtime = createFlowRuntime();
    runtime.registerFlow({
        id: "deprovision-user",
        stages: ["cleanup-dependencies"],
    });
    const ctx = {
        ...runtime,
        router: { post() {} },
        log() {},
        getCapability(key) {
            return {
                "db:executor": database,
                "engagement:leaderboards": () =>
                    assert.fail("unexpected scoreboard"),
                "system:contracts": {
                    resolve(id, version) {
                        assert.equal(id, "auth:deprovisionOutcome");
                        assert.equal(version, 1);
                        return { deletedAccount: (input) => input.username };
                    },
                },
            }[key];
        },
    };
    let now = Date.now();
    let progression;
    const rooms = createRooms(
        catalog,
        () => now,
        undefined,
        (room) => settleMatch(room, null, progression.queues),
        assert.fail,
    );
    progression = registerProgression(
        ctx,
        () => {},
        catalog,
        { dashboard: async () => ({}) },
        rooms,
    );
    const command = (actor, action, extra = {}) =>
        runtime.flow
            .run("minigames:progression", {
                actor,
                command: { action, format: "duel", ...extra },
            })
            .then(({ data }) => data.result);
    return {
        records,
        database,
        runtime,
        progression,
        rooms,
        command,
        elapse: (amount) => {
            now += amount;
        },
    };
}

test("account deletion cannot recreate ratings when an active ranked match settles", async () => {
    const { records, runtime, progression, rooms, command, elapse } =
        deprovisionFixture();
    await command("alice", "visibility", { visible: true });
    for (const actor of ["alice", "bob"]) await command(actor, "enqueue");
    for (const actor of ["alice", "bob"]) await command(actor, "ready");
    const { code } = await command("bob", "queue");
    await runtime.flow.run("deprovision-user", { username: "alice" });
    assert.ok([...records.values()].every((row) => row.account_id !== "alice"));
    const result = rooms.run("account:bob", { action: "poll", code });
    assert.equal(result.phase, "finished");
    assert.equal(result.ranking.length, 1);
    assert.throws(
        () => rooms.run("account:alice", { action: "poll", code }),
        /unavailable/,
    );
    elapse(1000);
    await rooms.completion("account:bob", code);
    assert.deepEqual(
        [...records.values()].map(({ account_id, rating }) => [
            account_id,
            rating,
        ]),
        [["bob", 1016]],
    );
    assert.deepEqual(await command("bob", "queue"), {});
    progression.dispose();
    rooms.dispose();
});

test("account cleanup waits for an already in-flight ranked settlement before clearing records", async () => {
    const { database, records, runtime, progression, rooms, command } =
        deprovisionFixture();
    const execute = database.executeCommand;
    let releaseWrite;
    let signalWrite;
    const writing = new Promise((resolve) => (signalWrite = resolve));
    database.executeCommand = async (request) => {
        if (
            request.option === "INSERT" &&
            request.values.account_id === "alice" &&
            request.values.competition === "duel"
        ) {
            signalWrite();
            await new Promise((resolve) => (releaseWrite = resolve));
        }
        return execute(request);
    };
    for (const actor of ["alice", "bob"]) await command(actor, "enqueue");
    for (const actor of ["alice", "bob"]) await command(actor, "ready");
    const { code } = await command("bob", "queue");
    rooms.run("account:alice", { action: "leave", code });
    rooms.run("account:bob", { action: "poll", code });
    const completion = rooms.completion("account:bob", code);
    await writing;
    let cleaned = false;
    const cleanup = runtime.flow
        .run("deprovision-user", { username: "alice" })
        .then(() => {
            cleaned = true;
        });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(cleaned, false);
    releaseWrite();
    await Promise.all([completion, cleanup]);
    assert.deepEqual(
        [...records.values()].map(({ account_id, rating }) => [
            account_id,
            rating,
        ]),
        [["bob", 1016]],
    );
    progression.dispose();
    rooms.dispose();
});

test("account cleanup waits for an in-flight privacy preference write", async () => {
    const { database, records, runtime, progression, rooms, command } =
        deprovisionFixture();
    const execute = database.executeCommand;
    let releaseWrite;
    let signalWrite;
    const writing = new Promise((resolve) => (signalWrite = resolve));
    database.executeCommand = async (request) => {
        if (
            request.option === "INSERT" &&
            request.values.competition === "privacy"
        ) {
            signalWrite();
            await new Promise((resolve) => (releaseWrite = resolve));
        }
        return execute(request);
    };
    const preference = command("alice", "visibility", { visible: true });
    await writing;
    let cleaned = false;
    const cleanup = runtime.flow
        .run("deprovision-user", { username: "alice" })
        .then(() => {
            cleaned = true;
        });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(cleaned, false);
    releaseWrite();
    await Promise.all([preference, cleanup]);
    assert.equal(records.size, 0);
    progression.dispose();
    rooms.dispose();
});

test("cancelling during a slow rating lookup prevents an abandoned queue entry and permits a fresh attempt", async () => {
    const lookups = [];
    const queues = createQueues(
        { rating: () => new Promise((resolve) => lookups.push(resolve)) },
        { ranked: assert.fail },
    );
    const oldRequest = queues.command("alice", {
        action: "enqueue",
        format: "duel",
    });
    assert.equal(lookups.length, 1);
    assert.deepEqual(await queues.command("alice", { action: "cancel" }), {});
    const freshRequest = queues.command("alice", {
        action: "enqueue",
        format: "territory",
    });
    assert.equal(lookups.length, 2);
    lookups[1](1200);
    assert.equal((await freshRequest).format, "territory");
    lookups[0](1000);
    await assert.rejects(oldRequest, /unavailable/);
    const status = await queues.command("alice", { action: "queue" });
    assert.equal(status.format, "territory");
    assert.equal(status.rating, 1200);
    queues.dispose();
});

test("rating lookup crossing a UTC season boundary cannot create a stale queue", async () => {
    let now = Date.parse("2026-12-31T23:59:59Z");
    let finishRating;
    const queues = createQueues(
        { rating: () => new Promise((resolve) => (finishRating = resolve)) },
        { ranked: assert.fail },
        () => now,
    );
    const pending = queues.command("alice", {
        action: "enqueue",
        format: "duel",
    });
    now += 2000;
    finishRating(1100);
    await assert.rejects(pending, /waiting/);
    assert.deepEqual(await queues.command("alice", { action: "queue" }), {});
    queues.dispose();
});

test("a deleted account cannot reenter the queue through a pending rating lookup", async () => {
    let completeRating;
    const queues = createQueues(
        {
            rating: () => new Promise((resolve) => (completeRating = resolve)),
        },
        { ranked: assert.fail },
    );
    const pending = queues.command("deleted", {
        action: "enqueue",
        format: "duel",
    });
    queues.removeAccount("deleted");
    completeRating(1000);
    await assert.rejects(pending, /unavailable/);
    assert.deepEqual(await queues.command("deleted", { action: "queue" }), {});
    queues.dispose();
});

test("room and progression requests recheck account access after reading a delayed body", async () => {
    const handlers = new Map();
    const router = { post: (path, handler) => handlers.set(path, handler) };
    let revoked;
    const requireAuth = (request, response) => {
        if (!revoked) return { accountId: "alice" };
        response.writeHead(401);
        response.end("{}");
        return null;
    };
    registerProgressionRoutes(
        { router, log: assert.fail },
        requireAuth,
        assert.fail,
    );
    registerRoomRoutes(router, {
        requireAuth,
        run: assert.fail,
        participant: assert.fail,
        log: assert.fail,
    });
    for (const name of ["progression", "rooms"]) {
        revoked = false;
        const request = {
            headers: { "content-type": "application/json" },
            async *[Symbol.asyncIterator]() {
                revoked = true;
                yield JSON.stringify({ action: "poll" });
            },
        };
        const response = {
            writeHead(status) {
                this.status = status;
            },
            end() {
                this.writableEnded = true;
            },
        };
        await handlers.get("/api/v1/modules/minigames/" + name)(
            request,
            response,
        );
        assert.equal(response.status, 401);
    }
});

test("rankings require explicit account consent across formats and seasons", async () => {
    const { store } = rankedFixture();
    await store.visibility("alice", true);
    assert.equal((await store.standings("alice")).visible, true);
    await store.visibility("alice", false);
    for (const [format, month] of [
        ["duel", "2026-12"],
        ["territory", "2027-01"],
    ]) {
        await store.settle({
            format,
            month,
            id: format,
            completedAt: month + "-01T00:00:00Z",
            winner: 1,
            players: [
                { actor: "alice", rating: 1000, team: 1 },
                { actor: "bob", rating: 1000, team: 2 },
            ],
        });
    }
    assert.deepEqual(await store.standings("bob"), {
        visible: false,
        boards: [],
    });
    assert.equal(await store.rating("alice", "territory", "2027-01"), 1016);
});
test("a failed ranked room allocation leaves the final ready action retryable", async () => {
    let attempts = 0;
    const queues = createQueues(
        { rating: async () => 1000 },
        {
            ranked() {
                attempts++;
                if (attempts === 1) throw new RoomError("capacity");
                return "1234ABCD";
            },
        },
        () => Date.parse("2026-12-21T12:00:00Z"),
    );
    const command = (actor, action) =>
        queues.command(actor, { action, format: "duel" });

    await command("alice", "enqueue");
    await command("bob", "enqueue");
    assert.equal((await command("alice", "ready")).ready, true);
    await assert.rejects(command("bob", "ready"), /capacity/);
    const status = await command("bob", "queue");
    assert.equal(status.confirm, true);
    assert.equal(status.ready, false);
    assert.equal((await command("alice", "queue")).ready, true);
    assert.deepEqual(await command("bob", "ready"), { code: "1234ABCD" });
    assert.deepEqual(await command("alice", "queue"), { code: "1234ABCD" });
    assert.equal(attempts, 2);
});

test("ranked matches rotate through locale-neutral owned decks with the same round count", async () => {
    const titles = new Set();
    for (let day = 0; day < 9; day++) {
        const { command, rooms, elapse } = rankedFixture();
        elapse(day * 86400000);
        await command("alice", "enqueue");
        await command("bob", "enqueue");
        await command("alice", "ready");
        const { code } = await command("bob", "ready");
        const alice = rooms.run("account:alice", { action: "poll", code });
        const bob = rooms.run("account:bob", { action: "poll", code });
        assert.deepEqual(alice.board, bob.board);
        assert.equal(alice.mode, "choice");
        assert.equal(alice.total, 10);
        assert.equal(alice.difficulty, "standard");
        titles.add(alice.title.en);
    }
    assert.deepEqual(
        titles,
        new Set([
            "Roman Numerals",
            "Perfect Squares",
            "Powers of Two",
            "Binary Numbers",
            "Metric Length Conversions",
            "Chemical Symbols & Atomic Numbers",
            "Hexadecimal Numbers",
            "Metric Volume Conversions",
            "Boolean Truth Tables (AB Order)",
        ]),
    );
});

test("missing readiness releases the whole group after thirty seconds", async () => {
    const { command, elapse } = rankedFixture();
    await command("alice", "enqueue");
    await command("bob", "enqueue");
    elapse(30000);
    assert.deepEqual(await command("alice", "queue"), {});
    assert.deepEqual(await command("bob", "queue"), {});
});

import english from "../../data/games/english.json" with { type: "json" };
import japanese from "../../data/games/japanese.json" with { type: "json" };
import { modes } from "../../ui/games/modes.js";
import { formats } from "../rooms/formats.js";

for (const [id, source] of Object.entries({ english, japanese })) {
    for (const game of validatePack({ id, games: source.games }).games) {
        for (const mode of game.modes) {
            test(
                id +
                    " " +
                    game.id +
                    " supports " +
                    mode +
                    " in every eligible format",
                async () => {
                    const key = id + "/" + game.id;
                    const library = { read: () => game };
                    const sessions = createSessions(library, null);
                    const solo = await sessions.play("host", {
                        ...start,
                        key,
                        mode,
                    });
                    assert.ok(solo.state.board);
                    if (modes[mode].soloOnly) return;
                    for (const [style, rules] of Object.entries(formats)) {
                        const rooms = createRooms(library);
                        const { code, invitation } = rooms.run("host", {
                            action: "create",
                            style,
                            mode,
                            key,
                            difficulty: "standard",
                        });
                        const players = ["host"];
                        for (let index = 1; index < rules.capacity; index++) {
                            const actor = "guest" + index;
                            rooms.run(
                                actor,
                                { action: "join", code },
                                { invitation },
                            );
                            players.push(actor);
                        }
                        const { board } = rooms.run("host", {
                            action: "start",
                            code,
                        });
                        const solution = new Map(game.pairs).get(board.prompt);
                        const value =
                            modes[mode].solution?.(board, solution) ?? solution;
                        const results = await Promise.all(
                            players.map(async (actor) =>
                                rooms.run(actor, {
                                    action: "answer",
                                    code,
                                    value,
                                    round: 1,
                                }),
                            ),
                        );
                        const last = results.at(-1);
                        assert.equal(last.phase, "reveal");
                        assert.equal(last.feedback.correct, true);
                        assert.equal(last.ranking.length, rules.capacity);
                        rooms.dispose();
                    }
                },
            );
        }
    }
}

for (const ranked of [false, true]) {
    test(`completed ${ranked ? "ranked" : "casual"} room retains an earned reward when a second client leaves during settlement`, async () => {
        let now = Date.parse("2026-12-28T00:00:00Z");
        let release;
        let begin;
        const blocked = new Promise((resolve) => (release = resolve));
        const started = new Promise((resolve) => (begin = resolve));
        const paid = [];
        const rewards = {
            async settle(result) {
                if (!ranked && result.actor === "alice") {
                    begin();
                    await blocked;
                }
                paid.push(result.actor);
                return { xp: 25 };
            },
        };
        const queues = {
            async settle() {
                begin();
                await blocked;
            },
        };
        const rooms = createRooms(
            catalog,
            () => now,
            undefined,
            (room) => settleMatch(room, rewards, queues),
            assert.fail,
        );
        const actors = ["alice", "bob"].map((name) => "account:" + name);
        let code;
        if (ranked) {
            code = rooms.ranked(
                {
                    id: "settlement-race",
                    format: "duel",
                    month: "2026-12",
                    players: [
                        { actor: "alice", rating: 1000, team: 1 },
                        { actor: "bob", rating: 1000, team: 2 },
                    ],
                },
                start.key,
            );
        } else {
            const host = rooms.run(actors[0], {
                action: "create",
                key: start.key,
                mode: "choice",
                style: "race",
                difficulty: "expert",
                rounds: 2,
            });
            code = host.code;
            rooms.run(
                actors[1],
                { action: "join", code },
                { invitation: host.invitation },
            );
            rooms.run(actors[0], { action: "start", code });
        }
        const play = (actor, action, extra = {}) =>
            rooms.run(actor, { action, code, ...extra });
        for (let round = 1; round <= (ranked ? 1 : 2); round++) {
            const board = play(actors[0], "poll").board;
            for (const actor of actors)
                play(actor, "answer", {
                    round,
                    value: answers.get(board.prompt),
                });
            now += 4500;
            play(actors[1], "poll");
        }
        if (ranked) play(actors[0], "leave");
        assert.equal(play(actors[1], "poll").phase, "finished");
        const completion = rooms.completion(actors[1], code);
        await started;
        assert.equal(play(actors[1], "leave"), null);
        release();
        const receipt = await completion;
        assert.ok(
            paid.includes("bob"),
            "finished participant's earned reward survives late leave",
        );
        assert.deepEqual(receipt, { xp: 25 });
        if (ranked) assert.equal(play(actors[1], "poll").forfeited, false);
        rooms.dispose();
    });
}

test("when both Territory teams time out, active players draw and only abandoning players lose rating", async () => {
    const { command, rooms, elapse, store } = rankedFixture();
    const players = Array.from({ length: 8 }, (_, index) => "player" + index);
    for (const actor of players) await command(actor, "enqueue", "territory");
    for (const actor of players) await command(actor, "ready", "territory");
    const { code } = await command(players[0], "queue", "territory");
    const play = (actor, action, extra = {}) =>
        rooms.run("account:" + actor, { action, code, ...extra });
    const teams = players.map((actor) => ({
        actor,
        team: play(actor, "poll").team,
    }));
    const leavers = [
        teams.find((entry) => entry.team === 1).actor,
        teams.find((entry) => entry.team === 2).actor,
    ];
    const remaining = players.filter((actor) => !leavers.includes(actor));
    const leader = remaining[0];
    const snapshot = play(leader, "poll");
    const game = pack.games.find((game) => game.title.en === snapshot.title.en);
    const correct = new Map(game.pairs).get(snapshot.board.prompt);
    assert.ok(correct);
    for (const actor of players)
        play(actor, "answer", {
            round: 1,
            value: actor === leader ? correct : "not a valid answer",
        });
    elapse(59999);
    for (const actor of remaining) play(actor, "poll");
    elapse(1);
    for (const actor of remaining) {
        const result = play(actor, "poll");
        assert.equal(result.phase, "finished");
        assert.equal(
            result.winner,
            0,
            "simultaneous opposing forfeits cannot award a win from partial individual points",
        );
    }
    await rooms.completion("account:" + leader, code);
    for (const actor of remaining) {
        assert.equal(await store.rating(actor, "territory", "2026-12"), 1000);
        assert.equal(play(actor, "poll").forfeited, false);
    }
    for (const actor of leavers) {
        assert.equal(await store.rating(actor, "territory", "2026-12"), 984);
        assert.equal(play(actor, "poll").forfeited, true);
    }
    rooms.dispose();
});

test("a casual participant leaving after the final reveal deadline still earns their completed reward", async () => {
    let now = 100;
    const paid = [];
    const rooms = createRooms(
        catalog,
        () => now,
        undefined,
        (room) =>
            settleMatch(
                room,
                {
                    async settle(result) {
                        paid.push(result.actor);
                        return { xp: 25 };
                    },
                },
                null,
            ),
        assert.fail,
    );
    const host = rooms.run("account:alice", {
        action: "create",
        key: start.key,
        mode: "choice",
        style: "race",
        difficulty: "expert",
        rounds: 2,
    });
    const play = (actor, action, extra = {}, grant) =>
        rooms.run(
            "account:" + actor,
            { action, code: host.code, ...extra },
            grant,
        );
    play("bob", "join", {}, { invitation: host.invitation });
    play("alice", "start");
    for (let round = 1; round <= 2; round++) {
        const board = play("alice", "poll").board;
        for (const actor of ["alice", "bob"])
            play(actor, "answer", { round, value: answers.get(board.prompt) });
        now += 4500;
        if (round === 1) play("alice", "poll");
    }
    assert.equal(play("bob", "leave"), null);
    assert.equal(play("alice", "poll").phase, "finished");
    assert.deepEqual(await rooms.completion("account:bob", host.code), {
        xp: 25,
    });
    assert.deepEqual(paid, ["alice", "bob"]);
    rooms.dispose();
});

test("a Territory match ending without a map winner does not substitute an individual score", () => {
    const players = [
        { actor: "alice", team: 1 },
        { actor: "bob", team: 2 },
    ];
    const room = {
        ranked: { format: "territory", players },
        members: new Map([
            ["account:alice", { team: 1, points: 300, hits: 2 }],
            ["account:bob", { team: 2, points: 150, hits: 1 }],
        ]),
        map: { victory: [3, 3] },
    };
    finishMatch(room, 100);
    assert.equal(room.ranked.winner, 0);
    assert.ok([...room.members.values()].every((player) => !player.won));
});
