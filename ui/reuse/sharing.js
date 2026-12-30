// Invitations belong to the Share gateway. Games owns room admission and
// reconnect credentials, not invitation creation or the Share popup.
export function mountRoomShare(
    container,
    { capabilities, room, locale, signal, report },
) {
    const gateway = capabilities.get("share:uiGateway");
    if (!gateway || typeof capabilities.get("share:openPopup") !== "function") {
        container.remove();
        return null;
    }
    return gateway.mountTrigger(container, {
        signal,
        onActivate: async () => {
            try {
                const open = capabilities.get("share:openPopup");
                if (typeof open !== "function") {
                    container.remove();
                    return;
                }
                await open({
                    resourceType: "minigamesRoom",
                    resourceId: room.invitation,
                    contentUrl: "/games",
                    grantedCapabilities: ["minigames:participate"],
                    supportsReadOnly: true,
                    allowedPermissions: ["read"],
                    title: room.title[locale] || room.title.en,
                });
            } catch (error) {
                report(error);
            }
        },
    });
}
