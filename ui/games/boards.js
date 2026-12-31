import { orbitBoard } from "./orbit.js";
import { button, element } from "../reuse/controls.js";
import { harbor } from "./modes.js";

function sceneBoard(board, translate) {
    const scene = element("div", "scene");
    scene.dataset.hints = board.hints;
    const custom = board.scene !== "harbor";
    if (custom) {
        const image = element("img", "illustration");
        image.alt = "";
        image.addEventListener(
            "error",
            () => {
                scene.classList.add("minigames-fallback");
                for (const spot of scene.querySelectorAll(".minigames-spot"))
                    spot.textContent = spot.value;
            },
            { once: true },
        );
        image.src = board.scene.image;
        scene.classList.add("minigames-custom");
        scene.append(image);
    }
    for (const [name, [left, top, width, height]] of Object.entries(
        custom ? board.scene.targets : harbor,
    )) {
        const spot = button("answer", "", name);
        spot.className = "minigames-spot";
        spot.setAttribute(
            "aria-label",
            custom ? name : translate("object." + name),
        );
        Object.assign(spot.style, {
            left: left + "%",
            top: top + "%",
            width: width + "%",
            height: height + "%",
        });
        scene.append(spot);
    }
    return scene;
}

function letterBoard(board, translate) {
    const panel = element("div", "tiles");
    const output = element("output", "word");
    const pieces = element("div", "pieces");
    board.pieces.forEach((letter, index) => {
        pieces.append(
            button(
                "piece",
                letter === " " ? translate("space") : letter,
                String(index),
            ),
        );
    });
    const submit = button("answer", translate("check"), "");
    submit.disabled = true;
    panel.append(output, pieces, button("undo", translate("undo")), submit);
    return panel;
}

export function editTiles(panel, action, value, pieces) {
    const output = panel.querySelector(".minigames-word");
    const controls = panel.querySelectorAll(".minigames-piece");
    const order = output.dataset.order
        ? output.dataset.order.split(",").map(Number)
        : [];
    if (action === "undo") order.pop();
    else if (!order.includes(Number(value))) order.push(Number(value));
    output.dataset.order = order.join(",");
    output.textContent = order.map((index) => pieces[index]).join("");
    controls.forEach(
        (control, index) => (control.disabled = order.includes(index)),
    );
    const submit = panel.querySelector(".minigames-answer");
    submit.disabled = order.length !== pieces.length;
    submit.value = output.textContent;
    if (!submit.disabled) submit.focus();
}

export function answerControls(
    { board, mode, deadline, previewUntil },
    translate,
) {
    if (previewUntil) return element("strong", "preview", board.previewAnswer);
    if (board.scene) return sceneBoard(board, translate);
    if (board.pieces) return letterBoard(board, translate);
    if (mode === "orbit") return orbitBoard(board, deadline, translate);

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
    if (board.candidate)
        controls.append(element("h2", "candidate", board.candidate));
    const options = element("div", "choices");
    for (const answer of board.options) {
        const option = button(
            "answer",
            board.candidate ? translate(answer) : answer,
            answer,
        );
        option.disabled = !board.prompt;
        options.append(option);
    }
    controls.append(options);
    return controls;
}

export function promptText(value, translate, mode) {
    return mode === "mystery" &&
        value?.startsWith("clue.") &&
        Object.hasOwn(harbor, value.slice(5))
        ? translate(value)
        : value;
}

export function feedbackText(feedback, mode, translate) {
    const answer =
        mode === "mystery" && !feedback.customScene
            ? translate("object." + feedback.answer)
            : feedback.answer;
    return (
        translate(
            feedback.expired
                ? "expired"
                : feedback.correct
                  ? "correct"
                  : "wrong",
        ) +
        " · " +
        promptText(feedback.prompt, translate, mode) +
        " → " +
        answer
    );
}
