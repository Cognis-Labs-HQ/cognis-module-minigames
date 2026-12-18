// Pure round rules are shared by local sessions and authoritative room play.
export const difficulties = Object.freeze({
    easy: { choices: 3, seconds: 30, preview: 6 },
    standard: { choices: 4, seconds: 18, preview: 4 },
    expert: { choices: 6, seconds: 10, preview: 2 },
});

function randomIndex(size) {
    const range = 2 ** 32;
    const limit = range - (range % size);
    const sample = new Uint32Array(1);
    do crypto.getRandomValues(sample);
    while (sample[0] >= limit);
    return sample[0] % size;
}

export function shuffle(values, count = values.length) {
    const result = [...values];
    const start = Math.max(0, values.length - count);
    for (let i = result.length - 1; i >= Math.max(1, start); i--) {
        const other = randomIndex(i + 1);
        [result[i], result[other]] = [result[other], result[i]];
    }
    return start ? result.slice(start) : result;
}

export function accepts(answer, value) {
    return typeof value === "string" && value.trim().normalize() === answer;
}

export function duration(mode, difficulty, multiplayer = false) {
    const seconds = difficulties[difficulty].seconds;
    return multiplayer || mode.timed || difficulty === "expert"
        ? seconds * 1000
        : 0;
}

export function makeRound(game, format, remaining, difficulty) {
    const [prompt, answer] = remaining[0];
    const settings = difficulties[difficulty];
    const board = format.prepare({ game, remaining, prompt, answer, settings });
    return {
        board,
        answer: format.solution?.(board, answer) ?? answer,
        explanation: answer,
    };
}

export function award(correct, remainingMs, durationMs) {
    return correct
        ? 100 +
              Math.floor(
                  50 * Math.max(0, Math.min(1, remainingMs / durationMs)),
              )
        : 0;
}
