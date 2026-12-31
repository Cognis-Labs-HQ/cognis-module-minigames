export function finishMatch(room, now) {
    const participants = [...room.members.values()];
    const highest = Math.max(...participants.map((player) => player.points));
    const teamHits = participants.reduce((sum, player) => sum + player.hits, 0);
    room.phase = "finished";
    room.completedAt = new Date(now).toISOString();
    if (room.ranked) {
        const match = room.ranked;
        match.completedAt = room.completedAt;
        const forfeits = new Set(
            match.players
                .filter((entry) => entry.abandoned)
                .map((entry) => entry.team),
        );
        const winners = participants.filter(
            (player) => player.points === highest,
        );
        match.winner =
            forfeits.size === 1
                ? 3 - [...forfeits][0]
                : forfeits.size > 1
                  ? 0
                  : room.map
                    ? (room.map.winner ?? 0)
                    : winners.length === 1
                      ? winners[0].team
                      : 0;
    }
    for (const player of participants) {
        player.won = room.ranked
            ? room.ranked.winner === player.team
            : room.map
              ? room.map.winner === player.team
              : room.fort
                ? room.fort.health > 0
                : room.style === "team"
                  ? teamHits >=
                    Math.ceil(room.game.rounds * room.initialSize * 0.7)
                  : player.points === highest;
    }
}

export async function settleMatch(room, rewards, queues) {
    if (room.ranked && !room.settled) {
        await queues.settle(room.ranked);
        room.settled = true;
    }
    if (!rewards) return;
    for (const [actor, player] of room.members) {
        if (
            !actor.startsWith("account:") ||
            player.rewards ||
            !player.events.length ||
            player.abandoned ||
            !player.answered
        )
            continue;
        player.result ??= {
            actor: actor.slice("account:".length),
            id: room.id + "-" + player.seat,
            completedAt: room.completedAt,
            events: player.events,
            key: room.key,
            mode: room.mode,
            style: room.style,
            level: room.difficulty,
            won: player.won,
            ranked: !!room.ranked,
        };
        player.rewards = await rewards.settle(player.result);
    }
}
