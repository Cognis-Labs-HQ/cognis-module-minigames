import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate as tick } from "node:timers/promises";

export function registerKickDraftTests({
    page,
    root,
    window,
    setHosting,
    setParticipation,
}) {
    for (const mode of ["recall", "tiles"]) {
        for (const transition of ["round", "reveal", "finished", "submitted"]) {
            test(`host kick retains ${mode} input until ${transition} changes the answerable board`, async () => {
                const original = window.location.pathname;
                const room = {
                    code: "AABBCCDD",
                    host: true,
                    title: { en: "Bastion" },
                    phase: "playing",
                    style: "bastion",
                    difficulty: "standard",
                    mode,
                    seat: 1,
                    round: 1,
                    total: 3,
                    remainingMs: 20000,
                    submitted: false,
                    board:
                        mode === "recall"
                            ? { prompt: "Question" }
                            : { prompt: "Word", pieces: ["a", "b"] },
                    ranking: [1, 2, 3].map((seat) => ({
                        seat,
                        points: 0,
                        connected: true,
                    })),
                    fort: {
                        health: 100,
                        shield: 0,
                        enemy: 5,
                        required: 1,
                        defeated: 0,
                    },
                    ready: true,
                    target: "attack",
                };
                const reply = (command) => {
                    if (command.action === "kick") {
                        room.ranking = room.ranking.filter(
                            (entry) => entry.seat !== Number(command.value),
                        );
                        room.fort.enemy--;
                        room.target = "repair";
                        if (Number(command.value) === 3) {
                            if (transition === "round") room.round++;
                            else if (transition === "submitted") {
                                room.submitted = true;
                                delete room.board;
                            } else {
                                room.phase = transition;
                                delete room.board;
                                if (transition === "reveal")
                                    room.feedback = {
                                        prompt: "Question",
                                        answer: "Answer",
                                        correct: true,
                                    };
                            }
                        }
                    }
                    return Response.json({ data: room });
                };
                setHosting(reply);
                setParticipation(reply);
                try {
                    window.location.pathname = "/share/kick";
                    await page.mount(root, {
                        shareContext: {
                            resourceType: "minigamesRoom",
                            shareId: "test",
                            payload: {
                                code: room.code,
                                invitation: "invitation",
                            },
                        },
                    });
                    const selector =
                        mode === "recall"
                            ? ".minigames-input"
                            : ".minigames-word";
                    const draft = root.querySelector(selector);
                    const counter = root.querySelector(".minigames-timer");
                    if (mode === "recall") draft.value = "unfinished";
                    else {
                        root.querySelector(".minigames-piece").click();
                        await tick();
                    }
                    root.querySelector(".minigames-kick").click();
                    await tick();
                    assert.equal(root.querySelector(selector), draft);
                    assert.equal(
                        root.querySelector(".minigames-timer"),
                        counter,
                    );
                    assert.equal(
                        mode === "recall" ? draft.value : draft.textContent,
                        mode === "recall" ? "unfinished" : "a",
                    );
                    assert.equal(
                        root.querySelectorAll(".minigames-kick").length,
                        1,
                    );
                    assert.equal(
                        [...root.querySelectorAll(".minigames-plan")]
                            .find((control) => control.value === "repair")
                            .getAttribute("aria-pressed"),
                        "true",
                    );
                    root.querySelector(".minigames-kick").click();
                    await tick();
                    assert.notEqual(root.querySelector(selector), draft);
                    if (transition === "round")
                        assert.equal(
                            root.querySelector(selector) !== null,
                            true,
                        );
                    else assert.equal(root.querySelector(selector), null);
                    assert.equal(
                        root.querySelectorAll(".minigames-kick").length,
                        0,
                    );
                } finally {
                    page.unmount(root);
                    window.location.pathname = original;
                    setHosting(undefined);
                    setParticipation(null);
                }
            });
        }
    }
}
