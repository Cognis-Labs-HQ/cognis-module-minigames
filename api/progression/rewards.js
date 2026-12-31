import { RoomError } from "../rooms/index.js";
import badges from "../../data/progression/badges.json" with { type: "json" };

const day = 86400000;
const tests = {
    first: () => true,
    perfect: (input) => input.events.every((event) => event.correct),
    hard: (input) =>
        input.difficulty > 1 && input.events.every((event) => event.correct),
    streak: (input) => Number(input.scopes.streak) >= 5,
    victory: (input) => input.scopes.won === "true",
    fortress: (input) =>
        input.scopes.won === "true" && input.scopes.style === "bastion",
    control: (input) =>
        input.scopes.won === "true" && input.scopes.style === "territory",
    ranked: (input) =>
        input.scopes.ranked === "true" && input.scopes.won === "true",
    consistent: (input) => Number(input.scopes.days) >= 3,
};

function activityDays(history, now) {
    const days = new Set(
        history.map(({ activity }) =>
            Math.floor(Date.parse(activity.completedAt) / day),
        ),
    );
    let count = 1;
    while (days.has(Math.floor(now / day) - count)) count++;
    return count;
}

function results(receipts) {
    return receipts.map(({ activity, score }) => ({
        key: activity.scopes.key,
        style: activity.scopes.style,
        level: activity.scopes.level,
        date: activity.completedAt,
        xp: score.xp,
        correct: activity.events.filter((event) => event.correct).length,
        total: activity.events.length,
        streak: Number(activity.scopes.streak),
        won: activity.scopes.won === "true",
    }));
}

function objectives(games, now, weekly) {
    const start =
        Math.floor(now / day) -
        (weekly ? (new Date(now).getUTCDay() + 6) % 7 : 0);
    const period = weekly ? 7 : 1;
    const entries = games.filter(
        (game) =>
            Date.parse(game.date) >= start * day &&
            Date.parse(game.date) < (start + period) * day,
    );
    const measures = [
        ["finish", entries.length, 1],
        ["hits", entries.reduce((sum, game) => sum + game.correct, 0), 5],
        [
            "perfect",
            entries.filter((game) => game.correct === game.total).length,
            1,
        ],
        ["variety", new Set(entries.map((game) => game.key)).size, 2],
        ["streak", entries.filter((game) => game.streak >= 3).length, 1],
        ["hard", entries.filter((game) => game.level === "expert").length, 1],
        ["together", entries.filter((game) => game.style !== "solo").length, 1],
    ];
    return Array.from({ length: weekly ? 5 : 3 }, (_, index) => {
        const [kind, count, goal] =
            measures[(Math.floor(start / period) + index) % measures.length];
        return {
            id: [period, start, kind].join("-"),
            weekly,
            kind,
            count,
            goal: goal * (weekly ? 3 : 1),
            multiplier: weekly ? 2 : 1.5,
            startsAt: start * day,
        };
    });
}

export function progress(history, now) {
    const experience = history.reduce(
        (total, receipt) => total + receipt.score.xp,
        0,
    );
    const games = results(history);
    const level = Math.floor((1 + Math.sqrt(1 + (8 * experience) / 100)) / 2);
    const best = {};
    for (const game of games) {
        const accuracy = Math.round((game.correct / game.total) * 100);
        best[game.key] = Math.max(best[game.key] ?? 0, accuracy);
    }
    const available = [
        ...objectives(games, now, false),
        ...objectives(games, now, true),
    ];
    const used = new Set(
        history.flatMap((receipt) =>
            receipt.score.appliedModifiers.map((modifier) => modifier.id),
        ),
    );
    const boosters = [];
    for (const entry of available) {
        if (entry.count >= entry.goal) boosters.push(entry);
    }
    for (let milestone = 5; milestone <= games.length; milestone += 5)
        boosters.push({
            id: "milestone-" + milestone,
            multiplier: 2,
            startsAt: Date.parse(games[milestone - 1].date),
        });
    return {
        xp: experience,
        level,
        earned: experience - 50 * level * (level - 1),
        required: 100 * level,
        best,
        games: games.reverse(),
        challenges: available,
        boosters: boosters.filter(
            (entry) => !used.has("module:minigames:" + entry.id),
        ),
        achievements: history.flatMap((receipt) => receipt.awards),
    };
}

export function createRewards(ctx) {
    const registry = ctx.getCapability("engagement:achievements");
    const ledger = ctx.getCapability("engagement:ledger");
    const record = ctx.getCapability("engagement:recordActivity");
    if (
        !registry?.register ||
        !ledger?.history ||
        !ledger?.redeemBooster ||
        !record
    )
        return null;
    for (const [id, evaluate] of Object.entries(tests)) {
        registry.register({
            ...badges[id],
            id,
            evaluate,
            icon: "/static/modules/minigames/assets/" + id + ".svg",
        });
    }

    async function dashboard(actor) {
        return progress(await ledger.history(actor), Date.now());
    }

    async function settle(result) {
        const {
            actor,
            key,
            style,
            mode,
            level,
            events,
            id,
            completedAt,
            won,
            ranked,
            booster,
        } = result;
        if (!result.activity) {
            const history = await ledger.history(actor);
            let longest = 0;
            let streak = 0;
            for (const event of events) {
                streak = event.correct ? streak + 1 : 0;
                longest = Math.max(longest, streak);
            }
            const now = Date.parse(completedAt);
            const reward = progress(history, now).boosters.find(
                (entry) => entry.id === booster,
            );
            if (reward) {
                await ledger.redeemBooster(actor, {
                    id: reward.id,
                    multiplier: reward.multiplier,
                    startsAt: new Date(reward.startsAt).toISOString(),
                    endsAt: new Date(reward.startsAt + 365 * day).toISOString(),
                    scopes: { reward: reward.id },
                });
            }
            result.activity = {
                participantId: actor,
                activityId: id,
                completedAt,
                repeatKey: [key, mode, level, style].join(":"),
                difficulty: { easy: 0.75, standard: 1, expert: 1.5 }[level],
                scopes: {
                    key,
                    style,
                    mode,
                    level,
                    streak: String(longest),
                    days: String(activityDays(history, now)),
                    won: String(!!won),
                    ranked: String(!!ranked),
                    reward: reward?.id ?? "",
                },
                events: events.map((event, index) => ({
                    id: id + "-" + index,
                    activityType: mode,
                    correct: event.correct,
                    independentCorrect: event.correct && !event.hinted,
                    hints: event.hinted ? 1 : 0,
                    durationMs: event.durationMs,
                })),
            };
        }
        const receipt = await record(result.activity);
        if (!receipt?.score) throw new RoomError("unavailable");
        const stats = await dashboard(actor);
        return {
            xp: receipt.score.xp,
            awards: receipt.awards,
            best: stats.best[key],
            level: stats.level,
        };
    }
    return { dashboard, settle };
}
