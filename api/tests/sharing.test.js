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
    rooms.run("account:owner", { action: "start", code: host.code });
    assert.deepEqual(await resolve({ purpose: "session", sub: "recipient" }), {
        allowed: true,
        directAccess: true,
    });
    const reconnect = await participant(request, command, () => "recipient");
    assert.equal(rooms.run(reconnect.actor, command, reconnect.grant).seat, 2);
});

test("the Share token owner can revoke hosted room invitations without granting access to other accounts", async () => {
    const runtime = createFlowRuntime();
    runtime.registerFlow({
        id: "revoke-share-token",
        stages: ["authorize-revocation"],
    });
    runtime.registerFlow({
        id: "construct-share-page",
        stages: ["resolve-resource-renderer"],
    });
    registerSharing(runtime, {});
    const page = await runtime.flow.run("construct-share-page", {
        resourceType: "minigamesRoom",
    });
    assert.equal(
        page.stageResults["resolve-resource-renderer"][0].liveGuestAdmission,
        true,
    );
    const input = {
        resourceType: "minigamesRoom",
        resourceId: "invitation-id",
        shareId: "share-id",
        ownerAccountId: "owner",
    };
    const authorize = async (claims, extra = {}) =>
        (
            await runtime.flow.run("revoke-share-token", {
                ...input,
                claims,
                ...extra,
            })
        ).stageResults["authorize-revocation"][0];
    assert.deepEqual(await authorize({ sub: "owner" }), {
        ...input,
        authorized: true,
    });
    assert.equal((await authorize({ sub: "other" }))?.authorized, false);
    assert.equal((await authorize({}))?.authorized, false);
    assert.equal(
        (await authorize({ sub: "owner" }, { shareId: "" }))?.authorized,
        false,
    );
    assert.equal(
        await authorize({ sub: "owner" }, { resourceType: "calendar" }),
        null,
    );
    assert.equal(await authorize({ sub: "owner" }, { rejection: true }), null);
});

test("retained Share links resolve a live room without reopening admission", async () => {
    let now = 100;
    const runtime = createFlowRuntime();
    runtime.registerFlow({
        id: "mint-share-token",
        stages: ["validate-resource", "authorize-minter"],
    });
    runtime.registerFlow({
        id: "resolve-share-token",
        stages: ["validate-token", "resolve-resource", "check-access"],
    });
    runtime.flow.extend(
        "resolve-share-token",
        "validate-token",
        { id: "test:validatedShare" },
        ({ input }) => ({ valid: true, tokenRecord: input }),
    );
    const rooms = createRooms(
        {
            read: () => ({
                ...english.games[0],
                modes: ["choice"],
                rounds: 3,
                title: { en: "Test" },
            }),
        },
        () => now,
    );
    const owner = "account:owner";
    const host = rooms.run(owner, {
        action: "create",
        key: "english/game",
        mode: "choice",
        difficulty: "standard",
        style: "race",
    });
    const { code, invitation } = host;
    const participant = registerSharing(
        {
            ...runtime,
            getCapability: (key) =>
                key === "share:liveGuest"
                    ? (request) => ({
                          subject: request.subject,
                          matches: (candidate) =>
                              candidate.subject === request.subject,
                      })
                    : undefined,
        },
        rooms,
    );
    const join = async (subject, resourceId = invitation) => {
        const command = { action: "join", code, invitation: resourceId };
        const identity = await participant({ subject }, command, () => null);
        return rooms.run(identity.actor, command, identity.grant);
    };
    const validate = async (resourceId, override = {}) => {
        const { stageResults } = await runtime.flow.run("resolve-share-token", {
            resourceType: "minigamesRoom",
            resourceId,
            ownerAccountId: "owner",
            grantedCapabilities: ["minigames:participate"],
            ...override,
        });
        return stageResults["resolve-resource"][0];
    };
    const mint = async (resourceId) =>
        (
            await runtime.flow.run("mint-share-token", {
                resourceType: "minigamesRoom",
                resourceId,
                ownerAccountId: "owner",
                grantedCapabilities: ["minigames:participate"],
            })
        ).stageResults["validate-resource"][0].valid;
    const expected = {
        resolved: true,
        resourceType: "minigamesRoom",
        resourceId: invitation,
        payload: { code, invitation },
    };
    try {
        assert.equal(await mint(invitation), true);
        assert.deepEqual(await validate(invitation), expected);
        const first = await join("visitor");
        for (let i = 0; i < 6; i++) await join("participant" + i);
        assert.equal(
            rooms.run(owner, { action: "poll", code }).ranking.length,
            8,
        );
        assert.equal(await mint(invitation), false);
        assert.deepEqual(await validate(invitation), expected);
        assert.equal((await join("visitor")).seat, first.seat);
        await assert.rejects(join("outsider"), /capacity/);
        // Free a seat and rotate again: the old grant can still navigate,
        // but cannot admit any new guest or a kicked guest.
        const kicked = rooms.run(owner, { action: "kick", code, value: 3 });
        assert.ok(kicked.invitation && kicked.invitation !== invitation);
        assert.equal(await mint(kicked.invitation), true);
        assert.deepEqual(await validate(invitation), expected);
        await assert.rejects(join("outsider"), /unavailable/);
        await assert.rejects(
            join("participant0", kicked.invitation),
            /unavailable/,
        );
        assert.equal((await join("visitor")).seat, first.seat);
        await join("replacement", kicked.invitation);
        const started = rooms.run(owner, { action: "start", code });
        assert.equal(started.phase, "playing");
        assert.deepEqual(await validate(invitation), expected);
        assert.equal(await mint(kicked.invitation), false);
        assert.equal((await join("visitor")).seat, first.seat);
        await assert.rejects(
            join("outsider", kicked.invitation),
            /unavailable/,
        );
        for (const result of [
            await validate(invitation, { ownerAccountId: "other" }),
            await validate("unknown"),
            await validate(invitation, { grantedCapabilities: [] }),
        ]) {
            assert.deepEqual(result, {
                resolved: false,
                reason: "resource_unavailable",
            });
        }
        // An expired member cannot use a retained grant to regain a seat.
        now += 30000;
        rooms.run(owner, { action: "poll", code });
        now += 30001;
        assert.deepEqual(await validate(invitation), expected);
        await assert.rejects(join("visitor"), /unavailable/);
        now += 30000;
        assert.deepEqual(await validate(invitation), {
            resolved: false,
            reason: "resource_unavailable",
        });
    } finally {
        rooms.dispose();
    }
});

