# Anwendung

Ein installierbares Beispiel zum Erstellen einer Cognis-Erweiterung mit eigenen Daten und eigener Oberfläche.

## Voraussetzungen

Ein Administrator muss das Modul installieren und aktivieren. Melden Sie sich vor dem Öffnen der Beispielseite an.

## Beispiele

1. Module Template aktivieren und mit einem normalen Konto anmelden.
2. `/showcase` öffnen, `Leseübung` als Titel eingeben und absenden. Nach dem Entfernen äußerer Leerzeichen sind 1–120 Zeichen zulässig.
3. Die Liste aktualisieren oder die Seite erneut öffnen. Der Eintrag erscheint im selben Konto, neueste zuerst. Andere Konten sehen ihre eigenen Einträge.

Die CLI verwendet dieselbe kontogebundene API:

```sh
cognisctl modules:module-template:create Leseübung
cognisctl modules:module-template:list
```

Die Erstellung liefert eine erzeugte ID und den Titel. Das Auflisten liest gespeicherte Einträge und erzeugt keine Beispieldaten.

Für ein neues Produkt ein Repository aus dieser GitHub-Vorlage erstellen. Eine neue Produkt-UUID vergeben, Modul-IDs, Übersetzungen, Metadaten und Grafiken ersetzen und die dokumentierten Host-Verträge erhalten. Im Checkout `npm install`, `npm test`, `npm run lint` und `npm run check:docs` ausführen. Nach der letzten Paketänderung `npm run manifest:hashes` und `npm run check:manifest` ausführen. Eine bestehende Produkt-UUID bei Updates niemals ändern.

## Erwartete Ergebnisse

Der Eintrag erscheint in der Modulliste; authentifizierter Befehl und Browseransicht lesen dieselben gespeicherten Einträge.

## Fehlerbehebung

Ist die Beispielseite nicht verfügbar, lassen Sie Aktivierung sowie benötigte Datenbank- und Authentifizierungsdienste prüfen.
