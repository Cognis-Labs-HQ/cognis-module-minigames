import assert from "node:assert/strict";
import test from "node:test";
import { registerApi } from "../index.js";
import { createFlowRuntime } from "./flow-runtime-fake.js";
import english from "../../data/games/english.json" with { type: "json" };

import {
    shareFlows as flows,
    shareCapabilities as capabilities,
} from "./fixtures/share.js";

for (const missing of [null, ...capabilities, "flows"]) {
    test(`hosted creation gates on the registered Share contract: ${missing ?? "available"}`, async () => {
        const runtime = createFlowRuntime();
        if (missing !== "flows")
            for (const [id, stages] of Object.entries(flows))
                runtime.registerFlow({ id, stages });
        const values = new Map(
            ["auth:requireAuth", ...capabilities]
                .filter((id) => id !== missing)
                .map((id) => [id, () => {}]),
        );
        const disposers = [];
        const ctx = {
            ...runtime,
            getCapability: (id) => values.get(id),
            router: { get() {}, post() {} },
            registerDisposer: (dispose) => disposers.push(dispose),
            log() {},
        };
        const game = { ...english.games[0], modes: ["choice"], rounds: 2 };
        registerApi(ctx, { read: () => game, readForActor: () => game });
        const execute = (command) =>
            runtime.flow.run("minigames:room", {
                actor: "account:host",
                command,
            });
        const create = {
            action: "create",
            key: "english/verbs",
            style: "team",
            difficulty: "standard",
            mode: "choice",
        };
        try {
            // Catalogue continues to function independently of Share.
            assert.equal(
                (
                    await runtime.flow.run("minigames:read", {
                        key: "english/verbs",
                        actor: { accountId: "host" },
                    })
                ).data.status,
                200,
            );
            if (missing) {
                await assert.rejects(execute(create), /share\.unavailable/);
                if (missing === "flows") {
                    for (const [id, stages] of Object.entries(flows))
                        runtime.registerFlow({ id, stages });
                    await assert.rejects(execute(create), /share\.unavailable/);
                }
            } else {
                const {
                    data: { result: room },
                } = await execute(create);
                assert.equal(room.phase, "lobby");
                values.delete("share:liveGuest");
                await assert.rejects(execute(create), /share\.unavailable/);
                assert.equal(
                    (await execute({ action: "poll", code: room.code })).data
                        .result.seat,
                    1,
                );
                values.set("share:liveGuest", () => {});
                assert.equal(
                    (await execute(create)).data.result.phase,
                    "lobby",
                );
                runtime.unregisterFlow("share:guestSessionStatus");
                await assert.rejects(execute(create), /share\.unavailable/);
            }
        } finally {
            disposers.forEach((dispose) => dispose());
        }
    });
}
