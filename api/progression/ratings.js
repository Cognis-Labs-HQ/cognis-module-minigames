const table = "minigames_ranked_results";

export function season(now) {
    return new Date(now).toISOString().slice(0, 7);
}

export function elo(rating, opponent, outcome) {
    return Math.round(
        rating + 32 * (outcome - 1 / (1 + 10 ** ((opponent - rating) / 400))),
    );
}

export function ratingStore(ctx) {
    const database = ctx.getCapability("db:executor");
    const create = ctx.getCapability("engagement:leaderboards");
    if (!database || !create) return null;
    let ready;
    async function initialize() {
        ready ??= database
            .ensureTable({
                name: table,
                columns: [
                    "account_id",
                    "competition",
                    "season",
                    "match_id",
                    "observed",
                    "rating",
                    "visible",
                ].map((name) => ({
                    name,
                    type: ["rating", "visible"].includes(name)
                        ? "integer"
                        : "text",
                    notNull: true,
                })),
                primaryKey: ["account_id", "competition", "season"],
            })
            .catch((error) => {
                ready = null;
                throw error;
            });
        await ready;
    }

    async function rows(where = []) {
        await initialize();
        return (
            (await database.executeCommand({ table, option: "SELECT", where }))
                .rows ?? []
        );
    }

    async function rating(actor, format, month) {
        const [row] = await rows([
            { column: "account_id", value: actor },
            { column: "competition", value: format },
            { column: "season", value: month },
        ]);
        return Number(row?.rating ?? 1000);
    }

    async function settle(match) {
        await initialize();
        const mean = (team) =>
            (match.players
                .filter((player) => player.team === team)
                .reduce((total, player) => total + player.rating, 0) *
                2) /
            match.players.length;
        const ratings = [mean(1), mean(2)];
        await database.transaction(async (transaction) => {
            for (const player of match.players) {
                if (player.actor === null) continue;
                const outcome = player.abandoned
                    ? 0
                    : match.winner
                      ? Number(player.team === match.winner)
                      : 0.5;
                const score =
                    player.rating +
                    elo(
                        ratings[player.team - 1],
                        ratings[2 - player.team],
                        outcome,
                    ) -
                    ratings[player.team - 1];
                const update = {
                    match_id: match.id,
                    rating: Math.round(score),
                    observed: match.completedAt,
                };
                await transaction.executeCommand({
                    table,
                    option: "INSERT",
                    values: {
                        account_id: player.actor,
                        competition: match.format,
                        season: match.month,
                        visible: 1,
                        ...update,
                    },
                    conflict: {
                        action: "update",
                        target: ["account_id", "competition", "season"],
                        update,
                    },
                });
            }
        });
    }

    async function standings(actor) {
        const groups = new Map();
        const records = await rows();
        const participants = new Set(
            records
                .filter(
                    (row) =>
                        row.competition === "privacy" && Number(row.visible),
                )
                .map((row) => row.account_id),
        );
        const visible = participants.has(actor);
        for (const row of records) {
            if (
                row.competition === "privacy" ||
                !participants.has(row.account_id)
            )
                continue;
            const key = row.competition + "-" + row.season;
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(row);
        }
        const boards = [];
        for (const [id, entries] of groups) {
            const observations = entries.map((entry, index) => ({
                id: "result-" + index,
                definitionId: id,
                criterionId: "rating",
                value: Number(entry.rating),
                participantId: entry.account_id,
                observedAt: entry.observed,
                evidenceEventIds: [entry.match_id + "-" + index],
            }));
            const evidence = new Map(
                observations.map((entry) => [entry.evidenceEventIds[0], entry]),
            );
            const board = create({
                labels: async () => ({
                    you: "self",
                    anonymous: "{{ number }}",
                }),
                validate(definition) {
                    if (definition.kind !== "event")
                        throw new Error("invalid_competition");
                },
                canRead: async () => false,
                evidence: {
                    listEvents: async (viewer, { eventId }) =>
                        [evidence.get(eventId)]
                            .filter(
                                (entry) =>
                                    entry &&
                                    entry.participantId === viewer.accountId,
                            )
                            .map((entry) => ({
                                id: eventId,
                                actorId: entry.participantId,
                                occurredAt: entry.observedAt,
                            })),
                },
            });
            await board.registerDefinition({
                id,
                kind: "event",
                recurring: true,
                optIn: true,
                minimumCohortSize: 1,
                criteria: [
                    {
                        id: "rating",
                        label: { en: "Elo", de: "Elo", id: "Elo", ja: "Elo" },
                        priority: 1,
                        direction: "descending",
                        valueType: "number",
                        minimumEvidence: 1,
                        tieBreak: "participantId",
                        window: { kind: "allTime" },
                        scope: "event",
                    },
                ],
            });
            for (const entry of observations) {
                await board.setParticipation(entry.participantId, id, {
                    optedIn: true,
                });
                await board.submitObservation(
                    { accountId: entry.participantId, role: "user" },
                    entry,
                );
            }
            const result = await board.queryStandings({
                viewerId: actor,
                definitionId: id,
            });
            boards.push({
                month: entries[0].season,
                format: entries[0].competition,
                rows: result.rows.map((row) => ({
                    rank: row.rank,
                    self: row.participant.isViewer,
                    rating: row.criteria.rating,
                })),
            });
        }
        return {
            visible,
            boards: boards.sort((left, right) =>
                right.month.localeCompare(left.month),
            ),
        };
    }

    async function visibility(actor, visible) {
        await initialize();
        await database.executeCommand({
            table,
            option: "INSERT",
            values: {
                account_id: actor,
                competition: "privacy",
                season: "all",
                match_id: "preference",
                observed: new Date().toISOString(),
                rating: 0,
                visible: Number(visible),
            },
            conflict: {
                action: "update",
                target: ["account_id", "competition", "season"],
                update: { visible: Number(visible) },
            },
        });
    }

    async function clear(actor) {
        await initialize();
        await database.executeCommand({
            table,
            option: "DELETE",
            where: actor ? [{ column: "account_id", value: actor }] : [],
        });
    }
    return { rating, settle, standings, visibility, clear };
}
