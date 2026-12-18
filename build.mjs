// Encrypts the game into docs/index.html. Run: node build.mjs
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { webcrypto as crypto, randomInt } from 'node:crypto';
import { extname, join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const at = (...p) => join(root, ...p);
const b64 = b => Buffer.from(b).toString('base64');

if (!existsSync(at('credentials.json'))) {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const part = () => Array.from({ length: 5 }, () => abc[randomInt(abc.length)]).join('');
  writeFileSync(at('credentials.json'), JSON.stringify({ username: 'matt', password: [part(), part(), part(), part()].join('-') }, null, 2) + '\n');
  console.log('Made credentials.json with a random password. Open it to see or change the login.');
}
const { username, password } = JSON.parse(readFileSync(at('credentials.json'), 'utf8'));
if (!username || !password || password.length < 12) throw new Error('credentials.json needs a username and a password of at least 12 characters.');

const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.wav': 'audio/wav' };
function media(folder, kind) {
  return readdirSync(at('media', folder)).filter(f => !f.startsWith('.')).sort().flatMap(f => {
    const type = TYPES[extname(f).toLowerCase()];
    if (!type || !type.startsWith(kind)) { console.warn(`Skipped media/${folder}/${f}: not a supported ${kind} file.`); return []; }
    return [{ name: parse(f).name, src: `data:${type};base64,${b64(readFileSync(at('media', folder, f)))}` }];
  });
}
const first = list => (list[0] ? list[0].src : null);
const bundled = { pictures: media('pictures', 'image'), music: first(media('music', 'audio')), win: first(media('win', 'audio')) };

function fill(file, marker, value) {
  const html = readFileSync(at('src', file), 'utf8'), parts = html.split(marker);
  if (parts.length !== 2) throw new Error(`Marker missing in src/${file}`);
  return parts.join(JSON.stringify(value).replace(/</g, '\\u003c'));
}
const game = fill('game.html', '/*__MEDIA__*/{"pictures":[],"music":null,"win":null}', bundled);

const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iterations = 600000;
const secret = new TextEncoder().encode(JSON.stringify([username.trim().toLowerCase().normalize('NFKC'), password.normalize('NFKC')]));
const base = await crypto.subtle.importKey('raw', secret, 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(game));

mkdirSync(at('docs'), { recursive: true });
const page = fill('login.html', '/*__LOCKED__*/null', { salt: b64(salt), iv: b64(iv), iterations, data: b64(data) });
writeFileSync(at('docs', 'index.html'), page);
writeFileSync(at('docs', '.nojekyll'), '');
const mb = page.length / 1048576;
console.log(`Built docs/index.html (${mb.toFixed(2)} MB)`);
if (mb > 15) console.warn('That is slow to open on a phone. Use smaller pictures or shorter audio.');
