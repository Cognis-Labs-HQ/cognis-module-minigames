# Game Pack Reference

Games discovers versioned public CTX packs at read time. Providers can start before or after Games.

## Interfaces

The catalog lives at `/games`. Play links use `/games/{module}/{game}/{mode}`. The authenticated API returns metadata without answers.

Verified sessions keep answers on the server. Rooms and queues run in one process. The ledger stores rewards and the database stores monthly ratings. Rankings are hidden until enabled. Daily goals reset at midnight UTC and weekly goals reset on Monday.

The authenticated solo state action reads the current session by ID without advancing its revision. Following an uncertain turn response, the client checks the connection and requests state rather than replaying the turn. The recovery window is 60 seconds.

Ranked play uses nine locale-neutral module-owned decks rotated by UTC day, with ten scheduled multiple-choice rounds and Territory tiebreaks as needed. Failed room allocation leaves the final confirmation retryable; the browser reconciles queue status after an uncertain response without repeating a mutation. Cancelling while a rating lookup is pending discards that lookup rather than entering a cancelled queue. A lookup crossing a UTC month boundary must be retried in the new season. Queue polling now updates the countdown in place, so holding or focusing Ready and Cancel is not interrupted. A notification announces each new ready check.

Room roster-only updates preserve the active answer controls during the same round. Ranked results identify the current player's or team's outcome. A transient server or transport failure triggers a shared connectivity recheck and read-only poll retries every three seconds within the seat timeout; mutations are not repeated. On a compatible host the ongoing live view is temporarily suspended while disconnected, without exposing offline game content or replaying moves.

Signed-in link admission uses `share:liveAccount` against the verified account and recently resolved Share ID when no explicit user grant applies. Existing seats continue to authenticate the account on each action; the link cannot admit new seats after revocation or expiry.

The host’s confirmed account-deletion flow removes the account from active rooms, solo sessions and ranked queues. An unfinished ranked match ends as a forfeit, preserving the remaining participants’ results without recreating the deleted account’s rating. Previously started rating or preference writes are awaited before clearing records. Authenticated room and progression routes recheck access after reading the bounded request body.

Browser images belong under `ui/assets/` in Games, exposed as `/static/modules/minigames/assets/` by the module static UI registration. The navbar contributes a stable link through `ui:navbarLinks`; the label and search category use the Games XML bundle in the current display language. Invitations use `share:uiGateway.mountTrigger` and `share:openPopup` with the scoped participation capability. Room codes only reconnect existing seats; Games does not mint Share tokens.

- `GET /api/v1/modules/minigames/games`
- `minigames:read` → `validate`, `resolve`, `present`
- `minigames:client` → `minigames:load`, `minigames:play`
- `ui:reuse` → `registerSearchIndex`
- `ui:navbarLinks`, `ui:tutorials`
- `share:uiGateway`, `share:openPopup`
- `POST /api/v1/modules/minigames/rooms` → `minigames:room` (JSON)
- `create` (key, mode, difficulty, style), `join`, `start`, `poll`, `answer` (round, value), `boost` (round), `leave`
- `{"action":"create","key":"minigames/roman","mode":"choice","difficulty":"easy","style":"race"}`
- `POST /api/v1/modules/minigames/participation` → `share:liveGuest`, `share:liveAccount`, `share:resolveUserAccess`
- `POST /api/v1/modules/minigames/progression` → `minigames:progression`, `engagement:recordActivity`, `engagement:ledger`, `engagement:achievements`, `engagement:leaderboards`, `db:executor`

## Configuration

Add the capability to the provider manifest’s `capabilities` list using its actual module ID. Publish a JSON file during bootstrap. No dependency on the Games UUID is needed.

```json
{
    "games": [
        {
            "id": "kana",
            "title": "Hiragana",
            "pairs": [
                ["あ", "a"],
                ["い", "i"],
                ["う", "u"]
            ]
        }
    ]
}
```

```js
import pack from "./games.json" with { type: "json" };

export function bootstrapModule(ctx) {
    const id = ctx.moduleId + ":gamePack";
    ctx.getCapability("system:contracts").define(id, {
        version: 1,
        kind: "object",
        members: { games: "object" },
        description: "Hiragana practice",
    });
    ctx.contributePublicCapability(id, pack);
}
```

Use lowercase letters, digits and hyphens in stable IDs. Each pack contains 1–100 games with unique IDs and 2–1000 distinct prompt/answer pairs per game. Titles accept plain text or a locale map with English. Tags aid search. Choose two or more rounds up to the pair count. The default is ten or fewer if the deck is smaller.

`"modes": ["choice", "recall", "match"], "rounds": 3, "tags": ["日本語"]`

## Behavior

The module normalizes the host translation resolver at its boundary and uses descriptive translate calls across the catalogue, lobby, shared participant page and guide. Both host contracts preserve the selected locale and strict missing-key errors.

Removing another participant during an unchanged answerable round refreshes strategy and ranking controls without replacing the answer board or timer. An actual round or submission transition still replaces the old board.

