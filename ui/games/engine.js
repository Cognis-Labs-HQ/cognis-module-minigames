function randomIndex(size) {
    const range = 2 ** 32;
    const limit = range - (range % size);
    const sample = new Uint32Array(1);
    do crypto.getRandomValues(sample);
    while (sample[0] >= limit);
    return sample[0] % size;
}

function shuffle(values) {
    const result = [...values];
    for (let i = result.length - 1; i > 0; i--) {
        const other = randomIndex(i + 1);
        [result[i], result[other]] = [result[other], result[i]];
    }
    return result;
}

function question(cards) {
    return { prompt: cards[0][0] };
}

function choice(cards, pool) {
    const answer = cards[0][1];
    const others = pool
        .filter((pair) => pair[1] !== answer)
        .map((pair) => pair[1]);
    return {
        ...question(cards),
        options: shuffle([answer, ...shuffle(others).slice(0, 3)]),
    };
}

function match(cards) {
    const group = cards.slice(0, 4);
    return {
        prompts: group.map((pair) => pair[0]),
        options: shuffle(group.map((pair) => pair[1])),
    };
}

export const modes = Object.freeze({
    choice: { prepare: choice },
    recall: { prepare: question },
    match: { prepare: match, selectable: true },
});

export function startGame(game, mode) {
    if (!Object.hasOwn(modes, mode) || !game.modes.includes(mode))
        throw new Error("unknown_game_mode");
    const format = modes[mode];
    const remaining = shuffle(game.pairs).slice(0, game.rounds);
    let score = 0;
    let board = format.prepare(remaining, game.pairs);
    let feedback = null;

    function view() {
        return {
            board,
            feedback,
            score,
            total: game.rounds,
            completed: game.rounds - remaining.length,
        };
    }

    function act(action, value) {
        if (action === "restart") return startGame(game, mode);
        if (feedback && action === "next") {
            feedback = null;
            board = remaining.length
                ? format.prepare(remaining, game.pairs)
                : null;
        } else if (board && !feedback) {
            if (
                action === "select" &&
                format.selectable &&
                board.prompts.includes(value)
            ) {
                board = { ...board, prompt: value };
            }
            if (
                action === "answer" &&
                board.prompt &&
                typeof value === "string" &&
                value.trim() &&
                (!board.options || board.options.includes(value))
            ) {
                const index = remaining.findIndex(
                    (pair) => pair[0] === board.prompt,
                );
                const [, answer] = remaining.splice(index, 1)[0];
                const correct = value.trim().normalize() === answer;
                if (correct) score++;
                feedback = { correct, answer, prompt: board.prompt };
            }
        }
        return { view, act };
    }

    return { view, act };
}
