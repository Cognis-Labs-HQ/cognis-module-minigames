# Results, challenges and awards

**Feature branch** `games-ranked-progression`

## Complete games to earn XP

Review your recent scores, daily and weekly goals, badges and monthly standings. Hide your rankings here. Select one earned booster before a solo game. It increases XP for that completion only.

## Ranked Duel / Ranked Territory

Join Duel for 1v1 or Territory for 4v4. Confirm within 30 seconds. Choose whether to show your monthly rankings. Leaving a match costs rating.

## More varied, recoverable ranked games

Both ranked formats use a daily rotation of five numerical decks. Failed room allocation keeps the final Ready action available, and a lost response triggers a fresh status check rather than a repeated write.

## Keep answers and make results clearer

Peer reconnects update the roster without clearing a draft answer. Ranked matches show your own or your team's outcome. Temporary connection failures now recheck connectivity and poll the existing seat without replaying writes.

## Keep signed-in participants signed in

Account holders joining live Share links retain their account and can earn casual XP; guests remain uncredited.

## Keep answers while choosing a strategy

A strategy response updates only the strategy controls and roster. A rapid answer waits for confirmation and is never submitted into the next round.

## Account deletion during active games

Deleting an account removes its live game state and prevents subsequent ranked settlement from restoring deleted ratings.

## More ranked variety and reliable cancellation

The same nine locale-neutral decks rotate across both ranked formats. Cancelling during a pending rating lookup prevents a late match entry; a fresh request can start immediately.

## Preserve earned rewards and fair forfeit results

Leaving an already completed room never removes earned rewards, even if settlement is still in progress. In ranked Territory, a simultaneous forfeit by both teams results in a draw for remaining players, while each player who forfeited loses rating. If the match expires without a map winner, it is a draw. Players who forfeited see their own forfeit result.

## Recover interrupted solo games

A lost round response no longer leaves the timer or feedback screen stalled. Reconcile the existing verified session without repeating the move.

## Keep ranked controls responsive

Queue polling now updates the countdown in place, so holding or focusing Ready and Cancel is not interrupted. A notification announces each new ready check.

## Live Library practice and sentence ordering

Language modules can publish `<moduleId>:gameSource` version 1, an object with a `read(actor)` function returning `{ games }`. Use the authenticated account ID and role only through the host Library authorization contract. Game IDs start with `library-`; an empty list is allowed if no suitable content is visible. Each valid deck is isolated from invalid siblings, and the catalogue does not include answers. Unlike the public gamePack, this source is resolved afresh for each account and never used for rooms, ranked play or XP. Launch and restart re-read the deck; an already loaded round stays in the browser and is not persisted. Sentence Workshop (`sequence`) assembles exact sentences from 2–24 Unicode word-like segments, retaining punctuation and spaces; it is solo-only and untimed. Library practice pauses on feedback until Next is selected. Review missed cards re-reads the authorized deck, selects only exact still-visible missed pairs, and keeps the new score and missed-card list in the browser only.

## Complete authorized Library practice

Live game-source decks preserve all validated pairs beyond 1,000. The authenticated detail route returns the complete deck for solo practice; catalogue metadata stays answer-free and private content stays out of rooms and progression.

## Commits

- [a48f094](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/a48f094f1b6c8dbe78a55a7104637d5298d58e57)
- [6a9dcbf](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/6a9dcbf5de77a35d9befe737de42b2d93cfb51aa)
- [91fd144](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/91fd144eaf9087f9f894df9e93de8390b5bffeb8)
- [9a71486](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/9a714860243edfe5a28161c63d3a3f4702b74d91)
- [1988f04](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/1988f042a58ddd37804f3c043864e346108b2d3d)
- [25a8b18](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/25a8b1807a1c67693ec7f6a2c0c528ce91fd3ebc)
- [18de4e0](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/18de4e083474c7566b30f45e033ae5baa82a0429)
- [b98e17b](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/b98e17b4746a138b509f23b8ba6eedc7f409b2a6)
- [d629e05](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/d629e05a38dfdcdbac243ce7551bd29c8e6cc866)
- [257d80d](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/257d80da9e3a83d6b46f6ace16b21f8fdbc660b3)
- [af23f56](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/af23f5610015ddeabdb2451b382ed8c70e481930)
- [0e3e7cf](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/0e3e7cf4bb3cfae85d62ba390863e8c051902370)
- [2a9472e](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/2a9472eefebd074ca7fb4262954ecc878ebb63db)
- [41049ae](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/41049ae59a0d929286ef6a4f4f49f1386f79c1b3)
- [e441b4c](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/e441b4c5c129f9df8b478aad65d7fa237f421534)
- [4b3b6c3](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/4b3b6c3b6d122145c0c4c8f40396eec22564144b)
- [dfe21dc](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/dfe21dc8190cfc42c2a6b1c88122bedd0651473b)
- [b3f2ea8](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/b3f2ea8c25329169947e51aa950bcb37b38de704)
- [da1dce4](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/da1dce402c74f2e0910aaf304b61b7b5ca4d1a8f)
- [7b71339](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/7b71339186d21ba7c655a345fe2d3e51bc9fe9f0)
