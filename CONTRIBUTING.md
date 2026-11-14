# Contributing

This is a personal project for SY and HS. Keep the interface small, readable, and easy to use on a phone.

1. Make a focused branch for each upgrade.
2. Run `node scripts/serve.mjs` and edit the source files directly.
3. Run the checks in the README. Add behavior tests when changing the data contract, persistence, or error handling.
4. Check narrow screens, keyboard navigation, search/filters, and draft recovery.
5. Describe the user-visible change and verification in the commit or pull request.

Use two-space indentation, UTF-8, LF line endings, semantic HTML, and plain JavaScript modules. Keep secrets out of browser files and Git. Preserve the `date`, `author`, and `entry` sheet columns unless a migration is explicitly planned.

Avoid test posts to the production diary. For save-flow browser testing, temporarily configure a disposable SheetDB endpoint and restore the production configuration before committing.
