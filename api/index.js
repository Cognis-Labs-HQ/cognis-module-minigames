import {
    hostingAvailability,
    registerSharing,
    revokeShares,
} from "./rooms/sharing.js";
import { register } from "./reuse/flow.js";
import { createRooms, RoomError } from "./rooms/index.js";
import { registerRoomRoutes } from "./routes/rooms/index.js";
import { registerGameRoutes } from "./routes/games/index.js";

export function registerApi(ctx, catalog) {
    const requireAuth = ctx.getCapability("auth:requireAuth");
    if (typeof requireAuth !== "function") throw new Error("missing_auth");
    const id = "minigames:read";
    const stages = {
        validate({ input, data }) {
            if (
                input !== null &&
                !/^[a-z0-9-]{1,64}\/[a-z0-9-]{1,64}$/.test(input)
            )
                data.status = 400;
        },
        resolve({ input, data }) {
            if (!data.status) data.gameData = catalog.read(input);
        },
        present({ data }) {
            data.status ??= data.gameData ? 200 : 404;
        },
    };
    const read = register(ctx, id, stages);
    registerGameRoutes(ctx.router, { requireAuth, read, log: ctx.log });
    const rooms = createRooms(catalog, Date.now, (owner, id) =>
        revokeShares(ctx, owner, id),
    );
    const interval = setInterval(rooms.sweep, 5000);
    interval.unref();
    ctx.registerDisposer(() => {
        clearInterval(interval);
        rooms.dispose();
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
        execute({ input, data }) {
            if (input.command.action === "create" && !hostingAvailable())
                throw new RoomError("share.unavailable");
            data.result = rooms.run(input.actor, input.command, input.grant);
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
