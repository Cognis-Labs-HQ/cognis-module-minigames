import {
    formats,
    prepareFormat,
    prepareWave,
    chooseAction,
    resolveFormat,
} from "./formats.js";
import { randomUUID, randomBytes } from "node:crypto";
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

function member(seat, seen, credential) {
    return {
        seat,
        seen,
        away: false,
        credential,
        points: 0,
        hits: 0,
        submitted: false,
        correct: false,
    };
}

function beginRound(room, now) {
    room.phase = "playing";
    room.round++;
    prepareWave(room);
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

function presentPlayers(room) {
    return [...room.members.values()].filter((player) => !player.away);
}

function advance(room, now) {
    const active = presentPlayers(room);
    if (
        room.phase === "playing" &&
        (now >= room.deadline ||
            (active.length > 0 && active.every((player) => player.submitted)))
    ) {
        for (const player of room.members.values()) {
            player.points += player.earned;
            if (player.correct) player.hits++;
        }
        resolveFormat(room);
        room.phase = "reveal";
        room.deadline = now + difficulties[room.difficulty].feedbackMs;
    } else if (room.phase === "reveal" && now >= room.deadline) {
        room.cards.shift();
        if (room.map?.sudden && !room.map.winner)
            room.cards = shuffle(room.game.pairs, 1);
        if (room.cards.length && room.fort?.health !== 0) beginRound(room, now);
        else room.phase = "finished";
    }
}

function removeMember(room, actor) {
    const player = room.members.get(actor);
    if (!player) return;
    if (room.style === "team") {
        // Correct submissions already accepted by the server are earned
        // even if the round has not reached its shared reveal yet.
        room.departedTeamHits +=
            player.hits + Number(room.phase === "playing" && player.correct);
    }
    room.members.delete(actor);
}

function snapshot(room, actor, now) {
    const player = room.members.get(actor);
    const ranking = [...room.members.values()]
        .map(
            ({ seat, points, hits, seen, away, team, role, contribution }) => ({
                seat,
                points,
                hits,
                connected: !away && now - seen < 5000,
                away,
                team,
                role,
                contribution,
            }),
        )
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
        ...formats[style],
        invitation:
            actor === room.host &&
            phase === "lobby" &&
            room.members.size < formats[style].capacity
                ? room.invitation
                : null,
        map: room.map,
        fort: room.fort,
        team: player.team,
        role: player.role,
        ready: player.ready,
        target: player.target,
        resources: player.resources,
        ranking,
        submitted: player.submitted,
        boosted: room.boosted,
        teamHits: ranking.reduce(
            (sum, entry) => sum + entry.hits,
            room.departedTeamHits,
        ),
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

export function createRooms(catalog, clock = Date.now, revoke = () => {}) {
    const rooms = new Map();
    const attempts = new Map();
    let closed = false;

    function close(room) {
        rooms.delete(room.code);
        for (const resourceId of room.shares) revoke(room.host, resourceId);
    }

    function rotate(room) {
        room.invitation = randomUUID();
        room.shares.add(room.invitation);
    }

    function sweep(now = clock()) {
        for (const [code, room] of rooms) {
            if (
                now - room.members.get(room.host).seen >= 60000 ||
                now - room.created > 2 * 60 * 60_000
            )
                close(room);
            else
                for (const [actor, player] of room.members) {
                    if (now - player.seen >= 60000) removeMember(room, actor);
                }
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
            typeof style === "string" &&
                Object.hasOwn(formats, style) &&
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
            if (room.host === actor) close(room);
        }
        let code;
        do code = randomBytes(4).toString("hex").toUpperCase();
        while (rooms.has(code));
        const room = {
            code,
            game: {
                ...game,
                rounds:
                    style === "territory" ? 10 : (input.rounds ?? game.rounds),
            },
            shares: new Set(),
            removed: new Set(),
            mode,
            style,
            difficulty,
            host: actor,
            members: new Map([[actor, member(1, now)]]),
            nextSeat: 2,
            created: now,
            lastSeen: now,
            phase: "lobby",
            round: 0,
            deadline: 0,
            initialSize: 0,
            departedTeamHits: 0,
            durationMs: duration(modes[mode], difficulty, true),
        };
        rotate(room);
        rooms.set(code, room);
        return snapshot(room, actor, now);
    }

    function run(actor, input, grant) {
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
            const capacity = formats[room.style].capacity;
            requireState(room.members.size < capacity, "capacity");
            requireState(
                !room.removed.has(actor) &&
                    grant?.invitation === room.invitation,
                "unavailable",
            );
            room.members.set(
                actor,
                member(room.nextSeat++, now, grant.credential),
            );
            if (room.members.size === capacity) rotate(room);
        }
        const player = room.members.get(actor);
        requireState(player, "unavailable");
        if (action === "leave") {
            // Retain a seat for the same grace period as a connection loss,
            // but do not keep other players waiting for an absent answer.
            if (!player.away) {
                player.away = true;
                player.seen = now;
                advance(room, now);
            }
            return null;
        }
        // A late poll from the view being left must not reclaim the seat.
        requireState(!player.away || action === "join", "unavailable");
        player.away = false;
        room.lastSeen = now;
        player.seen = now;
        advance(room, now);
        if (action === "kick") {
            requireState(actor === room.host && room.phase !== "finished");
            const target = [...room.members].find(
                ([, member]) => member.seat === Number(input.value),
            );
            requireState(target && target[0] !== actor);
            room.removed.add(target[0]);
            removeMember(room, target[0]);
            rotate(room);
        } else if (action === "settings") {
            requireState(
                actor === room.host &&
                    room.phase === "lobby" &&
                    Object.hasOwn(difficulties, input.value) &&
                    typeof input.value === "string",
            );
            room.difficulty = input.value;
            room.durationMs = duration(modes[room.mode], room.difficulty, true);
        } else if (action === "plan") {
            requireState(
                (room.phase === "playing" &&
                    room.round === input.round &&
                    !player.submitted) ||
                    (room.style === "bastion" && room.phase === "lobby"),
            );
            requireState(chooseAction(room, player, input.value));
        } else if (action === "start") {
            const startingPlayers = presentPlayers(room).length;
            requireState(
                actor === room.host &&
                    room.phase === "lobby" &&
                    startingPlayers >= formats[room.style].minimum,
                "waiting",
            );
            room.initialSize = startingPlayers;
            room.cards = [];
            while (room.cards.length < room.game.rounds)
                room.cards.push(
                    ...shuffle(room.game.pairs).slice(
                        0,
                        room.game.rounds - room.cards.length,
                    ),
                );
            prepareFormat(room);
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

    function findSharedRoom(resourceId, owner) {
        sweep();
        return [...rooms.values()].find(
            (room) => room.host === owner && room.shares.has(resourceId),
        );
    }

    return {
        run,
        sweep,
        invitation(resourceId, owner) {
            const room = findSharedRoom(resourceId, owner);
            if (
                !room ||
                room.invitation !== resourceId ||
                room.phase !== "lobby" ||
                room.members.size >= formats[room.style].capacity
            )
                return;
            return { code: room.code, title: room.game.title.en };
        },
        resolveSharedRoom(resourceId, owner) {
            const room = findSharedRoom(resourceId, owner);
            // Resolution keeps an existing Share grant navigable for seated
            // participants. Only invitation() and run() permit new seats.
            return room && { code: room.code };
        },
        live(resourceId) {
            sweep();
            return [...rooms.values()].some((room) =>
                room.shares.has(resourceId),
            );
        },
        hasSeat(code, actor) {
            sweep();
            return rooms.get(code)?.members.has(actor) === true;
        },
        guest(code, request) {
            sweep();
            for (const [actor, player] of rooms.get(code)?.members ?? [])
                if (player.credential?.matches(request)) return actor;
        },
        dispose() {
            closed = true;
            for (const room of rooms.values()) close(room);
            attempts.clear();
        },
    };
}
