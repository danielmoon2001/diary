# Architecture

## Runtime

GitHub Pages serves static files. The browser imports `config.js` and `lib/entries.js` from `script.js`, reads SheetDB, and renders entries with DOM APIs. User-written content always uses `textContent` rather than HTML interpolation.

There is no build system or application server. Node is used only for local preview and tests. The repository intentionally has no third-party runtime dependencies or remote font/image requests.

## Data contract

The existing SheetDB endpoint connects to a sheet with these columns:

| Column | New rows | Compatibility |
| --- | --- | --- |
| `date` | ISO 8601 UTC timestamp | Existing locale-formatted strings are shown unchanged. |
| `author` | `SY` or `HS` | `Me` maps to `SY`; `Her` maps to `HS` on read only. |
| `entry` | Plain text, up to 3,000 characters in this client | Existing non-empty text is preserved. |

`GET` expects an array of rows. Rows display in reverse sheet order, preserving the original behavior without parsing ambiguous historic dates. New ISO timestamps display in Asia/Seoul.

`POST` sends `{ "data": [{ "date": "...", "author": "SY", "entry": "..." }] }`, following the [SheetDB create contract](https://docs.sheetdb.io/sheetdb-api/create). The UI clears the draft only after a successful HTTP response with `created: 1`. A confirmed row is added locally without an immediate second API read. Refresh retrieves the full current sheet.

Reads time out after 15 seconds and writes after 20 seconds. A timed-out write may have reached the server: the error message tells the writer to refresh and check before retrying. There is no automatic write retry or guaranteed deduplication. A request version prevents an older read from overwriting a newly confirmed entry.

## UI state

`script.js` owns the loaded rows, active filter, search input, and loading/saving flags. Search and filtering run locally and make no API requests. Failed refreshes preserve previously loaded entries. The form disables during submission to prevent overlapping saves.

The versioned local-storage key `entre-nosotros:draft:v1` contains `{ author, text }`. Both fields survive reloads. The text is cleared after a confirmed save, while the author preference remains. Storage failures do not prevent writing or reading entries. Drafts are local to the browser origin, so localhost drafts and GitHub Pages drafts are separate.

## Design

CSS custom properties define the paper, ink, accent, and border colors. The interface uses system Korean sans-serif fonts and a local serif stack for its Spanish title. The favicon is an original SVG. There are no third-party asset licenses to manage.

## Future changes

- Add stable IDs before edit/delete, deduplication, or per-entry reactions.
- Add a separate date-night field if recording the date of an outing instead of the time of posting.
- Add pagination or server filtering when loading the entire sheet becomes expensive.
- Add a protected backend and verified identities if the diary should become private. A frontend PIN or hidden endpoint is not access control.
- Keep API/schema logic in `lib/entries.js`, presentation in the stylesheet/HTML, and browser behavior in `script.js`.

Client limits and author options are convenience rules, not server enforcement. The existing public access model is unchanged by this redesign.
