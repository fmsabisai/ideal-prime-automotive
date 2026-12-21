// Serves docs/ on http://localhost:5055 and runs the real apps-script/Code.gs with stand-ins for Google services.
// Firestore checks go to the local emulator with the caller's token, so the real security rules apply.
import http from 'node:http';
import vm from 'node:vm';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, normalize, extname } from 'node:path';
import { spawnSync } from 'node:child_process';

export const files = new Map(), mails = [];
const props = new Map([['ADMIN_EMAIL', 'boss@example.com']]), cache = new Map(), folders = new Map();
let n = 0;
const folder = name => {
  const id = 'folder' + ++n, f = {
    getId: () => id, getUrl: () => 'drive/' + id, createFolder: folder,
    createFile: blob => {
      const fid = 'file' + ++n, x = { ...blob, parent: id, shared: false, trashed: false };
      files.set(fid, x); return wrap(fid, x);
    },
  };
  folders.set(id, f); return f;
};
const wrap = (id, x) => ({ getId: () => id, getName: () => x.name, getMimeType: () => x.mime, getBlob: () => ({ getBytes: () => x.bytes }), setSharing: () => { x.shared = true; }, setTrashed: v => { x.trashed = v; },
  getParents: () => { let k = 0; return { hasNext: () => k < 1, next: () => { k++; return { getId: () => x.parent }; } }; } });
const reply = (code, text) => ({ getResponseCode: () => code, getContentText: () => text });
const box = {
  console, JSON, Date,
  ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ setMimeType: () => t }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.get(k) ?? null, setProperty: (k, v) => props.set(k, v) }) },
  CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v) }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  DriveApp: { Access: {}, Permission: {}, createFolder: folder, getFolderById: id => folders.get(id), getFileById: id => { if (!files.has(id)) throw new Error('No such file'); return wrap(id, files.get(id)); } },
  Utilities: {
    base64Decode: s => new Int8Array(Buffer.from(s, 'base64')), base64Encode: b => Buffer.from(b).toString('base64'),
    newBlob: (bytes, mime, name) => ({ bytes, mime, name }), formatDate: d => d.toISOString().slice(0, 10),
  },
  MailApp: { sendEmail: m => mails.push(m) },
  UrlFetchApp: { fetch: (url, o = {}) => {
    if (url.includes('accounts:lookup')) {
      try {
        const t = JSON.parse(Buffer.from(JSON.parse(o.payload).idToken.split('.')[1], 'base64url'));
        return reply(200, JSON.stringify({ users: [{ localId: t.user_id, email: t.email, emailVerified: t.email_verified }] }));
      } catch { return reply(400, '{}'); }
    }
    const u = url.replace('https://firestore.googleapis.com', 'http://127.0.0.1:8787').replace('/projects/ideal-prime-automotive/', '/projects/demo-ideal-prime/');
    const r = spawnSync('curl', ['-s', '-m', '10', '-w', '\n%{http_code}', '-H', 'Authorization: ' + o.headers.Authorization, u], { encoding: 'utf8' }).stdout, i = r.lastIndexOf('\n');
    return reply(+r.slice(i + 1), r.slice(0, i));
  } },
};
vm.createContext(box);
vm.runInContext(readFileSync('apps-script/Code.gs', 'utf8'), box);

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
export const server = http.createServer((q, r) => {
  const path = decodeURIComponent(q.url.split('?')[0]);
  if (path === '/photo-api') {
    let b = ''; q.on('data', d => { b += d; });
    q.on('end', () => { r.setHeader('Content-Type', 'application/json'); r.end(box.doPost({ postData: { contents: b } })); });
    return;
  }
  if (path.startsWith('/photo/')) {
    const f = files.get(path.slice(7));
    if (!f || !f.shared || f.trashed) { r.writeHead(404); return r.end(); } // proofs are never reachable here
    r.setHeader('Content-Type', f.mime); return r.end(Buffer.from(f.bytes));
  }
  let p = join('docs', normalize(path)); if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
  if (!existsSync(p)) { r.writeHead(404); return r.end('Not found'); }
  r.setHeader('Content-Type', TYPES[extname(p)] || 'application/octet-stream'); r.setHeader('Cache-Control', 'no-store'); r.end(readFileSync(p));
});

/** Example admin (boss@example.com / secret123) in the emulators. */
export async function seed() {
  const own = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, A = 'http://127.0.0.1:9199/identitytoolkit.googleapis.com/v1/';
  const post = async (u, b, h = own) => { const x = await fetch(u, { method: 'POST', headers: h, body: JSON.stringify(b) }); if (!x.ok) throw new Error(u + ' ' + await x.text()); return x.json(); };
  const u = await post(A + 'accounts:signUp?key=test', { email: 'boss@example.com', password: 'secret123', returnSecureToken: true }, { 'Content-Type': 'application/json' });
  await post(A + 'projects/demo-ideal-prime/accounts:update', { localId: u.localId, emailVerified: true });
  await post('http://127.0.0.1:8787/v1/projects/demo-ideal-prime/databases/(default)/documents/admins?documentId=boss@example.com', { fields: { name: { stringValue: 'Boss' } } });
}
if (process.argv[1]?.endsWith('dev-server.js')) {
  await seed().catch(e => console.warn('Seed:', e.message));
  server.listen(5055, () => console.log('Open http://localhost:5055  (admin: boss@example.com / secret123)'));
}
