import { RoomError } from "../rooms/index.js";
export async function decode(request) {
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
