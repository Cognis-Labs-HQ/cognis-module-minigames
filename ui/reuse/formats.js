import { button, element, optionsRow } from "./controls.js";
import { canSelectTerritoryCell } from "./territory.js";

function drawMap(panel, room, translate) {
    const { cells, victory, sudden } = room.map;
    const map = element("div", "map");
    const caption = element(
        "p",
        "victory",
        translate("squad") +
            " " +
            room.team +
            " · " +
            victory.join(" / ") +
            " · " +
            translate("resources") +
            " " +
            room.resources,
    );
    if (sudden) caption.append(" · " + translate("sudden"));
    panel.append(caption, map);
    for (const row of [-2, -1, 0, 1, 2]) {
        const line = element("div", "hexrow");
        cells.forEach((cell, index) => {
            if (cell.row !== row) return;
            const label = (cell.owner || "–") + " · " + cell.defense;
            const control = button("plan", label, String(index));
            control.className = "minigames-hex";
            control.dataset.team = String(cell.owner);
            control.dataset.objective = String(cell.objective);
            control.disabled =
                sudden ||
                room.phase !== "playing" ||
                room.submitted ||
                !canSelectTerritoryCell(cells, room.team, index);
            control.setAttribute("aria-pressed", String(room.target === index));
            control.setAttribute(
                "aria-label",
                [
                    translate("sector"),
                    index + 1,
                    translate("squad"),
                    cell.owner,
                    translate("defense"),
                    cell.defense,
                    cell.objective ? translate("objective") : "",
                ].join(" "),
            );
            line.append(control);
        });
        map.append(line);
    }
}

export function renderStrategy(panel, room, translate) {
    if (room.style === "territory" || room.style === "bastion")
        panel.append(element("p", "strategy", translate(room.style + ".help")));
    if (room.map) drawMap(panel, room, translate);
    if (room.fort) {
        const { health, shield, enemy, boss, required, defeated } = room.fort;
        panel.append(
            element(
                "p",
                "fort",
                [
                    translate("health"),
                    health,
                    translate("shield"),
                    shield,
                    translate(boss ? "boss" : "enemy"),
                    enemy,
                    translate("required"),
                    required,
                    translate("defeated"),
                    defeated,
                    translate("ready"),
                    room.ready,
                ].join(" "),
            ),
        );
    }
    if (
        room.style === "bastion" &&
        (room.phase === "lobby" ||
            (room.phase === "playing" && !room.submitted))
    ) {
        const choices = optionsRow(
            ["attack", "repair", "shield"],
            room.phase === "lobby"
                ? (room.role ?? "attack")
                : (room.target ?? "attack"),
            translate,
            "plan",
        );
        choices.dataset.planPurpose =
            room.phase === "lobby" ? "role" : "action";
        panel.append(choices);
    }
}

export function updateLobbyRoster(panel, room, translate) {
    const seats = panel.querySelector(".minigames-seats");
    if (seats)
        seats.textContent =
            room.ranking.length +
            " / " +
            room.capacity +
            " · " +
            translate("rounds") +
            " " +
            room.total;
    const start = panel.querySelector(".minigames-start");
    if (start)
        start.disabled =
            room.ranking.filter((entry) => !entry.away).length < room.minimum;
}

export function renderLobby(panel, room, translate) {
    panel.append(
        element("p", "invite", translate("invite")),
        element("p", "seats"),
    );
    if (room.host) {
        if (room.invitation) panel.append(element("div", "share"));
        panel.append(
            optionsRow(
                ["easy", "standard", "expert"],
                room.difficulty,
                translate,
                "settings",
            ),
            button("start", translate("start")),
        );
    } else panel.append(element("p", "waiting", translate("waiting")));
}
