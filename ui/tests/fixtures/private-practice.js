import assert from "node:assert/strict";
import { setImmediate as tick } from "node:timers/promises";

export function registerPrivatePracticeTests({
    test,
    page,
    root,
    window,
    game,
    sentActions,
    visibleSteps,
    resources,
    setAvailable,
}) {
    test("released and migrated host translation resolvers both mount Games", async () => {
        const original = resources["i18n.js"].createI18n;
        resources["i18n.js"].createI18n = async () => {
            const resolver = await original();
            return { locale: resolver.locale, t: resolver.translate };
        };
        try {
            window.location.pathname = "/games/japanese-learning/kana/choice";
            await page.mount(root);
            assert.ok(root.querySelector(".minigames-launch"));
        } finally {
            page.unmount(root);
            resources["i18n.js"].createI18n = original;
        }
    });

    test("private practice reloads authorized content on launch and refuses a revoked deck", async () => {
        const previous = { ...game };
        const actions = sentActions.length;
        window.location.pathname = "/games/japanese-learning/kana/choice";
        Object.assign(game, { soloOnly: true, verified: false });
        try {
            await page.mount(root);
            assert.equal(root.querySelectorAll(".minigames-launch").length, 1);
            assert.ok(visibleSteps().includes("privatepractice"));
            game.pairs = [
                ["new class prompt", "first"],
                ["new personal prompt", "second"],
            ];
            root.querySelector(".minigames-launch").click();
            await tick();
            assert.ok(
                root
                    .querySelector(".minigames-prompt")
                    .textContent.startsWith("new "),
            );
            assert.equal(sentActions.length, actions);
            page.unmount(root);
            await page.mount(root);
            setAvailable(false);
            root.querySelector(".minigames-launch").click();
            await tick();
            assert.ok(root.querySelector(".minigames-missing"));
            assert.equal(root.querySelector(".minigames-answer"), null);
        } finally {
            page.unmount(root);
            setAvailable(true);
            Object.assign(game, previous);
            delete game.soloOnly;
            delete game.verified;
        }
    });

    test("Library review plays missed cards from a fresh authorized deck without progression", async () => {
        const previous = { ...game };
        const actions = sentActions.length;
        window.location.pathname = "/games/japanese-learning/kana/choice";
        Object.assign(game, {
            soloOnly: true,
            verified: false,
            pairs: [
                ["personal", "one"],
                ["class", "two"],
            ],
        });
        try {
            await page.mount(root);
            root.querySelector(".minigames-launch").click();
            await tick();
            for (let i = 0; i < 2; i++) {
                assert.ok(root.querySelector(".minigames-prompt"));
                const current =
                    root.querySelector(".minigames-prompt").textContent;
                const correct = current === "personal" ? "one" : "two";
                [...root.querySelectorAll(".minigames-answer")]
                    .find((answer) => answer.value !== correct)
                    .click();
                await tick();
                assert.equal(root.querySelector(".minigames-timer"), null);
                root.querySelector(".minigames-next").click();
                await tick();
            }
            assert.match(
                root.querySelector(".minigames-review").textContent,
                /2/,
            );
            assert.ok(visibleSteps().includes("review"));
            game.pairs = [
                ["personal", "one"],
                ["newly authored", "three"],
            ];
            root.querySelector(".minigames-review").click();
            await tick();
            assert.equal(
                root.querySelector(".minigames-prompt").textContent,
                "personal",
            );
            assert.equal(root.querySelector(".minigames-progress").max, 1);
            assert.deepEqual(
                [...root.querySelectorAll(".minigames-answer")]
                    .map((answer) => answer.value)
                    .sort(),
                ["one", "three"],
            );
            [...root.querySelectorAll(".minigames-answer")]
                .find((answer) => answer.value === "one")
                .click();
            await tick();
            root.querySelector(".minigames-next").click();
            await tick();
            assert.equal(root.querySelector(".minigames-review"), null);
            assert.equal(sentActions.length, actions);
        } finally {
            page.unmount(root);
            Object.assign(game, previous);
            delete game.soloOnly;
            delete game.verified;
        }
    });
}
