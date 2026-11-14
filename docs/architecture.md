# Architecture

## Runtime

GitHub Pages serves static files. The browser imports `config.js` and `lib/entries.js` from `script.js`, reads SheetDB, and renders entries with DOM APIs. User-written content always uses `textContent` rather than HTML interpolation.

There is no build system or application server. Node is used only for local preview and tests. The repository intentionally has no third-party runtime dependencies or remote font/image requests.

## Data contract

The existing SheetDB endpoint connects to a sheet with these columns:

| Column | New rows | Compatibility |
| --- | --- | --- |
| `date` | ISO 8601 UTC timestamp | Imported records may use YYYY-MM-DD; original date values remain stored unchanged. |
| `author` | `SY` or `HS` | `Me` maps to `SY`; `Her` maps to `HS` on read only. |
| `entry` | Plain text, up to 3,000 characters in this client | Existing non-empty text is preserved. |

`GET` expects an array of rows. Rows display newest first by date. ISO timestamps and imported date-only values are supported; known English legacy dates use Asia/Seoul. Unknown formats sort last, retaining reverse sheet order. Date badges show a compact calendar date.

`POST` sends `{ "data": [{ "date": "...", "author": "SY", "entry": "..." }] }`, following the [SheetDB create contract](https://docs.sheetdb.io/sheetdb-api/create). The UI clears the draft only after a successful HTTP response with `created: 1`. A confirmed row is added locally without an immediate second API read. Refresh retrieves the full current sheet.

Reads time out after 15 seconds and writes after 20 seconds. A timed-out write may have reached the server: the error message tells the writer to refresh and check before retrying. There is no automatic write retry or guaranteed deduplication. A request version prevents an older read from overwriting a newly confirmed entry.

## UI state

`script.js` owns the loaded rows, active filter, search input, and loading/saving flags. Search and filtering run locally and make no API requests. Failed refreshes preserve previously loaded entries. The form disables during submission to prevent overlapping saves.

The versioned local-storage key `entre-nosotros:draft:v1` contains `{ author, text }`. Both fields survive reloads. The text is cleared after a confirmed save. HS is the default on a fresh visit; a nonempty draft restores its own author. Storage failures do not prevent writing or reading entries. Drafts are local to the browser origin, so localhost drafts and GitHub Pages drafts are separate.

## Design

CSS custom properties define the paper, ink, accent, and border colors. The interface uses system Korean sans-serif fonts and a local serif stack for its Spanish title. The favicon is an original SVG. There are no third-party asset licenses to manage.

## Future changes

- Add stable IDs before edit/delete, deduplication, or per-entry reactions.
- Add a separate date-night field if recording the date of an outing instead of the time of posting.
- Add pagination or server filtering when loading the entire sheet becomes expensive.
- Add a protected backend and verified identities if the diary should become private. A frontend PIN or hidden endpoint is not access control.
- Keep API/schema logic in `lib/entries.js`, presentation in the stylesheet/HTML, and browser behavior in `script.js`.

Client limits and author options are convenience rules, not server enforcement. The existing public access model is unchanged by this redesign.

## Historical imports

Keep source exports, review manifests, and sheet backups in ignored local artifacts, never in the public repository. Import reviewed records through SheetDB with mode=RAW to retain literal text. Group continued messages by date and author using blank-line separators; preserve numbering, spelling, punctuation, and existing date headings. Verify read-back text against the staged records and skip exact duplicates. Long bodies use a five-line preview with a keyboard-accessible expand/collapse button; the underlying text is not shortened.
