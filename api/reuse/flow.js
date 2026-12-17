export function register(ctx, id, stages) {
    ctx.registerFlow({ id, stages: Object.keys(stages) });
    for (const [stage, handler] of Object.entries(stages)) {
        if (!ctx.flow.extend(id, stage, { id: id + "." + stage }, handler))
            throw new Error("game_flow_conflict");
    }
    return async (input) => (await ctx.flow.run(id, input)).data;
}
