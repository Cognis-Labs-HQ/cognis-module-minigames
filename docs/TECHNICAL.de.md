# Spielpakete

Spiele erkennt versionierte öffentliche CTX-Pakete bei jedem Abruf. Die Startreihenfolge der Module ist beliebig.

## Schnittstellen

Der Katalog liegt unter `/games`. Spiellinks folgen `/games/{module}/{game}/{mode}`. Die geschützte API liefert Metadaten ohne Antworten. Mit `?game=minigames/roman` erhältst du das vollständige Spiel.

- `GET /api/v1/modules/minigames/games`
- `minigames:read` → `validate`, `resolve`, `present`
- `minigames:client` → `minigames:load`, `minigames:play`
- `ui:reuse` → `registerSearchIndex`, `ui:navbarLinks`, `ui:tutorials`

## Konfiguration

Trage die Fähigkeit mit der echten Modul-ID in die Liste `capabilities` des Anbieters ein. Veröffentliche beim Start eine JSON-Datei. Eine Abhängigkeit von der Spiele-UUID ist unnötig.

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

Verwende Kleinbuchstaben, Ziffern und Bindestriche für stabile IDs. Jedes Paket enthält 1–100 Spiele mit eindeutigen IDs und je 2–1000 Paaren mit eindeutigen Fragen und Antworten. Titel sind Text oder Sprachzuordnungen mit Englisch. Schlagwörter erleichtern die Suche. Wähle mindestens zwei Runden bis zur Anzahl der Paare. Standard sind zehn oder bei kleineren Sätzen alle Paare.

`"modes": ["choice", "recall", "match"], "rounds": 3, "tags": ["日本語"]`

## Verhalten

Die Standardspielart erzeugt Auswahlmöglichkeiten aus anderen Antworten. Eingaben werden nach Entfernen äußerer Leerzeichen in NFC exakt verglichen. Die Zuordnung zeigt bis zu vier Paare. Jede Spielart hat eine durchsuchbare Karte. Beim Deaktivieren entfernt Cognis die Registrierung. Laufende Runden nutzen ihre Kopie.

Nutze Paare für Vokabeln, Lesungen oder Umrechnungen. Ergänze für Reihenfolgen oder Hörübungen Strategie, Bedienelemente, Schema, übersetzte Anleitung und Tests gemeinsam. Inkompatible Daten benötigen eine neue Vertragsversion.

## Sicherheit

Veröffentliche nur Inhalte für alle angemeldeten Benutzer. Antworten gelangen in den Browser und Punkte bleiben lokal. Die API prüft die Anmeldung, isoliert fehlerhafte Pakete und die Anzeige behandelt Markup als Text.

## Referenz

- [manifest.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/manifest.json)
- [bootstrap.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/bootstrap.js)
- [api/catalog/validate.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/api/catalog/validate.js)
- [ui/games/engine.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/games/engine.js)
- [ui/navbar.js](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/ui/navbar.js)
- [data/games/schema.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/schema.json)
- [data/games/english.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/english.json)
- [data/games/japanese.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/japanese.json)
