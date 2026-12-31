import { randomInt } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createAccess } from '../lib/photo-access.js';

const preset = process.env.DIARY_UPLOAD_PRESET;
if (!preset) throw new Error('Set DIARY_UPLOAD_PRESET for initial setup.');
const destination = new URL('../lib/photo-config.js', import.meta.url);
if (existsSync(destination)) throw new Error('Already configured. Replacing this key would hide signed photos.');
const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
const password = Array.from({ length: 16 }, () => alphabet[randomInt(alphabet.length)]).join('');
const access = await createAccess(password, preset);
const local = new URL('../artifacts/', import.meta.url);
await mkdir(local, { recursive: true });
await writeFile(new URL('photo-upload-password.txt', local), password + '\n', { flag: 'wx', mode: 0o600 });
await writeFile(destination, 'export const PHOTO_ACCESS = ' + JSON.stringify(access, null, 2) + ';\n', { flag: 'wx' });
console.log('Keep artifacts/photo-upload-password.txt private and backed up.');
