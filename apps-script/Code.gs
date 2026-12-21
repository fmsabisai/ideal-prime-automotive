/**
 * Ideal Prime Automotive: photo and email gateway (Google Apps Script web app).
 * Deploy: Execute as = Me, Who has access = Anyone. Run setup() once first.
 *
 * Car photos go to "Ideal Prime Automotive / Car photos" and can be viewed by link, because buyers must see them.
 * Proofs of payment go to "Ideal Prime Automotive / Proofs of payment" and stay private: only this script
 * hands them out, and only to the admin or the seller who paid.
 * Every request carries the caller's Firebase ID token, and Firestore is read *as that user*, so the
 * same security rules apply here.
 */
const PROJECT = 'ideal-prime-automotive';
const API_KEY = 'AIzaSyBhnClISNJk1F_h-EZaBe8iMQcDPlA4Prk';
const APP_URL = 'https://ideal-prime-automotive.web.app/';
const FS = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/';
const MAX_BYTES = 4 * 1024 * 1024;

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents), user = verify_(req.idToken);
    switch (req.action) {
      case 'upload': return out_(upload_(user, req));
      case 'delete': return out_(remove_(user, req));
      case 'proof':  return out_(proof_(user, req));
      case 'notify': return out_(notify_(user, req));
      default:       return out_({ error: 'Unknown action' });
    }
  } catch (err) { return out_({ error: String(err && err.message || err) }); }
}
function doGet() { return out_({ ok: true, service: 'ideal-prime-photos' }); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Run once from the editor: grants permission and creates the folders. Set ADMIN_EMAIL in Project settings > Script properties. */
function setup() {
  console.log('Car photos: ' + folder_('Car photos').getUrl());
  console.log('Proofs of payment: ' + folder_('Proofs of payment').getUrl());
  console.log('Admin email for alerts: ' + (props_().getProperty('ADMIN_EMAIL') || 'NOT SET'));
}
function props_() { return PropertiesService.getScriptProperties(); }
function folder_(name) {
  const saved = props_().getProperty('folder:' + name);
  if (saved) return DriveApp.getFolderById(saved);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const again = props_().getProperty('folder:' + name);
    if (again) return DriveApp.getFolderById(again);
    let root = props_().getProperty('folder:root');
    root = root ? DriveApp.getFolderById(root) : DriveApp.createFolder('Ideal Prime Automotive');
    props_().setProperty('folder:root', root.getId());
    const f = root.createFolder(name);
    props_().setProperty('folder:' + name, f.getId());
    return f;
  } finally { lock.releaseLock(); }
}

/* ---------- who is calling ---------- */
function verify_(idToken) {
  if (!idToken) throw new Error('Please sign in first.');
  const r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + API_KEY, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: idToken }), muteHttpExceptions: true });
  const j = JSON.parse(r.getContentText()), u = j.users && j.users[0];
  if (!u || !u.email) throw new Error('Your sign-in has expired. Please sign in again.');
  return { uid: u.localId, email: u.email.toLowerCase(), verified: !!u.emailVerified, token: idToken };
}
function read_(user, path) {
  const r = UrlFetchApp.fetch(FS + path, { headers: { Authorization: 'Bearer ' + user.token }, muteHttpExceptions: true });
  return r.getResponseCode() === 200 ? (JSON.parse(r.getContentText()).fields || {}) : null;
}
function isAdmin_(user) { return user.verified && !!read_(user, 'admins/' + encodeURIComponent(user.email)); }
function val_(f, k) {
  const v = f && f[k];
  return !v ? '' : v.stringValue !== undefined ? v.stringValue : v.integerValue !== undefined ? String(v.integerValue) : v.timestampValue || '';
}
function id_(v) { v = String(v || ''); if (!/^[\w-]{1,100}$/.test(v)) throw new Error('Bad id'); return v; }
function limit_(key, max) {
  const c = CacheService.getScriptCache(), n = Number(c.get(key) || 0);
  if (n >= max) throw new Error('Too many requests. Please try again in an hour.');
  c.put(key, String(n + 1), 3600);
}
function ownsCar_(user, listingId) {
  const l = read_(user, 'listings/' + listingId);
  if (!l || val_(l, 'ownerUid') !== user.uid) throw new Error('This advert belongs to another account.');
  return l;
}

