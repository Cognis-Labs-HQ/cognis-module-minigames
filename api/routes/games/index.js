import { practiceActor } from "../../catalog/personal.js";
import { respond } from "../../reuse/http.js";

export function registerGameRoutes(router, { requireAuth, read, log }) {
    router.get(
        "/api/v1/modules/minigames/games",
        async (request, response) => {
            const claims = await requireAuth(request, response, "user");
            if (!claims || response.writableEnded) return;
            let result;
            try {
                const key = new URL(
                    request.url,
                    "http://localhost",
                ).searchParams.get("game");
                result = await read({ key, actor: practiceActor(claims) });
            } catch {
                log("error", "minigames.read.failed", { operation: "read" });
                result = { status: 500 };
            }
            const { status, gameData } = result;
            respond(
                response,
                status,
                status === 200
                    ? { data: gameData }
                    : {
                          error: {
                              code:
                                  status === 404
                                      ? "game_missing"
                                      : "game_read_failed",
                          },
                      },
            );
        },
        { access: { minRole: "user" } },
    );
}
