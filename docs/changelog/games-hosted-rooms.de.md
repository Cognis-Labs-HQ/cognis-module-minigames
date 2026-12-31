# Gebiet / Bastion

**Funktionszweig** `games-hosted-rooms`

## Der Gastgeber lädt Konten oder Gäste über Teilen ein und startet mit genügend Spielern.

Mit dem Raumcode kannst du innerhalb von 60 Sekunden auf deinen Platz zurückkehren. Wenn der Gastgeber nicht innerhalb von 60 Sekunden zurückkehrt, schließt der Raum.

## Gebiet

4–24 Spieler. Wähle ein Nachbarfeld zum Erobern oder Angreifen oder ein eigenes zur Verstärkung. Richtige Antworten ermöglichen gleichzeitige Aktionen. Verbundene Felder erhalten Schutz. Doppelt unterstrichene Felder zählen dreifach. Nach zehn Runden entscheidet der Punktestand oder eine Zusatzfrage.

## Bastion

2–24 Spieler. Wähle in der Lobby eine Rolle und vor jeder Antwort eine Aktion. Richtige Antworten aktivieren sie. Eine bereite Rollenfähigkeit verdreifacht die Wirkung. Verteidigt die Festung und bekämpft jede fünfte Welle gemeinsam einen Boss.

## Zuverlässige Strategieauswahl

Die Rollenwahl in Bastion funktioniert vor dem Start. In Gebiet sind nur zulässige Felder auswählbar.

## Spieleinladungen widerrufen

Der Freigabeeigentümer kann einzelne Spieleinladungen auch bei vollem oder geschlossenem Raum widerrufen. Der Widerruf verhindert neue Beitritte, ohne Plätze mit gültigen Zugangsdaten zu entfernen.

## Lobby-Steuerung bei Teilnehmerwechseln erhalten

Wenn Spieler beitreten, gehen oder die Verbindung wiederherstellen, werden Liste und Platzanzahl aktualisiert, ohne die Lobby-Steuerung neu aufzubauen. Start folgt der aktuellen Platzanzahl; Einladungssteuerung und Tastaturfokus bleiben erhalten, solange sich die Einladung selbst nicht ändert.

## Kurze Verbindungsunterbrechungen überbrücken

Bei einer kurzen Verbindungsunterbrechung behält Games die aktuelle Live-Ansicht und prüft den vorhandenen Platz nach Wiederherstellung erneut. Antworten und Strategieaktionen werden nicht wiederholt. Die Wiederverbindung eines Mitspielers löscht deine laufende Eingabe nicht.

## Teilnehmeranleitung und stabile Antwortentwürfe

Die Kopfzeile des geteilten Raums bietet eingeladenen Konten und Gästen eine Anleitung. Öffne sie bei Bedarf; sie startet nicht automatisch und pausiert das Spiel nicht. Eine Strategieänderung in derselben unbeantworteten Runde erhält Text- und Buchstabenstein-Eingaben. Kurze Abfragefehler werden still erneut versucht; ein endgültiger Platzverlust wird gemeldet.

## Erbrachte Teambeiträge erhalten

Bereits akzeptierte richtige Antworten zählen weiterhin zum ursprünglichen Teamziel, auch wenn jemand den Raum verlässt, entfernt wird oder der Platz abläuft.

## Gehostete Spiele benötigen die Freigabefunktion

Einzelspiele und die Rückkehr zu einem bestehenden Platz bleiben auch ohne die Freigabefunktion möglich. Zum Hosten sind Einladungs- und Zugangsberechtigungen erforderlich. Fehlt die Freigabefunktion, wird ein entsprechender Hinweis angezeigt.

## Bestehende Spieleinladungen erneut öffnen

Ein noch gültiger Freigabelink kann einen laufenden oder vollen Raum öffnen, damit Teilnehmer zu ihrem Platz zurückkehren können. Alte Einladungen vergeben keine neuen Plätze. Einladungswechsel, Entfernung und Ablauf bleiben wirksam.

## Host-Steuerung und Wiederverbindungsfrist

Angemeldete Gastgeber können die Steuerung auf der Freigabeseite nutzen. Beim Verlassen bleibt der Platz 60 Sekunden reserviert, ohne andere Spieler aufzuhalten. Kehre auf derselben Freigabeseite oder über den Raumcode zurück. Das Entfernen eines Spielers bleibt sofort wirksam.

## Rollenabhängige Hilfe für geteilte Spiele

Die Hilfe erklärt die Steuerung des angemeldeten Gastgebers nur, wenn diese verfügbar ist. Teilnehmer erhalten passende Hinweise zum Beitreten und Verlassen. Die Hilfe ist auf Abruf verfügbar, ohne das Spiel anzuhalten.

## Teamziel nach anwesenden Spielern

Das Teamziel richtet sich nach den beim Start anwesenden Spielern. Ein reservierter Platz eines abwesenden Spielers erhöht das Ziel nicht; nach der Rückkehr kann er weiterhin beitragen.

## Strategieausgleich nach anwesenden Spielern und Host-Hilfe

Gebiet verteilt anwesende Spieler vor reservierten Plätzen. Bastion bemisst Wellen nach anwesenden, verbundenen Spielern. Die normale Host-Hilfe wählt das erste verfügbare Element in den Gruppen für Einstellungen, Strategie und Entfernen.

## Gebietsanleitung und reservierte Kontoplätze

Die Gebietsanleitung hebt auf der normalen und geteilten Raumseite auswählbare Felder hervor. Der Widerruf einer Einladung verhindert neue Beitritte; authentifizierte Teilnehmer mit reserviertem Platz können innerhalb der Frist ohne neue Freigabe zurückkehren. Entfernte und abgelaufene Plätze bleiben unzugänglich.

## Bastion-Rollen und Wellenaktionen

Die Bastion-Anleitung hebt auf normalen und geteilten Raumseiten die Rollen-Schaltflächen in der Lobby und die Aktions-Schaltflächen vor der Antwort hervor. Die Schritte unterscheiden sich: Die Rolle bleibt erhalten, die Aktion wird vor jeder Abgabe gewählt. Die Anleitung pausiert das Spiel nicht.

## Antwortentwürfe bei Moderation erhalten

Beim Entfernen anderer Teilnehmer in einer unveränderten beantwortbaren Runde werden Strategie und Rangliste aktualisiert, ohne Antwortbereich oder Timer zu ersetzen. Ein tatsächlicher Rundenwechsel oder eine Abgabe ersetzt weiterhin den alten Antwortbereich.

## Übersetzungskompatibilität für gehostete Spiele

Das Modul vereinheitlicht die Übersetzungsschnittstelle des Hosts an seiner Grenze und verwendet translate für Katalog, Lobby, geteilte Teilnehmerseite und Anleitung. Beide Host-Schnittstellen erhalten die gewählte Sprache und Fehler bei fehlenden Schlüsseln.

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
