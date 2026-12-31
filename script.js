import { API_URL, MAX_ENTRY_LENGTH, STORAGE_KEY, WRITING_PROMPTS } from './config.js';
import { getEntries, postEntry, normalizeEntries, dayKey, formatDate } from './lib/entries.js';
import { getPhotos, normalizePhotos, photoSrc, timeline, validDay } from './lib/photos.js';
import { openViewer, photoEditor } from './lib/photo-dialogs.js';
import { recordEditor } from './lib/record-editor.js';

const form = document.querySelector('#diary-form');
const textInput = document.querySelector('#entry-text');
const submitBtn = document.querySelector('#submit-btn');
const submitLabel = document.querySelector('#submit-label');
const list = document.querySelector('#entries-list');
const search = document.querySelector('#search-input');
const refresh = document.querySelector('#refresh-btn');
const loadStatus = document.querySelector('#load-status');
const saveStatus = document.querySelector('#save-status');
const draftStatus = document.querySelector('#draft-status');
const count = document.querySelector('#character-count');
let entries = [];
let activeFilter = 'all';
let saving = false;
let loading = false;
let hasLoaded = false;
let readVersion = 0;
textInput.maxLength = MAX_ENTRY_LENGTH;

// Change between visits and confirmed saves, never while someone is writing.
function nextWritingPrompt() {
  let index = Math.floor(Math.random() * WRITING_PROMPTS.length);
  try {
    const previous = localStorage.getItem('entre-nosotros:prompt:v1');
    if (previous !== null && Number.isInteger(Number(previous))) {
      index = (Number(previous) + 1) % WRITING_PROMPTS.length;
    }
    localStorage.setItem('entre-nosotros:prompt:v1', String(index));
  } catch { /* Random selection still works when storage is unavailable. */ }
  textInput.placeholder = WRITING_PROMPTS[index] || WRITING_PROMPTS[0];
}
nextWritingPrompt();

function selectedAuthor() { return form.elements.author.value; }
function feedback(element, message, tone = '') {
  element.textContent = message;
  element.dataset.tone = tone;
  element.hidden = !message;
}

function updateWritingState() {
  count.textContent = `${textInput.value.length.toLocaleString()} / ${MAX_ENTRY_LENGTH.toLocaleString()}`;
  submitBtn.disabled = saving || !textInput.value.trim() || textInput.value.length > MAX_ENTRY_LENGTH;
}

function persistDraft() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ author: selectedAuthor(), text: textInput.value }));
    draftStatus.textContent = textInput.value ? '임시저장됨' : '';
  } catch {
    draftStatus.textContent = '이 기기에서는 임시저장을 사용할 수 없어요.';
  }
  updateWritingState();
}

try {
  const draft = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  if (draft && typeof draft.text === 'string') textInput.value = draft.text;
  if (textInput.value.trim() && draft && ['HS', 'SY'].includes(draft.author)) form.elements.author.value = draft.author;
  if (textInput.value) draftStatus.textContent = '임시저장됨';
} catch { /* Storage may be unavailable or contain an older invalid draft. */ }
updateWritingState();

function entryCard(item, index) {
  const card = document.createElement('article');
  card.className = 'entry-card';
  const avatar = document.createElement('span');
  avatar.className = 'entry-avatar';
  avatar.dataset.author = item.author;
  avatar.textContent = item.author;
  const content = document.createElement('div');
  const body = document.createElement('p');
  body.className = 'entry-body';
  body.id = `entry-body-${index}`;
  body.textContent = item.entry;
  content.append(body);
  if (item.entry.length > 320 || item.entry.split('\n').length > 7) {
    body.classList.add('is-collapsed');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'entry-toggle';
    toggle.textContent = '더 보기';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', body.id);
    toggle.addEventListener('click', () => {
      const collapsed = body.classList.toggle('is-collapsed');
      toggle.textContent = collapsed ? '더 보기' : '접기';
      toggle.setAttribute('aria-expanded', String(!collapsed));
    });
    content.append(toggle);
  }
  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'text-button edit-entry';
  edit.setAttribute('aria-label', formatDate(item.date) + ' ' + item.author + ' 기록 수정 및 삭제');
  edit.title = '기록 수정 및 삭제';
  edit.textContent = '•••';
  edit.onclick = () => editRecord(item, false);
  card.append(avatar, content, edit);
  return card;
}

