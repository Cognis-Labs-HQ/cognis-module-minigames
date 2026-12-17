import assert from "node:assert/strict";
import test from "node:test";
import { createFlowRuntime } from "../../api/tests/flow-runtime-fake.js";
import { mountProvider } from "../provider.js";
import english from "../../data/games/english.json" with { type: "json" };

test("cached provider remount creates fresh load and play flows and revokes stale clients", async () => {
    for (let i = 0; i < 2; i++) {
        const runtime = createFlowRuntime();
        const lifetime = new AbortController();
        const registry = new Map();
        const game = {
            ...english.games[0],
            title: { en: english.games[0].title },
            modes: ["choice"],
            key: "english/past-tense",
            rounds: 2,
        };
        registry.set("ui:reuse", {
            importModule(path) {
                assert.equal(path, "api-client.js");
                return {
                    apiFetch: async (url, { signal }) => {
                        signal.throwIfAborted();
                        return Response.json({
                            data: url.includes("?game=") ? game : [game],
                        });
                    },
                };
            },
        });
        await mountProvider({
            signal: lifetime.signal,
            capabilities: {
                get: (key) => registry.get(key),
                contribute: (id, value) => registry.set(id, value),
            },
            registerFlow: (id, stages) => runtime.registerFlow({ id, stages }),
            extendFlow: runtime.flow.extend,
            runFlow: runtime.flow.run,
        });
        const client = registry.get("minigames:client");
        const options = { locale: "en", signal: new AbortController().signal };
        const [card] = await client.load(options);
        assert.equal(card.url, "/games/english/past-tense/choice");
        const input = {
            game: await client.load({ ...options, key: game.key }),
            mode: card.mode,
        };
        const { state } = await client.play(input);
        assert.equal(state.board.options.length, 4);
        assert.deepEqual(runtime.executions, [
            "minigames:load:fetch",
            "minigames:load:present",
            "minigames:load:fetch",
            "minigames:load:present",
            "minigames:play:apply",
            "minigames:play:present",
        ]);
        lifetime.abort();
        await assert.rejects(client.play(input), { name: "AbortError" });
        await assert.rejects(client.load(options), { name: "AbortError" });
    }
});
