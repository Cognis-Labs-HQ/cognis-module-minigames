import { startGame } from "./games/engine.js";

function register(ctx, id, stages) {
    ctx.registerFlow(id, Object.keys(stages));
    for (const [stage, handler] of Object.entries(stages)) {
        if (!ctx.extendFlow(id, stage, { id: id + "." + stage }, handler))
            throw new Error("game_flow_conflict");
    }
    return async (input) => (await ctx.runFlow(id, input)).data.result;
}

export async function mountProvider(ctx) {
    const { apiFetch } = await ctx.capabilities
        .get("ui:reuse")
        .importModule("api-client.js");
    ctx.signal.throwIfAborted();
    const load = register(ctx, "minigames:load", {
        async fetch({ input, data }) {
            const query = input.key
                ? "?game=" + encodeURIComponent(input.key)
                : "";
            const signal = AbortSignal.any([ctx.signal, input.signal]);
            const response = await apiFetch(
                "/api/v1/modules/minigames/games" + query,
                { signal },
            );
            if (!response.ok && !(input.key && response.status === 404))
                throw new Error("game_load_failed");
            data.payload = response.ok ? (await response.json()).data : null;
        },
        present({ input, data }) {
            function localize(game) {
                const title =
                    game.title[input.locale]?.trim() ||
                    game.title[input.locale.split("-")[0]]?.trim() ||
                    game.title.en?.trim();
                if (!title) throw new Error("missing_game_title");
                return title;
            }

            if (input.key) {
                data.result = data.payload && {
                    ...data.payload,
                    title: localize(data.payload),
                };
                return;
            }
            data.result = data.payload.map((game) => ({
                title: localize(game),
                key: game.key,
                verified: game.verified,
                soloOnly: game.soloOnly,
                mode: game.modes[0],
                modes: game.modes,
                tags: game.tags ?? [],
                rounds: game.rounds,
                url: "/games/" + game.key + "/" + game.modes[0],
            }));
        },
    });
    const progression = register(ctx, "minigames:progression", {
        async send({ input, data }) {
            const response = await apiFetch(
                "/api/v1/modules/minigames/progression",
                {
                    method: "POST",
                    signal: AbortSignal.any([input.signal, ctx.signal]),
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify(input.command),
                },
            );
            const payload = await response.json();
            if (!response.ok)
                throw Object.assign(new Error("progression_failed"), {
                    roomCode: payload.error?.code,
                });
            data.payload = payload.data;
        },
        present({ data }) {
            data.result = data.payload;
        },
    });
    const play = register(ctx, "minigames:play", {
        async apply({ input, data }) {
            if (input.game.verified) {
                const { signal, game, ...turn } = input;
                const result = await progression({
                    signal,
                    command: {
                        action: "play",
                        turn: { ...turn, rounds: game.rounds },
                    },
                });
                const offset = Date.now() - result.now;
                for (const field of [
                    "deadline",
                    "previewUntil",
                    "feedbackUntil",
                ])
                    if (result.state[field]) result.state[field] += offset;
                data.result = result;
                return;
            }
            ctx.signal.throwIfAborted();
            data.session = input.session
                ? input.session.act(
                      input.action,
                      input.action === "review" ? input.game : input.value,
                  )
                : startGame(input.game, input.mode, input.difficulty);
        },
        present({ data }) {
            data.result ??= {
                session: data.session,
                state: data.session?.view() ?? null,
            };
        },
    });
    const room = register(ctx, "minigames:room", {
        async send({ input, data }) {
            const response = await apiFetch(
                input.shared
                    ? "/api/v1/modules/minigames/participation"
                    : "/api/v1/modules/minigames/rooms",
                {
                    method: "POST",
                    signal: AbortSignal.any([ctx.signal, input.signal]),
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify(input.command),
                },
            );
            const payload = await response.json();
            if (!response.ok)
                throw Object.assign(new Error("room_failed"), {
                    roomCode: payload.error?.code,
                });
            data.snapshot = payload.data;
        },
        present({ data }) {
            data.result = data.snapshot;
        },
    });
    ctx.capabilities.contribute("minigames:client", {
        room,
        progression,
        load,
        play,
        signal: ctx.signal,
    });
}
