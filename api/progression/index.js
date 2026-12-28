import { register } from "../reuse/flow.js";
import { registerAccountCleanup } from "../reuse/account-cleanup.js";
import { registerProgressionRoutes } from "../routes/progression/index.js";
import { createQueues } from "./queues.js";
import { createSessions } from "./sessions.js";
import { ratingStore } from "./ratings.js";
import { RoomError } from "../rooms/index.js";

export function registerProgression(ctx, requireAuth, catalog, rewards, rooms) {
    const sessions = createSessions(catalog, rewards);
    const store = ratingStore(ctx);
    const queues = store && createQueues(store, rooms);
    const operations = new Map();

    async function execute(actor, command, data) {
        if (command.action === "play")
            data.result = await sessions.play(actor, command.turn);
        else if (
            command.action === "dashboard" ||
            command.action === "visibility"
        ) {
            if (command.action === "visibility") {
                if (typeof command.visible !== "boolean")
                    throw new RoomError("invalid");
                await store.visibility(actor, command.visible);
            }
            data.result = {
                ...(await rewards.dashboard(actor)),
                ranked: store ? await store.standings(actor) : null,
            };
        } else data.result = await queues.command(actor, command);
    }

    async function removeAccount(actor) {
        queues?.removeAccount(actor);
        await Promise.all([
            rooms.removeAccount(actor),
            sessions.removeAccount(actor),
        ]);
        // Any previously authorized progression request must finish before
        // the last cleanup pass and persistent ratings deletion.
        await Promise.allSettled([...(operations.get(actor) ?? [])]);
        queues?.removeAccount(actor);
        await Promise.all([
            rooms.removeAccount(actor),
            sessions.removeAccount(actor),
        ]);
        await store?.clear(actor);
    }

    const run = register(ctx, "minigames:progression", {
        validate({ input }) {
            const action = input.command?.action;
            if (
                ![
                    "dashboard",
                    "play",
                    "enqueue",
                    "ready",
                    "cancel",
                    "queue",
                    "visibility",
                ].includes(action)
            )
                throw new RoomError("invalid");
            if (!queues && !["dashboard", "play"].includes(action))
                throw new RoomError("unavailable");
        },
        async execute({ input: { actor, command }, data }) {
            const operation = execute(actor, command, data);
            const pending = operations.get(actor) ?? new Set();
            operations.set(actor, pending);
            pending.add(operation);
            try {
                await operation;
            } finally {
                pending.delete(operation);
                if (!pending.size) operations.delete(actor);
            }
        },
        audit({ input }) {
            if (!["queue", "dashboard"].includes(input.command.action))
                ctx.log("info", "minigames.progression.action", {
                    operation: input.command.action,
                });
        },
    });
    registerProgressionRoutes(ctx, requireAuth, run);
    registerAccountCleanup(ctx, removeAccount);
    return {
        queues,
        sweep() {
            queues?.sweep();
            sessions.sweep();
        },
        dispose() {
            queues?.dispose();
            sessions.dispose();
            operations.clear();
        },
    };
}
