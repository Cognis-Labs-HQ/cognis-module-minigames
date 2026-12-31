import { readPersonalGames } from "./personal.js";
import { validatePack } from "./validate.js";

export function createCatalog(contracts, log) {
    // Resolve live owners on every read. Cache only immutable, module-lifetime datasets.
    const snapshots = new WeakMap();

    function resolvePack(id, owner) {
        const { games } = contracts.resolve(id, 1);
        if (!snapshots.has(games)) {
            const pack = validatePack({ id: owner, games });
            snapshots.set(games, pack.games);
        }
        return snapshots.get(games);
    }

    function read(key) {
        const [requested, gameId] = key?.split("/") ?? [];
        const result = [];
        for (const { id, owner, version } of contracts.list()) {
            if (version !== 1 || !owner.startsWith("module:")) continue;
            const provider = owner.slice("module:".length);
            if (
                id !== provider + ":gamePack" ||
                (requested && provider !== requested)
            )
                continue;
            try {
                const games = resolvePack(id, provider);
                if (requested) {
                    const game = games.find((entry) => entry.id === gameId);
                    return game ? structuredClone(game) : null;
                }
                for (const { pairs, scene, ...metadata } of games) {
                    result.push({
                        ...structuredClone(metadata),
                        key: provider + "/" + metadata.id,
                    });
                }
            } catch (error) {
                log("error", "minigames.pack.invalid", {
                    operation: "resolvePack",
                    provider,
                });
                if (provider === "minigames") throw error;
            }
        }
        return requested ? null : result;
    }
    async function readForActor(key, actor) {
        const publicGames = read(key);
        if (key)
            return (
                publicGames ??
                (await readPersonalGames(contracts, log, actor, key))
            );
        const personal = await readPersonalGames(contracts, log, actor, null);
        const known = new Set(publicGames.map((game) => game.key));
        return [
            ...publicGames,
            ...personal.filter((game) => !known.has(game.key)),
        ];
    }

    return { read, readForActor };
}
