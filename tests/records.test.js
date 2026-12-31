import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEntries } from '../lib/entries.js';
import { changeRecord, RecordConflict } from '../lib/records.js';
import { API_URL } from '../config.js';

const row = { id: 'first-id', author: 'Me', date: '2026-10-01', entry: 'same day' };
const [original] = normalizeEntries([row]);

test('quote edit uses the ID and preserves raw author and timestamp for a text-only change', async () => {
  const entry = '=plain text\nline two';
  let writes = 0;
  await changeRecord(original, { ...original, entry }, false, async (url, options) => {
    if (!options.method) return Response.json([row, { ...row, id: 'other-id' }]);
    assert.equal(url, API_URL + '/id/first-id?mode=RAW');
    assert.equal(options.method, 'PATCH');
    assert.deepEqual(JSON.parse(options.body), { data: { entry, author: row.author, date: row.date } });
    writes++;
    return Response.json({ updated: 1 });
  });
  assert.equal(writes, 1);
});

test('delete only addresses one ID and requires confirmation of one removed row', async () => {
  for (const deleted of [0, 1, 2]) {
    const remove = changeRecord(original, null, false, async (url, options) => {
      if (!options.method) return Response.json([row]);
      assert.equal(url, API_URL + '/id/first-id');
      assert.equal(options.method, 'DELETE');
      assert.equal(options.body, undefined);
      return Response.json({ deleted });
    });
    if (deleted === 1) await remove;
    else await assert.rejects(remove, /not confirmed/);
  }
});

test('missing IDs, modified rows and duplicate IDs stop before a write', async () => {
  for (const rows of [[], [row, row], [{ ...row, entry: 'changed' }], [row, { ...row, id: 'FIRST-ID' }]]) {
    await assert.rejects(changeRecord(original, null, false, async (_, options) => {
      assert.equal(options.method, undefined);
      return Response.json(rows);
    }), RecordConflict);
  }
  for (const id of [undefined, '', '*', '..', 'a/b']) {
    await assert.rejects(changeRecord({ ...original, id }, null, false, assert.fail), RecordConflict);
  }
});

test('a photo cannot be removed if the live record fails verification', async () => {
  const image = { date: row.date, author: 'HS', public_id: 'test-photo', photo_url: 'unverified' };
  await assert.rejects(changeRecord(image, null, true, async (url, options) => {
    assert.equal(url, API_URL + '?sheet=photos');
    assert.equal(options.method, undefined);
    return Response.json([image]);
  }), RecordConflict);
});
