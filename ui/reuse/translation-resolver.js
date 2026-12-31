/** Keep host helpers and module UI on the same locale throughout the #676 rollout. */
export function normalizeTranslationResolver(resolver) {
    if (typeof resolver?.translate === "function") return resolver;
    if (typeof resolver?.t !== "function")
        throw new TypeError("missing_translation_resolver");
    return { ...resolver, translate: resolver.t.bind(resolver) };
}
