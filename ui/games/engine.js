import { modes } from "./modes.js";
import {
    accepts,
    difficulties,
    duration,
    makeRound,
    shuffle,
} from "../reuse/rounds.js";

export function startGame(
    game,
    mode,
    difficulty = "standard",
    now = Date.now,
    reviewPairs,
) {
    if (
        !Object.hasOwn(modes, mode) ||
        !game.modes.includes(mode) ||
        !Object.hasOwn(difficulties, difficulty)
    )
        throw new Error("unknown_game_mode");
    const format = modes[mode];
    const remaining = shuffle(reviewPairs ?? game.pairs).slice(
        0,
        reviewPairs?.length ?? game.rounds,
    );
    const total = remaining.length;
    const missed = [];
    const durationMs = duration(format, difficulty);
    let score = 0;
    let streak = 0;
    let longest = 0;
    let pausedAt = null;
    let feedbackUntil = 0;
    let board;
    let feedback;
    let deadline;
    let previewUntil;

    function prepare() {
        feedback = null;
        feedbackUntil = 0;
        board = remaining.length
            ? makeRound(game, format, remaining, difficulty).board
            : null;
        previewUntil = board?.preview ? now() + board.preview * 1000 : 0;
        deadline =
            durationMs && board ? (previewUntil || now()) + durationMs : 0;
    }

    function view() {
        return {
            board,
            feedback,
            score,
            longest,
            feedbackUntil,
            paused: pausedAt !== null,
            total,
            completed: total - remaining.length,
            ...(game.soloOnly && !board && !feedback
                ? { missedCount: missed.length }
                : {}),
            deadline,
            previewUntil,
            durationMs,
            difficulty,
            mode,
        };
    }

    function act(action, value) {
        if (action === "restart") return startGame(game, mode, difficulty, now);
        if (action === "review" && game.soloOnly && !board && !feedback) {
            // Reconcile the exact missed pairs against the newly authorized deck.
            // Changed or revoked content never enters a new review session.
            if (!value?.soloOnly || !value.modes.includes(mode)) return null;
            const missedAnswers = new Map(missed);
            const eligible = value.pairs.filter(
                ([prompt, answer]) => missedAnswers.get(prompt) === answer,
            );
            return eligible.length
                ? startGame(value, mode, difficulty, now, eligible)
                : null;
        }
        if (pausedAt !== null) {
            if (action === "resume") {
                const elapsed = now() - pausedAt;
                if (deadline) deadline += elapsed;
                if (previewUntil) previewUntil += elapsed;
                if (feedbackUntil) feedbackUntil += elapsed;
                pausedAt = null;
            }
        } else if (action === "pause" && (feedback || board)) pausedAt = now();
        else if (feedback && action === "next") prepare();
        else if (board && !feedback) {
            const expired = deadline > 0 && now() >= deadline;
            if (
                action === "select" &&
                format.selectable &&
                board.prompts.includes(value)
            )
                board = { ...board, prompt: value };
            if (action === "hide" && previewUntil && now() >= previewUntil) {
                delete board.previewAnswer;
                previewUntil = 0;
            }
            if (
                expired ||
                (action === "answer" &&
                    !previewUntil &&
                    board.prompt &&
                    typeof value === "string" &&
                    value.trim() &&
                    (!board.options || board.options.includes(value)))
            ) {
                const index = board.prompt
                    ? remaining.findIndex((pair) => pair[0] === board.prompt)
                    : 0;
                const [prompt, answer] = remaining.splice(index, 1)[0];
                const correct =
                    !expired &&
                    accepts(format.solution?.(board, answer) ?? answer, value);
                if (correct) score++;
                else if (game.soloOnly) missed.push([prompt, answer]);
                streak = correct ? streak + 1 : 0;
                longest = Math.max(streak, longest);
                feedbackUntil = game.soloOnly
                    ? 0
                    : now() + difficulties[difficulty].feedbackMs;
                feedback = {
                    correct,
                    answer,
                    prompt,
                    expired,
                    customScene: Boolean(game.scene),
                };
                deadline = 0;
                previewUntil = 0;
            }
        }
        return { view, act };
    }

    prepare();
    return { view, act };
}
