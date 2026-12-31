import { registerKickDraftTests } from "./kick-draft.js";
import { registerHostedControlsTests } from "./hosted-controls.js";
import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate as tick } from "node:timers/promises";

export function registerHostingTests({
    page,
    root,
    window,
    registry,
    setHosting,
    setParticipation,
    getGuide,
    toasts,
}) {
    if (setParticipation)
        registerHostedControlsTests({
            registry,
            getGuide,
            page,
            root,
            window,
            setParticipation,
            setHosting,
        });
    if (setParticipation)
        registerKickDraftTests({
            page,
            root,
            window,
            setHosting,
            setParticipation,
        });
    test("hosted formats require both live Share UI capabilities and solo remains playable", async () => {
        const gateway = { mountTrigger: () => ({ destroy() {} }) };
        const open = () => {};
        const formats = () =>
            [...root.querySelectorAll(".minigames-launch")].map(
                (control) => control.value,
            );
        const note =
            "Hosted games require Share. Solo games are still available.";
        const path = "/games/japanese-learning/kana/choice";
        let requests = 0;
        const original = window.location.pathname;
        setHosting(() => {
            requests++;
            return Response.json(
                { error: { code: "share.unavailable" } },
                { status: 400 },
            );
        });
        try {
            for (const [trigger, popup, expected] of [
                [undefined, undefined, ["solo"]],
                [gateway, undefined, ["solo"]],
                [undefined, open, ["solo"]],
                [
                    gateway,
                    open,
                    ["solo", "race", "team", "territory", "bastion"],
                ],
            ]) {
                registry.set("share:uiGateway", trigger);
                registry.set("share:openPopup", popup);
                window.location.pathname = path;
                await page.mount(root);
                assert.deepEqual(formats(), expected);
                assert.equal(
                    root.textContent.includes(note),
                    expected.length === 1,
                );
                page.unmount(root);
            }
            // Re-check before an already-rendered control can create a room.
            await page.mount(root);
            registry.delete("share:openPopup");
            [...root.querySelectorAll(".minigames-launch")]
                .find((control) => control.value === "team")
                .click();
            await tick();
            assert.equal(requests, 0);
            assert.deepEqual(formats(), ["solo"]);
            assert.equal(toasts.at(-1)[0], note);
            page.unmount(root);
            // The server can likewise disappear before the browser registry updates.
            registry.set("share:openPopup", open);
            await page.mount(root);
            [...root.querySelectorAll(".minigames-launch")]
                .find((control) => control.value === "race")
                .click();
            await tick();
            assert.equal(requests, 1);
            assert.deepEqual(formats(), ["solo"]);
            assert.equal(toasts.at(-1)[0], note);
            root.querySelector(".minigames-launch").click();
            await tick();
            assert.ok(root.querySelector(".minigames-turn"));
        } finally {
            page.unmount(root);
            registry.delete("share:uiGateway");
            registry.delete("share:openPopup");
            setHosting(undefined);
            window.location.pathname = original;
        }
    });
}
