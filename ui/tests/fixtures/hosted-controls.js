import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate as tick } from "node:timers/promises";

export function registerHostedControlsTests({
    registry,
    getGuide,
    page,
    root,
    window,
    setParticipation,
    setHosting,
}) {
    for (const host of [true, false]) {
        test(`shared ${host ? "owner" : "guest"} controls and same-view rejoin use the appropriate endpoint`, async () => {
            const original = window.location.pathname;
            const calls = [];
            registry.set("share:uiGateway", {
                mountTrigger(container) {
                    const trigger =
                        container.ownerDocument.createElement("button");
                    container.append(trigger);
                    return { destroy: () => trigger.remove() };
                },
            });
            registry.set("share:openPopup", () => {});
            function visibleGuideSteps() {
                const guide = getGuide();
                assert.equal(guide.automatic, false);
                assert.equal(guide.visibleWhen, ".minigames-room");
                return guide.steps
                    .filter((step) => {
                        assert.equal(step.interaction, "free");
                        const count = root.querySelectorAll(
                            step.selector,
                        ).length;
                        return step.when({
                            targetAvailable:
                                step.targetMatch === "first"
                                    ? count > 0
                                    : count === 1,
                        });
                    })
                    .map((step) => step.id);
            }
            const room = {
                code: "AABBCCDD",
                invitation: host ? "invitation" : null,
                phase: "lobby",
                host,
                seat: host ? 1 : 2,
                difficulty: "standard",
                mode: "recall",
                style: "team",
                title: { en: "Test" },
                ranking: [
                    { seat: 1, hits: 0, points: 0, connected: true },
                    { seat: 2, hits: 0, points: 0, connected: true },
                    { seat: 3, hits: 0, points: 0, connected: true },
                ],
                round: 0,
                total: 3,
                capacity: 8,
                minimum: 2,
                remainingMs: 0,
            };
            const reply = (endpoint) => (command) => {
                calls.push([endpoint, command.action]);
                if (command.action === "settings")
                    room.difficulty = command.value;
                if (command.action === "kick")
                    room.ranking = room.ranking.filter(
                        (entry) => entry.seat !== Number(command.value),
                    );
                if (command.action === "start") {
                    room.phase = "playing";
                    room.round = 1;
                    room.board = { prompt: "Test question" };
                    room.remainingMs = 15000;
                }
                return Response.json({
                    data: command.action === "leave" ? null : room,
                });
            };
            setParticipation(reply("participation"));
            setHosting(reply("rooms"));
            try {
                window.location.pathname = "/share/abc";
                await page.mount(root, {
                    shareContext: {
                        resourceType: "minigamesRoom",
                        shareId: "share-id",
                        payload: { code: room.code, invitation: "invitation" },
                    },
                });
                assert.deepEqual(
                    visibleGuideSteps(),
                    host
                        ? [
                              "room",
                              "owner-lobby",
                              "share",
                              "settings",
                              "kick",
                              "start",
                              "ranking",
                              "owner-leave",
                          ]
                        : ["room", "lobby", "ranking", "leave"],
                );
                if (host) {
                    [...root.querySelectorAll(".minigames-settings")]
                        .find((control) => control.value === "easy")
                        .click();
                    await tick();
                    [...root.querySelectorAll(".minigames-kick")]
                        .find((control) => control.value === "3")
                        .click();
                    await tick();
                    root.querySelector(".minigames-start").click();
                    await tick();
                    assert.deepEqual(visibleGuideSteps(), [
                        "room",
                        "kick",
                        "answer",
                        "ranking",
                        "owner-leave",
                    ]);
                } else
                    assert.equal(root.querySelector(".minigames-start"), null);
                root.querySelector(".minigames-leave").click();
                await tick();
                assert.equal(root.querySelector(".minigames-room"), null);
                root.querySelector(".minigames-rejoin").click();
                await tick();
                assert.ok(root.querySelector(".minigames-room"));
                assert.equal(
                    root
                        .querySelector(".minigames-identity")
                        .textContent.includes(String(room.seat)),
                    true,
                );
                assert.deepEqual(
                    calls,
                    host
                        ? [
                              ["participation", "join"],
                              ["rooms", "settings"],
                              ["rooms", "kick"],
                              ["rooms", "start"],
                              ["rooms", "leave"],
                              ["participation", "join"],
                          ]
                        : [
                              ["participation", "join"],
                              ["participation", "leave"],
                              ["participation", "join"],
                          ],
                );
            } finally {
                page.unmount(root);
                window.location.pathname = original;
                setParticipation(null);
                setHosting(undefined);
                registry.delete("share:uiGateway");
                registry.delete("share:openPopup");
            }
        });
    }
}
