import { authenticatedAccount, respond } from "../../reuse/http.js";
import { decode } from "../../reuse/decode.js";
import { RoomError } from "../../rooms/index.js";

export function registerProgressionRoutes(ctx, requireAuth, run) {
    ctx.router.post(
        "/api/v1/modules/minigames/progression",
        async (request, response) => {
            const requireAccount = () =>
                authenticatedAccount(requireAuth, request, response);
            const actor = await requireAccount();
            if (!actor) return;
            try {
                const command = await decode(request);
                const current = await requireAccount();
                if (!current) return;
                if (current !== actor) throw new RoomError("unavailable");
                const { result } = await run({ actor, command });
                respond(response, 200, { data: result });
            } catch (error) {
                if (error instanceof RoomError)
                    return respond(response, 400, {
                        error: { code: error.message },
                    });
                ctx.log("error", "minigames.progression.failed", {
                    operation: "progression",
                });
                respond(response, 500, { error: { code: "error" } });
            }
        },
        { access: { minRole: "user" } },
    );
}
