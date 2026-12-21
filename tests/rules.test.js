import test, { before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails as no, assertSucceeds as yes } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, updateDoc, deleteDoc, getDocs, collection, query, where, writeBatch, serverTimestamp, Timestamp } from 'firebase/firestore';
let env, A, B, admin, fake, anon;
const DAY = 86400000, at = ms => Timestamp.fromMillis(Date.now() + ms), t0 = Timestamp.fromMillis(1.7e12);
const car = o => ({ ownerUid: 'a', sellerName: 'Anna', sellerType: 'Private seller', phone: '0811', whatsapp: '', make: 'Toyota', model: 'Hilux', year: 2018, price: 200000, negotiable: true, mileage: 90000, gearbox: 'Manual', fuel: 'Diesel', body: 'SUV', colour: 'White', town: 'Oshakati', description: 'x', photos: ['p1'], package: 'standard', status: 'draft', creditWeeks: 0, publishedAt: null, expiresAt: null, rejectReason: '', createdAt: t0, updatedAt: t0, ...o });
const pay = o => ({ listingId: 'draft', uid: 'a', email: 'a@x.na', title: 'Hilux', package: 'standard', weeks: 2, amount: 300, method: 'FNB eWallet', payerRef: '', proofId: 'f1', status: 'submitted', reason: '', createdAt: serverTimestamp(), ...o });
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-ideal-prime', firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8787 } });
  const as = (uid, email, v) => env.authenticatedContext(uid, { email, email_verified: v }).firestore();
  A = as('a', 'a@x.na', false); B = as('b', 'b@x.na', true); admin = as('p', 'boss@x.na', true); fake = as('q', 'boss@x.na', false); anon = env.unauthenticatedContext().firestore();
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async c => {
    const d = c.firestore(), s = (p, v) => setDoc(doc(d, p), v);
    await Promise.all([s('admins/boss@x.na', { name: 'Boss' }), s('settings/public', { packages: { standard: { price: 150 }, premium: { price: 250 } } }),
      s('listings/draft', car()), s('listings/pending', car({ status: 'pending' })), s('listings/paid', car({ status: 'rejected', creditWeeks: 2 })),
      s('listings/live', car({ status: 'live', expiresAt: at(DAY), publishedAt: t0 })), s('listings/old', car({ status: 'live', expiresAt: at(-DAY), publishedAt: t0 })),
      s('payments/p1', pay({ createdAt: t0 })), s('payments/done', pay({ createdAt: t0, status: 'confirmed' }))]);
  });
});
const L = (d, id) => doc(d, 'listings', id);

