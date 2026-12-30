const roundSteps = ["controls", "progress", "feedback", "next", "complete"];
const roomSteps = [
    "room",
    "strategy",
    "share",
    "bastion-role",
    "plan",
    "territory-plan",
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
        "bastion-role":
            '[data-plan-purpose="role"] .minigames-plan:not(:disabled)',
        plan: '[data-plan-purpose="action"] .minigames-plan:not(:disabled)',
        "territory-plan": ".minigames-hex:not(:disabled)",
    };
    return {
        id,
        page,
        titleKey: "module.minigames.name",
        steps: steps[id].map((name) => ({
            id: name,
            highlightNext: !gates[name],
            ...(["bastion-role", "plan"].includes(name) && {
                interaction: "free",
            }),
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
            ...([
                "settings",
                "bastion-role",
                "plan",
                "territory-plan",
                "kick",
            ].includes(name)
                ? { targetMatch: "first" }
                : {}),
            titleKey: "module.minigames.name",
            bodyKey:
                "module.minigames." +
                (name === "privatepractice"
                    ? "practice.private"
                    : name === "controls"
                      ? mode + ".help"
                      : name === "formats"
                        ? "guide.launch"
                        : name === "bastion-role"
                          ? "guide.bastion.role"
                          : name === "territory-plan"
                            ? "guide.territory.plan"
                            : "guide." + name),
        })),
    };
}

// Shared help is manual and role-aware. Use the live server-owned seat,
// not the link or a local role, so reconnects update the available steps.
export function participantTutorial(page, isHost) {
    const targets = [
        ["room", ".minigames-room", "participant.room"],
        ["lobby", ".minigames-seats", "participant.lobby", false],
        ["owner-lobby", ".minigames-seats", "owner.lobby", true],
        ["strategy", ".minigames-strategy", "participant.strategy"],
        [
            "bastion-role",
            '[data-plan-purpose="role"] .minigames-plan:not(:disabled)',
            "bastion.role",
            undefined,
            "first",
        ],
        [
            "plan",
            '[data-plan-purpose="action"] .minigames-plan:not(:disabled)',
            "plan",
            undefined,
            "first",
        ],
        [
            "territory-plan",
            ".minigames-hex:not(:disabled)",
            "territory.plan",
            undefined,
            "first",
        ],
        ["share", ".minigames-share button", "owner.share", true],
        ["settings", ".minigames-settings", "settings", true, "first"],
        ["kick", ".minigames-kick", "kick", true, "first"],
        ["start", ".minigames-start", "owner.start", true],
        ["answer", ".minigames-roomhelp", "participant.answer"],
        ["boost", ".minigames-boost", "participant.boost"],
        ["ranking", ".minigames-ranking", "participant.ranking"],
        ["leave", ".minigames-leave", "participant.leave", false],
        ["owner-leave", ".minigames-leave", "owner.leave", true],
    ];
    return {
        id: "participant",
        page,
        automatic: false,
        visibleWhen: ".minigames-room",
        titleKey: "module.minigames.name",
        steps: targets.map(([id, selector, body, host, targetMatch]) => ({
            id,
            selector,
            ...(targetMatch ? { targetMatch } : {}),
            highlightNext: true,
            interaction: "free",
            when: ({ targetAvailable }) =>
                targetAvailable && (host === undefined || isHost() === host),
            titleKey: "module.minigames.name",
            bodyKey: "module.minigames.guide." + body,
        })),
    };
}
