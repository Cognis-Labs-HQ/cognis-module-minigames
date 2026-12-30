# Ergebnisse, Aufgaben und Abzeichen

**Funktionszweig** `games-ranked-progression`

## Schließe Spiele ab, um EP zu sammeln

Prüfe Ergebnisse, Tages- und Wochenaufgaben, Abzeichen und Monatsranglisten. Hier kannst du deine Platzierungen ausblenden. Wähle vor dem Solospiel einen Bonus. Er erhöht nur die EP dieses Abschlusses.

## Ranglistenduell / Gebiet mit Rangliste

Wähle Duell für 1 gegen 1 oder Gebiet für 4 gegen 4. Bestätige in 30 Sekunden. Du entscheidest, ob deine Platzierung sichtbar ist. Wer abbricht, verliert Punkte.

## Abwechslungsreiche und wiederherstellbare Ranglistenspiele

Beide gewerteten Formate verwenden täglich wechselnde Zahlenaufgaben aus fünf Kategorien. Bei fehlgeschlagener Raumerstellung kann erneut bestätigt werden. Nach einer verlorenen Antwort wird der Status geprüft, statt eine Änderung zu wiederholen.

## Antworten erhalten und Ergebnisse verdeutlichen

Die Teilnehmerliste wird bei erneuter Verbindung aktualisiert, ohne begonnene Antworten zu löschen. Ranglistenspiele zeigen das eigene Ergebnis oder das Teamergebnis. Bei vorübergehenden Verbindungsfehlern wird die Verbindung geprüft und der bestehende Platz ohne erneute Änderungen abgefragt.

## Angemeldete Teilnehmer bleiben angemeldet

Kontoinhaber behalten beim Beitritt über Live-Links ihr Konto und können EP für Gelegenheitsspiele sammeln; Gäste erhalten keine Kontobelohnungen.

## Antworten bei der Strategieauswahl erhalten

Die Strategiebestätigung aktualisiert nur die Strategieauswahl und Spielerliste. Eine schnelle Antwort wartet auf die Bestätigung und wird nicht in der nächsten Runde übermittelt.

## Kontolöschung während aktiver Spiele

Eine Kontolöschung entfernt aktive Spielzustände und verhindert, dass die spätere Auswertung gelöschte Ranglistenwerte wiederherstellt.

## Mehr Vielfalt und zuverlässiger Abbruch in Ranglistenspielen

Beide gewerteten Formate wechseln zwischen neun sprachunabhängigen Kartenstapeln. Der Abbruch einer laufenden Wertungsabfrage verhindert einen späteren Warteschlangeneintrag.

## Verdiente Belohnungen und faire Aufgabeergebnisse sichern

Das Verlassen eines abgeschlossenen Raums entfernt keine verdienten Belohnungen, auch während der Abrechnung. Geben in der Ranglistenvariante Gebiet beide Teams gleichzeitig auf, erhalten die verbleibenden Spieler ein Unentschieden; jeder aufgebende Spieler verliert Wertungspunkte. Läuft das Spiel ohne Kartensieger ab, endet es unentschieden. Aufgebende Spieler sehen ihr eigenes Aufgabeergebnis.

## Unterbrochene Solospiele wiederherstellen

Eine verlorene Antwort lässt weder den Timer noch die Ergebnisanzeige einer Runde hängen. Die bestehende verifizierte Sitzung wird ohne erneutes Senden des Spielzugs abgeglichen.

## Reaktionsfähige Ranglistensteuerung

Die Warteschlange aktualisiert den Countdown direkt, ohne den Fokus oder einen laufenden Tastendruck auf Bereit und Abbrechen zu unterbrechen. Eine Benachrichtigung kündigt jede neue Bestätigung an.

## Aktuelle Bibliotheksübungen und Satzreihenfolge

Sprachmodule können `<moduleId>:gameSource` Version 1 als Objekt mit `read(actor)` veröffentlichen, das `{ games }` zurückgibt. Verwende die verifizierte Konto-ID und Rolle nur über die Bibliotheksberechtigung des Hosts. Spiel-IDs beginnen mit `library-`; ohne geeignete sichtbare Inhalte ist eine leere Liste zulässig. Gültige Decks bleiben unabhängig von fehlerhaften Decks, und der Katalog enthält keine Antworten. Anders als das öffentliche gamePack wird diese Quelle pro Konto neu aufgelöst und nie für Räume, Ranglisten oder EP verwendet. Start und Neustart lesen neu; bereits geladene Runden bleiben im Browser und werden nicht gespeichert. Die Satzwerkstatt (`sequence`) setzt exakte Sätze aus 2–24 Unicode-Wortsegmenten mit Satzzeichen und Leerzeichen zusammen, allein und ohne Zeitlimit. Bibliotheksübungen warten nach der Rückmeldung auf Weiter. Die Wiederholung liest das berechtigte Deck neu, wählt nur unveränderte, weiterhin sichtbare falsch beantwortete Paare und hält Punktestand und Fehlerliste ausschließlich im Browser.

## Vollständige autorisierte Bibliotheksübungen

Live-Spielquellen behalten alle geprüften Paare über 1.000 hinaus. Die authentifizierte Detailroute liefert den vollständigen Stapel für Einzelübungen; Katalogdaten enthalten keine Antworten, private Inhalte bleiben außerhalb von Räumen und Fortschritt.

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
