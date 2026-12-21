import { button, element } from "./controls.js";

export function pauseDialog(panel, translate, resume) {
    const dialog = element("dialog", "overlay");
    dialog.setAttribute("aria-label", translate("pause"));
    const back = element("a", "back", translate("back"));
    back.href = "/games";
    back.classList.add("btn-neutral");
    const play = button("resume", translate("resume"));
    dialog.append(play, button("restart", translate("restart")), back);
    dialog.addEventListener("cancel", (event) => {
        event.preventDefault();
        resume();
    });
    panel.append(dialog);
    dialog.showModal();
    play.focus();
    const running = panel
        .getAnimations({ subtree: true })
        .filter((animation) => animation.playState === "running");
    for (const animation of running) animation.pause();
    return () => {
        dialog.close();
        dialog.remove();
        for (const animation of running) animation.play();
    };
}
