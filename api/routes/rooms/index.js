import { decode } from "../../reuse/decode.js";
import { RoomError } from "../../rooms/index.js";
import { authenticatedAccount, respond } from "../../reuse/http.js";

export function registerRoomRoutes(
    router,
    { requireAuth, run, participant, log },
) {
    function handler(shared) {
        return async (request, response) => {
            const requireAccount = () =>
                authenticatedAccount(requireAuth, request, response);

            try {
                const accountId = shared ? null : await requireAccount();
                if (!shared && !accountId) return;
                const command = await decode(request);
                if (!command || typeof command !== "object")
                    throw new RoomError("invalid");
                if (!shared) {
                    const current = await requireAccount();
                    if (!current) return;
                    if (current !== accountId)
                        throw new RoomError("unavailable");
                }
                const identity = shared
                    ? await participant(request, command, requireAccount)
                    : { actor: "account:" + accountId };
                if (!identity) return;
                if (
                    shared &&
                    ![
                        "join",
                        "answer",
                        "poll",
                        "plan",
                        "boost",
                        "leave",
                    ].includes(command.action)
                )
                    throw new RoomError("unavailable");
                const { result } = await run({ ...identity, command });
                respond(response, 200, { data: result });
            } catch (error) {
                if (error instanceof RoomError)
                    return respond(response, 400, {
                        error: { code: error.message },
                    });
                log("error", "minigames.room.failed", { operation: "room" });
                respond(response, 500, { error: { code: "error" } });
            }
        };
    }
    router.post("/api/v1/modules/minigames/participation", handler(true));
    router.post("/api/v1/modules/minigames/rooms", handler(false), {
        access: { minRole: "user" },
    });
}
