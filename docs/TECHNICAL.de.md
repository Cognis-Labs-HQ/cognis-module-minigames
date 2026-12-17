# Technische Referenz

Module Template implementiert eine kontogebundene Liste mit Composer-Seite, authentifizierter API, installierten Befehlen und gestuften Speicherabläufen. Der Code ist der ausführbare Ausgangspunkt für ein neues externes Modul.

## Schnittstellen

`/showcase` lädt Formular und Liste in der gewählten Sprache für angemeldete Nutzer. `GET /api/v1/modules/module-template/items` liefert `{data: [{id, title, createdAt}]}` für das authentifizierte Konto, neueste zuerst. `POST` auf dieselbe Route nimmt `{title}` an und liefert `201` mit `{data: {id, title, ownerId}}`.

Die ctx-Fähigkeit `module-template:listItems(ownerId)` nutzt denselben Dienst; der Aufrufer übergibt eine verifizierte Kontoidentität. `module-template:listItems` und `module-template:createItems` führen `validate`, `execute` und `present` aus. Titel werden beschnitten und müssen 1–120 Zeichen enthalten. Ungültiges JSON, Körperform, Größe oder Titel liefert `400`, fehlende Identität `403`, unerwartete Fehler ein sicheres `500`. JSON ist auf 16 KiB begrenzt.

### Syntax installierter Befehle

```text
cognisctl modules:module-template:list
cognisctl modules:module-template:create <title>
```

## Konfiguration

Das Beispiel hat kein Administrator-Präferenzformular. `auth:requireAuth` und `db:executor` sind erforderlich; das Manifest deklariert außerdem Browserfähigkeiten für Composer, Navigation, Protokollierung und Toasts. `module_template_items` speichert `id`, `title`, `owner_id` und `created_at` über den Host-Datenbankexecutor. UUIDs werden kryptografisch erzeugt.

## Verhalten

`bootstrap.js` registriert UI, API und Listenfähigkeit im Modulbereich. Vor jeder Speicheraktion wird das Schema initialisiert. Die einzelne angeheftete Composer-Karte nutzt `max: "full"`; responsive Anordnung, Schriftgröße und Thema gehören dem Composer. Jede Einbindung bricht die vorherige ab, übernimmt das Host-Seitensignal und beendet Anfragen/Listener beim Verlassen. Erfolgreiche Erstellung lädt die Liste neu und zeigt einen übersetzten Toast.

Deaktivieren entfernt Registrierungen, erhält aber Einträge. `uninstallModule(ctx, {deleteContent})` löscht Moduleinträge nur auf ausdrücklichen Wunsch. Ein abgeleitetes Produkt ersetzt die Vorlagen-UUID einmal und aktualisiert IDs, Namensräume, Grafiken und Metadaten; bei Updates bleibt seine UUID erhalten. Die Vorlage selbst erstellt keine Changelogs; Produkte führen einen lokalisierten Branch-Satz.

## Sicherheit

HTTP-Routen leiten `ownerId` aus verifizierten Claims statt aus Anfragedaten ab; der Speicher filtert Listen nach diesem Besitzer. Fähigkeitsaufrufer sind vertrauenswürdige Serverintegrationen und müssen verifizierte Besitzer übergeben. Abfragen nutzen den injizierten Executor und die eigene Tabelle ohne konkreten Treiber. Angezeigte Titel sind maskiert. Protokolle und sichtbare Fehler verwenden Host-Fähigkeiten.

## Referenz

- [manifest.json](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/manifest.json)
- [bootstrap.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/bootstrap.js)
- [Cognis](https://github.com/Cognis-Labs-HQ/Cognis/blob/HEAD/src/docs/modules/external/TECHNICAL.en.md)

- [api/index.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/api/index.js)
- [api/routes/items/index.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/api/routes/items/index.js)
- [api/store.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/api/store.js)
- [ui/app.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/ui/app.js)
- [cli/index.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/cli/index.js)

- [Host-Standards für Module und Dokumentation](https://github.com/Cognis-Labs-HQ/Cognis/blob/HEAD/src/docs/standard/TECHNICAL.de.md)
