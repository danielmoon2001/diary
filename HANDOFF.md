# Start here: entre nosotros

This is an existing, deployed shared quote diary (공용 어록지) for **HS and SY**. Continue the project from its current source; a laptop reset does not require rebuilding the site or importing the diary again.

Handoff prepared: **2026-12-20, Asia/Seoul**.

## First steps for the next AI

1. Read this file, `README.md`, `CONTRIBUTING.md`, and `docs/architecture.md`.
2. Inspect `git status --short --branch`, the current files, and the remote before editing. Preserve any newer user changes.
3. Read `docs/deployment.md` before publishing. Keep the existing GitHub Pages and SheetDB setup.
4. If this is only a post-reset recovery, verify the restored project and live site first. **Do not re-run import scripts or upload a backup to the live sheet automatically.**
5. Ask the user what they want to change next once recovery is verified.

## Where everything lives

| Item | Location / role |
| --- | --- |
| Website | https://danielmoon2001.github.io/diary/ |
| Repository | https://github.com/danielmoon2001/diary |
| Main branch | `main`; existing GitHub Pages deployment publishes from it |
| App source | Plain HTML, CSS, and JavaScript modules in this repository |
| Posted entries | Google Sheets, accessed through SheetDB; not stored in Git |
| API configuration | `config.js`; the endpoint is public browser configuration |
| Unposted drafts | Browser local storage; a project-folder backup does not include them |
| Private local records | `artifacts/`, excluded from Git |
| Fresh sheet exports | Save in `artifacts/sheet-backups/`, also excluded from Git |

The last application commit verified before this handoff was `d448f2d`. Do not reset to that commit: newer documentation or application changes may exist.

## Restore after a laptop reset

1. Install Git, Node.js 22 or later, and Codex; sign in to the relevant accounts.
2. Extract the complete project ZIP into a local working folder. Include hidden files, `.git`, and `artifacts/`.
3. Open that folder in Codex. The original location was `C:\Users\danie\Desktop\diary`, but a different location is fine.
4. Check `git status` and `git remote -v`. Authenticate GitHub again when necessary; copied Git metadata does not guarantee copied login credentials.
5. If the folder backup is unavailable, clone the repository instead. A clone recovers tracked code and docs, but **not** the ignored `artifacts/` directory.
6. Start the local preview and run the checks below. Confirm the deployed diary still loads its existing entries.

```sh
node scripts/serve.mjs
```

Open http://127.0.0.1:4173. No dependency installation or build is required. Do not open `index.html` directly as a file.

```sh
node --check script.js
node --check lib/entries.js
node --check config.js
node --test
```

The preview connects to the **production sheet**. Posting from localhost writes a real entry. Tests use mocked API responses. Avoid test posts to production.

## Sheet backup and recovery

- Export the latest Google Sheet as `.xlsx` into `artifacts/sheet-backups/`, using a dated filename such as `diary-sheet-2026-12-20.xlsx`. An additional CSV export is optional.
- Verified on **2026-12-20 at 11:04 Asia/Seoul**: `artifacts/sheet-backups/diary-sheet-2026-12-20.xlsx` contains **52 entries**, matching all 52 live SheetDB rows in order. Authors and entry text match exactly, including whitespace and line breaks. Excel stores `Sheet1!A2` as a date value displayed as `Nov 14, 2026, 2:18 PM`; this is the same timestamp as the live string, not a missing or changed entry.
- All 34 November snapshot rows remain present unchanged. The export also includes **18 newer entries (14 HS, 4 SY)**. The user confirmed HS had added entries through the website; preserve these and any subsequent additions.
- The private directory also contains `live-sheet-2026-12-20.json` (read-only API snapshot) and `backup-verification-2026-12-20.json` (comparison results). The supplied workbook and live sheet were not modified. These are dated snapshots; check the live sheet again before any future recovery, and export again if entries have been added since this backup.
- Include this directory when uploading the whole project ZIP to a private Drive or external drive. Git ignores it, but a full-folder ZIP should include it.
- Verify the uploaded archive by downloading and extracting it before resetting the laptop.
- The live Google Sheet normally remains intact after a laptop reset. A downloaded export is a recovery snapshot, not the application's active data source.
- Before any restoration, compare the live sheet with the backup. Never overwrite newer entries or re-import existing rows simply because the laptop was reset.
- Preserve quote headers `date`, `author`, `entry`, and `id`. Replacing the Google Sheet can require reconnecting SheetDB; restoring local source files alone does not require changing the endpoint.
- Keep private exports, full chat text, and credentials out of GitHub. `.gitignore` already excludes all of `artifacts/`.

