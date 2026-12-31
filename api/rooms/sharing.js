import { RoomError } from "./index.js";

const resourceType = "minigamesRoom";
const requiredCapability = "minigames:participate";

export function hostingAvailability(ctx) {
    const flows = [
        "mint-share-token",
        "resolve-share-token",
        "construct-share-page",
        "share:guestSessionStatus",
    ];
    // These flows must be present when our scoped stages are registered.
    const registered = flows.every((id) => ctx.flow.exists(id));
    return () =>
        registered &&
        flows.every((id) => ctx.flow.exists(id)) &&
        ["share:mintToken", "share:resolveUserAccess", "share:liveGuest"].every(
            (id) => typeof ctx.getCapability(id) === "function",
        );
}

export function registerSharing(ctx, rooms) {
    function hook(flow, stage, handler) {
        if (
            ctx.flow.exists(flow) &&
            !ctx.flow.extend(
                flow,
                stage,
                { id: "minigames:" + flow + ":" + stage },
                handler,
            )
        )
            throw new Error("share_hook_conflict");
    }

    hook("mint-share-token", "validate-resource", ({ input }) => {
        if (input.resourceType !== resourceType) return null;
        const room = rooms.invitation(
            input.resourceId,
            "account:" + input.ownerAccountId,
        );
        if (
            !room ||
            !Array.isArray(input.grantedCapabilities) ||
            input.grantedCapabilities.length !== 1 ||
            input.grantedCapabilities[0] !== requiredCapability
        )
            return { valid: false, reason: "forbidden" };
        return {
            valid: true,
            resourceType,
            resourceId: input.resourceId,
            ownerAccountId: input.ownerAccountId,
            metadata: { resourceName: room.title, contentUrl: "/games" },
        };
    });
    hook("mint-share-token", "authorize-minter", ({ stageResults }) => {
        const room = stageResults["validate-resource"]?.find(
            (entry) => entry?.resourceType === resourceType && entry.valid,
        );
        return room &&
            rooms.invitation(room.resourceId, "account:" + room.ownerAccountId)
            ? { authorized: true, ownerAccountId: room.ownerAccountId }
            : null;
    });
    hook("revoke-share-token", "authorize-revocation", ({ input }) => {
        if (input?.resourceType !== resourceType || input.rejection)
            return null;
        const ownerAccountId = input.claims?.sub;
        // An invitation can be revoked even after the lobby fills or closes.
        // Share supplies the persisted token owner and rechecks these identifiers on deletion.
        if (
            typeof ownerAccountId !== "string" ||
            !ownerAccountId.trim() ||
            ownerAccountId !== input.ownerAccountId ||
            typeof input.shareId !== "string" ||
            !input.shareId.trim() ||
            typeof input.resourceId !== "string" ||
            !input.resourceId.trim()
        )
            return { authorized: false, reason: "forbidden" };
        return {
            authorized: true,
            shareId: input.shareId,
            ownerAccountId,
            resourceType,
            resourceId: input.resourceId,
        };
    });
    hook("resolve-share-token", "resolve-resource", ({ stageResults }) => {
        const record = stageResults["validate-token"]?.find(
            (entry) =>
                entry?.valid &&
                entry.tokenRecord?.resourceType === resourceType,
        )?.tokenRecord;
        if (!record) return null;
        const room = rooms.resolveSharedRoom(
            record.resourceId,
            "account:" + record.ownerAccountId,
        );
        return room && record.grantedCapabilities?.includes(requiredCapability)
            ? {
                  resolved: true,
                  resourceType,
                  resourceId: record.resourceId,
                  payload: { code: room.code, invitation: record.resourceId },
              }
            : { resolved: false, reason: "resource_unavailable" };
    });
    hook("resolve-share-token", "check-access", ({ input, stageResults }) =>
        stageResults["resolve-resource"]?.some(
            (entry) => entry?.resolved && entry.resourceType === resourceType,
        )
            ? {
                  allowed: true,
                  directAccess:
                      typeof ctx.getCapability("share:liveAccount") ===
                          "function" &&
                      input?.requesterClaims?.purpose === "session" &&
                      !input.requesterClaims.setupPending &&
                      typeof input.requesterClaims.sub === "string" &&
                      Boolean(input.requesterClaims.sub.trim()),
              }
            : null,
    );
    hook("construct-share-page", "resolve-resource-renderer", ({ input }) =>
        input.resourceType === resourceType
            ? {
                  mountScriptUrl: "/static/modules/minigames/app.js",
                  stringsBaseUrl: ["/static/modules/minigames/languages"],
                  stylesheetUrls: [
                      "/static/modules/minigames/styles/games.css",
                  ],
                  liveSession: true,
                  liveGuestAdmission: true,
              }
            : null,
    );
    hook("share:guestSessionStatus", "resolve", ({ input }) =>
        input.resourceType === resourceType
            ? { closed: !rooms.live(input.resourceId) }
            : null,
    );

    return async function participant(request, command, requireAccount) {
        const seated = rooms.guest(command.code, request);
        if (seated) return { actor: seated, guest: true };
        const target = {
            resourceType,
            resourceId: command.invitation,
            requiredCapability,
        };
        if (
            command.action === "join" &&
            typeof command.invitation === "string"
        ) {
            const credential = await ctx.getCapability("share:liveGuest")?.(
                request,
                target,
            );
            if (credential)
                return {
                    guest: true,
                    actor: "guest:" + credential.subject,
                    grant: { invitation: command.invitation, credential },
                };
        }
        const accountId = await requireAccount();
        if (!accountId) return null;
        const identity = { actor: "account:" + accountId };
        if (command.action !== "join" || typeof command.invitation !== "string")
            return identity;
        // The authenticated account owns its live seat independently of
        // the invitation that admitted it. Expired or kicked seats cannot
        // receive a new grant through this path.
        if (rooms.hasSeat(command.code, identity.actor)) return identity;
        const access = await ctx.getCapability("share:resolveUserAccess")?.({
            ...target,
            accountId,
        });
        if (!access?.authorized) {
            const liveAccess =
                typeof command.shareId === "string"
                    ? await ctx.getCapability("share:liveAccount")?.(request, {
                          ...target,
                          shareId: command.shareId,
                      })
                    : null;
            if (!liveAccess?.authorized || liveAccess.accountId !== accountId)
                throw new RoomError("unavailable");
        }
        return { ...identity, grant: { invitation: command.invitation } };
    };
}

export function revokeShares(ctx, actor, resourceId) {
    const remove = ctx.getCapability("share:deleteResourceShares");
    if (!remove) return;
    void Promise.resolve()
        .then(() =>
            remove({
                ownerAccountId: actor.slice("account:".length),
                resourceType,
                resourceId,
            }),
        )
        .catch(() =>
            ctx.log("error", "minigames.invitation.revoke", {
                operation: "revoke",
            }),
        );
}
