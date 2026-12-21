import { respond } from "../../reuse/http.js";
import { decode } from "../../reuse/decode.js";
import { RoomError } from "../../rooms/index.js";

export function registerProgressionRoutes(ctx, requireAuth, run) {
    ctx.router.post(
        "/api/v1/modules/minigames/progression",
        async (request, response) => {
            const claims = await requireAuth(request, response, "user");
            if (!claims || response.writableEnded) return;
            const actor = claims.accountId ?? claims.sub;
            if (
                claims.purpose === "share" ||
                typeof actor !== "string" ||
                !actor.trim()
            )
                return respond(response, 403, {
                    error: { code: "unavailable" },
                });
            try {
                const command = await decode(request);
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
