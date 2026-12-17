# Usage

An installable example for creating a Cognis extension with its own data and interface.

## Prerequisites

An administrator must install and enable the module. Sign in before opening the showcase.

## Examples

1. Enable Module Template and sign in with a normal account.
2. Open `/showcase`, enter `Reading practice` as an item title and submit. Titles must contain 1–120 characters after trimming.
3. Refresh the list or reopen the page. The saved item appears in the same account's list, newest first. Another account sees its own items.

The CLI uses the same account-scoped API:

```sh
cognisctl modules:module-template:create Reading practice
cognisctl modules:module-template:list
```

Creation returns a generated item ID and the title. Listing reads stored items; it does not insert sample data.

To start a new product, create a repository from this GitHub template. Assign that product a new UUID, replace module IDs, translations, metadata and artwork, and preserve the documented host contracts. Run `npm install`, `npm test`, `npm run lint` and `npm run check:docs` inside that checkout. After the final packaged edit, run `npm run manifest:hashes` and `npm run check:manifest`. Never change an established product UUID during an update.

## Expected Results

The item appears in the module’s list; the authenticated command and browser view read the same stored items.

## Troubleshooting

If the showcase is unavailable, ask an administrator to check module enablement and the required database and authentication services.
