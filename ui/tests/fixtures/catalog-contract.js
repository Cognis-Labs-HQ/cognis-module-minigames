import assert from "node:assert/strict";
import test from "node:test";

export function registerCatalogContractTests({ client, controller, game }) {
    test("browser contract resolves preferred, English and missing titles", async () => {
        const load = (locale) =>
            client.load({ locale, signal: controller.signal });
        assert.equal((await load("ja-JP"))[0].title, "ひらがな");
        assert.equal((await load("de"))[0].title, "Hiragana");
        const original = game.title;
        game.title = { ja: "ひらがな" };
        await assert.rejects(load("de"), /missing_game_title/);
        game.title = original;
    });
}
