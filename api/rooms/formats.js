import { shuffle } from "../../ui/reuse/rounds.js";

export const formats = {
    race: { minimum: 2, capacity: 8 },
    team: { minimum: 2, capacity: 8 },
    territory: { minimum: 4, capacity: 24 },
    bastion: { minimum: 2, capacity: 24 },
};

function adjacent(left, right) {
    const horizontal = left.column - right.column;
    const vertical = left.row - right.row;
    return (
        Math.max(
            Math.abs(horizontal),
            Math.abs(vertical),
            Math.abs(horizontal + vertical),
        ) === 1
    );
}

function territory() {
    const cells = [];
    for (let row = -2; row <= 2; row++) {
        for (let column = -2; column <= 2; column++) {
            if (Math.abs(row + column) > 2) continue;
            const owner =
                row === 0 && Math.abs(column) === 2 ? (column < 0 ? 1 : 2) : 0;
            cells.push({
                row,
                column,
                owner,
                defense: owner ? 2 : 0,
                objective: column === 0 && Math.abs(row) < 2,
            });
        }
    }
    return { cells, victory: [0, 0], sudden: false };
}

export function prepareFormat(room) {
    if (room.style === "territory") {
        room.map = territory();
        const players = shuffle([...room.members.values()]);
        players.forEach((player, index) => {
            player.team = player.team || (index % 2) + 1;
            player.resources = 0;
        });
    }
    if (room.style === "bastion") {
        room.fort = { health: 100, shield: 0, defeated: 0 };
        for (const player of room.members.values()) {
            player.role ??= "attack";
            player.ready = 1;
            player.resources = 0;
            player.contribution = 0;
        }
    }
}

export function prepareWave(room) {
    if (!room.fort) return;
    const active =
        [...room.members.values()].filter(
            (player) => room.lastSeen - player.seen < 5000,
        ).length || 1;
    room.fort.boss = room.round % 5 === 0;
    room.fort.required = Math.ceil(active * (room.fort.boss ? 0.6 : 0.25));
    const pressure = { easy: 0.7, standard: 1, expert: 1.25 }[room.difficulty];
    room.fort.enemy = Math.ceil(
        active *
            pressure *
            (0.65 + room.round * 0.05) *
            (room.fort.boss ? 1.4 : 1),
    );
}

export function chooseAction(room, player, value) {
    if (room.map && !room.map.sudden) {
        const cell = room.map.cells[value];
        if (!Number.isInteger(value) || !cell) return false;
        if (
            cell.owner !== player.team &&
            !room.map.cells.some(
                (other) => other.owner === player.team && adjacent(other, cell),
            )
        )
            return false;
        player.target = value;
        return true;
    }
    if (room.fort && ["attack", "repair", "shield"].includes(value)) {
        if (room.phase === "lobby") player.role = value;
        else player.target = value;
        return true;
    }
    return false;
}

function resolveTerritory(room, players) {
    const map = room.map;
    if (map.sudden) {
        const hits = [0, 0];
        for (const player of players)
            if (player.correct) hits[player.team - 1]++;
        if (hits[0] !== hits[1]) map.winner = hits[0] > hits[1] ? 1 : 2;
        return;
    }
    const force = map.cells.map(() => [0, 0]);
    for (const player of players) {
        if (player.correct) player.resources++;
        if (player.resources && player.target !== undefined) {
            force[player.target][player.team - 1]++;
            player.resources--;
        }
    }
    map.cells = map.cells.map((cell, index) => {
        const power = force[index];
        if (!power[0] && !power[1]) return cell;
        const bonus =
            cell.owner &&
            map.cells.some(
                (other) => other.owner === cell.owner && adjacent(cell, other),
            )
                ? 1
                : 0;
        if (cell.owner) power[cell.owner - 1] += cell.defense + bonus;
        if (power[0] === power[1]) return { ...cell, owner: 0, defense: 0 };
        const owner = power[0] > power[1] ? 1 : 2;
        const defense = Math.max(
            1,
            Math.abs(power[0] - power[1]) - (cell.owner === owner ? bonus : 0),
        );
        return { ...cell, owner, defense };
    });
    map.victory = [1, 2].map((team) =>
        map.cells.reduce(
            (score, cell) =>
                score + (cell.owner === team ? (cell.objective ? 3 : 1) : 0),
            0,
        ),
    );
    if (room.round === 10) {
        const [first, second] = map.victory;
        if (first === second) map.sudden = true;
        else map.winner = first > second ? 1 : 2;
    }
}

function resolveBastion(room, players) {
    const fort = room.fort;
    let contributors = 0;
    for (const player of players) {
        if (player.correct) player.resources++;
        if (!player.resources) continue;
        const action = player.target ?? "attack";
        const special = player.role === action && room.round >= player.ready;
        const power = special ? 3 : 1;
        if (special)
            player.ready =
                room.round + { attack: 2, repair: 3, shield: 2 }[action];
        player.resources--;
        player.contribution += power;
        contributors++;
        if (action === "attack") fort.enemy = Math.max(0, fort.enemy - power);
        else if (action === "repair")
            fort.health = Math.min(100, fort.health + power * 4);
        else fort.shield = Math.min(50, fort.shield + power * 5);
    }
    if (!fort.enemy && contributors >= fort.required) fort.defeated++;
    else {
        const damage = (fort.boss ? 40 : 15) + room.round * 2;
        fort.health = Math.max(
            0,
            fort.health - Math.max(0, damage - fort.shield),
        );
        fort.shield = Math.max(0, fort.shield - damage);
    }
}

export function resolveFormat(room) {
    const players = [...room.members.values()];
    if (room.map) resolveTerritory(room, players);
    if (room.fort) resolveBastion(room, players);
    for (const player of players) delete player.target;
}
