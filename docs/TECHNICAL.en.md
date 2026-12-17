# Technical Reference

Module Template implements an account-scoped item list with a Composer page, authenticated API, installed commands and staged persistence flows. Its code is the executable starting point for a new external module.

## Interfaces

`/showcase` mounts the localized item form and list for signed-in users. `GET /api/v1/modules/module-template/items` returns `{data: [{id, title, createdAt}]}` for the authenticated account, newest first. `POST` to the same route accepts `{title}` and returns `201` with `{data: {id, title, ownerId}}`.

`module-template:listItems(ownerId)` is a ctx capability backed by the same service; its caller supplies a verified account identity. `module-template:listItems` and `module-template:createItems` execute `validate`, `execute` and `present` stages. Creation trims the title and requires 1–120 characters. Invalid JSON, body shape, size or title returns `400`; missing account identity returns `403`; unexpected failures return a safe `500`. JSON bodies are limited to 16 KiB.

### Installed command syntax

```text
cognisctl modules:module-template:list
cognisctl modules:module-template:create <title>
```

## Configuration

The showcase has no administrator preference form. `auth:requireAuth` and `db:executor` are required; the manifest also declares the browser capabilities needed for Composer, navigation, logging and toasts. `module_template_items` stores `id`, `title`, `owner_id` and `created_at` through the host database executor. UUIDs are cryptographically generated.

## Behavior

`bootstrap.js` registers the UI, API and list capability through the module scope. Schema initialization precedes each storage action. The single pinned Composer card uses `max: "full"`; Composer owns responsive stacking, text size and theme. Each mount aborts the previous mount, forwards the host page signal and cancels requests/listeners on exit. Successful creation reloads the list and shows a localized toast.

Disabling removes scoped registrations but preserves saved items. `uninstallModule(ctx, {deleteContent})` deletes module-owned items only when explicitly requested. A derived product must replace the template UUID once, update module IDs, namespaces, assets and manifest metadata, and retain its own UUID on updates. The template repository itself does not create changelogs; derived products maintain one localized branch set.

## Security

HTTP routes derive `ownerId` from verified claims rather than request data, and the store filters every list by that owner. Capability callers are trusted server integrations and must supply a verified owner. Queries use the injected executor and module-owned table; no concrete database driver is imported. Displayed titles are escaped. Logs and user-visible failures use the host capabilities.

## Reference

- [manifest.json](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/manifest.json)
- [bootstrap.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/bootstrap.js)
- [Cognis](https://github.com/Cognis-Labs-HQ/Cognis/blob/HEAD/src/docs/modules/external/TECHNICAL.en.md)

- [api/index.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/api/index.js)
- [api/routes/items/index.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/api/routes/items/index.js)
- [api/store.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/api/store.js)
- [ui/app.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/ui/app.js)
- [cli/index.js](https://github.com/Cognis-Labs-HQ/cognis-module-template/blob/HEAD/cli/index.js)

- [Host module and documentation standards](https://github.com/Cognis-Labs-HQ/Cognis/blob/HEAD/src/docs/standard/TECHNICAL.en.md)
