// Everything that talks to Firebase or Google Drive.
import { initializeApp } from 'firebase/app';
import * as A from 'firebase/auth';
import * as F from 'firebase/firestore';
import { hasApp, ask } from './native.js';
import { firebaseConfig, PHOTO_API, TEST } from './config.js';
import { BOARD_W, BOARD_H, boardStatus, DEFAULT_SETTINGS, PLANS, newExpiry, ms, carTitle, amountDue, paidDays, creditOf } from './logic.js';

const app = initializeApp(TEST ? { apiKey: 'test', projectId: 'demo-ideal-prime', authDomain: 'localhost' } : firebaseConfig);
const auth = A.getAuth(app), db = F.getFirestore(app);
if (TEST) {
  A.connectAuthEmulator(auth, 'http://127.0.0.1:9199', { disableWarnings: true });
  F.connectFirestoreEmulator(db, '127.0.0.1', 8787);
}
const { doc, collection, query, where, orderBy, limit, serverTimestamp, Timestamp } = F;
const at = (...p) => doc(db, ...p);
const rows = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
const list = async (name, ...q) => rows(await F.getDocs(query(collection(db, name), ...q)));
const newest = (a, b) => ms(b.createdAt) - ms(a.createdAt);

export const S = { user: null, profile: null, admin: false, settings: DEFAULT_SETTINGS };

/* ---------- account ---------- */
let creating = false;
async function load(u) {
  S.user = u; S.profile = null; S.admin = false;
  try {
    if (u) {
      const [p, a] = await Promise.all([F.getDoc(at('users', u.uid)), u.emailVerified ? F.getDoc(at('admins', u.email)) : null]);
      S.profile = p.exists() ? p.data() : null; S.admin = !!a?.exists();
    }
    const s = await F.getDoc(at('settings', 'public'));
    const { packages, ...saved } = s.data() || {}; // 'packages' held the old weekly prices
    S.settings = { ...DEFAULT_SETTINGS, ...saved };
    if (S.admin && !saved.plans) await F.setDoc(at('settings', 'public'), S.settings);
  } catch (e) { console.error(e); }
}
/** Calls fn on first load and after every login or logout. */
export const onAccount = fn => A.onAuthStateChanged(auth, async u => { if (creating) return; await load(u); fn(); });
export const login = (email, pw) => A.signInWithEmailAndPassword(auth, email, pw);
// Google refuses its login page inside apps, so there the phone's own account picker is used.
const fromPhone = async () => A.GoogleAuthProvider.credential(await ask('google'));
export const loginGoogle = async () => (hasApp ? A.signInWithCredential(auth, await fromPhone()) : A.signInWithPopup(auth, new A.GoogleAuthProvider()));
export const resetPassword = email => A.sendPasswordResetEmail(auth, email);
export const logout = () => A.signOut(auth);
export async function register(email, pw, profile) {
  creating = true;
  try {
    const { user } = await A.createUserWithEmailAndPassword(auth, email, pw);
    await load(user); await saveProfile(profile);
    A.sendEmailVerification(user).catch(console.warn);
  } finally { creating = false; }
}
export async function saveProfile(p) {
  const u = auth.currentUser, now = Timestamp.now();
  const d = { name: p.name, phone: p.phone, whatsapp: p.whatsapp || '', town: p.town, sellerType: p.sellerType, email: u.email, createdAt: S.profile?.createdAt || now, updatedAt: now };
  await F.setDoc(at('users', u.uid), d); S.profile = d;
}

export const hasPassword = () => auth.currentUser.providerData.some(p => p.providerId === 'password');
/** Removes the person's adverts, photos, profile and login. Payment records stay, as the terms explain. */
export async function deleteAccount(password) {
  const u = auth.currentUser;
  // Proving who they are comes first: Firebase would otherwise refuse the last step, after the adverts were gone.
  if (hasPassword()) await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, password));
  else if (hasApp) await A.reauthenticateWithCredential(u, await fromPhone());
  else await A.reauthenticateWithPopup(u, new A.GoogleAuthProvider());
  for (const l of await myCars()) await deleteCar(l);
  await F.deleteDoc(at('users', u.uid)); await A.deleteUser(u);
}

