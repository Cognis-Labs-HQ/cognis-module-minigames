import { modes as gameModes } from "../../ui/games/engine.js";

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

function gameDefinition({
    id,
    title,
    tags = [],
    modes = ["choice"],
    pairs,
    rounds,
}) {
    const cards = list(pairs, 1000, (pair) => {
        ensure(Array.isArray(pair) && pair.length === 2);
        return Array.from(pair, label);
    });
    ensure(cards.length >= 2);
    distinct(cards.map(([question]) => question));
    distinct(cards.map(([, answer]) => answer));
    const formats = distinct(list(modes, 16, identifier));
    ensure(
        formats.length &&
            formats.every((mode) => Object.hasOwn(gameModes, mode)),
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
    };
}

export function validatePack({ id, games }) {
    const entries = list(games, 100, gameDefinition);
    ensure(entries.length);
    distinct(entries.map((game) => game.id));
    return { id: identifier(id), games: entries };
}
