import workshop from "../../data/games/workshop.json" with { type: "json" };
import builtins from "../../data/games/builtin.json" with { type: "json" };
import { validatePack } from "../../api/catalog/validate.js";

import test from "node:test";
import assert from "node:assert/strict";
import { startGame } from "../games/engine.js";
import { modes } from "../games/modes.js";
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

const catalog = validatePack({
    id: "minigames",
    games: [...builtins.games, ...workshop.games],
});
for (const deck of catalog.games) {
    for (const mode of deck.modes) {
        test(
            deck.id + " / " + mode + " has a complete expert playthrough",
            () => {
                let now = 10;
                const session = startGame(deck, mode, "expert", () => now);
                const answers = new Map(deck.pairs);
                for (let i = 0; i < deck.rounds; i++) {
                    const { board, previewUntil } = session.view();
                    if (board.previewAnswer) {
                        session.act("answer", board.previewAnswer);
                        assert.equal(session.view().completed, i);
                        now = previewUntil;
                        session.act("hide");
                        assert.equal(board.previewAnswer, undefined);
                    }
                    if (board.prompts) session.act("select", board.prompts[0]);
                    const prompt = session.view().board.prompt;
                    const answer = answers.get(prompt);
                    assert.ok(answer);
                    if (board.pieces)
                        assert.deepEqual(
                            board.pieces.toSorted(),
                            [...answer].toSorted(),
                        );
                    const value = board.candidate
                        ? board.candidate === answer
                            ? "yes"
                            : "no"
                        : answer;
                    session.act("answer", value);
                    assert.equal(session.view().feedback.correct, true);
                    answers.delete(prompt);
                    session.act("next");
                }
                assert.equal(session.view().score, deck.rounds);
                assert.equal(session.view().board, null);
            },
        );
    }
}

test("difficulty changes distractors, deadlines and scene clues", () => {
    let now = 0;
    const deck = catalog.games.find((entry) => entry.id === "roman");
    const scene = catalog.games.find((entry) => entry.id === "harbor");
    for (const [difficulty, count, seconds] of [
        ["easy", 3, 30],
        ["standard", 4, 18],
        ["expert", 6, 10],
    ]) {
        const run = startGame(deck, "orbit", difficulty, () => now);
        const { board, deadline } = run.view();
        assert.equal(board.options.length, count);
        assert.equal(deadline, now + seconds * 1000);
        assert.equal(
            startGame(scene, "mystery", difficulty).view().board.hints,
            difficulty === "easy",
        );
        now = deadline;
        run.act("answer", new Map(deck.pairs).get(board.prompt));
        assert.equal(run.view().score, 0);
        assert.equal(run.view().feedback.expired, true);
    }
});

test("pausing freezes the memory preview and timed answer independently", () => {
    let now = 1000;
    const session = startGame(
        catalog.games.find((entry) => entry.modes.includes("memory")),
        "memory",
        "expert",
        () => now,
    );
    for (const [field, action] of [
        ["previewUntil", "hide"],
        ["deadline", "timeout"],
    ]) {
        const end = session.view()[field];
        now = end - 100;
        session.act("pause");
        now += 60000;
        session.act(action);
        assert.equal(session.view().completed, 0);
        session.act("resume");
        assert.equal(session.view()[field], now + 100);
        now += 100;
        session.act(action);
        assert.equal(session.view()[field], 0);
    }
    assert.equal(session.view().feedback.expired, true);
});

test("Library feedback waits and review uses only still-authorized exact missed pairs", () => {
    let now = 100;
    const source = {
        soloOnly: true,
        modes: ["recall", "choice"],
        rounds: 4,
        pairs: [
            ["personal", "one"],
            ["class revoked", "two"],
            ["class edited", "three"],
            ["known", "four"],
        ],
    };
    const session = startGame(source, "recall", "standard", () => now);
    const answers = new Map(source.pairs);
    while (session.view().board) {
        const { prompt } = session.view().board;
        session.act(
            "answer",
            prompt === "known" ? answers.get(prompt) : "wrong",
        );
        assert.equal(session.view().feedbackUntil, 0);
        now += 60000;
        session.act("timeout");
        assert.equal(session.view().feedback.prompt, prompt);
        session.act("next");
    }
    assert.equal(session.view().score, 1);
    assert.equal(session.view().missedCount, 3);
    const fresh = {
        ...source,
        pairs: [
            ["personal", "one"],
            ["class edited", "new answer"],
            ["known", "four"],
            ["newly authored", "five"],
        ],
    };
    const review = session.act("review", fresh);
    assert.equal(review.view().total, 1);
    assert.equal(review.view().board.prompt, "personal");
    review.act("answer", "one");
    review.act("next");
    assert.equal(review.view().score, 1);
    assert.equal(review.view().missedCount, 0);
    assert.equal(review.act("review", fresh), null);
    assert.equal(
        session.act("review", { ...fresh, pairs: fresh.pairs.slice(1) }),
        null,
    );
    assert.equal(session.act("review", { ...fresh, soloOnly: false }), null);
});

test("single missed choice round keeps current authorized distractors", () => {
    const source = {
        soloOnly: true,
        modes: ["choice"],
        rounds: 3,
        pairs: [
            ["one", "1"],
            ["two", "2"],
            ["three", "3"],
        ],
    };
    const session = startGame(source, "choice");
    let missed;
    const answers = new Map(source.pairs);
    while (session.view().board) {
        const { prompt, options } = session.view().board;
        const answer = answers.get(prompt);
        if (!missed) {
            missed = prompt;
            session.act(
                "answer",
                options.find((option) => option !== answer),
            );
        } else session.act("answer", answer);
        session.act("next");
    }
    const review = session.act("review", source);
    assert.equal(review.view().total, 1);
    assert.equal(review.view().board.prompt, missed);
    assert.equal(review.view().board.options.length, 3);
});
