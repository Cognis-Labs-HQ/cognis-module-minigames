import { button, element, optionsRow, timer } from "../reuse/controls.js";
import { answerControls, promptText, feedbackText } from "./boards.js";
import { modes } from "./modes.js";
import { difficulties } from "../reuse/rounds.js";
import { catalogLabels } from "../reuse/catalog-labels.js";

const artwork = new Map([
    ["minigames/roman", ["ⅩⅣ", "numbers"]],
    ["minigames/squares", ["▦²", "numbers"]],
    ["minigames/fractions", ["◑ ½", "numbers"]],
    ["minigames/powers-of-two", ["2ⁿ", "numbers"]],
    ["minigames/binary-numbers", ["1010₂", "numbers"]],
    ["minigames/metric-length", ["↔", "numbers"]],
    ["minigames/hexadecimal", ["A₁₆", "numbers"]],
    ["minigames/metric-capacity", ["mL", "numbers"]],
    ["minigames/logic-tables", ["A⊕B", "numbers"]],
    ["minigames/polygon-sides", ["⬡", "numbers"]],
    ["minigames/atomic-numbers", ["⚛", "science"]],
    ["minigames/element-lab", ["⚗", "science"]],
    ["minigames/boarding-gate", ["✈", "world"]],
    ["minigames/timeline", ["⌛", "world"]],
    ["minigames/compass", ["✥", "world"]],
    ["minigames/kana-patrol", ["あ ア", "language"]],
    ["minigames/harbor-japanese", ["⚓ 港", "language"]],
    ["minigames/harbor", ["⚓", "language"]],
    ["minigames/opposites", ["⇄", "language"]],
]);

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

export function renderSetup(
    panel,
    mode,
    difficulty,
    translate,
    game,
    rounds,
    canHost,
) {
    const mechanics = element("nav", "mechanics");
    mechanics.setAttribute("aria-label", translate("mechanic"));
    for (const name of game.modes) {
        const link = element("a", "mechanic", translate(name));
        link.href = "/games/" + game.key + "/" + name;
        link.classList.add("btn-neutral");
        if (name === mode) link.setAttribute("aria-current", "page");
        mechanics.append(link);
    }
    const count = element("label", "count", translate("rounds"));
    const selector = element("select", "roundcount");
    for (let i = 2; i <= game.rounds; i++) {
        const option = element("option", "option", String(i));
        option.value = String(i);
        option.selected = i === rounds;
        selector.append(option);
    }
    count.append(selector);
    const back = element("a", "back", translate("back"));
    back.href = "/games";
    const formats =
        game.soloOnly || modes[mode].soloOnly || !canHost
            ? ["solo"]
            : ["solo", "race", "team", "territory", "bastion"];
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
        mechanics,
        count,
        element("strong", "leveltitle", translate("difficulty")),
        levels,
        element("p", "rule", translate(difficulty + ".help")),
        ...(game.soloOnly
            ? [element("p", "privatepractice", translate("practice.private"))]
            : []),
        start,
    );
    if (formats.length > 1)
        panel.append(element("p", "rule", translate("rooms.help")));
    else if (!game.soloOnly && !modes[mode].soloOnly && !canHost)
        panel.append(element("p", "rule", translate("share.unavailable")));
}

