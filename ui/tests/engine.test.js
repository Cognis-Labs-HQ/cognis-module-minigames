import test from "node:test";
import assert from "node:assert/strict";
import { startGame, modes } from "../games/engine.js";
import japanese from "../../data/games/japanese.json" with { type: "json" };
import schema from "../../data/games/schema.json" with { type: "json" };

const game = { ...japanese.games[0], rounds: 5 };

test("schema lists every playable strategy", () => {
    assert.deepEqual(
        schema.$defs.game.properties.modes.items.enum.toSorted(),
        Object.keys(modes).sort(),
    );
});

for (const mode of game.modes) {
    test(mode + " scores once per card, finishes and restarts", () => {
        const session = startGame(game, mode);
        const answers = new Map(game.pairs);
        while (session.view().board) {
            const { board } = session.view();
            const prompt = board.prompts?.at(-1) ?? board.prompt;
            if (board.prompts) session.act("select", prompt);
            assert.ok(answers.has(prompt));
            const answer = answers.get(prompt);
            if (board.options) assert.ok(board.options.includes(answer));
            session.act("answer", answer);
            session.act("answer", answer);
            answers.delete(prompt);
            assert.equal(session.view().score, game.rounds - answers.size);
            session.act("next");
        }
        assert.equal(answers.size, 0);
        const fresh = session.act("restart");
        assert.equal(fresh.view().score, 0);
        assert.equal(fresh.view().completed, 0);
    });
}

test("wrong typed answers reveal the correct pair without credit", () => {
    const session = startGame(game, "recall");
    session.act("answer", " ");
    assert.equal(session.view().completed, 0);
    session.act("answer", "wrong");
    const { score, feedback } = session.view();
    assert.equal(score, 0);
    assert.equal(feedback.correct, false);
    assert.equal(feedback.answer, new Map(game.pairs).get(feedback.prompt));
});