/* ---------- adverts: buyers ---------- */
const KEY = 'cars-v1', FRESH = 5 * 60 * 1000;
export function forgetCars() { try { sessionStorage.removeItem(KEY); } catch { /* private mode */ } }
export async function liveCars() {
  try { const c = JSON.parse(sessionStorage.getItem(KEY)); if (c && Date.now() - c.at < FRESH) return c.cars; } catch { /* no cache */ }
  const cars = (await list('listings', where('status', '==', 'live'), orderBy('publishedAt', 'desc'), limit(400)))
    .map(({ createdAt, updatedAt, description, ...l }) => ({ ...l, publishedAt: ms(l.publishedAt), expiresAt: ms(l.expiresAt) }));
  try { sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), cars })); } catch { /* full or private mode */ }
  return cars;
}
/** null when it does not exist or this person may not see it. */
export async function getCar(id) {
  try { const s = await F.getDoc(at('listings', id)); return s.exists() ? { id, ...s.data() } : null; }
  catch (e) { if (e.code === 'permission-denied') return null; throw e; }
}
export const getThumb = async id => (await F.getDoc(at('thumbs', id))).data()?.data;

/* ---------- adverts: sellers ---------- */
export const myCars = async () => (await list('listings', where('ownerUid', '==', S.user.uid))).sort(newest);
export const myPayments = async () => (await list('payments', where('uid', '==', S.user.uid))).sort(newest);
export async function createDraft(car) {
  const r = doc(collection(db, 'listings')), t = Timestamp.now();
  await F.setDoc(r, { ...car, photos: [], ownerUid: S.user.uid, status: 'draft', creditDays: 0, publishedAt: null, expiresAt: null, rejectReason: '', createdAt: t, updatedAt: t });
  return r.id;
}
export async function saveCar(id, car, thumb) {
  const b = F.writeBatch(db);
  b.update(at('listings', id), { ...car, updatedAt: serverTimestamp() });
  if (thumb) b.set(at('thumbs', id), { data: thumb });
  await b.commit(); forgetCars();
}
export async function deleteCar(l) {
  await Promise.allSettled((l.photos || []).map(p => removePhoto(l.id, p)));
  await F.deleteDoc(at('thumbs', l.id)); await F.deleteDoc(at('listings', l.id)); forgetCars();
}
export async function submitPayment(l, { plan, method, payerRef, proofId }) {
  const r = doc(collection(db, 'payments')), b = F.writeBatch(db);
  b.set(r, { listingId: l.id, uid: S.user.uid, email: S.user.email, title: carTitle(l).slice(0, 120), plan, days: PLANS.find(x => x.id === plan).days, amount: amountDue(S.settings, plan), method, payerRef, proofId, status: 'submitted', reason: '', createdAt: serverTimestamp() });
  // A live or expired advert is already approved, so it keeps its status; paying only adds time.
  if (l.status !== 'live') b.update(at('listings', l.id), { status: 'pending', updatedAt: serverTimestamp() });
  await b.commit(); notify('payment', r.id);
}

