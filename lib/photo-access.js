// The public sheet cannot enforce who posts. Sign each row and verify it before display.
const curve = { name: 'ECDSA', namedCurve: 'P-256' };
const algorithm = { name: 'ECDSA', hash: 'SHA-256' };
const utf8 = new TextEncoder();
const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

async function passwordKey(password, salt) {
  const key = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, key,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}

export async function createAccess(password, preset) {
  const pair = await crypto.subtle.generateKey(curve, true, ['sign', 'verify']);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const privateKey = encode(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const data = utf8.encode(JSON.stringify({ privateKey, preset }));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await passwordKey(password, salt), data);
  const publicKey = encode(await crypto.subtle.exportKey('spki', pair.publicKey));
  return { publicKey, salt: encode(salt), iv: encode(iv), encrypted: encode(encrypted) };
}

export async function unlockAccess(password, access) {
  const key = await passwordKey(password, decode(access.salt));
  const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: decode(access.iv) }, key, decode(access.encrypted));
  const { privateKey, preset } = JSON.parse(new TextDecoder().decode(bytes));
  const signingKey = await crypto.subtle.importKey('pkcs8', decode(privateKey), curve, false, ['sign']);
  return { signingKey, preset };
}

function payload({ date, author, public_id, photo_url }) {
  return utf8.encode(JSON.stringify([date, author, public_id, photo_url]));
}

// A URL fragment keeps the four existing SheetDB columns intact.
export async function signPhoto(row, signingKey) {
  const sig = await crypto.subtle.sign(algorithm, signingKey, payload(row));
  return { ...row, photo_url: row.photo_url + '#sig=' + encode(sig) };
}

export async function verifyPhotos(rows, access) {
  if (!Array.isArray(rows)) throw new Error('Unexpected photos response');
  if (!rows.length) return [];
  const key = await crypto.subtle.importKey('spki', decode(access.publicKey), curve, false, ['verify']);
  const checked = await Promise.all(rows.map(async row => {
    if (typeof row?.photo_url !== 'string') return null;
    const match = row.photo_url.match(/^([^#]+)#sig=([A-Za-z0-9+/]{86}==)$/);
    if (!match) return null;
    const photo = { ...row, photo_url: match[1] };
    const ok = await crypto.subtle.verify(algorithm, key, decode(match[2]), payload(photo));
    return ok ? photo : null;
  }));
  return checked.filter(Boolean);
}
