# Games conventions and shared services

**Feature branch** `feature-games-compliance`

## Consistent artwork locations

Game artwork, achievement icons and scene illustrations use the UI assets directory. The static resource URLs and layout checks follow that structure.

## Localized navigation and search

Games navigation and search use the display language through the module's localized XML resources. The provider retains a single navigation contribution when the host redraws.

## Share-owned invitations

Room hosts use Cognis Share to create and manage scoped invitations. The invitation control is absent when Share cannot provide it. Existing room codes remain reconnect-only.

## Synchronized documentation

All four language bundles describe the actual 19 built-in decks and their localized modes, asset conventions and invitation behavior.

## Commits

- [4ce7d8f](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/4ce7d8f794e098c514fd00ac89e6136b0b6d86f3)
