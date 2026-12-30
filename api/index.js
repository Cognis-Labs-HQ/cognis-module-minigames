import { createRewards } from "./progression/rewards.js";
import { settleMatch } from "./progression/matches.js";
import { registerProgression } from "./progression/index.js";
import {
    hostingAvailability,
    registerSharing,
    revokeShares,
} from "./rooms/sharing.js";
import { register } from "./reuse/flow.js";
import { registerAccountCleanup } from "./reuse/account-cleanup.js";
import { createRooms, RoomError } from "./rooms/index.js";
import { registerRoomRoutes } from "./routes/rooms/index.js";
import { registerGameRoutes } from "./routes/games/index.js";

export function registerApi(ctx, catalog) {
    const requireAuth = ctx.getCapability("auth:requireAuth");
    if (typeof requireAuth !== "function") throw new Error("missing_auth");
    const rewards = createRewards(ctx);
    const id = "minigames:read";
    const stages = {
        validate({ input, data }) {
            if (
                input.key !== null &&
                !/^[a-z0-9-]{1,64}\/[a-z0-9-]{1,64}$/.test(input.key)
            )
                data.status = 400;
        },
        async resolve({ input, data }) {
            if (!data.status)
                data.gameData = await catalog.readForActor(
                    input.key,
                    input.actor,
                );
        },
        present({ data }) {
            if (rewards && data.gameData) {
                if (Array.isArray(data.gameData))
                    for (const game of data.gameData)
                        game.verified = !game.soloOnly;
                else if (!data.gameData.soloOnly) {
                    delete data.gameData.pairs;
                    data.gameData.verified = true;
                }
            }
            data.status ??= data.gameData ? 200 : 404;
        },
    };
    const read = register(ctx, id, stages);
    registerGameRoutes(ctx.router, { requireAuth, read, log: ctx.log });
    const rooms = createRooms(
        catalog,
        Date.now,
        (owner, id) => revokeShares(ctx, owner, id),
        (room) => settleMatch(room, rewards, progression?.queues),
        () =>
            ctx.log("error", "minigames.settlement.failed", {
                operation: "settle",
            }),
    );
    const progression =
        rewards &&
        registerProgression(ctx, requireAuth, catalog, rewards, rooms);
    if (!progression) registerAccountCleanup(ctx, rooms.removeAccount);
    const interval = setInterval(() => {
        rooms.sweep();
        progression?.sweep();
    }, 5000);
    interval.unref();
    ctx.registerDisposer(() => {
        clearInterval(interval);
        rooms.dispose();
        progression?.dispose();
    });
    const hostingAvailable = hostingAvailability(ctx);
    const participant = registerSharing(ctx, rooms);
    const run = register(ctx, "minigames:room", {
        validate({ input }) {
            if (
                ![
                    "create",
                    "join",
                    "leave",
                    "start",
                    "poll",
                    "answer",
                    "boost",
                    "kick",
                    "settings",
                    "plan",
                ].includes(input.command?.action)
            )
                throw new RoomError("invalid");
        },
        async execute({ input, data }) {
            if (input.command.action === "create" && !hostingAvailable())
                throw new RoomError("share.unavailable");
            data.result = rooms.run(input.actor, input.command, input.grant);
            if (data.result?.phase === "finished")
                data.result.rewards = await rooms.completion(
                    input.actor,
                    data.result.code,
                );
        },
        audit({ input }) {
            if (input.command.action !== "poll")
                ctx.log("info", "minigames.room.action", {
                    operation: input.command.action,
                });
        },
    });
    registerRoomRoutes(ctx.router, {
        requireAuth,
        run,
        participant,
        log: ctx.log,
    });
}
