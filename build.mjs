// Encrypts the game into docs/index.html. Run: node build.mjs
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { webcrypto as crypto, randomInt, createHash } from 'node:crypto';
import { extname, join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const at = (...p) => join(root, ...p);
const b64 = b => Buffer.from(b).toString('base64');

if (!existsSync(at('credentials.json'))) {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789';
  const part = () => Array.from({ length: 5 }, () => abc[randomInt(abc.length)]).join('');
  writeFileSync(at('credentials.json'), JSON.stringify({ users: [{ username: 'matt', password: [part(), part(), part(), part()].join('-') }] }, null, 2) + '\n');
  console.log('Made credentials.json with a random password. Open it to see or change the login.');
}
const clean = u => u.trim().toLowerCase().normalize('NFKC');
const { users } = JSON.parse(readFileSync(at('credentials.json'), 'utf8'));
if (!Array.isArray(users) || !users.length || users.some(u => !u.username || !u.password)) throw new Error('credentials.json needs a "users" list, each with a username and password. See credentials.example.json.');
if (new Set(users.map(u => clean(u.username))).size !== users.length) throw new Error('Two logins in credentials.json have the same username.');
users.forEach((u, i) => { if (u.password.length < 14) console.warn(`Warning: the password for login ${i + 1} is short, so it is easier to guess. Use 14 characters or more.`); });

const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.wav': 'audio/wav' };
function media(folder, kind) {
  return readdirSync(at('media', folder)).filter(f => !f.startsWith('.')).sort().flatMap(f => {
    const type = TYPES[extname(f).toLowerCase()];
    if (!type || !type.startsWith(kind)) { console.warn(`Skipped media/${folder}/${f}: not a supported ${kind} file.`); return []; }
    return [{ name: parse(f).name.replace(/^\d+[ _-]+/, ''), src: `data:${type};base64,${b64(readFileSync(at('media', folder, f)))}` }];
  });
}
const first = list => (list[0] ? list[0].src : null);
const master = crypto.getRandomValues(new Uint8Array(32)); // encrypts the game and the song
async function seal(raw, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  return { iv, data: Buffer.from(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes)) };
}
mkdirSync(at('docs'), { recursive: true });
readdirSync(at('docs')).filter(f => /^song-[0-9a-f]+\.bin$/.test(f)).forEach(f => rmSync(at('docs', f)));
const bundled = { pictures: media('pictures', 'image'), music: null, win: first(media('win', 'audio')), track: null };
const song = readdirSync(at('media', 'music')).sort().find(f => (TYPES[extname(f).toLowerCase()] || '').startsWith('audio'));
if (song) {
  const box = await seal(master, readFileSync(at('media', 'music', song))), out = Buffer.concat([box.iv, box.data]);
  const file = `song-${createHash('sha256').update(out).digest('hex').slice(0, 12)}.bin`;
  writeFileSync(at('docs', file), out);
  bundled.track = { file, type: TYPES[extname(song).toLowerCase()], name: parse(song).name };
  console.log(`Built docs/${file} (${(out.length / 1048576).toFixed(2)} MB song)`);
}

function fill(file, marker, value, html = readFileSync(at('src', file), 'utf8')) {
  const parts = html.split(marker);
  if (parts.length !== 2) throw new Error(`Marker missing in src/${file}`);
  return parts.join(JSON.stringify(value).replace(/</g, '\\u003c'));
}
const words = JSON.parse(readFileSync(at('src', 'words.json'), 'utf8'));
const icons = Object.fromEntries(readdirSync(at('src', 'icons')).map(f => [parse(f).name, `data:${TYPES[extname(f)]};base64,${b64(readFileSync(at('src', 'icons', f)))}`]));
words.forEach((list, i) => {
  if (list.length < 4 + i) throw new Error(`words.json: level ${i + 1} needs at least ${4 + i} words.`);
  for (const [word, icon, clue, hint] of list) if (!/^[A-Z]{2,8}$/.test(word) || new Set(word).size < 2 || !icons[icon] || !clue || !hint) throw new Error(`words.json: check the entry for ${word}.`);
});
let game = fill('game.html', '/*__MEDIA__*/{"pictures":[],"music":null,"win":null}', bundled);
game = fill('game.html', '/*__ICONS__*/{}', icons, game);
game = fill('game.html', '/*__WORDS__*/[]', words, game);

// A random key encrypts the game. Each login then encrypts its own copy of that key.
const salt = crypto.getRandomValues(new Uint8Array(16)), iterations = 2000000;
async function lock(raw, bytes) { const { iv, data } = await seal(raw, bytes); return { iv: b64(iv), data: b64(data) }; }
async function derive({ username, password }) {
  const secret = new TextEncoder().encode(JSON.stringify([clean(username), password.normalize('NFKC')]));
  const base = await crypto.subtle.importKey('raw', secret, 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, 256);
}
const keys = [];
for (const u of users) keys.push(await lock(await derive(u), master));
const locked = { salt: b64(salt), iterations, keys, ...(await lock(master, new TextEncoder().encode(game))) };

const page = fill('login.html', '/*__LOCKED__*/null', locked);
writeFileSync(at('docs', 'index.html'), page);
writeFileSync(at('docs', '.nojekyll'), '');
const mb = page.length / 1048576;
console.log(`Built docs/index.html (${mb.toFixed(2)} MB)`);
if (mb > 15) console.warn('That is slow to open on a phone. Use smaller pictures or shorter audio.');
