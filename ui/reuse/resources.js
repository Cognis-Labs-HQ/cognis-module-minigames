import { normalizeTranslationResolver } from "./translation-resolver.js";
import { modes } from "../games/modes.js";

export const uiCtx = globalThis[Symbol.for("cognis.uiCtx")];
const resources = uiCtx?.capabilities.get("ui:reuse");
if (!resources) throw new Error("Required UI capability unavailable: ui:reuse");
export const importReuseModule = (path) => resources.importModule(path);

export async function translations() {
    const { createI18n } = await importReuseModule("i18n.js");
    return normalizeTranslationResolver(
        await createI18n({
            componentStringBaseUrls: ["/static/modules/minigames/languages"],
        }),
    );
}

export function describe(game, i18n) {
    const mode = i18n.translate("module.minigames." + game.mode);
    const availability = i18n.translate(
        "module.minigames." + (modes[game.mode].soloOnly ? "one" : "group"),
    );
    const description = [mode, availability, ...game.tags].join(" · ");
    return {
        id: "minigames:" + game.url,
        label: game.title,
        mode: game.mode,
        rounds: game.rounds,
        description,
        url: game.url,
        searchText: [
            game.title,
            description,
            i18n.translate("module.minigames.name"),
        ].join(" "),
    };
}
