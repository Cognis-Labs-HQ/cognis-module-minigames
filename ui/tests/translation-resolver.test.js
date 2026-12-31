import test from "node:test";
import assert from "node:assert/strict";
import { normalizeTranslationResolver } from "../reuse/translation-resolver.js";

test("the descriptive host resolver retains its identity and takes precedence", () => {
    const resolver = { translate: String, t: assert.fail };
    assert.equal(normalizeTranslationResolver(resolver), resolver);
    assert.throws(() => normalizeTranslationResolver({}), TypeError);
});

test("the released host retains its receiver, locale and strict translation errors", () => {
    const missing = new Error("missing_translation");
    function lookup(key) {
        if (key !== "title") throw missing;
        return this.locale;
    }
    const resolver = Object.freeze({ locale: "ja", t: lookup });
    const translations = normalizeTranslationResolver(resolver);
    assert.equal(translations.locale, resolver.locale);
    assert.equal(translations.translate("title"), "ja");
    assert.throws(
        () => translations.translate("unknown"),
        (error) => error === missing,
    );
});
