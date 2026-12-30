import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseHTML, DOMParser } from "linkedom";
import { filterCatalog, renderCatalog } from "../games/render.js";
import { validatePack } from "../../api/catalog/validate.js";
import { catalogLabels } from "../reuse/catalog-labels.js";
import builtins from "../../data/games/builtin.json" with { type: "json" };
import workshop from "../../data/games/workshop.json" with { type: "json" };
import english from "../../data/games/english.json" with { type: "json" };
import japanese from "../../data/games/japanese.json" with { type: "json" };

globalThis[Symbol.for("cognis.uiCtx")] = {
    capabilities: { get: () => ({ importModule: () => {} }) },
};
const { describe } = await import("../reuse/resources.js");

function catalogue(locale) {
    const xml = readFileSync(
        new URL("../languages/" + locale + "/strings.xml", import.meta.url),
        "utf8",
    );
    return new Map(
        [
            ...new DOMParser()
                .parseFromString(xml, "text/xml")
                .querySelectorAll("string"),
        ].map((entry) => [entry.getAttribute("name"), entry.textContent]),
    );
}

function translator(locale) {
    const strings = catalogue(locale);
    const fallback = catalogue("en");
    function translate(key) {
        const value = strings.get(key) || fallback.get(key);
        assert.ok(value, "missing " + key);
        return value;
    }
    return { locale, t: translate, translate };
}

const decks = [builtins, workshop, english, japanese].flatMap(
    (pack) => validatePack({ id: "minigames", ...pack }).games,
);
const labels = {
    en: ["Mathematics", "Chemistry", "Geometry", "Japanese"],
    de: ["Mathematik", "Chemie", "Geometrie", "Japanisch"],
    id: ["Matematika", "Kimia", "Geometri", "Jepang"],
    ja: ["数学", "化学", "幾何学", "日本語"],
};

function render(locale, panel, query = "") {
    const i18n = translator(locale);
    const entries = decks.map((deck) =>
        describe(
            {
                ...deck,
                title: deck.title[locale] ?? deck.title.en ?? deck.title,
                tags: deck.tags ?? [],
                mode: deck.modes[0],
                key: "minigames/" + deck.id,
                url: "/games/minigames/" + deck.id + "/" + deck.modes[0],
            },
            i18n,
        ),
    );
    renderCatalog(panel, entries, query, (key) =>
        i18n.translate("module.minigames." + key),
    );
    return entries;
}

function option(panel, facet, value) {
    const select = panel.querySelector('[data-name="' + facet + '"]');
    return [...select.options].find((entry) => entry.value === value);
}

test("all packaged category tags resolve to real XML labels in every locale", () => {
    const known = new Set(decks.flatMap((deck) => deck.tags ?? []));
    for (const locale of Object.keys(labels)) {
        const strings = catalogue(locale);
        const { topics, languages } = catalogLabels([...known], (key) => {
            const label = strings.get("module.minigames." + key);
            assert.ok(label, key + " missing in " + locale);
            return label;
        });
        assert.equal(topics.get("mathematics"), labels[locale][0]);
        assert.equal(topics.get("chemistry"), labels[locale][1]);
        assert.equal(topics.get("geometry"), labels[locale][2]);
        assert.equal(languages.get("ja"), labels[locale][3]);
        assert.ok(
            topics.has("logic") &&
                topics.has("kana") &&
                topics.has("airport") &&
                topics.has("verbs"),
        );
    }
});

test("catalogue filters, card summaries and navbar search descriptions use localized labels and stable IDs", () => {
    const { document, window } = parseHTML("<main></main>");
    globalThis.document = document;
    globalThis.window = window;
    const panel = document.querySelector("main");

    for (const locale of Object.keys(labels)) {
        const entries = render(locale, panel);
        const [mathematics, chemistry, geometry, japaneseLabel] =
            labels[locale];
        assert.equal(
            option(panel, "topic", "mathematics").textContent,
            mathematics,
        );
        assert.equal(
            option(panel, "topic", "chemistry").textContent,
            chemistry,
        );
        assert.equal(option(panel, "topic", "geometry").textContent, geometry);
        assert.equal(
            option(panel, "language", "ja").textContent,
            japaneseLabel,
        );
        const polygon = panel.querySelector(
            '[href^="/games/minigames/polygon-sides/"]',
        );
        const polygonData = JSON.parse(polygon.dataset.properties);
        assert.ok(polygonData.topic.includes("mathematics"));
        assert.ok(polygonData.topic.includes("geometry"));
        assert.ok(polygon.textContent.includes(mathematics));
        assert.ok(polygon.textContent.includes(geometry));
        assert.ok(
            entries
                .find((entry) => entry.url.includes("/polygon-sides/"))
                .description.includes(geometry),
        );
        option(panel, "topic", "mathematics").selected = true;
        filterCatalog(panel, "");
        assert.equal(polygon.hidden, false);
        assert.equal(
            panel.querySelector('[href^="/games/minigames/atomic-numbers/"]')
                .hidden,
            true,
        );
        render(locale === "ja" ? "en" : "ja", panel);
        assert.equal(
            panel.querySelector('[data-name="topic"]').value,
            "mathematics",
        );
        assert.equal(
            panel.querySelector('[href^="/games/minigames/polygon-sides/"]')
                .hidden,
            false,
        );
        option(panel, "topic", "").selected = true;
        render(locale, panel, geometry);
        assert.equal(
            panel.querySelector('[href^="/games/minigames/polygon-sides/"]')
                .hidden,
            false,
        );
        assert.equal(
            panel.querySelector(
                '.minigames-card[href^="/games/minigames/atomic-numbers/"]',
            ).hidden,
            true,
        );
        render(locale, panel);
    }
});

test("unknown provider-owned labels remain data without requiring a module-owned translation key", () => {
    const supplied = "Provider authored topic";
    const { topics } = catalogLabels([supplied, "constructor"], (key) =>
        assert.fail(key),
    );
    assert.equal(topics.get(supplied), supplied);
    assert.equal(topics.get("constructor"), "constructor");
});
