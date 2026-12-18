import { button, element } from "../reuse/controls.js";

export function orbitBoard(board, deadline, translate) {
    const sky = element("div", "sky");
    const wave = element("div", "wave");
    wave.style.animationDuration = Math.max(1, deadline - Date.now()) + "ms";
    board.options.forEach((answer, index) => {
        const target = button("answer", answer);
        target.className = "minigames-target";
        target.setAttribute("aria-keyshortcuts", String(index + 1));
        target.prepend(element("small", "key", String(index + 1)));
        wave.append(target);
    });
    const ship = element("div", "ship");
    function aim(event) {
        const target = event.target.closest(".minigames-target");
        if (!target) return;
        const bounds = target.getBoundingClientRect();
        ship.style.left =
            bounds.left +
            bounds.width / 2 -
            sky.getBoundingClientRect().left +
            "px";
    }
    wave.addEventListener("focusin", aim);
    wave.addEventListener("pointerover", aim);
    sky.append(wave, ship);
    sky.setAttribute("aria-label", translate("orbit"));
    return sky;
}

export function fire(target, signal) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sky = target.closest(".minigames-sky");
    const bounds = sky.getBoundingClientRect();
    const destination = target.getBoundingClientRect();
    const ship = sky.querySelector(".minigames-ship").getBoundingClientRect();
    const horizontal =
        destination.left + destination.width / 2 - ship.left - ship.width / 2;
    const vertical = bounds.bottom - destination.bottom - 32;
    const beam = element("div", "beam");
    beam.style.height = Math.hypot(horizontal, vertical) + "px";
    beam.style.transform =
        "rotate(" + Math.atan2(horizontal, vertical) + "rad)";
    beam.style.left = ship.left + ship.width / 2 - bounds.left + "px";
    sky.append(beam);
    // Background tabs can suspend CSS animations while the round clock continues.
    return new Promise((resolve) => {
        function complete() {
            clearTimeout(handle);
            signal.removeEventListener("abort", complete);
            beam.remove();
            resolve();
        }

        const handle = setTimeout(complete, 160);
        signal.addEventListener("abort", complete, { once: true });
    });
}

export function aimWithKeys(root, event) {
    if (event.repeat || event.altKey || event.metaKey || event.ctrlKey) return;
    const targets = [...root.querySelectorAll(".minigames-target")];
    if (!targets.length) return;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: 3, ArrowUp: -3 }[
        event.key
    ];
    if (step) {
        event.preventDefault();
        const index = Math.max(0, targets.indexOf(event.target));
        targets[
            (index + (step % targets.length) + targets.length) % targets.length
        ].focus();
    } else if (/^[1-6]$/.test(event.key)) {
        const target = targets[Number(event.key) - 1];
        if (target) {
            event.preventDefault();
            target.click();
        }
    }
}
