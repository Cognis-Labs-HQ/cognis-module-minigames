import { renderLobby, renderStrategy, updateLobbyRoster } from "./formats.js";
import { button, element, timer } from "./controls.js";
import { answerControls, feedbackText, promptText } from "../games/boards.js";

export function renderRoomStrategy(panel, room, translate) {
    if (!["territory", "bastion"].includes(room.style)) return;
    const previous = panel.querySelector(".minigames-strategy-controls");
    const focused = panel.ownerDocument.activeElement;
    const focusValue =
        previous?.contains(focused) && focused?.dataset.action === "plan"
            ? focused.value
            : null;
    const controls = element("div", "strategy-controls");
    renderStrategy(controls, room, translate);
    if (previous) previous.replaceWith(controls);
    else panel.append(controls);
    if (focusValue !== null)
        [
            ...controls.querySelectorAll(
                'button[data-action="plan"]:not(:disabled)',
            ),
        ]
            .find((control) => control.value === focusValue)
            ?.focus();
}

export function renderRoom(panel, room, translate, locale) {
    const { phase, mode, code, style, ranking, title, seat, round, total } =
        room;
    const heading = element("div", "room");
    const name = title[locale] || title[locale.split("-")[0]] || title.en;
    heading.append(
        element(
            "strong",
            "roomname",
            name +
                " · " +
                translate(mode) +
                " · " +
                translate(
                    room.ranked ? "rank." + room.ranked : "style." + style,
                ),
        ),
        element(
            "span",
            "identity",
            translate("player") +
                " " +
                seat +
                " · " +
                translate(room.difficulty),
        ),
        element("strong", "pin", translate("code") + " " + code),
    );
    panel.replaceChildren(heading);
    renderRoomStrategy(panel, room, translate);
    if (phase === "lobby") renderLobby(panel, room, translate);
    else if (phase === "finished") {
        const outcome = room.ranked
            ? room.forfeited
                ? translate("rank.forfeit")
                : room.winner
                  ? translate(
                        (room.ranked === "duel" ? "rank." : "rank.team.") +
                            (room.winner === room.team ? "win" : "loss"),
                    )
                  : translate("draw")
            : room.map
              ? translate("winner") +
                " " +
                translate("squad") +
                " " +
                room.map.winner
              : room.fort
                ? translate(room.fort.health > 0 ? "won" : "retry")
                : style === "team"
                  ? translate(room.teamHits >= room.goal ? "won" : "retry")
                  : translate("winner") +
                    " " +
                    ranking
                        .filter((entry) => entry.points === ranking[0].points)
                        .map((entry) => entry.seat)
                        .join(", ");
        const result = element("h2", "finished", outcome);
        result.setAttribute("aria-live", "polite");
        panel.append(result);
    } else {
        const status = element("div", "status", round + " / " + total);
        status.append(timer(room.deadline, translate));
        panel.append(status);
        if (room.feedback)
            status.append(
                element(
                    "p",
                    "feedback",
                    feedbackText(room.feedback, mode, translate),
                ),
            );
        else if (room.submitted) {
            panel.append(element("p", "waiting", translate("submitted")));
            if (style === "team" && !room.boosted)
                panel.append(button("boost", translate("boost")));
        } else {
            panel.append(
                element("p", "roomhelp", translate(mode + ".help")),
                element(
                    "h2",
                    "prompt",
                    promptText(room.board.prompt, translate, mode),
                ),
                answerControls(room, translate),
            );
        }
    }
    if (room.boosted && phase === "playing")
        panel.append(element("p", "boosted", translate("boosted")));
    renderRoomRoster(panel, room, translate);
    const leave = button("leave", translate(room.host ? "end" : "leave"));
    leave.classList.replace(
        "btn-confirm",
        room.host ? "btn-cancel" : "btn-neutral",
    );
    panel.append(leave);
}

