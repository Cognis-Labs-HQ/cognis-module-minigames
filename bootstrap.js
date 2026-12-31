import workshop from "./data/games/workshop.json" with { type: "json" };
import builtins from "./data/games/builtin.json" with { type: "json" };
import { createCatalog } from "./api/catalog/index.js";
import { registerApi } from "./api/index.js";
import { registerUi } from "./api/ui.js";

export function bootstrapModule(ctx) {
    const contracts = ctx.getCapability("system:contracts");
    const id = ctx.moduleId + ":gamePack";
    contracts.define(id, {
        version: 1,
        kind: "object",
        members: { games: "object" },
        description: "Practice games for the Cognis catalog",
    });
    ctx.contributePublicCapability(id, {
        games: [...builtins.games, ...workshop.games],
    });
    registerApi(ctx, createCatalog(contracts, ctx.log));
    registerUi(ctx);
}

export async function uninstallModule(ctx, { deleteContent }) {
    if (deleteContent) {
        const { ratingStore } = await import("./api/progression/ratings.js");
        await ratingStore(ctx)?.clear();
    }
}
