const roundSteps = ["controls", "progress", "feedback", "next", "complete"];
const roomSteps = [
    "room",
    "strategy",
    "share",
    "plan",
    "settings",
    "kick",
    "start",
    "boost",
    "finished",
    "ranking",
    "leave",
];

// Announce accepted transitions on the outgoing control while it still belongs
// to the page. The host evaluates the next target after the synchronous render.
export function announceTransition(panel, room, state) {
    function change(selector, phase) {
        panel.querySelector(selector)?.dispatchEvent(
            new window.CustomEvent("change", {
                bubbles: true,
                detail: { minigames: phase },
            }),
        );
    }

    if (room || state) change(".minigames-formats", "launched");
    if (!state || room) return;
    if (state.feedback) change(".minigames-turn", "answered");
    else change(".minigames-next", state.board ? "round" : "results");
}

// A raw click or input change can be a partial match, tile edit or invalid
// answer. Listen for game changes instead, including timed round endings.
function transition(...phases) {
    return {
        event: "change",
        accept: (event) => phases.includes(event.detail?.minigames),
    };
}

const gates = {
    formats: transition("launched"),
    controls: transition("answered"),
    next: transition("round", "results"),
    complete: transition("results"),
};

export function tutorial(page, mode) {
    const id = page === "/games" ? "browse" : mode ? "play" : "missing";
    const steps = {
        browse: [
            "dashboard",
            "queues",
            "history",
            "join",
            "filter",
            "facets",
            "list",
            "empty",
            ...roomSteps,
        ],
        missing: ["back", "missing"],
        play: [
            "back",
            "mechanics",
            "count",
            "levels",
            "pause",
            "booster",
            "privatepractice",
            "formats",
            ...roundSteps,
            "result",
            "review",
            "restart",
            ...roomSteps,
        ],
    };
    const targets = {
        controls: ".minigames-turn",
        feedback: ".minigames-session .minigames-feedback",
        complete: ".minigames-session",
        finished: ".minigames-room ~ .minigames-finished",
    };
    return {
        id,
        page,
        titleKey: "module.minigames.name",
        steps: steps[id].map((name) => ({
            id: name,
            highlightNext: !gates[name],
            ...(gates[name] && {
                interaction: "target",
                advance: gates[name],
            }),
            ...(roundSteps.includes(name) && {
                group: "rounds",
            }),
            ...(name === "complete" && { dependsOn: ["next"] }),
            when: ({ targetAvailable, skipped = [] }) =>
                targetAvailable &&
                (name !== "progress" || !skipped.includes("controls")),
            selector: targets[name] ?? ".minigames-" + name,
            titleKey: "module.minigames.name",
            bodyKey:
                "module.minigames." +
                (name === "privatepractice"
                    ? "practice.private"
                    : name === "controls"
                      ? mode + ".help"
                      : name === "formats"
                        ? "guide.launch"
                        : "guide." + name),
        })),
    };
}

// Shared rooms admit both guests and account holders. Explain only controls
// available to participants, on request, without pausing a live room.
export function participantTutorial(page) {
    const targets = {
        room: ".minigames-room",
        lobby: ".minigames-seats",
        strategy: ".minigames-strategy",
        answer: ".minigames-roomhelp",
        boost: ".minigames-boost",
        ranking: ".minigames-ranking",
        leave: ".minigames-leave",
    };
    return {
        id: "participant",
        page,
        automatic: false,
        visibleWhen: ".minigames-room",
        titleKey: "module.minigames.name",
        steps: Object.entries(targets).map(([name, selector]) => ({
            id: name,
            selector,
            highlightNext: true,
            interaction: "free",
            when: ({ targetAvailable }) => targetAvailable,
            titleKey: "module.minigames.name",
            bodyKey: "module.minigames.guide.participant." + name,
        })),
    };
}
