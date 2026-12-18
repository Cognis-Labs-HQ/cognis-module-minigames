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

export function registerRoomRoutes(router, { requireAuth, run, log }) {
    router.post(
        "/api/v1/modules/minigames/rooms",
        async (request, response) => {
            const claims = await requireAuth(request, response, "user");
            if (!claims || response.writableEnded) return;
            const actor = claims.accountId ?? claims.sub;
            if (typeof actor !== "string" || !actor.trim())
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
                log("error", "minigames.room.failed", { operation: "room" });
                respond(response, 500, { error: { code: "error" } });
            }
        },
        { access: { minRole: "user" } },
    );
}
