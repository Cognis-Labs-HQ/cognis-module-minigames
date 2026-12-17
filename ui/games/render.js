function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = "minigames-" + className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function button(action, label, value = label) {
    const control = element("button", action, label);
    control.type = "button";
    control.classList.add("btn-confirm");
    control.dataset.action = action;
    control.value = value;
    return control;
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

function answerControls(board, translate) {
    if (!board.options) {
        const form = element("form", "form");
        const input = element("input", "input");
        input.name = "answer";
        input.required = true;
        input.maxLength = 200;
        input.autocomplete = "off";
        input.setAttribute("aria-label", translate("answer"));
        const submit = element("button", "submit", translate("check"));
        submit.classList.add("btn-confirm");
        form.append(input, submit);
        return form;
    }
    const controls = element("div", "controls");
    if (board.prompts) {
        const prompts = element("div", "choices");
        for (const prompt of board.prompts) {
            const control = button("select", prompt);
            control.setAttribute(
                "aria-pressed",
                String(board.prompt === prompt),
            );
            prompts.append(control);
        }
        controls.append(prompts);
    }
    const options = element("div", "choices");
    for (const answer of board.options) {
        const option = button("answer", answer);
        option.disabled = !board.prompt;
        options.append(option);
    }
    controls.append(options);
    return controls;
}

export function renderGame(panel, state, translate) {
    const back = element("a", "back", translate("back"));
    back.href = "/games";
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
    panel.append(progress, status);
    if (feedback) {
        status.append(
            element(
                "p",
                "feedback",
                translate(feedback.correct ? "correct" : "wrong") +
                    " · " +
                    feedback.prompt +
                    " → " +
                    feedback.answer,
            ),
        );
        panel.append(
            button("next", translate(completed === total ? "finish" : "next")),
        );
    } else if (board) {
        if (board.prompt) status.append(element("h2", "prompt", board.prompt));
        panel.append(answerControls(board, translate));
    } else {
        status.append(element("h2", "finished", translate("finished")));
        panel.append(button("restart", translate("restart")));
    }
}
