# entre nosotros

A small shared quote diary for **SY & HS**. 그날의 우리, 그때의 말.

**Returning after a laptop reset or starting with a new AI? Read [HANDOFF.md](HANDOFF.md) first.** Keep fresh Google Sheets exports in `artifacts/sheet-backups/` and include that ignored folder in your private full-project backup.

[Open the diary](https://danielmoon2001.github.io/diary/)

An airy off-white palette, terracotta and golden accents, and a small Spanish signature. Desktop keeps the title above the writing box on the left, with a full-height timeline on the right. Phones use a single column. Built with plain HTML, CSS, and JavaScript on GitHub Pages, with Google Sheets storage through SheetDB and photos on Cloudinary.

## Features

- Write as HS (default) or SY; existing `Me` / `Her` entries display under the new names.
- Search memories and filter by author.
- Choose ••• beside a quote to edit its text, author or date, or delete it after confirmation. Anyone with access to this diary can make these changes.
- Open a photo and choose 편집 to replace it, change its date or author, or remove it from the diary. Photo changes and removals require the shared password. The original file stays on Cloudinary.
- Choose 사진 추가 or the camera beside a date to upload photos, including on days without quotes. Enter the shared upload password once per batch. Tap a picture to browse that day with swipes or arrow keys.
- Recover your draft and its author on the same browser/device. Fresh visits without a draft default to HS.
- Cycle through 24 writing prompts on each visit and after a successful save.
- Clear loading, empty, saving, and error states; drafts survive failed saves.
- Responsive layout, keyboard controls, screen-reader status messages, and reduced-motion support.
- No runtime dependencies, installation step, or build process.

## Run locally

Use Node.js 22 or later:

```sh
node scripts/serve.mjs
```

Open **http://127.0.0.1:4173**. Refresh after editing. The development server binds only to your computer and serves an explicit list of frontend files. Add new public assets to that list when needed.

The preview uses the live SheetDB and Cloudinary accounts. Saving from localhost creates real entries or public photos. Automated tests use fake responses.

## Check changes

```sh
node --check script.js
node --check lib/entries.js
node --check lib/compress.js
node --check lib/photo-access.js
node --check lib/records.js
node --check lib/record-editor.js
node --check lib/photos.js
node --check lib/photo-dialogs.js
node --check config.js
node --test
```

If npm is installed, `npm start`, `npm test`, and `npm run check` are equivalent shortcuts. No `npm install` is needed. GitHub Actions runs syntax checks and tests on pushes to `main` and pull requests.

## Project map

```text
index.html                Semantic page structure and Korean/Spanish copy
style.css                 Design tokens, layout, and responsive styling
script.js                 UI state, draft recovery, and event handlers
config.js                 Public API URL and client limits
lib/records.js            Check current rows before targeted edits and deletions
lib/record-editor.js      Quote and photo editing dialog
lib/entries.js            API requests, normalization, filtering, dates
lib/compress.js           Local resize and WebP or JPEG encoding
lib/photo-access.js       Unlock upload credentials and verify signed rows
lib/photos.js             Photo uploads, sheet rows, date grouping
lib/photo-dialogs.js      File previews, save retries, full-screen viewer
assets/favicon.svg        Small original asterisk mark
scripts/serve.mjs          Dependency-free local preview server
tests/entries.test.js     Offline tests for data and API behavior
docs/architecture.md      Data contract and extension notes
docs/deployment.md        GitHub Pages publishing and verification
.github/workflows/        Automated checks
```

## Configuration and storage

The first sheet keeps the headers **date**, **author**, **entry**, and **id**. The **photos** tab uses **date**, **author**, **photo_url**, and **public_id**. Configure the SheetDB endpoint and Cloudinary cloud name in `config.js`. Preserve `lib/photo-config.js` and privately back up the upload password and original photos separately from spreadsheet exports. Never include an API secret or plaintext password in Git. See [photo access](docs/architecture.md#date-based-photos).

The current app has no sign-in. Its endpoint is public browser configuration; author selection is a label, not authentication. Drafts stay in local storage on that browser and do not sync between devices. See [architecture](docs/architecture.md) before adding access control or changing the schema.

## Development and deployment

See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow and [deployment notes](docs/deployment.md) for publishing. Keep changes small and preserve existing sheet rows. New features can be added incrementally without introducing a framework.

Long entries have an expandable preview. Imported historical entries retain their original wording and sort by their date, not by import order.
