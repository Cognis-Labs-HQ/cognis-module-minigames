import { randomUUID } from "node:crypto";
import { startGame } from "../../ui/games/engine.js";
import { difficulties } from "../../ui/reuse/rounds.js";
import { RoomError } from "../rooms/index.js";

export function createSessions(catalog, rewards, clock = Date.now) {
    const sessions = new Map();
    function sweep() {
        for (const [actor, session] of sessions)
            if (clock() - session.seen > 7200000) sessions.delete(actor);
    }

    async function play(actor, command) {
        if (!command || typeof command !== "object")
            throw new RoomError("invalid");
        const { action, value, mode, key, difficulty, rounds } = command;
        let session = sessions.get(actor);
        const now = clock();
        if (action === "launch" || action === "restart") {
            sweep();
            if (!session && sessions.size >= 2000)
                throw new RoomError("capacity");
            if (
                typeof key !== "string" ||
                !/^[a-z0-9-]{1,64}\/[a-z0-9-]{1,64}$/.test(key)
            )
                throw new RoomError("invalid");
            const game = catalog.read(key);
            if (
                !game?.modes.includes(mode) ||
                !Object.hasOwn(difficulties, difficulty) ||
                typeof difficulty !== "string" ||
                !Number.isInteger(rounds) ||
                rounds < 2 ||
                rounds > game.rounds
            )
                throw new RoomError("invalid");
            session = {
                actor,
                key,
                mode,
                level: difficulty,
                style: "solo",
                booster: command.booster,
                id: randomUUID(),
                revision: 0,
                events: [],
                started: now,
                seen: now,
                game: startGame({ ...game, rounds }, mode, difficulty, clock),
            };
            sessions.set(actor, session);
        } else {
            if (
                !session ||
                session.id !== command.session?.id ||
                now - session.seen > 7200000
            )
                throw new RoomError("unavailable");
            if (
                ![
                    "state",
                    "answer",
                    "select",
                    "next",
                    "pause",
                    "resume",
                    "hide",
                    "timeout",
                ].includes(action)
            )
                throw new RoomError("invalid");
            if (
                action !== "state" &&
                command.session.revision === session.revision
            ) {
                const before = session.game.view();
                session.game.act(action, value);
                const after = session.game.view();
                session.revision++;
                session.seen = now;
                if (!before.paused && after.paused) session.paused = now;
                if (before.paused && !after.paused)
                    session.started += now - session.paused;
                if (before.feedback && !after.feedback) session.started = now;
                if (after.completed > before.completed) {
                    if (action === "answer" && !after.feedback.expired)
                        session.answered = true;
                    session.events.push({
                        correct: after.feedback.correct,
                        hinted:
                            !!before.board.hints || session.mode === "memory",
                        durationMs: Math.max(0, now - session.started),
                    });
                }
            }
        }
        const state = session.game.view();
        if (
            !state.board &&
            !state.feedback &&
            session.answered &&
            session.events.length === state.total
        ) {
            session.completedAt ??= new Date(now).toISOString();
            session.pending ??= rewards.settle(session).catch((error) => {
                session.pending = null;
                throw error;
            });
            state.rewards = await session.pending;
        }
        return {
            session: { id: session.id, revision: session.revision },
            state,
            now: clock(),
        };
    }

    return {
        play,
        sweep,
        async removeAccount(actor) {
            const session = sessions.get(actor);
            sessions.delete(actor);
            // The original request owns reporting any settlement failure.
            await Promise.allSettled(session?.pending ? [session.pending] : []);
        },
        dispose: () => sessions.clear(),
    };
}
