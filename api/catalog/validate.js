import { modes as gameModes } from "../../ui/games/modes.js";

function ensure(condition) {
    if (!condition) throw new TypeError("invalid_game_pack");
}

function identifier(value) {
    ensure(
        typeof value === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value),
    );
    return value;
}

function label(value) {
    ensure(typeof value === "string" && value.trim() && value.length <= 200);
    return value.trim().normalize();
}

function list(values, maximum, convert) {
    ensure(Array.isArray(values) && values.length <= maximum);
    return Array.from(values, convert);
}

function distinct(values) {
    ensure(new Set(values).size === values.length);
    return values;
}

function titles(value) {
    if (typeof value === "string") return { en: label(value) };
    ensure(
        value && Object.hasOwn(value, "en") && Object.keys(value).length <= 32,
    );
    return Object.fromEntries(
        Object.entries(value).map(([locale, title]) => {
            ensure(
                /^[a-z]{2,3}(-[a-zA-Z0-9]{1,8})*$/.test(locale) &&
                    locale.length <= 40,
            );
            return [locale, label(title)];
        }),
    );
}

function readScene({ image, targets }, owner, cards) {
    ensure(
        typeof image === "string" &&
            image.length <= 160 &&
            /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:svg|png|webp|jpe?g)$/.test(
                image,
            ),
    );
    ensure(targets && typeof targets === "object" && !Array.isArray(targets));
    const entries = Object.entries(targets);
    ensure(entries.length >= 2 && entries.length <= 64);
    const spots = Object.fromEntries(
        entries.map(([name, rectangle]) => {
            ensure(
                label(name) === name &&
                    Array.isArray(rectangle) &&
                    rectangle.length === 4,
            );
            const [left, top, width, height] = Array.from(rectangle);
            ensure(
                Array.from(rectangle).every(Number.isFinite) &&
                    width >= 2 &&
                    height >= 2,
            );
            ensure(
                left >= width / 2 &&
                    left + width / 2 <= 100 &&
                    top >= height / 2 &&
                    top + height / 2 <= 100,
            );
            return [name, [left, top, width, height]];
        }),
    );
    ensure(cards.every(([, answer]) => Object.hasOwn(spots, answer)));
    return { image: "/static/modules/" + owner + "/" + image, targets: spots };
}

function gameDefinition(
    { id, title, tags = [], modes = ["choice"], pairs, rounds, scene },
    owner,
    maximumPairs = 1000,
) {
    const cards = list(pairs, maximumPairs, (pair) => {
        ensure(Array.isArray(pair) && pair.length === 2);
        return Array.from(pair, label);
    });
    ensure(cards.length >= 2);
    distinct(cards.map(([question]) => question));
    distinct(cards.map(([, answer]) => answer));
    const picture = scene === undefined ? null : readScene(scene, owner, cards);
    const formats = distinct(list(modes, 16, identifier));
    ensure(
        formats.length &&
            formats.every(
                (mode) =>
                    Object.hasOwn(gameModes, mode) &&
                    (gameModes[mode].validate?.(cards, picture) ?? true),
            ),
    );
    const count = rounds === undefined ? Math.min(10, cards.length) : rounds;
    ensure(Number.isInteger(count) && count >= 2 && count <= cards.length);
    return {
        id: identifier(id),
        title: titles(title),
        tags: list(tags, 16, label),
        modes: formats,
        rounds: count,
        pairs: cards,
        ...(picture ? { scene: picture } : {}),
    };
}

export function validatePack({ id, games }) {
    const owner = identifier(id);
    const entries = list(games, 100, (game) => gameDefinition(game, owner));
    ensure(entries.length);
    distinct(entries.map((game) => game.id));
    return { id: owner, games: entries };
}

// Live Library content is already scoped by its authorized server provider.
// It has no caller-requested pair limit. Keep the published static v1 pack
// contract unchanged, including its explicit 1,000-pair maximum.
export function validatePracticeGame(game, owner) {
    return gameDefinition(game, identifier(owner), Infinity);
}
