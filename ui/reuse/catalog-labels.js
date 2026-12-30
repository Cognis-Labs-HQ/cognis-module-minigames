const languageCodes = new Map([
    ["english", "en"],
    ["japanese", "ja"],
    ["日本語", "ja"],
]);

// Published tags remain stable identifiers; only module-owned meanings use
// this catalog. Other provider tags are supplied content, not module UI copy.
const categoryKeys = new Map([
    ["mathematics", "topic.mathematics"],
    ["chemistry", "topic.chemistry"],
    ["logic", "topic.logic"],
    ["geometry", "topic.geometry"],
    ["kana", "topic.kana"],
    ["airport", "topic.airport"],
    ["verbs", "topic.verbs"],
]);

export function catalogLabels(tags, translate) {
    const topics = new Map();
    const languages = new Map();
    for (const tag of tags) {
        const language = languageCodes.get(tag.toLowerCase());
        if (language) {
            languages.set(language, translate("language." + language));
            continue;
        }
        const identifier = tag.toLowerCase();
        const key = categoryKeys.get(identifier);
        if (key) topics.set(identifier, translate(key));
        else topics.set(tag, tag);
    }
    return { topics, languages };
}
