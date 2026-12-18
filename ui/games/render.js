import { button, element, optionsRow, timer } from "../reuse/controls.js";
import { answerControls, promptText, feedbackText } from "./boards.js";
import { modes } from "./modes.js";
import { difficulties } from "../reuse/rounds.js";

function joinForm(translate) {
    const form = element("form", "join");
    const input = element("input", "code");
    input.required = true;
    input.maxLength = 8;
    input.pattern = "[A-Fa-f0-9]{8}";
    input.placeholder = translate("code");
    input.setAttribute("aria-label", input.placeholder);
    input.autocomplete = "off";
    const submit = element("button", "joinbutton", translate("join"));
    submit.classList.add("btn-confirm");
    form.append(input, submit);
    return form;
}

export function renderSetup(panel, mode, difficulty, translate) {
    const back = element("a", "back", translate("back"));
    back.href = "/games";
    const formats = modes[mode].soloOnly ? ["solo"] : ["solo", "race", "team"];
    const levels = optionsRow(
        Object.keys(difficulties),
        difficulty,
        translate,
        "level",
    );
    levels.classList.add("minigames-levels");
    const start = optionsRow(formats, null, translate, "launch");
    start.classList.add("minigames-formats");
    panel.replaceChildren(
        back,
        element("strong", "leveltitle", translate("difficulty")),
        levels,
        element("p", "rule", translate(difficulty + ".help")),
        start,
    );
    if (formats.length > 1)
        panel.append(element("p", "rule", translate("rooms.help")));
}

export function renderCatalog(panel, games, filter, translate) {
    const input = element("input", "filter");
    input.type = "search";
    input.placeholder = translate("filter");
    input.setAttribute("aria-label", input.placeholder);
    input.value = filter;
    const list = element("div", "list");
    for (const game of games) {
        const link = element("a", "card");
        link.href = game.url;
        link.dataset.mode = game.mode;
        const badge = element(
            "span",
            "badge",
            game.rounds + " " + translate("rounds"),
        );
        badge.dir = "auto";
        link.dataset.search = game.searchText.toLowerCase();
        link.append(
            badge,
            element("strong", "title", game.label),
            element("span", "detail", game.description),
        );
        list.append(link);
    }
    panel.replaceChildren(
        joinForm(translate),
        input,
        list,
        element("p", "empty", translate("empty")),
    );
    filterCatalog(panel, filter);
}

export function filterCatalog(panel, filter) {
    const cards = panel.querySelectorAll(".minigames-card");
    let visible = 0;
    for (const card of cards) {
        card.hidden = !card.dataset.search.includes(
            filter.trim().toLowerCase(),
        );
        if (!card.hidden) visible++;
    }
    panel.querySelector(".minigames-empty").hidden = visible > 0;
}

export function renderGame(panel, state, translate) {
    const back = element("a", "back", translate("back"));
    back.href = "/games";
    const session =
        panel.querySelector(".minigames-session") ?? element("div", "session");
    const turn =
        state?.board && !state.feedback
            ? (session.querySelector(".minigames-turn") ??
              element("div", "turn"))
            : null;
    panel.replaceChildren(back);
    if (!state) {
        panel.append(element("p", "missing", translate("missing")));
        return;
    }
    const { board, feedback, completed, score, total } = state;
    const progress = element("progress", "progress");
    progress.max = total;
    progress.value = completed;
    progress.setAttribute("aria-label", translate("progress"));
    const status = element("div", "status");
    status.setAttribute("role", "status");
    status.append(
        element(
            "strong",
            "score",
            translate("score") + " " + score + " / " + total,
        ),
    );
    if (feedback || board) {
        session.replaceChildren(progress);
        panel.append(session);
    } else {
        status.classList.add("minigames-result");
        panel.append(progress, status);
    }
    if (state.deadline || state.previewUntil)
        status.append(timer(state.previewUntil || state.deadline, translate));
    if (feedback) {
        status.append(
            element(
                "p",
                "feedback",
                feedbackText(feedback, state.mode, translate),
            ),
        );
        session.append(
            status,
            button("next", translate(completed === total ? "finish" : "next")),
        );
    } else if (board) {
        if (board.prompt)
            status.append(
                element("h2", "prompt", promptText(board.prompt, translate)),
            );
        turn.replaceChildren(status, answerControls(state, translate));
        session.append(turn);
    } else {
        status.append(element("h2", "finished", translate("finished")));
        panel.append(button("restart", translate("restart")));
    }
}
