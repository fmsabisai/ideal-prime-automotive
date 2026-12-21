import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../docs/js/logic.js';
const now = Date.UTC(2026, 11, 21), day = 86400000;
const car = o => ({ status: 'live', expiresAt: now + day, publishedAt: now - day, make: 'Toyota', model: 'Hilux', year: 2018, price: 250000, mileage: 90000, town: 'Lüderitz', fuel: 'Diesel', gearbox: 'Manual', body: 'SUV', package: 'standard', ...o });

test('price is N$150 a week and limits are 6 and 12 photos', () => {
  assert.equal(L.amountDue(L.DEFAULT_SETTINGS, 'standard', 1), 150);
  assert.equal(L.amountDue(L.DEFAULT_SETTINGS, 'standard', 4), 600);
  assert.deepEqual(L.PHOTO_LIMIT, { standard: 6, premium: 12 });
  for (const w of [0, -1, 1.5, 13]) assert.throws(() => L.amountDue(L.DEFAULT_SETTINGS, 'standard', w));
});
test('adverts expire exactly when paid time ends', () => {
  assert.equal(L.statusOf(car({ expiresAt: now + 1 }), now), 'live');
  assert.equal(L.statusOf(car({ expiresAt: now }), now), 'expired');
  assert.equal(L.statusOf(car({ status: 'pending', expiresAt: null }), now), 'pending');
});
test('renewal adds to running time, but starts from now if expired', () => {
  assert.equal(L.newExpiry(now + 2 * day, 1, now), now + 9 * day);
  assert.equal(L.newExpiry(now - 30 * day, 1, now), now + 7 * day);
  assert.equal(L.newExpiry(null, 2, now), now + 14 * day);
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
test('premium leads by default but not when sorting by price', () => {
  const a = car({ price: 100000, publishedAt: now }), b = car({ price: 200000, package: 'premium', publishedAt: now - 5 * day });
  assert.equal(L.applyFilters([a, b], {}, now)[0], b);
  assert.equal(L.applyFilters([a, b], { sort: 'priceLow' }, now)[0], a);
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
