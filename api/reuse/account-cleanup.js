// Keep the deprovision contract and stage identity the same for hosts with or
// without the optional Engagement capabilities.
export function registerAccountCleanup(ctx, cleanup) {
    if (!ctx.flow.exists("deprovision-user")) return;
    ctx.flow.extend(
        "deprovision-user",
        "cleanup-dependencies",
        { id: "minigames:clearRatings" },
        async ({ input, stageResults }) => {
            const actor = ctx
                .getCapability("system:contracts")
                .resolve("auth:deprovisionOutcome", 1)
                .deletedAccount(input, stageResults);
            if (actor) await cleanup(actor);
        },
    );
}
