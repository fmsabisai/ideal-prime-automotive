import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../docs/js/logic.js';
const now = Date.UTC(2026, 11, 21), day = 86400000;
const car = o => ({ status: 'live', expiresAt: now + day, publishedAt: now - day, make: 'Toyota', model: 'Hilux', year: 2018, price: 250000, mileage: 90000, town: 'Lüderitz', fuel: 'Diesel', gearbox: 'Manual', body: 'SUV', ...o });

test('N$100 for 7 days, N$175 for 14, N$300 for 30, and 5 photos', () => {
  assert.deepEqual(L.PLANS.map(p => [p.days, L.amountDue(L.DEFAULT_SETTINGS, p.id)]), [[7, 100], [14, 175], [30, 300]]); assert.equal(L.MAX_PHOTOS, 5);
  for (const p of ['', 'premium', 'constructor', undefined]) assert.throws(() => L.amountDue(L.DEFAULT_SETTINGS, p));
});
test('time sold by the week still counts', () => {
  assert.equal(L.paidDays({ weeks: 2 }), 14); assert.equal(L.paidDays({ days: 30 }), 30); assert.equal(L.creditOf({ creditWeeks: 1 }), 7); assert.equal(L.creditOf({ creditDays: 14, creditWeeks: 0 }), 14); assert.equal(L.creditOf({}), 0);
});
test('adverts expire exactly when paid time ends', () => {
  assert.equal(L.statusOf(car({ expiresAt: now + 1 }), now), 'live');
  assert.equal(L.statusOf(car({ expiresAt: now }), now), 'expired');
  assert.equal(L.statusOf(car({ status: 'pending', expiresAt: null }), now), 'pending');
});
test('renewal adds to running time, but starts from now if expired', () => {
  assert.equal(L.newExpiry(now + 2 * day, 7, now), now + 9 * day);
  assert.equal(L.newExpiry(now - 30 * day, 7, now), now + 7 * day);
  assert.equal(L.newExpiry(null, 30, now), now + 30 * day);
});
test('Namibian phone formats', () => {
  for (const p of ['0810387732', '081 038 7732', '+264 81 038 7732', '+264 (0)81 038 7732', '00264810387732', '264810387732', '810387732']) assert.equal(L.intlPhone(p), '264810387732', p);
  assert.equal(L.intlPhone('+27 82 123 4567'), '27821234567');
  for (const p of ['', 'abc', '12345']) assert.equal(L.intlPhone(p), '');
});
test('filters', () => {
  const list = [car(), car({ make: 'VW', model: 'Polo', price: 90000, year: 2012, town: 'Oshakati' }), car({ expiresAt: now - 1 }), car({ status: 'pending' })];
  const n = f => L.applyFilters(list, f, now).length;
  assert.equal(n({}), 2); assert.equal(n({ make: 'Toyota' }), 1); assert.equal(n({ maxPrice: '100000' }), 1);
  assert.equal(n({ minYear: '2013' }), 1); assert.equal(n({ q: 'hilux luderitz' }), 1); assert.equal(n({ q: 'polo windhoek' }), 0);
  assert.equal(n({ maxPrice: '' }), 2); assert.equal(n({ minPrice: 'abc' }), 2);
});
test('newest first unless the buyer sorts', () => {
  const a = car({ price: 100000, publishedAt: now }), b = car({ price: 90000, package: 'premium', publishedAt: now - 5 * day });
  assert.equal(L.applyFilters([b, a], {}, now)[0], a); assert.equal(L.applyFilters([a, b], { sort: 'priceLow' }, now)[0], b);
});
test('amounts typed by people', () => {
  for (const s of ['185000', '185 000', '185,000', 'N$185 000,00', '185,000.00']) assert.equal(L.parseAmount(s), 185000, s);
  assert.ok(Number.isNaN(L.parseAmount('call me'))); assert.ok(Number.isNaN(L.parseAmount('')));
});
test('car check', () => {
  assert.deepEqual(L.checkCar(car({ phone: '0810387732' })), {});
  assert.deepEqual(Object.keys(L.checkCar({})).sort(), ['body', 'fuel', 'gearbox', 'make', 'mileage', 'model', 'phone', 'price', 'town', 'year']);
  assert.ok(L.checkCar(car({ phone: '0810387732', year: 3018 })).year);
});
test('billboard: turns, status and checks', () => {
  assert.equal(L.TURN_MS, 60000); assert.equal(L.DEFAULT_SETTINGS.boardPrice, 50);
  assert.deepEqual([0, 59999, 60000, 120000, 180000].map(t => L.turnAt(3, t)), [0, 0, 1, 2, 0]); assert.equal(L.turnAt(0, now), 0);
  assert.deepEqual([{ on: true, expiresAt: now + 1 }, { on: false, expiresAt: now + 1 }, { on: true, expiresAt: now }].map(a => L.boardStatus(a, now)), ['live', 'paused', 'ended']);
  const ad = { business: 'Kapana', headline: 'Fresh', whatsapp: '081 234 5678', phone: '', sms: '', email: '', instagram: '' };
  assert.deepEqual(L.checkAd(ad), {}); assert.ok(L.checkAd({ ...ad, whatsapp: '' }).contact); assert.ok(L.checkAd({ ...ad, email: 'a b' }).email); assert.ok(L.checkAd({ ...ad, instagram: 'a/b' }).instagram); assert.ok(L.checkAd({ ...ad, sms: '12' }).sms);
  assert.deepEqual(Object.keys(L.checkAd({})).sort(), ['business', 'contact', 'headline']);
});
