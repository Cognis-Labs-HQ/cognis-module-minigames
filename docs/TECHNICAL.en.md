# Game Pack Reference

Games discovers versioned public CTX packs at read time. Providers can start before or after Games.

## Interfaces

The catalog lives at `/games`. Play links use `/games/{module}/{game}/{mode}`. The authenticated API returns metadata without answers. Append `?game=minigames/roman` to fetch one full game.

- `GET /api/v1/modules/minigames/games`
- `minigames:read` → `validate`, `resolve`, `present`
- `minigames:client` → `minigames:load`, `minigames:play`
- `ui:reuse` → `registerSearchIndex`, `ui:navbarLinks`, `ui:tutorials`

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

The default mode generates choices from other answers. Recall compares trimmed NFC text exactly. Matching offers up to four pairs at once. Each mode gets a searchable card. The host removes registrations on disable. A running round uses its own copy.

Plan new content by reusing pairs for vocabulary, readings or conversions. For ordering or listening, add a strategy, controls, schema, localized guide and tests together. Give incompatible data a new contract version.

## Security

Only publish material visible to every signed-in user. Answers reach the browser and scores are local. Auth guards reads, invalid packs are isolated, and markup is displayed as text.

## Reference

- [manifest.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/manifest.json)
- [bootstrap.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/bootstrap.js)
- [api/catalog/validate.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/api/catalog/validate.js)
- [ui/games/engine.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/games/engine.js)
- [ui/navbar.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/navbar.js)
- [data/games/schema.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/schema.json)
- [data/games/english.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/english.json)
- [data/games/japanese.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/japanese.json)
