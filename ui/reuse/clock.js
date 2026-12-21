import { updateTimer } from "./controls.js";

export function createClock(signal, act) {
    let handle;
    signal.addEventListener("abort", () => clearTimeout(handle), {
        once: true,
    });

    return function watch(panel, session) {
        clearTimeout(handle);
        const counter = panel.querySelector(".minigames-timer");
        if (!counter || signal.aborted || session?.paused) return;
        const deadline = Number(counter.dataset.deadline);
        function tick() {
            if (signal.aborted) return;
            const left = deadline - Date.now();
            updateTimer(counter, left);
            if (left > 0) handle = setTimeout(tick, Math.min(left, 250));
            else if (session)
                void act(
                    session.feedbackUntil
                        ? "next"
                        : session.previewUntil
                          ? "hide"
                          : "timeout",
                );
        }
        handle = setTimeout(tick, 50);
    };
}
