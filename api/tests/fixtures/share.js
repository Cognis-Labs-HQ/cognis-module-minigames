export const shareFlows = {
    "mint-share-token": ["validate-resource", "authorize-minter"],
    "resolve-share-token": ["resolve-resource", "check-access"],
    "construct-share-page": ["resolve-resource-renderer"],
    "share:guestSessionStatus": ["resolve"],
};
export const shareCapabilities = [
    "share:mintToken",
    "share:resolveUserAccess",
    "share:liveGuest",
];