test('buyers see live adverts only', async () => {
  await yes(getDoc(L(anon, 'live'))); await no(getDoc(L(anon, 'draft'))); await no(getDoc(L(anon, 'pending')));
  await yes(getDocs(query(collection(anon, 'listings'), where('status', '==', 'live')))); await no(getDocs(collection(anon, 'listings')));
  await no(getDoc(L(B, 'pending'))); await yes(getDoc(L(A, 'pending')));
  await yes(getDocs(query(collection(A, 'listings'), where('ownerUid', '==', 'a'))));
});
test('sellers create drafts, never live or credited adverts', async () => {
  await yes(setDoc(L(A, 'n1'), car())); await no(setDoc(L(anon, 'n2'), car())); await no(setDoc(L(B, 'n3'), car()));
  for (const o of [{ status: 'live' }, { status: 'pending' }, { creditWeeks: 1 }, { expiresAt: at(DAY) }, { hacked: 1 }, { price: '5' }]) await no(setDoc(L(A, 'n4'), car(o)));
});
test('sellers cannot approve themselves or add time', async () => {
  for (const id of ['draft', 'pending', 'paid', 'live', 'old']) for (const o of [{ creditWeeks: 9 }, { expiresAt: at(99 * DAY) }, { publishedAt: at(0) }, { ownerUid: 'b' }]) await no(updateDoc(L(A, id), o));
  for (const id of ['draft', 'pending', 'paid']) { await no(updateDoc(L(A, id), { status: 'live' })); await no(updateDoc(L(A, id), { status: 'live', expiresAt: at(DAY) })); }
  await yes(updateDoc(L(A, 'draft'), { status: 'pending' })); await no(updateDoc(L(B, 'draft'), { status: 'pending' }));
});
test('live adverts: price and sold only, other edits go back to review', async () => {
  await yes(updateDoc(L(A, 'live'), { price: 190000, updatedAt: serverTimestamp() }));
  await no(updateDoc(L(A, 'live'), { photos: ['swap'] })); await no(updateDoc(L(A, 'live'), { description: 'new' })); await no(updateDoc(L(A, 'live'), { phone: '1' }));
  await no(updateDoc(L(A, 'live'), { price: 1, description: 'new' }));
  await yes(updateDoc(L(A, 'live'), { status: 'pending', description: 'new' }));
});
test('mark sold, and sold cannot return without review', async () => {
  await yes(updateDoc(L(A, 'live'), { status: 'sold' })); await no(updateDoc(L(A, 'live'), { status: 'live' })); await yes(updateDoc(L(A, 'live'), { status: 'pending' }));
});
test('photo limits and package lock', async () => {
  const p = n => Array.from({ length: n }, (_, i) => 'p' + i);
  await yes(updateDoc(L(A, 'draft'), { photos: p(6) })); await no(updateDoc(L(A, 'draft'), { photos: p(7) }));
  await yes(updateDoc(L(A, 'draft'), { package: 'premium', photos: p(12) })); await no(updateDoc(L(A, 'draft'), { photos: p(13) }));
  await no(updateDoc(L(A, 'paid'), { package: 'premium' })); await no(updateDoc(L(A, 'live'), { status: 'pending', package: 'premium' }));
  await no(updateDoc(L(A, 'draft'), { status: 'pending', photos: [] }));
});
test('payments: exact amount, own car, own name', async () => {
  let i = 0; const mk = (d, o) => setDoc(doc(d, 'payments', 'x' + i++), pay(o));
  await yes(mk(A, {})); await yes(mk(A, { package: 'premium', weeks: 1, amount: 250 }));
  for (const o of [{ amount: 1 }, { weeks: 0, amount: 0 }, { weeks: 13, amount: 1950 }, { weeks: 1.5, amount: 225 }, { package: 'free' }, { status: 'confirmed' }, { proofId: '' }, { uid: 'b' }, { email: 'z@x.na' }, { listingId: 'none' }]) await no(mk(A, o));
  await no(mk(B, { uid: 'b', email: 'b@x.na' })); await no(mk(anon, {}));
});
test('payments are private, decided once, by the admin', async () => {
  const P = (d, id = 'p1') => doc(d, 'payments', id);
  await yes(getDoc(P(A))); await no(getDoc(P(B))); await no(getDoc(P(anon))); await yes(getDoc(P(admin))); await no(getDoc(P(fake)));
  for (const d of [A, B, fake]) await no(updateDoc(P(d), { status: 'confirmed' }));
  await no(updateDoc(P(admin), { status: 'confirmed', amount: 1 })); await yes(updateDoc(P(admin), { status: 'confirmed', reviewedBy: 'boss' }));
  await no(updateDoc(P(admin), { status: 'rejected' })); await no(updateDoc(P(admin, 'done'), { status: 'confirmed' })); await no(deleteDoc(P(admin)));
});
test('admin approves only with paid time; unverified email is not admin', async () => {
  await no(updateDoc(L(admin, 'pending'), { status: 'live' })); await no(updateDoc(L(admin, 'pending'), { status: 'live', expiresAt: at(-1000) }));
  await no(updateDoc(L(fake, 'pending'), { status: 'live', expiresAt: at(DAY) }));
  await no(updateDoc(L(admin, 'pending'), { price: 1 }));
  await yes(updateDoc(L(admin, 'pending'), { status: 'live', expiresAt: at(7 * DAY), publishedAt: serverTimestamp() }));
  await yes(updateDoc(L(admin, 'live'), { status: 'rejected', rejectReason: 'Fake photos' }));
});
test('cover picture cannot change while live', async () => {
  const T = (d, id) => doc(d, 'thumbs', id), v = { data: 'data:image/jpeg;base64,AAAA' };
  await yes(setDoc(T(A, 'draft'), v)); await no(setDoc(T(A, 'live'), v)); await no(setDoc(T(B, 'draft'), v)); await no(setDoc(T(A, 'draft'), { data: 'javascript:1' }));
  const b = writeBatch(A); b.update(L(A, 'live'), { status: 'pending' }); b.set(T(A, 'live'), v); await yes(b.commit()); await yes(getDoc(T(anon, 'draft')));
});
test('settings, admins and profiles', async () => {
  const S = d => doc(d, 'settings/public'), v = { packages: { standard: { price: 160 }, premium: { price: 260 } } };
  await yes(getDoc(S(anon))); await no(setDoc(S(A), v)); await yes(setDoc(S(admin), v)); await no(setDoc(S(admin), { packages: { standard: { price: 0 }, premium: { price: 1 } } }));
  await no(setDoc(doc(A, 'admins/a@x.na'), {})); await no(setDoc(doc(admin, 'admins/c@x.na'), {})); await no(getDoc(doc(A, 'admins/boss@x.na')));
  const u = { name: 'Anna', phone: '081', whatsapp: '', town: 'Oshakati', sellerType: 'Dealer', email: 'a@x.na', createdAt: t0 };
  await yes(setDoc(doc(A, 'users/a'), u)); await no(setDoc(doc(B, 'users/a'), u)); await no(getDoc(doc(B, 'users/a'))); await yes(getDoc(doc(admin, 'users/a')));
  await no(deleteDoc(doc(B, 'users/a'))); await yes(deleteDoc(doc(A, 'users/a')));
});
