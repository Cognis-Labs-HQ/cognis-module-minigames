import { randomBytes } from "node:crypto";
import { modes } from "../../ui/games/modes.js";
import {
    difficulties,
    shuffle,
    duration,
    makeRound,
    accepts,
    award,
} from "../../ui/reuse/rounds.js";

export class RoomError extends Error {}

function requireState(condition, code = "invalid") {
    if (!condition) throw new RoomError(code);
}

function member(seat) {
    return { seat, points: 0, hits: 0, submitted: false, correct: false };
}

function beginRound(room, now) {
    room.phase = "playing";
    room.round++;
    room.boosted = false;
    room.deadline = now + room.durationMs;
    room.challenge = makeRound(
        room.game,
        modes[room.mode],
        room.cards,
        room.difficulty,
    );
    for (const player of room.members.values()) {
        player.submitted = false;
        player.correct = false;
        player.earned = 0;
    }
}

function advance(room, now) {
    if (
        room.phase === "playing" &&
        (now >= room.deadline ||
            [...room.members.values()].every((player) => player.submitted))
    ) {
        for (const player of room.members.values()) {
            player.points += player.earned;
            if (player.correct) player.hits++;
        }
        room.phase = "reveal";
        room.deadline = now + difficulties[room.difficulty].feedbackMs;
    } else if (room.phase === "reveal" && now >= room.deadline) {
        room.cards.shift();
        if (room.cards.length) beginRound(room, now);
        else room.phase = "finished";
    }
}

function snapshot(room, actor, now) {
    const player = room.members.get(actor);
    const ranking = [...room.members.values()]
        .map(({ seat, points, hits }) => ({ seat, points, hits }))
        .sort(
            (left, right) =>
                right.points - left.points || left.seat - right.seat,
        );
    const {
        code,
        mode,
        style,
        difficulty,
        phase,
        round,
        durationMs,
        game,
        challenge,
    } = room;
    const result = {
        code,
        mode,
        style,
        difficulty,
        phase,
        round,
        durationMs,
        title: game.title,
        total: game.rounds,
        remainingMs: Math.max(0, room.deadline - now),
        seat: player.seat,
        host: actor === room.host,
        ranking,
        submitted: player.submitted,
        boosted: room.boosted,
        teamHits: ranking.reduce((sum, entry) => sum + entry.hits, 0),
        goal: Math.ceil(game.rounds * room.initialSize * 0.7),
    };
    if (phase === "playing" && !player.submitted)
        result.board = challenge.board;
    if (phase === "reveal")
        result.feedback = {
            prompt: challenge.board.prompt,
            answer: challenge.explanation,
            correct: player.correct,
            expired: !player.submitted,
            customScene: Boolean(game.scene),
        };
    return result;
}

export function createRooms(catalog, clock = Date.now) {
    const rooms = new Map();
    const attempts = new Map();
    let closed = false;

    function sweep(now) {
        for (const [code, room] of rooms) {
            if (
                now - room.lastSeen > 10 * 60_000 ||
                now - room.created > 2 * 60 * 60_000
            )
                rooms.delete(code);
        }
        for (const [actor, limit] of attempts)
            if (now >= limit.reset) attempts.delete(actor);
    }

    function create(actor, input, now) {
        const { mode, difficulty, style, key } = input;
        requireState(
            typeof key === "string" &&
                /^[a-z0-9-]{1,64}\/[a-z0-9-]{1,64}$/.test(key),
        );
        requireState(
            ["team", "race"].includes(style) &&
                typeof difficulty === "string" &&
                Object.hasOwn(difficulties, difficulty),
        );
        requireState(
            typeof mode === "string" &&
                Object.hasOwn(modes, mode) &&
                !modes[mode].soloOnly,
        );
        requireState(rooms.size < 200, "capacity");
        const game = catalog.read(key);
        requireState(game?.modes.includes(mode), "unavailable");
        if (input.rounds !== undefined) {
            requireState(
                Number.isInteger(input.rounds) &&
                    input.rounds >= 2 &&
                    input.rounds <= game.rounds,
            );
        }
        for (const room of rooms.values()) {
            if (room.host === actor) rooms.delete(room.code);
        }
        let code;
        do code = randomBytes(4).toString("hex").toUpperCase();
        while (rooms.has(code));
        const room = {
            code,
            game: { ...game, rounds: input.rounds ?? game.rounds },
            mode,
            style,
            difficulty,
            host: actor,
            members: new Map([[actor, member(1)]]),
            nextSeat: 2,
            created: now,
            lastSeen: now,
            phase: "lobby",
            round: 0,
            deadline: 0,
            initialSize: 0,
            durationMs: duration(modes[mode], difficulty, true),
        };
        rooms.set(code, room);
        return snapshot(room, actor, now);
    }

    function run(actor, input) {
        requireState(
            !closed &&
                typeof actor === "string" &&
                actor.length &&
                input &&
                typeof input === "object",
        );
        const now = clock();
        sweep(now);
        if (input.action === "create") return create(actor, input, now);
        const { code, action } = input;
        requireState(typeof code === "string" && /^[A-F0-9]{8}$/.test(code));
        if (action === "join") {
            const limit = attempts.get(actor) ?? {
                count: 0,
                reset: now + 60_000,
            };
            requireState(
                ++limit.count <= 20 &&
                    (attempts.has(actor) || attempts.size < 5000),
                "capacity",
            );
            attempts.set(actor, limit);
        }
        const room = rooms.get(code);
        requireState(room, "unavailable");
        if (action === "join" && !room.members.has(actor)) {
            requireState(room.phase === "lobby", "unavailable");
            requireState(room.members.size < 8, "capacity");
            room.members.set(actor, member(room.nextSeat++));
        }
        const player = room.members.get(actor);
        requireState(player, "unavailable");
        if (action === "leave") {
            if (actor === room.host) rooms.delete(code);
            else if (room.phase === "lobby") room.members.delete(actor);
            // Seats are reserved once play begins so reconnects keep the same score.
            return null;
        }
        room.lastSeen = now;
        advance(room, now);
        if (action === "start") {
            requireState(
                actor === room.host &&
                    room.phase === "lobby" &&
                    room.members.size >= 2,
                "waiting",
            );
            room.initialSize = room.members.size;
            room.cards = shuffle(room.game.pairs).slice(0, room.game.rounds);
            beginRound(room, now);
        } else if (action === "boost") {
            requireState(
                room.style === "team" &&
                    room.phase === "playing" &&
                    room.round === input.round &&
                    player.submitted &&
                    !room.boosted,
                "invalid",
            );
            room.boosted = true;
            room.deadline += 5000;
        } else if (action === "answer") {
            requireState(
                Number.isInteger(input.round) &&
                    typeof input.value === "string" &&
                    input.value.trim() &&
                    input.value.length <= 200,
            );
            if (
                room.phase === "playing" &&
                room.round === input.round &&
                !player.submitted
            ) {
                player.submitted = true;
                player.correct = accepts(room.challenge.answer, input.value);
                player.earned = award(
                    player.correct,
                    room.deadline - now,
                    room.durationMs,
                );
                advance(room, now);
            }
        } else requireState(["join", "poll"].includes(action));
        return snapshot(room, actor, now);
    }

    return {
        run,
        dispose() {
            closed = true;
            rooms.clear();
            attempts.clear();
        },
    };
}