## Historical import already completed

On 2026-11-14, 47 selected KakaoTalk quote-log messages were grouped into **33 entries over 24 dates**, covering 2026-09-29 through 2026-11-13. The existing entry was retained, giving **34 rows at that time**. This is a historical count, not a guarantee of today's live total.

Wording, numbering, emojis, and internal line breaks were preserved. SheetDB removed terminal spaces from eight entries. Original grouped text and source references remain in the local manifest.

Useful local files, if restored from the full folder backup:

- `artifacts/import-report.txt`: selection rules, date assumptions, and verification notes.
- `artifacts/diary-import-plan.json`: original grouped text and source references.
- `artifacts/kakao-parsed.json`: parsed chat export.
- `artifacts/sheet-after-import.json`: November read-back snapshot, **not a current backup**.
- `artifacts/import-verification.json`: results of the completed import.

Other `artifacts/*import*.mjs` scripts are one-off migration tools. Do not execute them as setup steps. The original KakaoTalk `.txt` was outside this repository; its old Desktop path was not found during the reset-planning check.

## Product preferences to preserve

- Minimal text, modern and understated; avoid an overtly romantic feel.
- Light off-white background with restrained terracotta/orange/yellow accents. Avoid a rosy or olive/green theme.
- Large `entre nosotros` title with a subtle Spanish touch; avoid extra decorative captions.
- Desktop places the title above the writing box on the left and the date-based photo and quote timeline on the right. Keep the compact mobile layout.
- Keep breathing room between the writing area and the archive.
- **HS first and the default author.** An existing nonempty draft restores its own author.
- Footer credit: **제작: Moon Quixote · ver 2.0**.
- 24 writing prompts rotate between visits and after successful saves, never during typing.
- Search, author filters, local draft recovery, and expandable long entries are already implemented.
- Preserve original diary wording, even when adjusting layout or grouping.

## Implementation notes

- `index.html`: page structure and Korean copy.
- `style.css`: layout, colors, responsive rules, and collapsed entry previews.
- `script.js`: browser state, drafts, form submission, search/filtering, and expansion controls.
- `lib/entries.js`: API requests, author aliases, date formatting, and chronological sorting.
- `lib/photos.js` and `lib/photo-dialogs.js`: Cloudinary images grouped by Seoul date, independent of individual quotes. The `photos` tab stores references. Private backups should include both tabs and the image files. Local saves use production services. Only uploading, editing or deleting photos requires the shared password. Preserve the encrypted configuration in `lib/photo-config.js`, the private password backup and all signed URL fragments. See `docs/architecture.md` before changing photo storage.
- `config.js`: endpoint, character limit, storage key, and placeholder phrases.
- `scripts/serve.mjs`: local server with an explicit public-file allowlist; update it if adding assets.
- `tests/entries.test.js`: offline behavior tests, including historical date sorting.

Sheet1 column D now holds stable quote IDs. All 52 existing rows received IDs on 2026-12-31. Before deploying, check for any subsequent posts from the previous app with blank IDs. Preserve existing IDs. See `lib/records.js` and `lib/record-editor.js` for editing and deleting one record at a time. Imported dates may be `YYYY-MM-DD`; newer posts use ISO timestamps; legacy English date strings are also handled. Keep those formats readable.

The app currently has no sign-in. Author selection is not authentication. Existing posting code requires both HTTP success and `created: 1` before clearing the draft. Preserve that behavior.

Run `node --run check` before publishing. GitHub Actions validates changes. Check the separate Pages deployment as well.

## Conversation continuity

The project ZIP does not contain Codex's entire chat history or browser storage. This handoff and the repository docs are intended to let a new AI continue even if the old chat is unavailable. Verify any facts that can have changed since this file was written.