test("revoked Share admission does not revoke a retained authenticated seat", async () => {
    let now = 100;
    let authorized = true;
    let checks = 0;
    const rooms = createRooms(
        {
            read: () => ({
                ...english.games[0],
                modes: ["choice"],
                rounds: 3,
                title: { en: "Test" },
            }),
        },
        () => now,
    );
    const host = rooms.run("account:owner", {
        action: "create",
        key: "english/game",
        mode: "choice",
        difficulty: "standard",
        style: "race",
    });
    const participant = registerSharing(
        {
            ...createFlowRuntime(),
            getCapability: (key) =>
                key === "share:resolveUserAccess"
                    ? () => {
                          checks++;
                          return { authorized };
                      }
                    : undefined,
        },
        rooms,
    );
    const command = {
        action: "join",
        code: host.code,
        invitation: host.invitation,
    };
    const join = async (accountId, input = command) => {
        const identity = await participant({}, input, () => accountId);
        return rooms.run(identity.actor, input, identity.grant);
    };
    const first = await join("recipient");
    const second = await join("second");
    const third = await join("third");
    rooms.run("account:owner", { action: "start", code: host.code });
    authorized = false;
    rooms.run("account:recipient", { action: "leave", code: host.code });
    const rejoined = await join("recipient");
    assert.equal(rejoined.seat, first.seat);
    assert.equal(checks, 3, "retained seat skips fresh Share admission");
    await assert.rejects(join("outsider"), /unavailable/);
    await assert.rejects(
        join("recipient", { ...command, code: "FFFFFFFF" }),
        /unavailable/,
    );
    rooms.run("account:owner", {
        action: "kick",
        code: host.code,
        value: second.seat,
    });
    await assert.rejects(join("second"), /unavailable/);
    rooms.run("account:third", { action: "leave", code: host.code });
    now += 30_000;
    rooms.run("account:owner", { action: "poll", code: host.code });
    now += 30_001;
    assert.equal(rooms.hasSeat(host.code, "account:owner"), true);
    assert.equal(third.seat, 4);
    await assert.rejects(join("third"), /unavailable/);
});
