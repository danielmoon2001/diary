import { CLOUD_NAME, PHOTOS_URL } from '../config.js';
import { dayKey, filterEntries, formatDate } from './entries.js';
import { verifyPhotos } from './photo-access.js';
import { PHOTO_ACCESS } from './photo-config.js';

const delivery = `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/`;
const upload = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`;

export function validDay(day) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && dayKey(day + 'T00:00:00+09:00') === day;
}

// Only embed image assets from our own Cloudinary account.
function validAsset(url, id) {
  if (typeof url !== 'string' || !url.startsWith(delivery) || typeof id !== 'string') return false;
  const match = url.slice(delivery.length).match(/^v\d+\/([\w/-]+)\.(jpe?g|png|webp|heic|heif|avif)$/i);
  return match && match[1] === id;
}

export function photoSrc(photo, full = false) {
  const resize = full ? 'c_limit,w_2048,h_2048' : 'c_limit,w_480,h_480';
  return photo.photo_url.replace(delivery, `${delivery}${resize},f_auto,q_auto/`);
}

export function normalizePhotos(rows) {
  if (!Array.isArray(rows)) throw new Error('Unexpected photos response');
  const photos = new Map();
  for (const row of rows) {
    if (!row || !validDay(row.date) || !validAsset(row.photo_url, row.public_id)) continue;
    photos.set(row.public_id, row);
  }
  return [...photos.values()];
}

export function timeline(entries, photos, author, query) {
  const days = new Map();
  function group(date) {
    const key = dayKey(date);
    if (!days.has(key)) days.set(key, { key, entries: [], photos: [] });
    return days.get(key);
  }
  const term = query.trim().toLowerCase();
  for (const entry of filterEntries(entries, author, term)) {
    group(entry.date).entries.push(entry);
  }
  for (const photo of photos) {
    if (author !== 'all' && photo.author !== author) continue;
    if (days.get(photo.date)?.entries.length || photo.date.includes(term) ||
        formatDate(photo.date).includes(term) || String(photo.author).toLowerCase().includes(term)) {
      group(photo.date).photos.push(photo);
    }
  }
  return [...days.values()].sort((a, b) => {
    const aValid = validDay(a.key);
    const bValid = validDay(b.key);
    return aValid && bValid ? b.key.localeCompare(a.key) : Number(bValid) - Number(aValid);
  });
}

export async function getPhotos(fetcher = fetch) {
  const response = await fetcher(PHOTOS_URL, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('Photo read failed');
  return normalizePhotos(await verifyPhotos(await response.json(), PHOTO_ACCESS));
}

export async function uploadPhoto(file, preset, fetcher = fetch) {
  const body = new FormData();
  body.append('file', file);
  body.append('upload_preset', preset);
  const response = await fetcher(upload, { method: 'POST', body, signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error('Upload failed');
  const { secure_url: photo_url, public_id } = await response.json();
  if (!validAsset(photo_url, public_id)) throw new Error('Unexpected upload response');
  return { photo_url, public_id };
}

export async function postPhotos(rows, fetcher = fetch) {
  const response = await fetcher(PHOTOS_URL + '&mode=RAW', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: rows }), signal: AbortSignal.timeout(20000)
  });
  if (!response.ok || Number((await response.json()).created) !== rows.length) {
    throw new Error('Photo save was not confirmed');
  }
}
