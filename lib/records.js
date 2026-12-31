import { API_URL, PHOTOS_URL } from '../config.js';
import { normalizeAuthor } from './entries.js';
import { verifyPhotos } from './photo-access.js';
import { PHOTO_ACCESS } from './photo-config.js';

export class RecordConflict extends Error {}

export function recordKey(row, photo) {
  const key = photo ? row.public_id : row.id;
  const pattern = photo ? /^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/ : /^[a-zA-Z0-9_-]+$/;
  return typeof key === 'string' && pattern.test(key) ? key : null;
}

// SheetDB modifies every matching row. Never use a date, row index or quote as the lookup.
export async function changeRecord(original, replacement, photo, fetcher = fetch) {
  const column = photo ? 'public_id' : 'id';
  const key = recordKey(original, photo);
  if (!key) throw new RecordConflict();
  const latest = await fetcher(photo ? PHOTOS_URL : API_URL, {
    cache: 'no-store', signal: AbortSignal.timeout(15000)
  });
  if (!latest.ok) throw new Error('Read failed');
  const rows = await latest.json();
  if (!Array.isArray(rows)) throw new Error('Invalid response');
  const matches = rows.filter(row => String(row?.[column]).trim().toLowerCase() === key.toLowerCase());
  if (matches.length !== 1 || matches[0][column] !== key) throw new RecordConflict();
  const current = photo ? (await verifyPhotos(matches, PHOTO_ACCESS))[0] : matches[0];
  if (!current || original.date !== current.date || original.author !== normalizeAuthor(current.author)
      || (photo ? original.photo_url !== current.photo_url : original.entry !== current.entry)) {
    throw new RecordConflict();
  }

  const url = new URL(API_URL + '/' + column + '/' + encodeURIComponent(key));
  if (photo) url.searchParams.set('sheet', 'photos');
  const options = { method: 'DELETE', signal: AbortSignal.timeout(20000) };
  if (replacement) {
    const data = photo ? replacement : {
      date: replacement.date, entry: replacement.entry,
      author: replacement.author === original.author ? current.author : replacement.author
    };
    url.searchParams.set('mode', 'RAW');
    options.method = 'PATCH';
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify({ data });
  }
  const response = await fetcher(url.href, options);
  if (!response.ok) throw new Error('Change failed');
  const result = await response.json();
  if (Number(result[replacement ? 'updated' : 'deleted']) !== 1) throw new Error('Change not confirmed');
}
