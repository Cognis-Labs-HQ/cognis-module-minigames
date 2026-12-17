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
    ctx.registerFlow({ id, stages: Object.keys(stages) });
    for (const [stage, handler] of Object.entries(stages)) {
        if (!ctx.flow.extend(id, stage, { id: id + "." + stage }, handler))
            throw new Error("game_flow_conflict");
    }
    registerGameRoutes(ctx.router, {
        requireAuth,
        read: async (key) => (await ctx.flow.run(id, key)).data,
        log: ctx.log,
    });
}
