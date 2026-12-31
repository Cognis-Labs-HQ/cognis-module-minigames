# Spielpakete

Spiele erkennt versionierte öffentliche CTX-Pakete bei jedem Abruf. Die Startreihenfolge der Module ist beliebig.

## Schnittstellen

Der Katalog liegt unter `/games`. Spiellinks folgen `/games/{module}/{game}/{mode}`. Die geschützte API liefert Metadaten ohne Antworten.

Bei gewerteten Spielen bleiben Antworten auf dem Server. Räume und Warteschlangen laufen in einem Prozess. Das Journal speichert Belohnungen, die Datenbank monatliche Wertungen. Platzierungen sind zunächst verborgen. Tagesziele wechseln um Mitternacht UTC, Wochenziele am Montag.

Die authentifizierte Solo-State-Aktion liest die aktuelle Sitzung anhand ihrer ID, ohne die Revision zu erhöhen. Nach einer unklaren Antwort prüft der Client die Verbindung und fragt den Zustand ab, statt den Spielzug zu wiederholen. Das Wiederherstellungsfenster beträgt 60 Sekunden.

Gewertete Spiele nutzen je UTC-Tag neun sprachunabhängige moduleigene Kartenstapel mit zehn vorgesehenen Multiple-Choice-Runden und bei Bedarf einer Entscheidungsrunde im Gebietsspiel. Bei fehlgeschlagener Raumerstellung bleibt die letzte Bestätigung wiederholbar. Nach einer unklaren Antwort prüft der Browser den Warteschlangenstatus, ohne eine Änderung zu wiederholen. Beim Abbrechen einer laufenden Wertungsabfrage wird deren Ergebnis verworfen. Überschreitet sie einen UTC-Monatswechsel, muss die Auswahl für die neue Saison erneut erfolgen. Die Warteschlange aktualisiert den Countdown direkt, ohne den Fokus oder einen laufenden Tastendruck auf Bereit und Abbrechen zu unterbrechen. Eine Benachrichtigung kündigt jede neue Bestätigung an.

Reine Teilnehmerlisten-Aktualisierungen erhalten die Antwortfelder in derselben Runde. Ranglistenspiele zeigen das Ergebnis für den aktuellen Spieler oder dessen Team. Bei vorübergehenden Server- oder Verbindungsfehlern wird die gemeinsame Verbindungsprüfung aufgerufen und der Platz innerhalb der Frist alle drei Sekunden abgefragt; Änderungen werden nicht wiederholt. Auf einem kompatiblen Host wird das laufende Spiel bei Verbindungsabbruch ausgeblendet, ohne Spielinhalte offline freizugeben oder Änderungen zu wiederholen.

Der Zugang über Live-Links prüft mit `share:liveAccount` das verifizierte Konto und die kürzlich aufgelöste Freigabe-ID, wenn keine ausdrückliche Benutzerfreigabe gilt. Bestehende Plätze prüfen das Konto bei jeder Aktion; widerrufene oder abgelaufene Links erlauben keinen neuen Beitritt.

Bei der bestätigten Kontolöschung durch den Host wird das Konto aus aktiven Räumen, Einzelspielsitzungen und Ranglistenwarteschlangen entfernt. Eine laufende Ranglistenpartie endet durch Aufgabe; Ergebnisse der übrigen Teilnehmer bleiben erhalten, ohne die Wertung des gelöschten Kontos wiederherzustellen. Bereits begonnene Wertungs- oder Einstellungsänderungen werden vor dem Löschen der Datensätze abgewartet. Authentifizierte Raum- und Fortschrittsendpunkte prüfen den Zugriff nach dem Einlesen des begrenzten Anfrageinhalts erneut.

Browserbilder gehören in Spiele unter `ui/assets/` und werden durch die statische UI-Registrierung unter `/static/modules/minigames/assets/` bereitgestellt. Die Navigation registriert mit `ui:navbarLinks` einen stabilen Link; Beschriftung und Suchkategorie verwenden das XML-Sprachpaket von Spiele in der aktuellen Anzeigesprache. Einladungen verwenden `share:uiGateway.mountTrigger` und `share:openPopup` mit der auf die Teilnahme begrenzten Fähigkeit. Raumcodes verbinden nur bestehende Plätze wieder; Spiele erstellt keine Freigabetoken selbst.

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
        "image": "assets/desk.webp",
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

### Aktuelle Bibliotheksübungen und Satzreihenfolge

Sprachmodule können `<moduleId>:gameSource` Version 1 als Objekt mit `read(actor)` veröffentlichen, das `{ games }` zurückgibt. Verwende die verifizierte Konto-ID und Rolle nur über die Bibliotheksberechtigung des Hosts. Spiel-IDs beginnen mit `library-`; ohne geeignete sichtbare Inhalte ist eine leere Liste zulässig. Gültige Decks bleiben unabhängig von fehlerhaften Decks, und der Katalog enthält keine Antworten. Live-Bibliotheksstapel behalten alle geprüften und autorisierten Paare, auch bei mehr als 1.000 Paaren. Jede Übung zieht aus dem gesamten Stapel. Die ausdrückliche Grenze des statischen öffentlichen gamePack bleibt bestehen. Anders als das öffentliche gamePack wird diese Quelle pro Konto neu aufgelöst und nie für Räume, Ranglisten oder EP verwendet. Start und Neustart lesen neu; bereits geladene Runden bleiben im Browser und werden nicht gespeichert. Die Satzwerkstatt (`sequence`) setzt exakte Sätze aus 2–24 Unicode-Wortsegmenten mit Satzzeichen und Leerzeichen zusammen, allein und ohne Zeitlimit. Bibliotheksübungen warten nach der Rückmeldung auf Weiter. Die Wiederholung liest das berechtigte Deck neu, wählt nur unveränderte, weiterhin sichtbare falsch beantwortete Paare und hält Punktestand und Fehlerliste ausschließlich im Browser.

## Sicherheit

Schließe Spiele ab, um EP zu sammeln. Jede Stufe kostet 100 EP mehr als die letzte. Wähle vor dem Solospiel einen Bonus. Er erhöht nur die EP dieses Abschlusses.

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
