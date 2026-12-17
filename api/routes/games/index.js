export function registerGameRoutes(router, { requireAuth, read, log }) {
    router.get(
        "/api/v1/modules/minigames/games",
        async (request, response) => {
            if (
                !(await requireAuth(request, response, "user")) ||
                response.writableEnded
            )
                return;
            let result;
            try {
                const key = new URL(
                    request.url,
                    "http://localhost",
                ).searchParams.get("game");
                result = await read(key);
            } catch {
                log("error", "minigames.read.failed", { operation: "read" });
                result = { status: 500 };
            }
            const { status, gameData } = result;
            response.writeHead(status, {
                "content-type": "application/json",
                "cache-control": "private, no-store",
            });
            response.end(
                JSON.stringify(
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
                ),
            );
        },
        { access: { minRole: "user" } },
    );
}
