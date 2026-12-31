export function normalizeAuthor(author) {
  const aliases = new Map([['Me', 'SY'], ['Her', 'HS']]);
  return aliases.get(author) || String(author || '우리');
}

export function normalizeEntries(data) {
  if (!Array.isArray(data)) throw new Error('Unexpected entries response');
  return data.filter(item => item && typeof item.entry === 'string' && item.entry.trim())
    .map(item => ({ id: String(item.id || ''), author: normalizeAuthor(item.author), date: String(item.date || ''), entry: item.entry }))
    .reverse()
    .sort((a, b) => dateValue(b.date) - dateValue(a.date));
}

function dateValue(value) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return Date.parse(`${value}T00:00:00+09:00`) || 0;
  if (/^\d{4}-\d{2}-\d{2}T/.test(value)) return Date.parse(value) || 0;
  // Original app stored English locale dates. Interpret those in the diary's timezone.
  const legacy = value.match(/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})(?:, (\d{1,2}):(\d{2}) (AM|PM))?$/);
  if (!legacy) return 0;
  const month = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].indexOf(legacy[1]);
  if (month < 0) return 0;
  const hour = legacy[4] ? Number(legacy[4]) % 12 + (legacy[6] === 'PM' ? 12 : 0) : 0;
  return Date.UTC(Number(legacy[3]), month, Number(legacy[2]), hour - 9, Number(legacy[5] || 0));
}

export function filterEntries(entries, author, query) {
  const term = query.trim().toLocaleLowerCase();
  return entries.filter(item => (author === 'all' || item.author === author)
    && (!term || `${item.entry} ${item.author} ${item.date}`.toLocaleLowerCase().includes(term)
      || dayKey(item.date).includes(term) || formatDate(item.date).includes(term)));
}

const seoulDay = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
});

export function dayKey(value) {
  const timestamp = dateValue(value);
  return timestamp ? seoulDay.format(timestamp) : value;
}

const dateLabel = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
});

export function formatDate(value) {
  const timestamp = dateValue(value);
  return timestamp ? dateLabel.format(timestamp) : value || '날짜 미상';
}

export async function getEntries(url, fetcher = fetch) {
  const response = await fetcher(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Load failed: ${response.status}`);
  return normalizeEntries(await response.json());
}

export async function postEntry(url, entry, fetcher = fetch) {
  const response = await fetcher(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data: [entry] }), signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error(`Save failed: ${response.status}`);
  const result = await response.json();
  if (Number(result.created) !== 1) throw new Error('Save was not confirmed');
}
