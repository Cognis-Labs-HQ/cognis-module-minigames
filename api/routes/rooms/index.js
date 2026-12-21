import { RoomError } from "../../rooms/index.js";
import { respond } from "../../reuse/http.js";

async function decode(request) {
    if (
        request.headers["content-type"]?.split(";")[0].trim() !==
        "application/json"
    )
        throw new RoomError("invalid");
    const chunks = [];
    let size = 0;
    for await (const chunk of request) {
        const bytes = Buffer.from(chunk);
        size += bytes.length;
        if (size > 4096) throw new RoomError("invalid");
        chunks.push(bytes);
    }
    try {
        return JSON.parse(Buffer.concat(chunks).toString());
    } catch {
        throw new RoomError("invalid");
    }
}

export function registerRoomRoutes(
    router,
    { requireAuth, run, participant, log },
) {
    function handler(shared) {
        return async (request, response) => {
            async function requireAccount() {
                const claims = await requireAuth(request, response, "user");
                if (!claims || response.writableEnded) return null;
                const actor = claims.accountId ?? claims.sub;
                if (
                    typeof actor !== "string" ||
                    !actor.trim() ||
                    claims.purpose === "share"
                ) {
                    respond(response, 403, { error: { code: "unavailable" } });
                    return null;
                }
                return actor;
            }

            try {
                const accountId = shared ? null : await requireAccount();
                if (!shared && !accountId) return;
                const command = await decode(request);
                if (!command || typeof command !== "object")
                    throw new RoomError("invalid");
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
