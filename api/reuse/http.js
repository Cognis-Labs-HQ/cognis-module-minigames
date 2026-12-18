export function respond(response, status, payload) {
    response.writeHead(status, {
        "content-type": "application/json",
        "cache-control": "private, no-store",
    });
    response.end(JSON.stringify(payload));
}
