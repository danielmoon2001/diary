import test from 'node:test';
import assert from 'node:assert/strict';
import { API_URL, CLOUD_NAME } from '../config.js';
import { normalizeEntries } from '../lib/entries.js';
import { getPhotos, normalizePhotos, photoSrc, postPhotos, timeline, uploadPhoto } from '../lib/photos.js';

import { createAccess, signPhoto, unlockAccess, verifyPhotos } from '../lib/photo-access.js';

function photo(date, id, author = 'HS') {
  const photo_url = `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/v123/${id}.jpg`;
  return { date, author, photo_url, public_id: id };
}

const photos = [photo('2026-12-20', 'first'), photo('2026-12-20', 'folder/second', 'SY'),
  photo('2026-12-21', 'third')];
const entries = normalizeEntries([
  { date: 'Dec 20, 2026, 2:18 PM', author: 'Me', entry: '산책' },
  { date: '2026-12-19T15:30:00.000Z', author: 'HS', entry: '오늘' },
  { date: '2026-12-18', author: 'HS', entry: 'older' },
  { date: 'unknown', author: 'SY', entry: 'legacy' }
]);

test('timeline groups Seoul days once, preserves photo order and includes photo-only dates', () => {
  const days = timeline(entries, photos, 'all', '');
  assert.deepEqual(days.map(day => day.key), ['2026-12-21', '2026-12-20', '2026-12-18', 'unknown']);
  assert.deepEqual(days[0].entries, []);
  assert.deepEqual(days[1].entries.map(row => row.entry), ['산책', '오늘']);
  assert.deepEqual(days[1].photos, photos.slice(0, 2));
  assert.deepEqual(days[2].photos, []);
});

test('search keeps matching days’ photos and respects author filters', () => {
  const result = timeline(entries, photos, 'all', '산책');
  assert.equal(result.length, 1);
  assert.equal(result[0].entries.length, 1);
  assert.equal(result[0].photos.length, 2);
  const hs = timeline(entries, photos, 'HS', '2026-12-20');
  assert.equal(hs[0].entries[0].entry, '오늘');
  assert.deepEqual(hs[0].photos, [photos[0]]);
  assert.deepEqual(timeline(entries, photos, 'all', 'missing'), []);
});

test('only valid dated images from the configured cloud appear, once per public ID', () => {
  const row = photos[0];
  assert.deepEqual(normalizePhotos([row, row, null, {}, { ...row, date: '2026-02-30' },
    { ...row, photo_url: 'https://example.org/a' }, { ...row, public_id: 'different' },
    { ...row, photo_url: row.photo_url.replace(CLOUD_NAME, 'another') }]), [row]);
  assert.equal(normalizePhotos([{ ...row, photo_url: 'https://example.org' }]).length, 0);
  assert.match(photoSrc(row), /w_480,h_480,f_auto,q_auto/);
  assert.match(photoSrc(row, true), /w_2048,h_2048,f_auto,q_auto/);
});

test('unsigned upload sends only the file and preset and requires a matching Cloudinary response', async () => {
  const file = new File(['image bytes'], 'test.jpg', { type: 'image/jpeg' });
  const { photo_url, public_id } = photos[1];
  const asset = await uploadPhoto(file, 'test-preset', async (url, options) => {
    assert.equal(url, `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`);
    assert.equal(options.method, 'POST');
    assert.deepEqual([...options.body.keys()], ['file', 'upload_preset']);
    assert.equal(options.body.get('upload_preset'), 'test-preset');
    assert.equal(await options.body.get('file').text(), 'image bytes');
    return Response.json({ secure_url: photo_url, public_id });
  });
  assert.deepEqual(asset, { photo_url, public_id });
  await assert.rejects(uploadPhoto(file, 'test-preset', async () => Response.json({})), /Unexpected/);
  await assert.rejects(uploadPhoto(file, 'test-preset', async () => new Response(null, { status: 400 })), /failed/);
});

test('photos read and write the photos tab and require full batch confirmation', async () => {
  const url = API_URL + '?sheet=photos';
  assert.deepEqual(await getPhotos(async target => {
    assert.equal(target, url);
    return Response.json(photos);
  }), []);
  await assert.rejects(getPhotos(async () => Response.json({})), /Unexpected/);
  await postPhotos(photos, async (target, options) => {
    assert.equal(target, url + '&mode=RAW');
    assert.equal(options.method, 'POST');
    assert.deepEqual(JSON.parse(options.body), { data: photos });
    return Response.json({ created: photos.length });
  });
  await assert.rejects(postPhotos(photos, async () => Response.json({ created: 1 })), /not confirmed/);
  await assert.rejects(postPhotos(photos, async () => new Response(null, { status: 403 })), /not confirmed/);
});

test('password unlocks photo changes, and verification rejects unsigned or changed records', async () => {
  const access = await createAccess('test password', 'test-preset');
  await assert.rejects(unlockAccess('wrong', access));
  const { signingKey, preset } = await unlockAccess('test password', access);
  assert.equal(preset, 'test-preset');
  const signed = await signPhoto(photos[0], signingKey);
  assert.deepEqual(Object.keys(signed), Object.keys(photos[0]));
  assert.deepEqual(await verifyPhotos([
    photos[1], null, { ...signed, date: '2020-01-01' }, { ...signed, author: 'SY' },
    { ...signed, public_id: 'changed' }, { ...signed, photo_url: signed.photo_url.replace('first', 'new') },
    { ...signed, photo_url: signed.photo_url + 'x' }, signed
  ], access), [photos[0]]);
  const other = await createAccess('a different password', 'other-preset');
  assert.deepEqual(await verifyPhotos([signed], other), []);
});
