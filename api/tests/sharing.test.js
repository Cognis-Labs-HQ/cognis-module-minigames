import assert from "node:assert/strict";
import test from "node:test";
import { registerSharing } from "../rooms/sharing.js";
import { createRooms } from "../rooms/index.js";
import { createFlowRuntime } from "./flow-runtime-fake.js";
import english from "../../data/games/english.json" with { type: "json" };

test("registered Share hooks verify host, recipient and retained guest seat", async () => {
    const runtime = createFlowRuntime();
    runtime.registerFlow({
        id: "mint-share-token",
        stages: ["validate-resource", "authorize-minter"],
    });
    const rooms = createRooms({
        read: () => ({
            ...english.games[0],
            modes: ["choice"],
            rounds: 3,
            title: { en: "Test" },
        }),
    });
    const host = rooms.run("account:owner", {
        action: "create",
        key: "english/game",
        mode: "choice",
        difficulty: "standard",
        style: "race",
    });
    const guestRequest = {};
    const participant = registerSharing(
        {
            ...runtime,
            getCapability: (key) =>
                ({
                    "share:liveGuest": (request) =>
                        request === guestRequest
                            ? {
                                  subject: "visitor",
                                  matches: (input) => input === guestRequest,
                              }
                            : null,
                    "share:resolveUserAccess": ({ accountId }) => ({
                        authorized: accountId === "recipient",
                    }),
                })[key],
        },
        rooms,
    );
    const mint = (ownerAccountId) =>
        runtime.flow.run("mint-share-token", {
            resourceType: "minigamesRoom",
            resourceId: host.invitation,
            ownerAccountId,
            grantedCapabilities: ["minigames:participate"],
        });
    assert.equal(
        (await mint("owner")).stageResults["authorize-minter"][0].authorized,
        true,
    );
    assert.equal(
        (await mint("other")).stageResults["authorize-minter"][0],
        null,
    );
    const join = {
        action: "join",
        code: host.code,
        invitation: host.invitation,
    };
    await assert.rejects(
        participant({}, join, () => "other"),
        /unavailable/,
    );
    const user = await participant({}, join, () => "recipient");
    rooms.run(user.actor, join, user.grant);
    const guest = await participant(guestRequest, join, () => null);
    rooms.run(guest.actor, join, guest.grant);
    rooms.run("account:owner", { action: "start", code: host.code });
    assert.equal(
        (await mint("owner")).stageResults["validate-resource"][0].valid,
        false,
    );
    assert.equal(rooms.guest(host.code, guestRequest), guest.actor);
    assert.equal(rooms.guest(host.code, {}), undefined);
    rooms.run("account:owner", { action: "kick", code: host.code, value: "3" });
    assert.equal(rooms.guest(host.code, guestRequest), undefined);
});

test("a signed-in link participant retains their account only after verified live admission", async () => {
    const runtime = createFlowRuntime();
    runtime.registerFlow({
        id: "resolve-share-token",
        stages: ["validate-token", "resolve-resource", "check-access"],
    });
    const rooms = createRooms({
        read: () => ({
            ...english.games[0],
            modes: ["choice"],
            rounds: 3,
            title: { en: "Test" },
        }),
    });
    const host = rooms.run("account:owner", {
        action: "create",
        key: "english/game",
        mode: "choice",
        difficulty: "standard",
        style: "race",
    });
    const request = {};
    const participant = registerSharing(
        {
            ...runtime,
            getCapability: (key) =>
                ({
                    "share:resolveUserAccess": () => ({ authorized: false }),
                    "share:liveAccount": (input, target) => ({
                        authorized:
                            input === request &&
                            target.shareId === "resolved-share",
                        accountId: "recipient",
                    }),
                })[key],
        },
        rooms,
    );
    runtime.flow.extend(
        "resolve-share-token",
        "validate-token",
        { id: "fixture" },
        () => ({
            valid: true,
            tokenRecord: {
                resourceType: "minigamesRoom",
                resourceId: host.invitation,
                ownerAccountId: "owner",
                grantedCapabilities: ["minigames:participate"],
            },
        }),
    );
    const resolve = async (requesterClaims) =>
        (await runtime.flow.run("resolve-share-token", { requesterClaims }))
            .stageResults["check-access"][0];
    assert.deepEqual(await resolve(null), {
        allowed: true,
        directAccess: false,
    });
    assert.deepEqual(await resolve({ purpose: "share", sub: "visitor" }), {
        allowed: true,
        directAccess: false,
    });
    assert.deepEqual(await resolve({ purpose: "session", sub: "recipient" }), {
        allowed: true,
        directAccess: true,
    });
    const command = {
        action: "join",
        code: host.code,
        invitation: host.invitation,
        shareId: "resolved-share",
    };
    await assert.rejects(
        participant({}, command, () => "recipient"),
        /unavailable/,
    );
    await assert.rejects(
        participant(request, command, () => "different"),
        /unavailable/,
    );
    const result = await participant(request, command, () => "recipient");
    assert.equal(result.actor, "account:recipient");
    assert.equal(result.guest, undefined);
    assert.equal(rooms.run(result.actor, command, result.grant).seat, 2);
});
