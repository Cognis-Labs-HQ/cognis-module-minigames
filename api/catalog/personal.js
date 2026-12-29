import { validatePack } from "./validate.js";

export function practiceActor(claims) {
    const accountId = claims?.accountId ?? claims?.sub;
    const role = claims?.role;
    if (
        claims?.purpose === "share" ||
        typeof accountId !== "string" ||
        !accountId.trim() ||
        !["user", "teacher", "moderator", "admin", "owner"].includes(role)
    )
        return null;
    return Object.freeze({ accountId, role });
}

export async function readPersonalGames(contracts, log, actor, key) {
    if (!actor) return key ? null : [];
    const [requested, gameId] = key?.split("/") ?? [];
    if (requested && !gameId?.startsWith("library-")) return null;
    const providers = contracts
        .list()
        .filter(
            ({ id, owner, version }) =>
                version === 1 &&
                owner.startsWith("module:") &&
                id === owner.slice("module:".length) + ":gameSource" &&
                (!requested || owner === "module:" + requested),
        );
    const packs = await Promise.all(
        providers.map(async ({ id, owner }) => {
            const provider = owner.slice("module:".length);
            const games = [];
            try {
                const source = contracts.resolve(id, 1);
                const result = await source.read(actor);
                if (!Array.isArray(result?.games) || result.games.length > 100)
                    throw new Error("invalid_game_pack");
                const identifiers = result.games.map((game) => game?.id);
                for (const game of result.games) {
                    try {
                        if (
                            typeof game?.id !== "string" ||
                            !game.id.startsWith("library-") ||
                            identifiers.filter(
                                (identifier) => identifier === game.id,
                            ).length !== 1
                        )
                            throw new Error("invalid_game_pack");
                        if (requested && game.id !== gameId) continue;
                        const validated = validatePack({
                            id: provider,
                            games: [game],
                        }).games[0];
                        games.push({
                            ...validated,
                            key: provider + "/" + validated.id,
                            soloOnly: true,
                        });
                    } catch {
                        log("error", "minigames.practice.invalid", {
                            operation: "validate",
                            provider,
                        });
                    }
                }
            } catch {
                log("error", "minigames.practice.unavailable", {
                    operation: "read",
                    provider,
                });
            }
            return games;
        }),
    );
    const games = packs.flat();
    if (requested) return games[0] ?? null;
    return games.map(({ pairs, scene, ...metadata }) => metadata);
}
