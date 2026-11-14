import { API_URL, MAX_ENTRY_LENGTH, STORAGE_KEY, WRITING_PROMPTS } from './config.js';
import { getEntries, postEntry, filterEntries, formatDate } from './lib/entries.js';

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

function renderEntries() {
  list.replaceChildren();
  document.querySelector('#entry-count').textContent = String(entries.length).padStart(2, '0');
  const visible = filterEntries(entries, activeFilter, search.value);
  document.querySelector('#results-status').textContent = `${visible.length}개의 기록`;
  if (!visible.length && hasLoaded) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const message = document.createElement('p');
    message.textContent = entries.length ? '검색 결과가 없어요.' : '첫 한마디를 남겨 주세요.';
    empty.append(message);
    list.append(empty);
  }
  const fragment = document.createDocumentFragment();
  visible.forEach((item, index) => {
    const card = document.createElement('article');
    card.className = 'entry-card';
    const avatar = document.createElement('span');
    avatar.className = 'entry-avatar';
    avatar.dataset.author = item.author;
    avatar.textContent = item.author;
    avatar.setAttribute('aria-hidden', 'true');
    const content = document.createElement('div');
    const meta = document.createElement('div');
    meta.className = 'entry-meta';
    const name = document.createElement('strong');
    name.textContent = item.author;
    const date = document.createElement('span');
    date.textContent = formatDate(item.date);
    const body = document.createElement('p');
    body.className = 'entry-body';
    body.id = `entry-body-${index}`;
    body.textContent = item.entry;
    meta.append(name, date);
    content.append(meta, body);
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
    card.append(avatar, content);
    fragment.append(card);
  });
  list.append(fragment);
  list.scrollTop = 0;
}

async function loadEntries() {
  if (loading || saving) return;
  loading = true;
  const version = ++readVersion;
  refresh.disabled = true;
  list.setAttribute('aria-busy', 'true');
  feedback(loadStatus, '불러오는 중…');
  try {
    const loaded = await getEntries(API_URL);
    // A read started before a successful save must not replace that newer state.
    if (version !== readVersion) return;
    entries = loaded;
    hasLoaded = true;
    renderEntries();
    feedback(loadStatus, '');
  } catch (error) {
    if (version !== readVersion) return;
    console.error('Could not load entries:', error);
    feedback(loadStatus, hasLoaded ? '새 기록을 불러오지 못했어요. 잠시 후 새로고침해 주세요.' : '기록을 불러오지 못했어요. 연결을 확인하고 새로고침해 주세요.', 'error');
  } finally {
    loading = false;
    refresh.disabled = saving;
    list.setAttribute('aria-busy', 'false');
  }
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
  const record = { date: new Date().toISOString(), author: selectedAuthor(), entry };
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
    activeFilter = 'all';
    search.value = '';
    document.querySelectorAll('[data-filter]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.filter === 'all')));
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
