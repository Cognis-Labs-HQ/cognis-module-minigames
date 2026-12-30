import { modes } from "../games/modes.js";
import { catalogLabels } from "./catalog-labels.js";

export const uiCtx = globalThis[Symbol.for("cognis.uiCtx")];
const resources = uiCtx?.capabilities.get("ui:reuse");
if (!resources) throw new Error("Required UI capability unavailable: ui:reuse");
export const importReuseModule = (path) => resources.importModule(path);

export async function translations(options = {}) {
    const { createI18n } = await importReuseModule("i18n.js");
    const resolver = await createI18n({
        ...options,
        componentStringBaseUrls: ["/static/modules/minigames/languages"],
    });
    if (typeof resolver.translate === "function") return resolver;
    // Released hosts still publish the original resolver contract while the
    // descriptive method lands in the host's translation migration.
    if (typeof resolver.t !== "function")
        throw new Error("missing_translation_resolver");
    return { ...resolver, translate: resolver.t.bind(resolver) };
}

export function describe(game, i18n) {
    const mode = game.modes
        .map((name) => i18n.translate("module.minigames." + name))
        .join(" · ");
    const multiplayer =
        !game.soloOnly && game.modes.some((name) => !modes[name].soloOnly);
    const availability = i18n.translate(
        "module.minigames." + (multiplayer ? "group" : "one"),
    );
    const { topics, languages } = catalogLabels(game.tags, (key) =>
        i18n.translate("module.minigames." + key),
    );
    const description = [
        mode,
        availability,
        ...languages.values(),
        ...topics.values(),
    ].join(" · ");
    return {
        id: "minigames:" + game.url,
        key: game.key,
        label: game.title,
        mode: game.mode,
        modes: game.modes,
        tags: game.tags,
        players: multiplayer ? 24 : 1,
        rounds: game.rounds,
        description,
        url: game.url,
        searchText: [
            game.title,
            description,
            ...game.tags,
            i18n.translate("module.minigames.name"),
        ].join(" "),
    };
}
