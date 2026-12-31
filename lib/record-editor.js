import { dayKey, formatDate } from './entries.js';
import { photoSrc, uploadPhoto } from './photos.js';
import { signPhoto, unlockAccess } from './photo-access.js';
import { PHOTO_ACCESS } from './photo-config.js';
import { compressPhoto, MAX_INPUT_BYTES } from './compress.js';
import { changeRecord, recordKey, RecordConflict } from './records.js';

export function recordEditor(onChange) {
  const dialog = document.querySelector('#record-editor');
  const form = dialog.querySelector('form');
  const { date, author, entry } = form.elements;
  const title = form.querySelector('h2');
  const status = form.querySelector('#edit-status');
  const fields = form.querySelector('#edit-fields');
  const picture = form.querySelector('#edit-picture');
  const picker = picture.querySelector('input');
  const preview = picture.querySelector('img');
  const password = form.querySelector('input[type=password]');
  const confirmation = form.querySelector('#delete-check');
  const remove = form.querySelector('#edit-delete');
  const submit = form.querySelector('[type=submit]');
  let original, photo, deleting, finish, imageUrl, replacement, busy;

  function message(text = '') {
    status.hidden = !text;
    status.dataset.tone = 'error';
    status.textContent = text;
  }

  function update() {
    const kind = photo ? '사진' : '기록';
    title.textContent = kind + (deleting ? '을 삭제할까요?' : ' 수정');
    fields.hidden = deleting;
    confirmation.hidden = !deleting;
    remove.textContent = deleting ? '취소' : '삭제';
    submit.textContent = busy ? '처리 중…' : deleting ? '삭제하기' : '변경 저장';
    submit.classList.toggle('danger', deleting);
    for (const control of form.elements) control.disabled = !!busy;
    entry.disabled = busy || photo || deleting;
    date.disabled = busy || deleting;
    password.disabled = busy || !photo;
    password.required = photo;
    remove.disabled = submit.disabled = busy || !recordKey(original, photo);
  }

  function resetImage() {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = replacement = null;
    picker.value = '';
    preview.removeAttribute('src');
  }

  form.querySelector('.close').onclick = () => dialog.close();
  dialog.oncancel = event => { if (busy) event.preventDefault(); };
  dialog.onclose = () => {
    resetImage();
    form.reset();
    password.value = '';
  };
  picture.querySelector('button').onclick = () => picker.click();
  picker.onchange = () => {
    const file = picker.files[0];
    if (!file) return;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    replacement = null;
    message();
    if (!file.size || file.size > MAX_INPUT_BYTES || !/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name)) {
      resetImage();
      preview.src = photoSrc(original);
      message('32 MB 이하의 지원되는 사진을 선택해 주세요.');
      return;
    }
    imageUrl = URL.createObjectURL(file);
    preview.src = imageUrl;
  };

  remove.onclick = () => {
    deleting = !deleting;
    message();
    update();
    if (deleting) {
      confirmation.querySelector('p').textContent = photo
        ? '어록지에서만 삭제돼요. Cloudinary에는 원본이 남아요.'
        : '이 기록만 삭제돼요. 같은 날의 다른 기록과 사진은 그대로 남아요.';
      const summary = confirmation.querySelector('#delete-preview');
      summary.textContent = formatDate(original.date) + ' · ' + original.author;
      if (photo) {
        const image = new Image();
        image.alt = '삭제할 사진';
        image.src = photoSrc(original);
        summary.append(image);
      } else {
        summary.append(document.createTextNode('\n' + original.entry));
      }
    }
    remove.focus();
  };

  form.onsubmit = async event => {
    event.preventDefault();
    if (busy || !recordKey(original, photo)) return;
    if (!photo && !deleting && !entry.value.trim()) return message('기록 내용을 입력해 주세요.');
    const chosenDay = date.value;
    const chosenAuthor = author.value;
    const file = picker.files[0];
    const next = deleting ? null : {
      ...original,
      date: chosenDay === dayKey(original.date) ? original.date : chosenDay,
      author: chosenAuthor
    };
    if (!photo && next) next.entry = entry.value;
    busy = true;
    update();
    message();
    try {
      let payload = next;
      if (photo) {
        let access;
        try {
          access = await unlockAccess(password.value.trim(), PHOTO_ACCESS);
        } catch {
          password.value = '';
          message('비밀번호를 확인해 주세요.');
          return;
        }
        if (next) {
          if (file) {
            replacement ??= await uploadPhoto(await compressPhoto(file), access.preset);
            Object.assign(next, replacement);
          }
          payload = await signPhoto(next, access.signingKey);
        }
      }
      await changeRecord(original, payload, photo);
    } catch (error) {
      message(error instanceof RecordConflict
        ? '원본이 변경되었거나 같은 ID가 있어요. 새로고침 후 확인해 주세요.'
        : '변경을 확인하지 못했어요. 다시 시도하기 전에 새로고침해 주세요.');
      return;
    } finally {
      busy = false;
      update();
      if (photo && !password.value) password.focus();
    }
    dialog.close();
    finish?.();
    onChange(original, next, photo);
  };

  return (row, isPhoto, onFinish) => {
    original = row;
    photo = isPhoto;
    finish = onFinish;
    busy = deleting = false;
    date.value = dayKey(row.date);
    author.value = row.author;
    entry.value = row.entry || '';
    entry.hidden = photo;
    picture.hidden = password.parentElement.hidden = !photo;
    if (photo) preview.src = photoSrc(row);
    message(recordKey(row, photo) ? '' : '이 기록에 ID가 없어 수정하거나 삭제할 수 없어요. 시트의 ID를 확인해 주세요.');
    update();
    dialog.showModal();
    if (!photo) entry.focus();
  };
}
