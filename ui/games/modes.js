import { shuffle } from "../reuse/rounds.js";

function choice({ game, prompt, answer, settings }) {
    const others = game.pairs
        .filter((pair) => pair[1] !== answer)
        .map((pair) => pair[1]);
    return {
        prompt,
        options: shuffle([answer, ...shuffle(others, settings.choices - 1)]),
    };
}

function match({ remaining, settings }) {
    const group = remaining.slice(0, settings.choices);
    return {
        prompts: group.map((pair) => pair[0]),
        options: shuffle(group.map((pair) => pair[1])),
    };
}

function tiles({ prompt, answer }) {
    const letters = Array.from(
        new Intl.Segmenter().segment(answer),
        (entry) => entry.segment,
    );
    const pieces = shuffle(letters);
    if (pieces.join("") === answer) pieces.push(pieces.shift());
    return { prompt, pieces };
}

const wordSegmenter = new Intl.Segmenter(undefined, { granularity: "word" });

export function sequenceParts(answer) {
    const parts = [];
    let prefix = "";
    for (const { segment, isWordLike } of wordSegmenter.segment(answer)) {
        if (isWordLike) {
            parts.push(prefix + segment);
            prefix = "";
        } else if (parts.length) {
            parts[parts.length - 1] += segment;
        } else prefix += segment;
    }
    return parts;
}

function sequence({ prompt, answer }) {
    const parts = sequenceParts(answer);
    const pieces = shuffle(parts);
    if (pieces.join("") === answer) pieces.push(pieces.shift());
    return { prompt, pieces };
}

function verdict({ game, prompt, answer }) {
    const wrong = shuffle(
        game.pairs.filter((pair) => pair[1] !== answer),
        1,
    )[0][1];
    return {
        prompt,
        candidate: shuffle([answer, wrong])[0],
        options: ["yes", "no"],
    };
}

export const modes = Object.freeze({
    choice: { prepare: choice },
    recall: { prepare: ({ prompt }) => ({ prompt }) },
    match: { prepare: match, selectable: true, soloOnly: true },
    orbit: {
        prepare: choice,
        timed: true,
        validate: (cards) => cards.every(([, answer]) => answer.length <= 16),
    },
    mystery: {
        prepare: ({ game, prompt, settings }) => ({
            prompt,
            scene: game.scene ?? "harbor",
            hints: settings.choices === 3,
        }),
        validate: (cards, picture) =>
            Boolean(picture) ||
            cards.every(([, answer]) => Object.hasOwn(harbor, answer)),
    },
    tiles: {
        prepare: tiles,
        validate: (cards) =>
            cards.every(
                ([, answer]) => answer.length >= 2 && answer.length <= 32,
            ),
    },
    sequence: {
        prepare: sequence,
        soloOnly: true,
        untimed: true,
        validate: (cards) =>
            cards.every(([, answer]) => {
                const parts = sequenceParts(answer);
                return (
                    parts.length >= 2 &&
                    parts.length <= 24 &&
                    parts.join("") === answer
                );
            }),
    },
    verdict: {
        prepare: verdict,
        solution: (board, answer) =>
            board.candidate === answer ? "yes" : "no",
    },
    memory: {
        prepare: (context) => ({
            ...choice(context),
            preview: context.settings.preview,
            previewAnswer: context.answer,
        }),
        soloOnly: true,
    },
});

// Percent coordinates refer to the fixed viewBox of the module-owned illustration.
export const harbor = Object.freeze({
    moon: [16, 16, 12, 21],
    balloon: [62, 17, 12, 29],
    beacon: [85, 35, 11, 37],
    gull: [39, 22, 11, 13],
    boat: [28, 61, 23, 38],
    fish: [63, 81, 14, 18],
    buoy: [82, 70, 9, 19],
    anchor: [12, 87, 10, 19],
    crab: [43, 90, 12, 16],
});
