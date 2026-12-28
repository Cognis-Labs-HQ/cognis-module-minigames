export function respond(response, status, payload) {
    response.writeHead(status, {
        "content-type": "application/json",
        "cache-control": "private, no-store",
    });
    response.end(JSON.stringify(payload));
}

export async function authenticatedAccount(requireAuth, request, response) {
    const claims = await requireAuth(request, response, "user");
    if (!claims || response.writableEnded) return null;
    const actor = claims.accountId ?? claims.sub;
    if (
        claims.purpose === "share" ||
        typeof actor !== "string" ||
        !actor.trim()
    ) {
        respond(response, 403, { error: { code: "unavailable" } });
        return null;
    }
    return actor;
}
