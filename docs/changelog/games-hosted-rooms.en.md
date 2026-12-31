# Territory / Bastion

**Feature branch** `games-hosted-rooms`

## The host invites accounts or guests through Share and starts once enough players join.

Use your room code only to return to an existing seat within 60 seconds. If the host leaves, the room closes after 60 seconds without a reconnect.

## Territory

4–24 players. Choose a neighboring hex to capture or challenge, or your own to reinforce. Correct answers fund simultaneous actions. Connected hexes gain defense. Double underlines mark triple points. Lead after ten rounds or win the tiebreak.

## Bastion

2–24 players. Pick a role in the lobby, then an action before answering. Correct answers power it. Your role triples the effect when ready. Defend the fort and coordinate every fifth wave against a boss.

## Reliable strategy controls

Bastion role selection works before starting; Territory enables only legal hexes while selecting an action.

## Revoke game invitations

The Share owner can revoke an individual game invitation even when a room is full or closed. Revocation blocks new admissions without removing seats with valid credentials.

## Keep lobby controls available during roster changes

When a player joins, leaves or reconnects, the roster and seat count update without rebuilding the lobby controls. The Start button follows the current seat count; the invitation trigger and keyboard focus are retained unless the invitation itself changes.

## Recover short room connection losses

During a short connection loss, Games retains the current live view and checks the existing seat again when connectivity returns. It does not replay answer or strategy submissions. A peer reconnect does not clear the answer you are typing.

## Participant guides and stable answer drafts

The Share room header offers a participant guide for invited accounts and guests. Open it when needed; it never starts automatically or pauses the match. Selecting a strategy within the same unanswered round retains typed or tile answers. Short polling failures are retried silently; a terminal loss of the seat shows an error.

## Keep earned co-op contributions

Correct answers already accepted count toward the original team goal even after a participant leaves, is removed, or their seat expires.

## Hosted games require Share

Solo play and reconnecting to an existing seat remain available without Share. Hosting requires the invitation and admission capabilities; games with hosted formats show an explanation when Share is unavailable.

## Reopen existing live-game invitations

A still-valid Share link can resolve a live room after it fills or starts, so a seated participant can reconnect. Old invitations never admit new seats; host rotation, removal, and expiry still apply.

## Shared host controls and reconnect grace

Authenticated hosts can use their controls from the Share page. Leaving reserves the seat for 60 seconds without holding up the other players; return from the same Share page or reconnect by room code. Removing a player still takes effect immediately.

## Role-specific shared game help

The shared help explains owner controls only when the signed-in host has them; participants receive the appropriate join and leave guidance. It remains available on demand without pausing play.

## Co-op goal follows present players

The team goal is based on players present when the match starts. An away lobby seat remains reserved but does not raise the goal; returning players can still contribute.

## Present-player strategy balance and host guidance

Territory balances present players before placing reserved seats. Bastion scales waves from present, connected players. Normal host tutorials select the first available control in settings, strategy and removal groups.

## Territory guidance and retained account seats

The Territory guide highlights selectable hexes on the normal and shared room pages. Revoking an invitation prevents new admission, but an authenticated participant with a retained seat can reconnect within the grace period without a fresh Share grant. Kicked and expired seats remain unavailable.

## Bastion roles and wave actions

The Bastion guide highlights the actual role buttons in the lobby and the action buttons before answering a wave, on both normal and shared room pages. These are distinct steps: the role persists, while an action is selected anew before each submission. The guides do not pause the match.

## Keep answer drafts during moderation

Removing another participant during an unchanged answerable round refreshes strategy and ranking controls without replacing the answer board or timer. An actual round or submission transition still replaces the old board.

## Translation compatibility for hosted Games

The module normalizes the host translation resolver at its boundary and uses descriptive translate calls across the catalogue, lobby, shared participant page and guide. Both host contracts preserve the selected locale and strict missing-key errors.

## Commits

- [623ab8b](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/623ab8b9939821ddd82093bb87c011f921f9075f)
- [d65a831](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/d65a8312a9a517a973f6b5b7b1f665a4350c0ecb)
- [b0a9de5](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/b0a9de54e2cb59bfb4e0babd1395b8eef360df86)
- [d720009](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/d720009d64cffe12d2a72d6b8449d41894f5909b)
- [c7c11ae](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/c7c11aea5cf06b5984b8177a704241767b6a582c)
- [dc4764d](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/dc4764d6729b9af12025f663297327b2f3cb674c)
- [85abc9b](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/85abc9b8c0782e772a12248c7de6555a047775fc)
- [4ba9a6b](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/4ba9a6b4ecedf53fb48dc4913a11844edb8ea10d)
- [1fc2bf2](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/1fc2bf22805f9246bfd137220629b8e0e458f3c5)
- [0f235f4](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/0f235f497a4159356dd240682ef47c0e2518f613)
- [e59faa2](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/e59faa2320dd37e283702b06df6da2b58c5e7fe8)
- [93b2383](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/93b23832d917818a7ecd410c4bf8545a73750d31)
- [d0901ed](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/d0901edfe97634ead1a08fc5143fd6c7372f4873)
- [5a4228f](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/5a4228f932829250a5748f8057cd3df7015d8e2f)
- [a41f372](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/a41f372d074a7267041da5effca1afc7e1207cc5)
- [66490fb](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/66490fb35fc919843e6e3a1c6b9bb26e5098ca31)
- [be2d791](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/be2d7917ce3d24399e4d85b6322348470a755e50)
- [41bca71](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/41bca71a7acdea138258d71eb674c33f9bfe104c)
- [0ba2583](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/0ba258313b52ae2b4fe9872f1fd07c6c16551e0a)
- [ecb0919](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/ecb09194f1277a99320fdb4df834e5f5e492017e)
- [8bce8ce](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/8bce8ce2e8a74b128f24436a472559ad58222140)
