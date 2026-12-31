import assert from "node:assert/strict";
import test from "node:test";
import { createCatalog } from "../catalog/index.js";
import { validatePack, validatePracticeGame } from "../catalog/validate.js";
import { practiceActor } from "../catalog/personal.js";
import { createRooms } from "../rooms/index.js";
import { createSessions } from "../progression/sessions.js";
import { startGame } from "../../ui/games/engine.js";
import { sequenceParts } from "../../ui/games/modes.js";

const makeGame = (label) => ({
    id: "library-custom",
    title: { en: "My Class" },
    modes: ["choice", "recall"],
    pairs: [
        ["first", label],
        ["second", "another"],
    ],
});

test("personal sources resolve afresh per authorized actor; never appear in public room or progression reads", async () => {
    const alice = { accountId: "alice", role: "user" };
    const bob = { accountId: "bob", role: "teacher" };
    let enabled = true;
    let aliceLabel = "alice class";
    const log = [];
    const source = {
        async read(actor) {
            return {
                games: [
                    makeGame(
                        actor.accountId === "alice"
                            ? aliceLabel
                            : "bob personal",
                    ),
                    { id: "library-invalid" },
                ],
            };
        },
    };
    const contracts = {
        list: () =>
            enabled
                ? [
                      {
                          id: "language:gameSource",
                          owner: "module:language",
                          version: 1,
                      },
                  ]
                : [],
        resolve: () => source,
    };
    const catalog = createCatalog(contracts, (...args) => log.push(args));
    const key = "language/library-custom";
    assert.deepEqual(catalog.read(null), []);
    assert.equal(catalog.read(key), null);
    assert.equal(await catalog.readForActor(key, null), null);
    const [metadata] = await catalog.readForActor(null, alice);
    assert.equal(metadata.key, key);
    assert.equal(metadata.soloOnly, true);
    assert.equal(metadata.pairs, undefined);
    assert.equal(
        (await catalog.readForActor(key, alice)).pairs[0][1],
        "alice class",
    );
    assert.equal(
        (await catalog.readForActor(key, bob)).pairs[0][1],
        "bob personal",
    );
    aliceLabel = "updated after edit";
    assert.equal(
        (await catalog.readForActor(key, alice)).pairs[0][1],
        "updated after edit",
    );
    const rooms = createRooms(catalog);
    assert.throws(
        () =>
            rooms.run("alice", {
                action: "create",
                key,
                mode: "choice",
                style: "race",
                difficulty: "standard",
            }),
        /unavailable/,
    );
    const sessions = createSessions(catalog, {});
    await assert.rejects(
        sessions.play("alice", {
            action: "launch",
            key,
            mode: "choice",
            difficulty: "standard",
            rounds: 2,
        }),
        /invalid/,
    );
    enabled = false;
    assert.equal(await catalog.readForActor(key, alice), null);
    enabled = true;
    assert.equal(
        (await catalog.readForActor(key, alice)).pairs[0][1],
        "updated after edit",
    );
    rooms.dispose();
    sessions.dispose();
    assert.ok(log.some((entry) => entry[1] === "minigames.practice.invalid"));
    assert.equal(
        practiceActor({ sub: "alice", role: "user", purpose: "share" }),
        null,
    );
    assert.equal(practiceActor({ sub: "alice", role: "guest" }), null);
    assert.deepEqual(practiceActor({ sub: "alice", role: "user" }), alice);
});

test("sentence workshop shuffles whole words, preserves punctuation and repeated tokens, and stays untimed", () => {
    const sentences = ["I can't go, can I?", "私は毎日日本語を勉強します。"];
    for (const sentence of sentences) {
        const pieces = sequenceParts(sentence);
        assert.ok(pieces.length >= 2);
        assert.equal(pieces.join(""), sentence);
        const game = startGame(
            {
                modes: ["sequence"],
                pairs: [
                    ["first", sentence],
                    ["second", "I like blue skies."],
                ],
                rounds: 2,
            },
            "sequence",
            "expert",
        );
        const board = game.view().board;
        const answer =
            board.prompt === "first" ? sentence : "I like blue skies.";
        assert.deepEqual(
            board.pieces.toSorted(),
            sequenceParts(answer).toSorted(),
        );
        assert.notEqual(board.pieces.join(""), answer);
        assert.equal(game.view().deadline, 0);
        game.act("answer", answer);
        assert.equal(game.view().feedback.correct, true);
    }
});

test("private practice can sample and answer the last pair of a large authorized deck", (context) => {
    const pairs = Array.from({ length: 1501 }, (_, index) => [
        "prompt-" + index,
        "answer-" + index,
    ]);
    const definition = {
        id: "library-large",
        title: "Large practice",
        modes: ["recall"],
        pairs,
        rounds: 2,
    };
    assert.throws(
        () => validatePack({ id: "language", games: [definition] }),
        /invalid_game_pack/,
    );
    const game = validatePracticeGame(definition, "language");
    assert.equal(game.pairs.length, pairs.length);
    let index = pairs.length - 1;
    context.mock.method(crypto, "getRandomValues", (sample) => {
        sample[0] = index === pairs.length - 1 ? 0 : Math.max(0, index);
        index--;
        return sample;
    });
    const session = startGame(game, "recall", "standard");
    assert.equal(session.view().board.prompt, pairs.at(-1)[0]);
    session.act("answer", pairs.at(-1)[1]);
    assert.equal(session.view().feedback.correct, true);
});
