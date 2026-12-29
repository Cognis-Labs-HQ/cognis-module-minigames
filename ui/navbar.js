import {
    translations,
    describe,
    importReuseModule,
} from "./reuse/resources.js";

export async function mountProvider(ctx) {
    const [i18n, { registerSearchIndex }] = await Promise.all([
        translations(),
        importReuseModule("search-util/popup.js"),
    ]);
    ctx.signal.throwIfAborted();
    const label = i18n.translate("module.minigames.name");
    const release = ctx.capabilities
        .get("ui:navbarLinks")
        .contribute("minigames:games", { label, href: "/games" });
    try {
        const remove = registerSearchIndex(
            "minigames",
            async ({ signal } = {}) => {
                const client = ctx.capabilities.get("minigames:client");
                if (!client) return [];
                const games = await client.load({
                    locale: i18n.locale,
                    signal: signal
                        ? AbortSignal.any([signal, ctx.signal])
                        : ctx.signal,
                });
                return [
                    {
                        category: label,
                        items: games.map((game) => describe(game, i18n)),
                    },
                ];
            },
        );
        return () => {
            remove();
            release();
        };
    } catch (error) {
        release();
        throw error;
    }
}
