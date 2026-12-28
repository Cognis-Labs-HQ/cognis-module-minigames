import { randomUUID } from "node:crypto";
import { RoomError } from "../rooms/index.js";
import { season } from "./ratings.js";

const sizes = { duel: 2, territory: 8 };

export function balance(players) {
    const half = players.length / 2;
    const total = players.reduce((sum, player) => sum + player.rating, 0);
    let difference = Infinity;
    let best;
    for (let mask = 1; mask < 2 ** players.length; mask += 2) {
        const group = players.filter((_, index) => mask & (1 << index));
        if (group.length !== half) continue;
        const gap = Math.abs(
            total - 2 * group.reduce((sum, player) => sum + player.rating, 0),
        );
        if (gap < difference) {
            difference = gap;
            best = group;
        }
    }
    return players.map((player) => ({
        actor: player.actor,
        rating: player.rating,
        team: best.includes(player) ? 1 : 2,
    }));
}

export function createQueues(store, rooms, clock = Date.now) {
    const entries = new Map();
    const active = new Map();
    const enqueues = new Map();
    // A shared daily pool avoids advantages from optional language providers.
    const packs = [
        "minigames/roman",
        "minigames/squares",
        "minigames/powers-of-two",
        "minigames/binary-numbers",
        "minigames/metric-length",
        "minigames/atomic-numbers",
        "minigames/hexadecimal",
        "minigames/metric-capacity",
        "minigames/logic-tables",
    ];
    function cancelEnqueue(actor) {
        const attempt = enqueues.get(actor);
        if (attempt) {
            attempt.cancelled = true;
            enqueues.delete(actor);
        }
    }

    function cancel(entry) {
        entries.delete(entry.actor);
        for (const peer of entry.group ?? []) {
            peer.ready = false;
            delete peer.group;
        }
    }

    function sweep() {
        const now = clock();
        const expired = [...entries.values()].filter(
            (entry) =>
                now - entry.seen >= 60000 ||
                entry.month !== season(now) ||
                (entry.group && now >= entry.expires && !entry.ready),
        );
        for (const entry of expired) cancel(entry);
        for (const entry of entries.values()) {
            if (entry.group) continue;
            const range = 75 + Math.floor((now - entry.since) / 10000) * 50;
            const group = [
                entry,
                ...[...entries.values()]
                    .filter(
                        (peer) =>
                            peer !== entry &&
                            !peer.group &&
                            entry.format === peer.format &&
                            Math.abs(entry.rating - peer.rating) <= range,
                    )
                    .slice(0, sizes[entry.format] - 1),
            ];
            if (group.length === sizes[entry.format])
                for (const player of group) {
                    player.group = group;
                    player.expires = now + 30000;
                }
        }
    }

    async function command(actor, { action, format }) {
        sweep();
        if (active.has(actor)) return { code: active.get(actor) };
        let entry = entries.get(actor);
        if (action === "cancel") {
            cancelEnqueue(actor);
            if (entry) cancel(entry);
            return {};
        }
        if (action === "enqueue" && !entry) {
            if (
                !Object.hasOwn(sizes, format) ||
                typeof format !== "string" ||
                entries.size + enqueues.size >= 5000
            )
                throw new RoomError("invalid");
            if (enqueues.has(actor)) throw new RoomError("waiting");
            const now = clock();
            const month = season(now);
            const attempt = {};
            enqueues.set(actor, attempt);
            let rating;
            try {
                rating = await store.rating(actor, format, month);
                if (attempt.cancelled) throw new RoomError("unavailable");
            } finally {
                if (enqueues.get(actor) === attempt) enqueues.delete(actor);
            }
            if (
                entries.has(actor) ||
                active.has(actor) ||
                season(clock()) !== month
            )
                throw new RoomError("waiting");
            entry = {
                actor,
                format,
                since: now,
                seen: clock(),
                month,
                rating,
                ready: false,
            };
            entries.set(actor, entry);
            sweep();
        }
        if (!entry) return {};
        entry.seen = clock();
        if (action === "ready" && entry.group) {
            entry.ready = true;
            if (entry.group.every((peer) => peer.ready)) {
                const match = {
                    id: randomUUID(),
                    month: entry.month,
                    format: entry.format,
                    players: balance(entry.group),
                };
                let code;
                try {
                    code = rooms.ranked(
                        match,
                        packs[Math.floor(clock() / 86400000) % packs.length],
                    );
                } catch (error) {
                    // No room was allocated. Keep the final confirmation
                    // available instead of leaving a permanently ready group.
                    entry.ready = false;
                    throw error;
                }
                for (const peer of entry.group) {
                    entries.delete(peer.actor);
                    active.set(peer.actor, code);
                }
                return { code };
            }
        }
        const waiting = [...entries.values()].filter(
            (peer) => peer.format === entry.format,
        ).length;
        return {
            format: entry.format,
            rating: entry.rating,
            estimate: Math.max(1, sizes[entry.format] - waiting) * 15,
            confirm: !!entry.group,
            ready: entry.ready,
            remaining: entry.group
                ? Math.ceil((entry.expires - clock()) / 1000)
                : 0,
        };
    }
    async function settle(match) {
        await store.settle(match);
        for (const player of match.players)
            if (player.actor !== null) active.delete(player.actor);
    }
    return {
        command,
        sweep,
        settle,
        removeAccount(actor) {
            cancelEnqueue(actor);
            const entry = entries.get(actor);
            if (entry) cancel(entry);
            active.delete(actor);
        },
        dispose() {
            for (const attempt of enqueues.values()) attempt.cancelled = true;
            enqueues.clear();
            entries.clear();
            active.clear();
        },
    };
}
