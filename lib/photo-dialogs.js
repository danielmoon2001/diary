import { formatDate } from './entries.js';
import { getPhotos, photoSrc, postPhotos, uploadPhoto } from './photos.js';
import { compressPhoto, MAX_INPUT_BYTES } from './compress.js';
import { signPhoto, unlockAccess } from './photo-access.js';
import { PHOTO_ACCESS } from './photo-config.js';

export function photoEditor(onSaved) {
  const dialog = document.querySelector('#photo-editor');
  const form = dialog.querySelector('form');
  const picker = form.querySelector('#photo-files');
  const password = form.querySelector('#photo-password');
  const choose = form.querySelector('#choose-files');
  const submit = form.querySelector('[type=submit]');
  const status = form.querySelector('#upload-status');
  const preview = form.querySelector('#selection');
  const selected = [];
  let busy = false;
  let pending = null;

  function message(text = '', error = false) {
    status.hidden = !text;
    status.textContent = text;
    status.dataset.tone = error ? 'error' : '';
  }

  function update() {
    const count = selected.length;
    form.querySelector('#selection-count').textContent = count ? `사진 ${count}장` : '한 장당 최대 32 MB';
    for (const control of form.elements) control.disabled = busy || !!pending;
    form.querySelector('.close').disabled = busy;
    submit.disabled = busy || !count;
    submit.textContent = busy ? '저장 중…' : pending ? '확인 후 재시도' : '사진 저장';
  }

  choose.onclick = () => picker.click();
  picker.onchange = () => {
    message();
    for (const file of picker.files) {
      if (!/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name) || !file.size || file.size > MAX_INPUT_BYTES) {
        message('32 MB 이하의 JPG, PNG, WebP, HEIC 또는 HEIF 사진만 선택할 수 있어요.', true);
        continue;
      }
      const item = { file, url: URL.createObjectURL(file) };
      selected.push(item);
      const tile = document.createElement('div');
      const img = new Image();
      img.alt = file.name;
      img.onerror = () => img.replaceWith(document.createTextNode(file.name));
      img.src = item.url;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.setAttribute('aria-label', file.name + ' 선택 취소');
      remove.textContent = '×';
      remove.onclick = () => {
        selected.splice(selected.indexOf(item), 1);
        URL.revokeObjectURL(item.url);
        tile.remove();
        update();
        message();
      };
      tile.append(img, remove);
      preview.append(tile);
    }
    picker.value = '';
    update();
  };

  dialog.oncancel = event => { if (busy) event.preventDefault(); };
  form.querySelector('.close').onclick = () => dialog.close();
  dialog.onclose = () => {
    password.value = '';
    for (const item of selected) URL.revokeObjectURL(item.url);
    selected.length = 0;
    pending = null;
    preview.replaceChildren();
    message();
    update();
  };

  form.onsubmit = async event => {
    event.preventDefault();
    if (busy || !selected.length) return;
    busy = true;
    update();
    let rows;
    try {
      if (pending) {
        // A timed-out write may already have reached the sheet.
        message('저장된 사진 확인 중…');
        const saved = new Set((await getPhotos()).map(photo => photo.public_id));
        rows = pending.signed.filter(photo => !saved.has(photo.public_id));
      } else {
        message('비밀번호 확인 중…');
        let access;
        try {
          access = await unlockAccess(password.value.trim(), PHOTO_ACCESS);
        } catch {
          password.value = '';
          message('비밀번호를 확인해 주세요.', true);
          return;
        }
        for (const [i, item] of selected.entries()) {
          if (item.asset) continue;
          message(`사진 크기 조정 중… ${i + 1} / ${selected.length}`);
          let file;
          try {
            file = await compressPhoto(item.file);
          } catch {
            message(`${i + 1}번째 사진을 읽지 못했어요. JPG 또는 PNG로 변환한 뒤 다시 선택해 주세요.`, true);
            return;
          }
          message(`사진 올리는 중… ${i + 1} / ${selected.length}`);
          item.asset = await uploadPhoto(file, access.preset);
        }
        const { date, author } = form.elements;
        const photos = selected.map(item => ({ date: date.value, author: author.value, ...item.asset }));
        rows = await Promise.all(photos.map(photo => signPhoto(photo, access.signingKey)));
        pending = { photos, signed: rows };
        password.value = '';
      }
      message('날짜에 사진 저장 중…');
      if (rows.length) await postPhotos(rows);
    } catch {
      message(pending ? '저장을 확인하지 못했어요. 다시 시도하면 이미 저장된 사진은 건너뛰어요.'
        : '사진을 올리지 못했어요. 연결과 사진 형식을 확인하고 다시 시도해 주세요.', true);
      return;
    } finally {
      busy = false;
      update();
      if (!pending && !password.value) password.focus();
    }
    dialog.close();
    onSaved(pending.photos);
  };

  return (date, author) => {
    form.elements.date.value = date;
    form.elements.author.value = author;
    dialog.showModal();
  };
}

const viewer = document.querySelector('#viewer');
const stage = viewer.querySelector('.stage');
const image = stage.querySelector('img');
const error = stage.querySelector('p');
const nav = viewer.querySelector('.viewer-nav');
let album = [];
let current = 0;

function show(index) {
  current = (index + album.length) % album.length;
  const photo = album[current];
  viewer.querySelector('#viewer-caption').textContent = `${formatDate(photo.date)}　${photo.author}`;
  nav.hidden = album.length < 2;
  nav.querySelector('span').textContent = `${current + 1} / ${album.length}`;
  image.alt = `${formatDate(photo.date)} 사진 ${current + 1}`;
  image.hidden = error.hidden = true;
  image.src = photoSrc(photo, true);
}

image.onload = () => { image.hidden = false; };
image.onerror = () => { error.hidden = false; };
viewer.querySelector('.close').onclick = () => viewer.close();
nav.firstElementChild.onclick = () => show(current - 1);
nav.lastElementChild.onclick = () => show(current + 1);
viewer.onkeydown = event => {
  if (event.key === 'ArrowLeft') show(current - 1);
  if (event.key === 'ArrowRight') show(current + 1);
};
let start;
stage.ontouchstart = event => { start = event.touches.length === 1 ? event.touches[0] : null; };
stage.ontouchend = event => {
  if (!start || album.length < 2) return;
  const end = event.changedTouches[0];
  const dx = end.clientX - start.clientX;
  if (Math.abs(dx) > Math.max(45, Math.abs(end.clientY - start.clientY))) show(current + (dx > 0 ? -1 : 1));
  start = null;
};

export function openViewer(photos, index, editPhoto) {
  album = photos;
  show(index);
  viewer.querySelector('#edit-photo').onclick = () => editPhoto(album[current], () => viewer.close());
  viewer.showModal();
}
