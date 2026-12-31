import assert from "node:assert/strict";
import test from "node:test";
import { parseHTML } from "linkedom";
import { mountRoomShare } from "../reuse/sharing.js";

test("host Share gateway owns the private invitation UI and popup", async () => {
    const { document } = parseHTML("<main><div id='share'></div></main>");
    const container = document.querySelector("#share");
    const signal = new AbortController().signal;
    const invitations = [];
    let activate;
    let removed = false;
    const registry = new Map([
        [
            "share:uiGateway",
            {
                mountTrigger(target, options) {
                    assert.equal(target, container);
                    assert.equal(options.signal, signal);
                    activate = options.onActivate;
                    return {
                        destroy: () => {
                            removed = true;
                        },
                    };
                },
            },
        ],
        ["share:openPopup", async (request) => invitations.push(request)],
    ]);
    const options = {
        capabilities: registry,
        signal,
        locale: "ja",
        room: {
            invitation: "invited-resource",
            code: "RECONNECT",
            title: { en: "Roman Numerals", ja: "ローマ数字" },
        },
        report: (error) => assert.fail(error),
    };
    const trigger = mountRoomShare(container, options);
    await activate();
    assert.deepEqual(invitations, [
        {
            resourceType: "minigamesRoom",
            resourceId: "invited-resource",
            contentUrl: "/games",
            grantedCapabilities: ["minigames:participate"],
            supportsReadOnly: true,
            allowedPermissions: ["read"],
            title: "ローマ数字",
        },
    ]);
    trigger.destroy();
    assert.ok(removed);
    registry.delete("share:openPopup");
    assert.equal(mountRoomShare(container, options), null);
    assert.equal(document.querySelector("#share"), null);
});
