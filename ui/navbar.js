import {
    translations,
    describe,
    importReuseModule,
} from "./reuse/resources.js";

const locales = ["de", "en", "id", "ja"];
const nameKey = "module.minigames.name";

export async function mountProvider(ctx) {
    const [i18n, { registerSearchIndex }, localizedLabels] = await Promise.all([
        translations(),
        importReuseModule("search-util/popup.js"),
        Promise.all(
            locales.map(async (locale) => {
                const resolver = await translations({
                    preferredLanguages: [locale],
                    persistLocale: false,
                });
                return [locale, resolver.translate(nameKey)];
            }),
        ),
    ]);
    ctx.signal.throwIfAborted();
    const labels = new Map(localizedLabels);
    const link = {
        href: "/games",
        // The shell's translation resolver does not include module bundles.
        // Resolve each label through Cognis i18n, then select the current
        // rendered document language whenever the shell redraws navigation.
        get label() {
            return (
                labels.get(document.documentElement.lang) ??
                i18n.translate(nameKey)
            );
        },
    };
    const release = ctx.capabilities
        .get("ui:navbarLinks")
        .contribute("minigames:games", link);
    try {
        const remove = registerSearchIndex(
            "minigames",
            async ({ signal } = {}) => {
                const client = ctx.capabilities.get("minigames:client");
                if (!client) return [];
                const searchSignal = signal
                    ? AbortSignal.any([signal, ctx.signal])
                    : ctx.signal;
                const locale = document.documentElement.lang || i18n.locale;
                const searchI18n = await translations({
                    preferredLanguages: [locale],
                    persistLocale: false,
                });
                searchSignal.throwIfAborted();
                const games = await client.load({
                    locale: searchI18n.locale,
                    signal: searchSignal,
                });
                return [
                    {
                        category: searchI18n.translate(nameKey),
                        items: games.map((game) => describe(game, searchI18n)),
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
