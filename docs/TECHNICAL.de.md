# Spielpakete

Spiele erkennt versionierte öffentliche CTX-Pakete bei jedem Abruf. Die Startreihenfolge der Module ist beliebig.

## Schnittstellen

Der Katalog liegt unter `/games`. Spiellinks folgen `/games/{module}/{game}/{mode}`. Die geschützte API liefert Metadaten ohne Antworten. Mit `?game=minigames/roman` erhältst du das vollständige Spiel.

- `GET /api/v1/modules/minigames/games`
- `minigames:read` → `validate`, `resolve`, `present`
- `minigames:client` → `minigames:load`, `minigames:play`
- `ui:reuse` → `registerSearchIndex`
- `ui:navbarLinks`, `ui:tutorials`
- `POST /api/v1/modules/minigames/rooms` → `minigames:room` (JSON)
- `create` (key, mode, difficulty, style), `join`, `start`, `poll`, `answer` (round, value), `boost` (round), `leave`
- `{"action":"create","key":"minigames/roman","mode":"choice","difficulty":"easy","style":"race"}`
- `POST /api/v1/modules/minigames/participation` → `share:liveGuest`, `share:resolveUserAccess`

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

Das Modul vereinheitlicht die Übersetzungsschnittstelle des Hosts an seiner Grenze und verwendet translate für Katalog, Lobby, geteilte Teilnehmerseite und Anleitung. Beide Host-Schnittstellen erhalten die gewählte Sprache und Fehler bei fehlenden Schlüsseln.

Beim Entfernen anderer Teilnehmer in einer unveränderten beantwortbaren Runde werden Strategie und Rangliste aktualisiert, ohne Antwortbereich oder Timer zu ersetzen. Ein tatsächlicher Rundenwechsel oder eine Abgabe ersetzt weiterhin den alten Antwortbereich.

Die Bastion-Anleitung hebt auf normalen und geteilten Raumseiten die Rollen-Schaltflächen in der Lobby und die Aktions-Schaltflächen vor der Antwort hervor. Die Schritte unterscheiden sich: Die Rolle bleibt erhalten, die Aktion wird vor jeder Abgabe gewählt. Die Anleitung pausiert das Spiel nicht.

Die Gebietsanleitung hebt auf der normalen und geteilten Raumseite auswählbare Felder hervor. Der Widerruf einer Einladung verhindert neue Beitritte; authentifizierte Teilnehmer mit reserviertem Platz können innerhalb der Frist ohne neue Freigabe zurückkehren. Entfernte und abgelaufene Plätze bleiben unzugänglich.

Geteilte Teilnehmeransichten binden die Anleitung über ui:tutorials mit allowGuest und deaktiviertem automatischem Start ein. Schritte beschränken sich auf sichtbare Teilnehmersteuerungen und erlauben freie Interaktion. Der Host speichert den Abschluss nur für authentifizierte Konten. Strategieänderungen innerhalb derselben Runde ersetzen Strategie- und Ranglistensteuerungen, nicht die Antwortfläche. Vorübergehende Abfragefehler werden ohne Meldungsfenster protokolliert; endgültige Fehler werden gemeldet.

Die Spielanleitung wartet auf die Anzeige von Spielstart, Rückmeldung, Runde und Ergebnis. Jeder Wartevorgang gehört zum aktuellen Schritt. Wer die Aktion nach der Rückmeldung überspringt, überspringt auch die Anleitung zu den übrigen Runden.

Veröffentliche eine unveränderliche Spielliste. Die Prüfung gilt für das ganze Paket. Eine Paarliste kann mehrere Spielarten nutzen. Für orbit sind höchstens 16 UTF-16-Einheiten zulässig, für tiles 2–32. Die Buchstabensteine trennen keine Unicode-Grapheme. Das Suchspiel nutzt standardmäßig die Hafenobjekte aus der Spielartenliste.

Der Gastgeber lädt Konten oder Gäste über Teilen ein und startet mit genügend Spielern. Mit dem Raumcode kannst du innerhalb von 60 Sekunden auf deinen Platz zurückkehren. Wenn der Gastgeber nicht innerhalb von 60 Sekunden zurückkehrt, schließt der Raum. (2–8 / 4–24 / 2–24)

Lege für ein eigenes Suchbild eine Bilddatei im Ordner ui des Moduls ab und ergänze das Spiel um eine Szene. Die Zielnamen entsprechen den Antworten. Die Rechtecke geben Mittelpunkt x, Mittelpunkt y, Breite und Höhe in Prozent an. Verwende 2–64 Ziele innerhalb des Bildes. Externe URLs sind ausgeschlossen.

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
        "image": "art/desk.webp",
        "targets": { "book": [50, 50, 20, 10], "pen": [20, 10, 10, 10] }
    }
}
```

Nutze Paare für Vokabeln, Lesungen oder Umrechnungen. Ergänze für Reihenfolgen oder Hörübungen Strategie, Bedienelemente, Schema, übersetzte Anleitung und Tests gemeinsam. Inkompatible Daten benötigen eine neue Vertragsversion.

### Sechs integrierte Spiele

Spiele lädt diese sechs Kartensätze automatisch aus [workshop.json](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/blob/HEAD/data/games/workshop.json)

- **Kana-Patrouille** (`orbit`, `memory`, `choice`) Lerne die Formen im Gedächtnisspiel und triff danach das passende Hiragana. Auf Schwer gibt es mehr Ablenkungen und weniger Flugzeit.
- **Elementlabor** (`verdict`, `recall`, `orbit`) Prüfe, ob Symbol und Element zusammenpassen, und tippe das Symbol mit korrekter Großschreibung. Schenke deinem Team bei unbekannten Symbolen Zeit.
- **Flugsteig** (`tiles`, `recall`, `match`) Setze Flughafencodes aus drei Buchstaben zusammen. Beginne vor dem Schreibwettkampf mit der Zuordnung der Reiseziele.
- **Zeitkapsel** (`choice`, `verdict`, `recall`) Prüfe Ereignisse anhand plausibler Jahreszahlen aus dem Satz. Wechsle dann zur Eingabe ohne Auswahl.
- **Kompassteam** (`match`, `choice`, `orbit`) Ordne Gradangaben und Himmelsrichtungen zu und navigiert danach gemeinsam unter Zeitdruck. Benachbarte Winkel erschweren die Auswahl.
- **Japanische Nachtwache** (`mystery`) Suche mit japanischen Hinweisen im Hafenbild. Auf Leicht sind Ziele umrandet. Wer früh fertig ist, kann die Suchzeit des Teams verlängern.

## Sicherheit

Veröffentliche nur allgemein zugängliches Übungsmaterial für angemeldete Benutzer. Über Spiellinks lassen sich Antworten abrufen. Es werden keine Noten, XP oder dauerhaften Ergebnisse gespeichert. Kontokennungen und Antworten erscheinen nicht in Raumprotokollen.

Der Freigabeeigentümer kann einzelne Spieleinladungen auch bei vollem oder geschlossenem Raum widerrufen. Der Widerruf verhindert neue Beitritte, ohne Plätze mit gültigen Zugangsdaten zu entfernen.

## Referenz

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