The Bastion guide highlights the actual role buttons in the lobby and the action buttons before answering a wave, on both normal and shared room pages. These are distinct steps: the role persists, while an action is selected anew before each submission. The guides do not pause the match.

The Territory guide highlights selectable hexes on the normal and shared room pages. Revoking an invitation prevents new admission, but an authenticated participant with a retained seat can reconnect within the grace period without a fresh Share grant. Kicked and expired seats remain unavailable.

Shared participants mount the guide through ui:tutorials with allowGuest and automatic disabled. Steps are scoped to visible participant controls and allow free interaction. The host stores completion only for authenticated accounts. Same-round plan updates replace strategy and ranking controls without replacing the answer board. Transient polling failures are logged without toasts; terminal failures are reported.

The play tutorial waits for rendered launch, feedback, round and result states. Each wait belongs to the current tutorial step. Skipping the feedback action excludes the dependent remaining-round guide.

Publish an immutable games array. Each registration is validated as a unit. Add any supported modes to the same pair list. Orbit accepts answers up to 16 UTF-16 units and tiles accepts 2–32. The tiles keep Unicode graphemes together. The default mystery uses the harbor targets listed in the mode registry.

The host invites accounts or guests through Share and starts once enough players join. Use your room code only to return to an existing seat within 60 seconds. If the host leaves, the room closes after 60 seconds without a reconnect. (2–8 / 4–24 / 2–24)

For a custom mystery, put an image under your module’s registered UI directory under `assets/` and add a scene to the game. Each target name must equal its answer. Rectangles specify center x, center y, width and height as percentages. Use 2–64 targets inside the image. No external URLs are accepted.

```json
{
    "id": "desk",
    "title": "Desk",
    "modes": ["mystery"],
    "pairs": [
        ["Read", "book"],
        ["Write", "pen"]
    ],
    "scene": {
        "image": "assets/desk.webp",
        "targets": { "book": [50, 50, 20, 10], "pen": [20, 10, 10, 10] }
    }
}
```

Plan new content by reusing pairs for vocabulary, readings or conversions. For ordering or listening, add a strategy, controls, schema, localized guide and tests together. Give incompatible data a new contract version.

### Six built-in activities

Games loads these six decks automatically from [workshop.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/workshop.json)

- **Kana Patrol** (`orbit`, `memory`, `choice`) Start with memory to learn the shapes, then fire at the matching hiragana. Expert adds more distractors and reduces the flight time.
- **Element Lab** (`verdict`, `recall`, `orbit`) Decide whether a chemical symbol matches its name, then type it with the correct capitalization. In teams, use the time bonus for unfamiliar symbols.
- **Boarding Gate** (`tiles`, `recall`, `match`) Rebuild three-letter airport codes. Try matching before the competitive spelling round so learners have seen each destination.
- **Time Capsule** (`choice`, `verdict`, `recall`) Check event dates against plausible alternatives from the deck. Switch to typed years to remove guessing.
- **Compass Crew** (`match`, `choice`, `orbit`) Match bearings and compass points, then play a fast navigation round together. Adjacent bearings act as distractors.
- **Japanese Night Watch** (`mystery`) Use Japanese clues with the built-in harbor illustration. Easy outlines the targets. In co-op, early finishers can extend the search for others.

### Live Library practice and sentence ordering

Language modules can publish `<moduleId>:gameSource` version 1, an object with a `read(actor)` function returning `{ games }`. Use the authenticated account ID and role only through the host Library authorization contract. Game IDs start with `library-`; an empty list is allowed if no suitable content is visible. Each valid deck is isolated from invalid siblings, and the catalogue does not include answers. Live Library decks retain every validated, authorized pair, including decks larger than 1,000 pairs. Each practice run samples from the whole deck rather than limiting the available cards. The static public gamePack contract retains its explicit limit. Unlike the public gamePack, this source is resolved afresh for each account and never used for rooms, ranked play or XP. Launch and restart re-read the deck; an already loaded round stays in the browser and is not persisted. Sentence Workshop (`sequence`) assembles exact sentences from 2–24 Unicode word-like segments, retaining punctuation and spaces; it is solo-only and untimed. Library practice pauses on feedback until Next is selected. Review missed cards re-reads the authorized deck, selects only exact still-visible missed pairs, and keeps the new score and missed-card list in the browser only.

## Security

Complete games to earn XP. Each level requires 100 more XP than the last. Select one earned booster before a solo game. It increases XP for that completion only.

The Share owner can revoke an individual game invitation even when a room is full or closed. Revocation blocks new admissions without removing seats with valid credentials.

## Reference

- [ui/reuse/rounds.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/reuse/rounds.js)
- [ui/games/modes.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/games/modes.js)
- [api/rooms/index.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/api/rooms/index.js)
- [ui/reuse/room.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/reuse/room.js)
- [manifest.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/manifest.json)
- [bootstrap.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/bootstrap.js)
- [api/catalog/validate.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/api/catalog/validate.js)
- [ui/games/engine.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/games/engine.js)
- [ui/navbar.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/navbar.js)
- [data/games/schema.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/schema.json)
- [data/games/english.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/english.json)
- [data/games/japanese.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/japanese.json)