export function renderCatalog(panel, games, filter, translate) {
    const priorFacets = new Map(
        [...panel.querySelectorAll(".minigames-facet")].map((select) => [
            select.dataset.name,
            select.value,
        ]),
    );
    const input = element("input", "filter");
    input.type = "search";
    input.placeholder = translate("filter");
    input.setAttribute("aria-label", input.placeholder);
    input.value = filter;
    const facets = element("div", "facets");
    const labels = new Map();
    const entries = games.map((game) => {
        const { topics: taggedTopics, languages } = catalogLabels(
            game.tags,
            translate,
        );
        const design = artwork.get(game.key);
        const group = design?.[1];
        const topics = group
            ? new Map([
                  [
                      group === "numbers" ? "mathematics" : "group:" + group,
                      translate(group),
                  ],
                  ...taggedTopics,
              ])
            : taggedTopics;
        if (!topics.size) {
            const fallback = languages.size ? "language" : "category";
            topics.set("default:" + fallback, translate(fallback));
        }
        const presentation = {
            topic: topics,
            language: languages,
            mechanic: new Map(
                game.modes.map((name) => [name, translate(name)]),
            ),
            players: new Map(
                Array.from({ length: game.players }, (_, index) => {
                    const value = String(index + 1);
                    return [value, value];
                }),
            ),
        };
        const properties = Object.fromEntries(
            Object.entries(presentation).map(([name, values]) => [
                name,
                [...values.keys()],
            ]),
        );
        for (const [name, values] of Object.entries(presentation)) {
            if (!labels.has(name)) labels.set(name, new Map());
            for (const [value, label] of values)
                labels.get(name).set(value, label);
        }
        return { game, properties, topicLabels: [...topics.values()] };
    });
    for (const [name, values] of labels) {
        const select = element("select", "facet");
        select.dataset.name = name;
        select.setAttribute("aria-label", translate(name));
        for (const [value, label] of [["", translate(name)], ...values]) {
            const option = element("option", "option", label);
            option.value = value;
            select.append(option);
        }
        const prior = priorFacets.get(name);
        const selected = values.has(prior) ? prior : "";
        [...select.options].find(
            (option) => option.value === selected,
        ).selected = true;
        facets.append(select);
    }
    const list = element("div", "list");
    for (const { game, properties, topicLabels } of entries) {
        const link = element("a", "card");
        link.href = game.url;
        link.dataset.defaultUrl = game.url;
        link.dataset.properties = JSON.stringify(properties);
        const art = element(
            "span",
            "art",
            artwork.get(game.key)?.[0] ?? Array.from(game.label)[0],
        );
        art.setAttribute("aria-hidden", "true");
        const hue = Array.from(game.url).reduce(
            (sum, letter) => (sum * 31 + letter.codePointAt(0)) % 360,
            0,
        );
        art.style.setProperty("--hue", String(hue));
        link.append(
            art,
            element(
                "span",
                "detail",
                topicLabels.join(" · ") +
                    " · " +
                    translate("players") +
                    " " +
                    (game.players === 1 ? "1" : "1–24"),
            ),
        );
        link.dataset.mode = game.mode;
        const badge = element(
            "span",
            "badge",
            game.rounds + " " + translate("rounds"),
        );
        badge.dir = "auto";
        link.dataset.search = [game.searchText, ...topicLabels]
            .join(" ")
            .toLowerCase();
        link.append(
            badge,
            element("strong", "title", game.label),
            element("span", "detail", game.description),
        );
        if (game.best !== undefined)
            link.append(
                element(
                    "span",
                    "detail",
                    translate("best") + " " + game.best + "%",
                ),
            );
        list.append(link);
    }
    panel.replaceChildren(
        joinForm(translate),
        input,
        facets,
        list,
        element("p", "empty", translate("empty")),
    );
    filterCatalog(panel, filter);
}

export function filterCatalog(panel, filter) {
    const cards = panel.querySelectorAll(".minigames-card");
    const selected = [...panel.querySelectorAll(".minigames-facet")].filter(
        (select) => select.value,
    );
    const filters = Object.fromEntries(
        selected.map((select) => [select.dataset.name, select.value]),
    );
    let visible = 0;
    for (const card of cards) {
        const properties = JSON.parse(card.dataset.properties);
        const multiplayer = Number(filters.players) > 1;
        const mechanic =
            filters.mechanic ||
            (multiplayer
                ? properties.mechanic.find((name) => !modes[name].soloOnly)
                : card.dataset.mode);
        card.hidden =
            (multiplayer && (!mechanic || modes[mechanic].soloOnly)) ||
            selected.some(
                (select) =>
                    !properties[select.dataset.name].includes(select.value),
            ) ||
            !card.dataset.search.includes(filter.trim().toLowerCase());
        if (!card.hidden) {
            card.href = card.dataset.defaultUrl.replace(/[^/]+$/, mechanic);
            visible++;
        }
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
        panel.append(button("pause", translate("pause")), session);
    } else {
        status.classList.add("minigames-result");
        panel.append(progress, status);
    }
    if (state.feedbackUntil || state.deadline || state.previewUntil)
        status.append(
            timer(
                state.feedbackUntil || state.previewUntil || state.deadline,
                translate,
            ),
        );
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
                element(
                    "h2",
                    "prompt",
                    promptText(board.prompt, translate, state.mode),
                ),
            );
        turn.replaceChildren(status, answerControls(state, translate));
        session.append(turn);
    } else {
        status.append(
            element("h2", "finished", translate("finished")),
            element(
                "p",
                "accuracy",
                translate("accuracy") +
                    " " +
                    Math.round((100 * score) / total) +
                    "%",
            ),
            element("p", "streak", translate("streak") + " " + state.longest),
        );
        if (state.missedCount)
            panel.append(
                button(
                    "review",
                    translate("practice.review") +
                        " (" +
                        state.missedCount +
                        ")",
                ),
            );
        panel.append(button("restart", translate("restart")));
    }
}
