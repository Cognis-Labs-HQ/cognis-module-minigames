import path from "node:path";

export function registerUi(ctx) {
    ctx.registerStaticDirectory("", path.join(ctx.moduleRoot, "ui"));
    ctx.registerSpaRoute({
        id: "minigames",
        pattern: "^/games(?:/[a-z0-9-]+/[a-z0-9-]+/[a-z0-9-]+)?$",
        base: "/games",
        scriptUrl: "/static/modules/minigames/app.js",
        stylesheets: ["/static/modules/minigames/styles/games.css"],
        access: { minRole: "user" },
    });
    ctx.registerCapabilityProvider({
        scriptUrl: "/static/modules/minigames/provider.js",
        providesCapabilities: ["minigames:client"],
    });
    ctx.registerNavbarPlugin({
        scriptUrl: "/static/modules/minigames/navbar.js",
        access: { minRole: "user" },
    });
}
