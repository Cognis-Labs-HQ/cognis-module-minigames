import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseHTML } from "linkedom";

test("navbar redraw and search use the current localized module label without duplicate registrations", async () => {
    const { document } = parseHTML(
        "<html lang='en'><body><nav></nav></body></html>",
    );
    globalThis.document = document;
    const navbar = document.querySelector("nav");
    const links = new Map();
    let search;
    let searchLocale;
    const registry = new Map([
        [
            "ui:reuse",
            {
                importModule(path) {
                    if (path === "i18n.js")
                        return {
                            createI18n(options) {
                                const locale =
                                    options.preferredLanguages?.[0] ??
                                    document.documentElement.lang;
                                assert.deepEqual(
                                    options.componentStringBaseUrls,
                                    ["/static/modules/minigames/languages"],
                                );
                                if (options.preferredLanguages)
                                    assert.equal(options.persistLocale, false);
                                const labels = new Map(
                                    [
                                        ...readFileSync(
                                            new URL(
                                                "../languages/" +
                                                    locale +
                                                    "/strings.xml",
                                                import.meta.url,
                                            ),
                                            "utf8",
                                        ).matchAll(
                                            /<string name="([^"]+)">([^<]*)</g,
                                        ),
                                    ].map((match) => [match[1], match[2]]),
                                );
                                return {
                                    locale,
                                    translate: (key) => labels.get(key),
                                };
                            },
                        };
                    assert.equal(path, "search-util/popup.js");
                    return {
                        registerSearchIndex(id, callback) {
                            assert.equal(id, "minigames");
                            assert.equal(search, undefined);
                            search = callback;
                            return () => {
                                search = undefined;
                            };
                        },
                    };
                },
            },
        ],
        [
            "ui:navbarLinks",
            {
                contribute(id, link) {
                    assert.equal(id, "minigames:games");
                    assert.equal(links.has(id), false);
                    links.set(id, link);
                    render();
                    return () => {
                        links.delete(id);
                        render();
                    };
                },
            },
        ],
        [
            "minigames:client",
            {
                async load({ locale }) {
                    searchLocale = locale;
                    return [];
                },
            },
        ],
    ]);
    // Host-owned render consumes the contributed label each redraw.
    function render() {
        navbar.replaceChildren();
        for (const link of links.values()) {
            const anchor = document.createElement("a");
            anchor.href = link.href;
            anchor.textContent = link.label;
            navbar.append(anchor);
        }
    }
    const ctx = {
        signal: new AbortController().signal,
        capabilities: { get: (key) => registry.get(key) },
    };
    globalThis[Symbol.for("cognis.uiCtx")] = ctx;
    const { mountProvider } = await import("../navbar.js");
    const dispose = await mountProvider(ctx);
    const original = links.get("minigames:games");
    for (const [locale, expected] of [
        ["en", "Games"],
        ["ja", "ゲーム"],
        ["de", "Spiele"],
        ["id", "Permainan"],
    ]) {
        document.documentElement.lang = locale;
        render();
        assert.equal(navbar.childElementCount, 1);
        assert.equal(navbar.querySelector("a").textContent, expected);
        assert.equal(navbar.querySelector("a").getAttribute("href"), "/games");
        assert.equal(links.get("minigames:games"), original);
        assert.equal((await search())[0].category, expected);
        assert.equal(searchLocale, locale);
    }
    dispose();
    assert.equal(navbar.childElementCount, 0);
    assert.equal(search, undefined);
    const second = await mountProvider(ctx);
    assert.equal(navbar.childElementCount, 1);
    second();
    assert.equal(navbar.childElementCount, 0);
});
