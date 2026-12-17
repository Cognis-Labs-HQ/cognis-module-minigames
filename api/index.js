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
    const rooms = createRooms(catalog);
    ctx.registerDisposer(rooms.dispose);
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
                ].includes(input.command?.action)
            )
                throw new RoomError("invalid");
        },
        execute({ input, data }) {
            data.result = rooms.run(input.actor, input.command);
        },
        audit({ input }) {
            if (input.command.action !== "poll")
                ctx.log("info", "minigames.room.action", {
                    operation: input.command.action,
                });
        },
    });
    registerRoomRoutes(ctx.router, { requireAuth, run, log: ctx.log });
}
