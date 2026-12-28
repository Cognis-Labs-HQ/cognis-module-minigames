import { button, element } from "./controls.js";

function badgeList(awards, locale, translate) {
    const collection = element("div", "collection");
    for (const award of awards) {
        const badge = element("div", "award");
        const art = element("img", "medal");
        art.src = award.icon;
        art.alt = "";
        const title = award.title[locale] || award.title.en;
        const description = award.description[locale] || award.description.en;
        badge.append(
            art,
            element(
                "strong",
                "badge",
                title + " · " + translate("rarity." + award.difficulty),
            ),
            element("span", "detail", description),
        );
        collection.append(badge);
    }
    return collection;
}

export function renderRewards(panel, rewards, locale, translate) {
    if (!rewards) return;
    panel.append(
        element(
            "p",
            "earned",
            "+" +
                rewards.xp +
                " XP · " +
                translate("levelname") +
                " " +
                rewards.level +
                " · " +
                translate("best") +
                " " +
                rewards.best +
                "%",
        ),
        badgeList(rewards.awards, locale, translate),
    );
}

export function boosterSelect(panel, stats, translate) {
    if (!stats?.boosters.length) return;
    const select = element("select", "booster");
    select.setAttribute("aria-label", translate("booster"));
    for (const entry of [null, ...stats.boosters]) {
        const option = element(
            "option",
            "option",
            entry
                ? entry.multiplier +
                      "× XP · " +
                      translate(entry.kind ? "goal." + entry.kind : "milestone")
                : translate("booster"),
        );
        option.value = entry?.id ?? "";
        select.append(option);
    }
    panel.querySelector(".minigames-formats").before(select);
}

export function dashboard(panel, stats, games, locale, translate) {
    const section = element("section", "dashboard");
    const level = element(
        "strong",
        "levelname",
        translate("levelname") +
            " " +
            stats.level +
            " · " +
            stats.earned +
            " / " +
            stats.required +
            " XP",
    );
    const progress = element("progress", "progress");
    progress.max = stats.required;
    progress.value = stats.earned;
    progress.setAttribute("aria-label", translate("levelname"));
    section.append(level, progress);
    const details = element("details", "history");
    details.append(
        element(
            "summary",
            "summary",
            translate("history") + " · " + stats.xp + " XP",
        ),
    );
    for (const game of stats.games.slice(0, 5)) {
        const name = games.find((entry) => entry.key === game.key)?.label;
        if (name)
            details.append(
                element(
                    "p",
                    "recent",
                    name +
                        " · " +
                        game.correct +
                        " / " +
                        game.total +
                        " · +" +
                        game.xp +
                        " XP",
                ),
            );
    }
    const objectives = element("div", "objectives");
    for (const weekly of [false, true]) {
        const list = element("section", "goals");
        list.append(
            element("strong", "period", translate(weekly ? "weekly" : "daily")),
        );
        for (const entry of stats.challenges.filter(
            (entry) => entry.weekly === weekly,
        )) {
            const line = element(
                "p",
                "challenge",
                translate("goal." + entry.kind) +
                    " · " +
                    Math.min(entry.count, entry.goal) +
                    " / " +
                    entry.goal +
                    " · " +
                    entry.multiplier +
                    "× XP",
            );
            if (entry.count >= entry.goal)
                line.classList.add("minigames-achieved");
            list.append(line);
        }
        objectives.append(list);
    }
    details.append(
        objectives,
        badgeList(stats.achievements, locale, translate),
    );
    if (stats.ranked) {
        const toggle = button(
            "visibility",
            translate(stats.ranked.visible ? "optout" : "optin"),
            String(!stats.ranked.visible),
        );
        toggle.classList.replace("btn-confirm", "btn-neutral");
        details.append(toggle);
        for (const board of stats.ranked.boards) {
            const ranks = element("ol", "standings");
            details.append(
                element(
                    "h3",
                    "season",
                    translate("rank." + board.format) + " · " + board.month,
                ),
                ranks,
            );
            for (const row of board.rows) {
                const entry = element(
                    "li",
                    "standing",
                    row.rank +
                        " · " +
                        (row.self ? translate("you") : translate("player")) +
                        " · " +
                        row.rating +
                        " Elo",
                );
                if (row.self) entry.setAttribute("aria-current", "true");
                ranks.append(entry);
            }
        }
        section.append(element("div", "queues"));
    }
    section.append(details);
    panel.prepend(section);
}

export function queueControls(panel, status, translate, reconnecting = false) {
    const area = panel.querySelector(".minigames-queues");
    if (!area) return;
    const connectionStatus = reconnecting
        ? element("span", "queue-status", translate("reconnecting"))
        : null;
    connectionStatus?.setAttribute("role", "status");
    if (!status?.format) {
        const choices = ["duel", "territory"].map((format) => {
            const choice = button(
                "enqueue",
                translate("rank." + format),
                format,
            );
            choice.disabled = reconnecting;
            return choice;
        });
        area.replaceChildren(
            ...choices,
            ...(connectionStatus ? [connectionStatus] : []),
        );
        return;
    }
    const cancel = button("cancel", translate("cancel"));
    cancel.classList.replace("btn-confirm", "btn-neutral");
    const description = element(
        "span",
        "estimate",
        [
            translate("rank." + status.format),
            status.rating + " Elo",
            translate(status.confirm ? "confirmtime" : "estimate"),
            status.confirm ? status.remaining : status.estimate,
            translate("seconds"),
        ].join(" · "),
    );
    const ready = button("ready", translate("readycheck"));
    ready.disabled = status.ready || reconnecting;
    const focus =
        document.activeElement && area.contains(document.activeElement)
            ? document.activeElement.dataset.action
            : null;
    area.replaceChildren(
        description,
        ...(status.confirm ? [ready] : []),
        cancel,
        ...(connectionStatus ? [connectionStatus] : []),
    );
    if (focus) area.querySelector('[data-action="' + focus + '"]')?.focus();
}
