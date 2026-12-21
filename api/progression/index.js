import { register } from "../reuse/flow.js";
import { registerProgressionRoutes } from "../routes/progression/index.js";
import { createQueues } from "./queues.js";
import { createSessions } from "./sessions.js";
import { ratingStore } from "./ratings.js";
import { RoomError } from "../rooms/index.js";

export function registerProgression(ctx, requireAuth, catalog, rewards, rooms) {
    const sessions = createSessions(catalog, rewards);
    const store = ratingStore(ctx);
    const queues = store && createQueues(store, rooms);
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
        },
        audit({ input }) {
            if (!["queue", "dashboard"].includes(input.command.action))
                ctx.log("info", "minigames.progression.action", {
                    operation: input.command.action,
                });
        },
    });
    registerProgressionRoutes(ctx, requireAuth, run);
    if (store && ctx.flow.exists("deprovision-user")) {
        ctx.flow.extend(
            "deprovision-user",
            "cleanup-dependencies",
            { id: "minigames:clearRatings" },
            async ({ input, stageResults }) => {
                const actor = ctx
                    .getCapability("system:contracts")
                    .resolve("auth:deprovisionOutcome", 1)
                    .deletedAccount(input, stageResults);
                if (actor) await store.clear(actor);
            },
        );
    }
    return {
        queues,
        sweep() {
            queues?.sweep();
            sessions.sweep();
        },
        dispose() {
            queues?.dispose();
            sessions.dispose();
        },
    };
}