function resetFilters() {
  activeFilter = 'all';
  search.value = '';
  document.querySelectorAll('[data-filter]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.filter === 'all')));
}

const photoStatus = document.querySelector('#photo-status');
let photos = [];
let photoVersion = 0;
const editRecord = recordEditor((original, next, photo) => {
  const key = photo ? 'public_id' : 'id';
  const records = photo ? photos : entries;
  const updated = records.flatMap(row => row[key] === original[key] ? (next ? [next] : []) : [row]);
  if (photo) {
    ++photoVersion;
    photos = updated;
    feedback(photoStatus, '');
  } else {
    ++readVersion;
    entries = normalizeEntries(updated.reverse());
    feedback(loadStatus, '');
  }
  const position = list.scrollTop;
  renderEntries();
  list.scrollTop = position;
  if (next && dayKey(original.date) !== dayKey(next.date)) {
    list.querySelector(`[data-day="${dayKey(next.date)}"]`)?.scrollIntoView({ block: 'nearest' });
  }
  document.querySelector('#results-status').textContent = next ? '변경했어요.' : '삭제했어요.';
});
const addPhotos = photoEditor(rows => {
  ++photoVersion;
  photos = normalizePhotos([...photos, ...rows]);
  feedback(photoStatus, '');
  resetFilters();
  renderEntries();
  const target = list.querySelector(`[data-day="${rows[0].date}"]`);
  target?.scrollIntoView({ block: 'nearest' });
  target?.querySelector('.thumbnail')?.focus({ preventScroll: true });
});
document.querySelector('#add-photo').onclick = () => addPhotos(dayKey(new Date().toISOString()), selectedAuthor());

function renderEntries() {
  document.querySelector('#entry-count').textContent = String(entries.length).padStart(2, '0');
  const days = timeline(entries, photos, activeFilter, search.value);
  const quoteCount = days.reduce((n, day) => n + day.entries.length, 0);
  const photoCount = days.reduce((n, day) => n + day.photos.length, 0);
  document.querySelector('#results-status').textContent = `기록 ${quoteCount}개, 사진 ${photoCount}장`;
  const fragment = document.createDocumentFragment();
  if (!days.length && hasLoaded) {
    const empty = document.createElement('p');
    empty.className = 'empty-state';
    empty.textContent = entries.length || photos.length ? '검색 결과가 없어요.' : '첫 한마디를 남겨 주세요.';
    fragment.append(empty);
  }
  let index = 0;
  for (const day of days) {
    const section = document.querySelector('#day-template').content.firstElementChild.cloneNode(true);
    section.dataset.day = day.key;
    const label = formatDate(day.key);
    section.querySelector('h3').textContent = label;
    const button = section.querySelector('.day-add');
    button.hidden = !validDay(day.key);
    button.title = label + ' 사진 추가';
    button.setAttribute('aria-label', button.title);
    button.onclick = () => addPhotos(day.key, selectedAuthor());
    const strip = section.querySelector('.filmstrip');
    day.photos.forEach((photo, i) => {
      const thumb = document.createElement('button');
      thumb.className = 'thumbnail';
      thumb.type = 'button';
      const image = new Image();
      image.loading = 'lazy';
      image.alt = `${label} ${photo.author} 사진 ${i + 1} 크게 보기`;
      image.src = photoSrc(photo);
      thumb.append(image);
      thumb.onclick = () => openViewer(day.photos, i, (row, close) => editRecord(row, true, close));
      strip.append(thumb);
    });
    for (const entry of day.entries) section.append(entryCard(entry, index++));
    fragment.append(section);
  }
  list.replaceChildren(fragment);
  list.scrollTop = 0;
}

async function loadEntries() {
  if (loading || saving) return;
  loading = true;
  const version = ++readVersion;
  const snapshot = ++photoVersion;
  refresh.disabled = true;
  list.setAttribute('aria-busy', 'true');
  feedback(loadStatus, '불러오는 중…');
  feedback(photoStatus, '');
  const quotes = getEntries(API_URL).then(loaded => {
    if (version !== readVersion) return;
    entries = loaded;
    hasLoaded = true;
    renderEntries();
    feedback(loadStatus, '');
  }).catch(() => {
    if (version === readVersion) feedback(loadStatus, '기록을 불러오지 못했어요. 잠시 후 새로고침해 주세요.', 'error');
  });
  const pictures = getPhotos().then(loaded => {
    if (snapshot !== photoVersion) return;
    photos = loaded;
    if (photos.length || list.querySelector('.thumbnail')) renderEntries();
  }).catch(() => {
    if (snapshot === photoVersion) feedback(photoStatus, '사진을 불러오지 못했어요. 잠시 후 새로고침해 주세요.', 'error');
  });
  await Promise.all([quotes, pictures]);
  loading = false;
  refresh.disabled = saving;
  list.setAttribute('aria-busy', 'false');
}

textInput.addEventListener('input', () => { persistDraft(); feedback(saveStatus, ''); });
form.addEventListener('change', persistDraft);
search.addEventListener('input', renderEntries);
document.querySelectorAll('[data-filter]').forEach(button => {
  button.addEventListener('click', () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    renderEntries();
  });
});
refresh.addEventListener('click', loadEntries);

form.addEventListener('submit', async event => {
  event.preventDefault();
  const entry = textInput.value.trim();
  if (saving || !entry || entry.length > MAX_ENTRY_LENGTH) return;
  const record = { id: crypto.randomUUID(), date: new Date().toISOString(), author: selectedAuthor(), entry };
  saving = true;
  textInput.disabled = true;
  form.querySelector('fieldset').disabled = true;
  refresh.disabled = true;
  updateWritingState();
  submitLabel.textContent = '기록 중…';
  feedback(saveStatus, '');
  try {
    await postEntry(API_URL, record);
    ++readVersion;
    textInput.value = '';
    nextWritingPrompt();
    persistDraft();
    entries.unshift(record);
    hasLoaded = true;
    resetFilters();
    renderEntries();
    feedback(loadStatus, '');
    feedback(saveStatus, '저장했어요.', 'success');
  } catch (error) {
    console.error('Could not confirm entry save:', error);
    feedback(saveStatus, '저장을 확인하지 못했어요. 글은 그대로 두었어요. 새로고침으로 기록을 확인한 뒤 다시 시도해 주세요.', 'error');
  } finally {
    saving = false;
    textInput.disabled = false;
    form.querySelector('fieldset').disabled = false;
    refresh.disabled = loading;
    submitLabel.textContent = '기록하기';
    updateWritingState();
  }
});

loadEntries();