/* ---------- files ---------- */
function upload_(user, req) {
  const car = id_(req.listingId), proof = req.kind === 'proof';
  limit_('up:' + user.uid, 90);
  if (proof || !isAdmin_(user)) ownsCar_(user, car); // the admin may replace a car photo, never a proof
  if (String(req.data || '').length > MAX_BYTES * 1.4) throw new Error('This file is too large.');
  const bytes = Utilities.base64Decode(String(req.data || ''));
  const at = function (i) { return bytes[i] & 255; };
  const jpg = at(0) === 0xFF && at(1) === 0xD8 && at(2) === 0xFF;
  const pdf = at(0) === 0x25 && at(1) === 0x50 && at(2) === 0x44 && at(3) === 0x46;
  if (!jpg && !(proof && pdf)) throw new Error(proof ? 'Please upload a photo, screenshot or PDF.' : 'Please upload a photo.');
  if (bytes.length > MAX_BYTES) throw new Error('This file is too large.');
  const name = (proof ? 'proof-' + user.uid + '-' + car : 'car-' + car) + '-' + Date.now() + (pdf ? '.pdf' : '.jpg');
  const file = folder_(proof ? 'Proofs of payment' : 'Car photos')
    .createFile(Utilities.newBlob(bytes, pdf ? 'application/pdf' : 'image/jpeg', name));
  if (!proof) file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { ok: true, fileId: file.getId() };
}
function inFolder_(fileId, folderName) {
  const file = DriveApp.getFileById(id_(fileId)), want = folder_(folderName).getId(), it = file.getParents();
  while (it.hasNext()) if (it.next().getId() === want) return file;
  throw new Error('File not found.');
}
function remove_(user, req) {
  const car = id_(req.listingId), file = inFolder_(req.fileId, 'Car photos');
  if (file.getName().indexOf('car-' + car + '-') !== 0) throw new Error('File not found.');
  if (!isAdmin_(user)) ownsCar_(user, car);
  file.setTrashed(true);
  return { ok: true };
}
function proof_(user, req) {
  const file = inFolder_(req.fileId, 'Proofs of payment');
  if (file.getName().indexOf('proof-' + user.uid + '-') !== 0 && !isAdmin_(user)) throw new Error('Not allowed.');
  return { ok: true, mime: file.getMimeType(), data: Utilities.base64Encode(file.getBlob().getBytes()) };
}

/* ---------- email alerts: the text is built here from saved records, never taken from the caller ---------- */
function notify_(user, req) {
  limit_('mail:' + user.uid, 30);
  if (req.kind === 'payment') {
    const p = read_(user, 'payments/' + id_(req.id));
    if (!p || val_(p, 'uid') !== user.uid || val_(p, 'status') !== 'submitted') throw new Error('Not allowed.');
    return mail_(adminEmail_(), 'New payment to check: N$' + val_(p, 'amount'),
      val_(p, 'title') + '\n' + val_(p, 'days') + ' days, N$' + val_(p, 'amount') +
      ' by ' + val_(p, 'method') + '\nFrom: ' + user.email + '\n\nReview it here: ' + APP_URL + '#/admin');
  }
  if (req.kind === 'review') {
    const l = ownsCar_(user, id_(req.id));
    if (val_(l, 'status') !== 'pending') throw new Error('Not allowed.');
    return mail_(adminEmail_(), 'Advert to review: ' + title_(l),
      title_(l) + ' was changed or resubmitted.\n\nReview it here: ' + APP_URL + '#/admin');
  }
  if (req.kind === 'decision' || req.kind === 'changes') {
    if (!isAdmin_(user)) throw new Error('Not allowed.');
    const l = read_(user, 'listings/' + id_(req.id)), s = l && read_(user, 'users/' + val_(l, 'ownerUid'));
    if (!s) return { ok: true, sent: false };
    if (req.kind === 'changes') {
      if (!val_(l, 'rejectReason')) throw new Error('Not allowed.');
      return mail_(val_(s, 'email'), 'Please change your advert: ' + title_(l),
        'Hello ' + val_(s, 'name') + ',\n\nYour ' + title_(l) + ' is still on the site, but please change this:\n' + val_(l, 'rejectReason') +
        '\n\nEdit it here: ' + APP_URL + '#/my-cars\n\nIdeal Prime Automotive');
    }
    const live = val_(l, 'status') === 'live';
    return mail_(val_(s, 'email'), (live ? 'Your car is live: ' : 'Your advert needs attention: ') + title_(l),
      'Hello ' + val_(s, 'name') + ',\n\n' + (live
        ? 'Your ' + title_(l) + ' is now live until ' + Utilities.formatDate(new Date(val_(l, 'expiresAt')), 'Africa/Windhoek', 'd MMMM yyyy') +
          '.\n\nSee it: ' + APP_URL + '#/car/' + req.id
        : 'Your ' + title_(l) + ' was not published.\nReason: ' + val_(l, 'rejectReason') + '\n\nFix it here: ' + APP_URL + '#/my-cars') +
      '\n\nIdeal Prime Automotive');
  }
  throw new Error('Unknown message');
}
function adminEmail_() { return props_().getProperty('ADMIN_EMAIL') || ''; }
function title_(l) { return [val_(l, 'year'), val_(l, 'make'), val_(l, 'model')].join(' ').replace(/[\r\n]+/g, ' ').slice(0, 120); }
function mail_(to, subject, body) {
  if (!to) return { ok: true, sent: false };
  MailApp.sendEmail({ to: to, subject: subject.replace(/[\r\n]+/g, ' ').slice(0, 200), body: body, name: 'Ideal Prime Automotive' });
  return { ok: true, sent: true };
}