export function renderRoomRoster(panel, room, translate) {
    const { phase, style, ranking, seat } = room;
    if (phase === "lobby") updateLobbyRoster(panel, room, translate);
    if (style === "team" && phase !== "lobby") {
        const goalText =
            translate("goal") + " " + room.teamHits + " / " + room.goal;
        const goal = panel.querySelector(".minigames-goal");
        if (goal) goal.textContent = goalText;
        else panel.append(element("strong", "goal", goalText));
    }
    const list = element("ol", "ranking");
    for (const entry of ranking) {
        const score = style === "team" ? entry.hits : entry.points;
        const row = element(
            "li",
            "player",
            translate("player") + " " + entry.seat + " · " + score,
        );
        if (seat === entry.seat) row.setAttribute("aria-current", "true");
        if (entry.team)
            row.append(" · " + translate("squad") + " " + entry.team);
        if (entry.role)
            row.append(
                " · " +
                    translate(entry.role) +
                    " · " +
                    (entry.contribution ?? 0),
            );
        if (entry.connected === false)
            row.append(" · " + translate("reconnecting"));
        if (room.host && entry.seat !== seat && phase !== "finished") {
            const kick = button(
                "kick",
                translate("kick") + " " + entry.seat,
                String(entry.seat),
            );
            kick.classList.replace("btn-confirm", "btn-cancel");
            row.append(kick);
        }
        list.append(row);
    }
    const previous = panel.querySelector(".minigames-ranking");
    const focused = panel.ownerDocument.activeElement;
    const focusedSeat =
        previous?.contains(focused) && focused?.dataset.action === "kick"
            ? focused.value
            : null;
    if (previous) previous.replaceWith(list);
    else panel.append(list);
    if (focusedSeat)
        [...list.querySelectorAll(".minigames-kick")]
            .find((control) => control.value === focusedSeat)
            ?.focus();
}

// Polls are superseded by player actions. Preserve active inputs across unchanged snapshots.
export function roomConnection({
    client,
    signal,
    render,
    renderRoster,
    renderRoundControls,
    recover,
    report,
    onBoost,
    shared,
}) {
    let room;
    let revision = 0;
    let handle;
    let connectedAt = Date.now();
    signal.addEventListener("abort", () => clearTimeout(handle), {
        once: true,
    });

    function schedule(delay = 900) {
        clearTimeout(handle);
        if (signal.aborted || !room || room.phase === "finished") return;
        handle = setTimeout(() => void poll(), delay);
    }

    async function poll() {
        const request = revision + 1;
        try {
            await send({ action: "poll" });
        } catch (error) {
            if (signal.aborted || request !== revision) return;
            clearTimeout(handle);
            if (
                (error.roomCode && error.roomCode !== "error") ||
                Date.now() - connectedAt >= 60000
            ) {
                room = null;
                render();
                report(error);
                return;
            }
            report(error, false);
            try {
                await recover();
            } catch (recoveryError) {
                if (!signal.aborted && request === revision)
                    report(recoveryError, false);
            } finally {
                if (!signal.aborted && request === revision) schedule(3000);
            }
        }
    }

    async function send(command) {
        const request = ++revision;
        clearTimeout(handle);
        try {
            const snapshot = await client.room({
                command: { code: room?.code, round: room?.round, ...command },
                signal,
                shared: shared && !room?.host,
            });
            if (signal.aborted || revision !== request) return;
            connectedAt = Date.now();
            const changed =
                command.action !== "poll" ||
                room.difficulty !== snapshot.difficulty ||
                room.invitation !== snapshot.invitation ||
                room.phase !== snapshot.phase ||
                room.round !== snapshot.round ||
                room.submitted !== snapshot.submitted;
            const rosterChanged =
                !changed &&
                JSON.stringify(room.ranking) !==
                    JSON.stringify(snapshot.ranking);
            if (!changed && snapshot.boosted && !room.boosted) {
                onBoost(snapshot.remainingMs);
            }
            const showBoost =
                room?.submitted && room?.boosted !== snapshot?.boosted;
            // Moderation and strategy updates can leave the answerable board
            // unchanged. Retain its live DOM (including composition/tiles),
            // but rebuild it when the server advances or locks the round.
            const sameAnswerableRound =
                ["plan", "kick"].includes(command.action) &&
                room?.code === snapshot?.code &&
                room?.phase === "playing" &&
                snapshot?.phase === "playing" &&
                room.round === snapshot.round &&
                room.difficulty === snapshot.difficulty &&
                room.mode === snapshot.mode &&
                room.style === snapshot.style &&
                room.seat === snapshot.seat &&
                room.host === snapshot.host &&
                room.invitation === snapshot.invitation &&
                !room.submitted &&
                !snapshot.submitted &&
                Boolean(room.board) &&
                JSON.stringify(room.board) === JSON.stringify(snapshot.board);
            if (sameAnswerableRound && snapshot.boosted && !room.boosted)
                onBoost(snapshot.remainingMs);
            room = snapshot && {
                ...snapshot,
                deadline: Date.now() + snapshot.remainingMs,
            };
            if (sameAnswerableRound && renderRoundControls)
                renderRoundControls();
            else if (changed || showBoost) render();
            else if (rosterChanged) renderRoster();
        } catch (error) {
            if (request === revision) throw error;
        } finally {
            if (request === revision) schedule();
        }
    }
    return { send, current: () => room };
}
