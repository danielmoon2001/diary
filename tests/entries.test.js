import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeEntries, normalizeAuthor, filterEntries, formatDate, getEntries, postEntry } from '../lib/entries.js';

test('legacy rows remain readable, map authors, and preserve reverse sheet order', () => {
  const input = [{ author: 'Me', date: 'Nov 14, 2026', entry: '첫 기록' }, { author: 'Her', entry: '두 번째' }, { entry: '' }, null];
  const result = normalizeEntries(input);
  assert.deepEqual(result.map(row => row.author), ['HS', 'SY']);
  assert.equal(result[1].date, 'Nov 14, 2026');
  assert.equal(input[0].author, 'Me');
  assert.equal(normalizeAuthor('constructor'), 'constructor');
  assert.throws(() => normalizeEntries({ error: 'Quota exceeded' }));
});

test('search and author filter combine without changing records', () => {
  const rows = [{ author: 'SY', entry: 'Hola 서울', date: '' }, { author: 'HS', entry: 'Hola', date: '' }];
  assert.equal(filterEntries(rows, 'SY', ' HOLA ').length, 1);
  assert.equal(filterEntries(rows, 'all', '서울').length, 1);
  assert.equal(filterEntries(rows, 'HS', '서울').length, 0);
});

test('ISO dates display in Seoul; legacy and malformed dates survive unchanged', () => {
  assert.match(formatDate('2026-11-14T15:00:00.000Z'), /15/);
  assert.equal(formatDate('Nov 14, 2026, 2:18 PM'), 'Nov 14, 2026, 2:18 PM');
  assert.equal(formatDate('2026-99-99T00:00:00Z'), '2026-99-99T00:00:00Z');
  assert.equal(formatDate(''), '날짜 미상');
});

test('loading rejects HTTP errors and malformed API payloads', async () => {
  await assert.rejects(getEntries('/test', async () => new Response('{}', { status: 429 })), /429/);
  await assert.rejects(getEntries('/test', async () => Response.json({ error: 'unavailable' })), /Unexpected/);
  assert.deepEqual(await getEntries('/test', async () => Response.json([])), []);
});

test('save keeps the existing SheetDB schema and requires confirmation', async () => {
  const entry = { date: '2026-11-14T00:00:00Z', author: 'HS', entry: '안녕' };
  await postEntry('/test', entry, async (url, options) => {
    assert.equal(options.method, 'POST');
    assert.deepEqual(JSON.parse(options.body), { data: [entry] });
    return Response.json({ created: 1 });
  });
  await assert.rejects(postEntry('/test', entry, async () => new Response('{}', { status: 403 })), /403/);
  await assert.rejects(postEntry('/test', entry, async () => Response.json({ created: 0 })), /not confirmed/);
  await assert.rejects(postEntry('/test', entry, async () => { throw new Error('offline'); }), /offline/);
});
