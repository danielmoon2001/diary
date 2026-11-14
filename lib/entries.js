export function normalizeAuthor(author) {
  const aliases = new Map([['Me', 'SY'], ['Her', 'HS']]);
  return aliases.get(author) || String(author || '우리');
}

export function normalizeEntries(data) {
  if (!Array.isArray(data)) throw new Error('Unexpected entries response');
  return data.filter(item => item && typeof item.entry === 'string' && item.entry.trim())
    .map(item => ({ author: normalizeAuthor(item.author), date: String(item.date || ''), entry: item.entry }))
    .reverse();
}

export function filterEntries(entries, author, query) {
  const term = query.trim().toLocaleLowerCase();
  return entries.filter(item => (author === 'all' || item.author === author)
    && (!term || `${item.entry} ${item.author} ${item.date}`.toLocaleLowerCase().includes(term)));
}

export function formatDate(value) {
  // Preserve legacy date strings rather than guessing their original timezone.
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value)) return value || '날짜 미상';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false
  }).format(date);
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
