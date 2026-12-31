# Architecture

## Runtime

GitHub Pages serves static files. The browser imports `config.js` and `lib/entries.js` from `script.js`, reads SheetDB, and renders entries with DOM APIs. User-written content always uses `textContent` rather than HTML interpolation.

There is no build system or application server. Node runs local tools and tests. The browser uses system fonts and fetches diary photos from Cloudinary.

## Data contract

The existing SheetDB endpoint connects to a sheet with these columns:

| Column | New rows | Compatibility |
| --- | --- | --- |
| `id` | Stable UUID generated on creation | Preserve each quote ID during edits and backups. |
| `date` | ISO 8601 UTC timestamp | Imported records may use YYYY-MM-DD; original date values remain stored unchanged. |
| `author` | `SY` or `HS` | `Me` maps to `SY`; `Her` maps to `HS` on read only. |
| `entry` | Plain text, up to 3,000 characters in this client | Existing non-empty text is preserved. |

`GET` expects an array of rows. Rows display newest first by date. ISO timestamps and imported date-only values are supported; known English legacy dates use Asia/Seoul. Unknown formats sort last, retaining reverse sheet order. Date badges show a compact calendar date.

`POST` sends `{ "data": [{ "id": "...", "date": "...", "author": "SY", "entry": "..." }] }`, following the [SheetDB create contract](https://docs.sheetdb.io/sheetdb-api/create). The UI clears the draft only after a successful HTTP response with `created: 1`. A confirmed row is added locally without an immediate second API read. Refresh retrieves the full current sheet.

Reads time out after 15 seconds and writes after 20 seconds. A timed-out write may have reached the server: the error message tells the writer to refresh and check before retrying. There is no automatic write retry or guaranteed deduplication. A request version prevents an older read from overwriting a newly confirmed entry.

## Date-based photos

One SheetDB read per tab loads quotes and photos independently. The first tab remains the default for text. The `photos` tab stores one row per picture with `date` (Seoul calendar day, YYYY-MM-DD), `author`, `photo_url` and `public_id`. The timeline merges these rows with quotes by Seoul day, including days with only photos. The header count refers to quotes.

Only photo uploads, edits and deletions prompt for the shared password. A batch accepts browser-decodable JPG, PNG, WebP, HEIC or HEIF files up to 32 MB each. Before sending any file the browser resizes it without upscaling, limiting the long edge to 2048 px. It encodes WebP or JPEG at quality 0.88, trying 0.85 and reducing dimensions if necessary to stay within 800 KB. Small outputs can be much smaller. Keep originals separately. HEIC/HEIF support depends on the browser. Failed conversions stop the upload instead of sending originals.

The browser uses Web Crypto over HTTPS or localhost to unlock the preset and a P-256 signing key with PBKDF2 and AES-GCM. The password stays out of network requests and browser storage. Back up the shared password privately. The initial generated copy is in the ignored `artifacts/photo-upload-password.txt` file. Keep `lib/photo-config.js` with the project. It contains the public verification key and encrypted credentials. The setup script is for a new empty diary only. Regenerating the key pair would invalidate previous signatures.

Cloudinary receives compressed files directly, then SheetDB receives a single batch in RAW mode. Each photo URL carries a signature in its fragment covering the date, author, public ID and original URL. Preserve the whole value in exports. The diary verifies this signature and removes the fragment before displaying the photo. Unsigned rows and changed records are ignored. Editing a signed row manually removes it from the timeline.

This protects what appears in the diary. SheetDB remains publicly writable, and anyone with the Cloudinary unsigned preset and cloud name can still consume storage directly. Restrict formats on the preset. Preventing direct uploads at the provider requires disabling unsigned uploads and moving authorization to a trusted backend. Keep the Cloudinary API secret off the client.

If a sheet write fails, retrying in the open dialog checks existing public IDs before writing missing rows. Closing the dialog loses pending state. A failed or abandoned save can leave an unlinked asset in Cloudinary. A sheet backup contains only references, so preserve the original photos separately.

## Editing and deletion

Quotes use the first tab's unique `id` column. New quotes get a UUID from the browser. Keep old IDs as literal values. Assign missing IDs before enabling edits on older records. Photos use `public_id` on the photos tab. Replacing a photo assigns the new asset ID and re-signs the record. Changing a quote leaves other quotes and photos on that day alone.

The app reads the current tab before a change and requires one matching ID with unchanged contents. It uses a single-row SheetDB PATCH in RAW mode or DELETE and checks for exactly one affected row. This check cannot prevent simultaneous changes between the read and write. Failed writes are never automatically retried. Keep PATCH and DELETE enabled in SheetDB if using this feature. Test on disposable data only.

Text operations are open to visitors. The photo password gates the diary UI. The public SheetDB API itself can still be modified directly. Removing or replacing a photo leaves the old file in Cloudinary. Remove it from the Cloudinary Media Library separately for permanent erasure.

## UI state

`script.js` owns the loaded rows, active filter, search input, and loading/saving flags. Search and filtering run locally and make no API requests. Failed refreshes preserve previously loaded entries. The form disables during submission to prevent overlapping saves.

The versioned local-storage key `entre-nosotros:draft:v1` contains `{ author, text }`. Both fields survive reloads. The text is cleared after a confirmed save. HS is the default on a fresh visit; a nonempty draft restores its own author. Storage failures do not prevent writing or reading entries. Drafts are local to the browser origin, so localhost drafts and GitHub Pages drafts are separate.

## Design

CSS custom properties define the paper, ink, accent, and border colors. The interface uses system Korean sans-serif fonts and a local serif stack for its Spanish title. The favicon is an original SVG. There are no third-party asset licenses to manage.

## Future changes

- Add a separate date-night field if recording the date of an outing instead of the time of posting.
- Add pagination or server filtering when loading the entire sheet becomes expensive.
- Add a protected backend and verified identities if the diary should become private. A frontend PIN or hidden endpoint is not access control.
- Keep API/schema logic in `lib/entries.js`, presentation in the stylesheet/HTML, and browser behavior in `script.js`.

Client limits and author options are convenience rules, not server enforcement. The existing public access model is unchanged by this redesign.

## Historical imports

Keep source exports, review manifests, and sheet backups in ignored local artifacts, never in the public repository. Import reviewed records through SheetDB with mode=RAW to retain literal text. Group continued messages by date and author using blank-line separators; preserve numbering, spelling, punctuation, and existing date headings. Verify read-back text against the staged records and skip exact duplicates. Long bodies use a five-line preview with a keyboard-accessible expand/collapse button; the underlying text is not shortened.
