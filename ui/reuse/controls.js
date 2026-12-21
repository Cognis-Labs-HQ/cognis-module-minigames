export function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = "minigames-" + className;
    if (text !== undefined) node.textContent = text;
    return node;
}

export function button(action, label, value = label) {
    const control = element("button", action, label);
    control.type = "button";
    const style =
        action === "level"
            ? {
                  easy: "btn-confirm",
                  standard: "btn-neutral",
                  expert: "btn-cancel",
              }[value]
            : ["pause", "undo", "next", "restart"].includes(action)
              ? "btn-neutral"
              : "btn-confirm";
    control.classList.add(style);
    control.dataset.action = action;
    control.value = value;
    return control;
}

export function optionsRow(options, selected, translate, action) {
    const row = element("div", "choices");
    for (const option of options) {
        const control = button(action, translate(option), option);
        if (selected)
            control.setAttribute("aria-pressed", String(option === selected));
        row.append(control);
    }
    return row;
}

export function updateTimer(counter, left) {
    counter.textContent =
        Math.max(0, Math.ceil(left / 1000)) + " " + counter.dataset.unit;
}

export function timer(deadline, translate) {
    const counter = element("span", "timer");
    counter.setAttribute("role", "timer");
    counter.setAttribute("aria-label", translate("time"));
    counter.dataset.deadline = deadline;
    counter.dataset.unit = translate("seconds");
    updateTimer(counter, deadline - Date.now());
    return counter;
}