/* ---------- admin ---------- */
export async function waiting() {
  const [payments, cars] = await Promise.all([list('payments', where('status', '==', 'submitted')), list('listings', where('status', '==', 'pending'))]);
  const have = new Set(cars.map(c => c.id));
  const more = await Promise.all([...new Set(payments.map(p => p.listingId))].filter(id => !have.has(id)).map(getCar));
  return { payments, cars: [...cars, ...more.filter(Boolean)] };
}
export const allCars = () => list('listings', orderBy('createdAt', 'desc'), limit(500));
export const allPayments = () => list('payments', orderBy('createdAt', 'desc'), limit(500));
/** One step, all or nothing: optionally confirm a payment, and optionally publish the advert. */
export async function decide(listingId, { paymentId, publish }) {
  await F.runTransaction(db, async t => {
    const lr = at('listings', listingId), pr = paymentId && at('payments', paymentId);
    const ls = await t.get(lr), ps = pr && await t.get(pr);
    if (!ls.exists()) throw new Error('The seller deleted this advert.');
    const l = ls.data(), u = { updatedAt: serverTimestamp() };
    let credit = creditOf(l);
    if (pr) {
      const p = ps.data();
      if (p.status !== 'submitted') throw new Error('This payment was already handled. Refresh the page.');
      credit += paidDays(p);
      t.update(pr, { status: 'confirmed', reviewedAt: serverTimestamp(), reviewedBy: S.user.email });
    }
    if (publish || l.status === 'live') {
      const end = newExpiry(l.expiresAt, credit);
      if (end <= Date.now() + 5000) throw new Error('This advert has no paid time. Confirm a payment first.');
      Object.assign(u, { status: 'live', expiresAt: Timestamp.fromMillis(end) });
      if (publish) u.rejectReason = ''; // extra time alone does not settle changes the admin asked for
      if (credit || !l.publishedAt) u.publishedAt = serverTimestamp();
      credit = 0;
    }
    u.creditDays = credit; if (l.creditWeeks) u.creditWeeks = 0;
    t.update(lr, u);
  });
  forgetCars();
  if (publish) notify('decision', listingId);
}
export async function rejectCar(id, reason) {
  await F.updateDoc(at('listings', id), { status: 'rejected', rejectReason: reason, updatedAt: serverTimestamp() });
  forgetCars(); notify('decision', id);
}
/** Asks the seller to fix something while the advert stays live. */
export async function askChanges(id, reason) {
  await F.updateDoc(at('listings', id), { rejectReason: reason, updatedAt: serverTimestamp() });
  forgetCars(); notify('changes', id);
}
export async function rejectPayment(p, reason) {
  const l = await getCar(p.listingId), b = F.writeBatch(db);
  b.update(at('payments', p.id), { status: 'rejected', reason, reviewedAt: serverTimestamp(), reviewedBy: S.user.email });
  const stop = l && l.status === 'pending' && !creditOf(l) && ms(l.expiresAt) <= Date.now();
  if (stop) b.update(at('listings', l.id), { status: 'rejected', rejectReason: 'Payment: ' + reason, updatedAt: serverTimestamp() });
  await b.commit();
  if (stop) notify('decision', l.id);
}
export const giveWeek = id => F.updateDoc(at('listings', id), { creditDays: F.increment(7), updatedAt: serverTimestamp() });
export async function saveSettings(s) { await F.setDoc(at('settings', 'public'), s); S.settings = s; }

