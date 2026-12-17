const roomSteps = ["room", "start", "boost", "ranking", "leave"];
const boards = ["controls", "form", "scene", "sky", "tiles", "preview"]
    .map((name) => ".minigames-" + name)
    .join(", ");

export function tutorial(page, mode) {
    const id = page === "/games" ? "browse" : mode ? "play" : "missing";
    const steps = {
        browse: ["join", "filter", "list", "empty", ...roomSteps],
        missing: ["back", "missing"],
        play: [
            "back",
            "levels",
            "formats",
            "progress",
            "controls",
            "next",
            "restart",
            ...roomSteps,
        ],
    };
    return {
        id,
        page,
        titleKey: "module.minigames.name",
        steps: steps[id].map((name) => ({
            id: name,
            highlightNext: true,
            when: ({ targetAvailable }) => targetAvailable,
            selector: name === "controls" ? boards : ".minigames-" + name,
            titleKey: "module.minigames.name",
            bodyKey:
                "module.minigames." +
                (name === "controls"
                    ? mode + ".help"
                    : name === "formats"
                      ? "guide.launch"
                      : "guide." + name),
        })),
    };
}
