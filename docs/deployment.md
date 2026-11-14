# Deployment

## Existing GitHub Pages setup

Production: https://danielmoon2001.github.io/diary/

Repository: https://github.com/danielmoon2001/diary

This is a buildless site. Keep the existing GitHub Pages configuration; if setting it up from scratch, select **Settings → Pages → Deploy from a branch → main → / (root)**. All frontend paths are relative so the `/diary/` project prefix works.

The `Checks` workflow validates code; it does not deploy or change Pages settings. Branch-based Pages publication is separate, so a green check is not a deployment gate unless you configure branch protection and a pull-request workflow.

## Release checklist

1. Run the syntax checks and `node --test` from the README.
2. Preview locally at desktop and narrow mobile widths.
3. Check loading, search, author filters, draft recovery, keyboard focus, and empty results.
4. Use a disposable test sheet for end-to-end save testing. The default endpoint contains real entries.
5. Commit and push reviewed changes to `main` through the existing workflow.
6. Check the repository Actions/Pages deployment, then open the live URL and verify the updated title and entry list.

## Troubleshooting

- **Old design:** wait for Pages deployment, then hard-refresh. The app has no service worker.
- **Entries do not load:** check the browser network panel for SheetDB errors, quota, connectivity, and CORS configuration.
- **Save cannot be confirmed:** keep the draft, refresh the list, and check whether it arrived before posting again.
- **Modules fail from a local file:** use the local HTTP server; do not double-click `index.html`.
- **Missing assets under `/diary/`:** use relative URLs, not root-absolute paths.

## Rollback

Revert the relevant code commit and push through the normal Git workflow. A code rollback does not undo sheet data. Export/back up the sheet separately before any future data migration.