/* ---------- billboard: adverts from other businesses ---------- */
const byAge = (a, b) => ms(a.createdAt) - ms(b.createdAt), WEEK = 7 * 24 * 3600 * 1000;
export const liveAds = async () => (await list('billboard', where('expiresAt', '>', Timestamp.now()))).filter(a => boardStatus(a) === 'live').sort(byAge);
export const allAds = async () => (await list('billboard')).sort(newest);
export async function getAd(id) { const s = await F.getDoc(at('billboard', id)); return s.exists() ? { id, ...s.data() } : null; }
/** Saves a new advert (old is null) or changes one. The picture goes to the same Drive folder as car photos. */
export async function saveAd(old, ad, picture, weeks) {
  const r = old ? at('billboard', old.id) : doc(collection(db, 'billboard')), image = picture ? await uploadFile('car', r.id, base64(picture)) : old.image;
  try {
    if (old) await F.updateDoc(r, { ...ad, image, updatedAt: serverTimestamp() });
    else await F.setDoc(r, { ...ad, image, on: true, expiresAt: Timestamp.fromMillis(Date.now() + weeks * WEEK), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  } catch (e) { if (picture) removePhoto(r.id, image).catch(console.warn); throw e; }
  if (old && picture) removePhoto(r.id, old.image).catch(console.warn);
}
export const changeAd = (id, v) => F.updateDoc(at('billboard', id), { ...v, updatedAt: serverTimestamp() });
export const addAdTime = (a, weeks) => changeAd(a.id, { expiresAt: Timestamp.fromMillis(newExpiry(a.expiresAt, weeks * 7)) });
export async function deleteAd(a) { await F.deleteDoc(at('billboard', a.id)); await removePhoto(a.id, a.image).catch(console.warn); }
export async function adPicture(a) {
  const r = await fetch(TEST ? `/photo/${a.image}` : `https://lh3.googleusercontent.com/d/${encodeURIComponent(a.image)}=w1600`);
  if (!r.ok) throw new Error('The picture did not load.');
  return r.blob();
}
/** Every advert gets the same shape. A picture of another shape is shown whole, never cut or stretched. */
export async function fitBoard(file) {
  let bmp; try { bmp = await createImageBitmap(file); } catch { throw new Error('This is not a picture this browser can open. Please use a JPG or PNG.'); }
  const { width: w, height: h } = bmp, k = Math.min(BOARD_W / w, BOARD_H / h), c = document.createElement('canvas'); c.width = BOARD_W; c.height = BOARD_H;
  const x = c.getContext('2d'), right = Math.abs(w / h - BOARD_W / BOARD_H) < .06; x.fillStyle = '#101012'; x.fillRect(0, 0, BOARD_W, BOARD_H); x.imageSmoothingQuality = 'high';
  if (right) x.drawImage(bmp, 0, 0, BOARD_W, BOARD_H); else x.drawImage(bmp, (BOARD_W - w * k) / 2, (BOARD_H - h * k) / 2, w * k, h * k);
  bmp.close();
  return { data: c.toDataURL('image/jpeg', .86), note: !right ? `This picture is ${w} × ${h}, so it has bars beside it. Ask for ${BOARD_W} × ${BOARD_H} to fill the billboard.` : w < BOARD_W / 2 ? `This picture is only ${w} × ${h}, so it may look blurred.` : 'The picture fits the billboard.' };
}

/* ---------- Google Drive ---------- */
async function drive(body) {
  const url = TEST ? '/photo-api' : PHOTO_API;
  if (!url) throw new Error('Photo storage is not connected yet. Please contact Ideal Prime Automotive.');
  // A plain string body avoids a CORS pre-flight, which Apps Script cannot answer.
  const r = await fetch(url, { method: 'POST', body: JSON.stringify({ ...body, idToken: await auth.currentUser.getIdToken() }) });
  const j = await r.json().catch(() => ({ error: 'Photo storage did not answer. Please try again.' }));
  if (j.error) throw new Error(j.error);
  return j;
}
export const uploadFile = async (kind, listingId, data) => (await drive({ action: 'upload', kind, listingId, data })).fileId;
export const removePhoto = (listingId, fileId) => drive({ action: 'delete', listingId, fileId });
export const getProof = fileId => drive({ action: 'proof', fileId });
/** Email alerts are a convenience: a failed email must never undo what was saved. */
export const notify = (kind, id) => { drive({ action: 'notify', kind, id }).catch(e => console.warn('No email sent:', e.message)); };

let logo;
/** Draws the company logo, small and only just visible, into the bottom right corner of the picture itself, so every copy of it carries the logo. */
async function stamp(x, w, h) {
  logo ||= new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { logo = null; no(new Error('The logo for your photos did not load. Check your connection and add the photo again.')); }; i.src = 'icons/mark-white.png'; });
  const m = await logo, lw = Math.min(w * .272, h * .272 * m.width / m.height), lh = lw * m.height / m.width, gap = Math.min(w, h) * .03;
  x.save(); x.globalAlpha = .09; x.imageSmoothingQuality = 'high';
  x.shadowColor = 'rgba(0, 0, 0, .75)'; x.shadowBlur = lw * .012; // gives the white logo a faint edge on a white car
  x.drawImage(m, w - lw - gap, h - lh - gap, lw, lh); x.restore();
}
/** Resizes a photo in the browser so uploads stay small on mobile data. Returns a JPEG data URL. */
export async function shrink(file, max, quality, withLogo = false) {
  let bmp;
  try { bmp = await createImageBitmap(file); }
  catch { throw new Error(`“${file.name || 'This file'}” is not a photo this browser can open. Please use a JPG or PNG.`); }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  if (withLogo) await stamp(x, c.width, c.height);
  return c.toDataURL('image/jpeg', quality);
}
export const base64 = dataUrl => dataUrl.split(',')[1];
export const readFile = f => new Promise((ok, no) => {
  const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('Could not read this file.')); r.readAsDataURL(f);
});
