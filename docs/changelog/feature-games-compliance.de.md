# Konventionen für Spiele und gemeinsame Dienste

**Funktionszweig** `feature-games-compliance`

## Einheitliche Bildpfade

Spielbilder, Erfolgsabzeichen und Szenenbilder liegen im UI-Assets-Verzeichnis. Statische Ressourcen-URLs und Strukturprüfungen folgen dieser Ordnung.

## Lokalisierte Navigation und Suche

Navigation und Suche verwenden über die XML-Sprachpakete des Moduls die aktuelle Anzeigesprache. Beim erneuten Rendern durch den Host bleibt ein einzelner Navigationslink erhalten.

## Einladungen über Teilen

Raumgastgeber erstellen und verwalten begrenzte Einladungen über Teilen in Cognis. Fehlt Teilen, wird kein Einladungsfeld angezeigt. Raumcodes bleiben auf die Wiederverbindung beschränkt.

## Abgestimmte Dokumentation

Alle vier Sprachpakete beschreiben die 19 integrierten Kartensätze mit ihren lokalisierten Spielarten, Bildpfaden und dem Einladungsverhalten.

## Commits

- [4ce7d8f](https://github.com/Cognis-Labs-HQ/cognis-module-minigames/commit/4ce7d8f794e098c514fd00ac89e6136b0b6d86f3)
