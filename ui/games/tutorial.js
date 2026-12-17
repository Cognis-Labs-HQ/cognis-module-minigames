export function tutorial(page, mode) {
    const steps =
        page !== "/games" && !mode
            ? ["back", "missing"]
            : mode
              ? ["back", "progress", "controls", "next", "restart"]
              : ["filter", "list", "empty"];
    return {
        id: page !== "/games" && !mode ? "missing" : mode ? "play" : "browse",
        page,
        titleKey: "module.minigames.name",
        steps: steps.map((name) => ({
            id: name,
            highlightNext: true,
            when: ({ targetAvailable }) => targetAvailable,
            selector:
                name === "controls"
                    ? ".minigames-controls, .minigames-form"
                    : ".minigames-" + name,
            titleKey: "module.minigames.name",
            bodyKey:
                "module.minigames." +
                (name === "controls" ? mode + ".help" : "guide." + name),
        })),
    };
}
