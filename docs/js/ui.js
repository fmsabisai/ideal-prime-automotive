// Safe HTML templates and small shared pieces.
import { money, group, carTitle } from './logic.js';
import { TEST } from './config.js';

class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const part = v => v == null || v === false ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(part).join('') : esc(v);
/** Tagged template: everything interpolated is escaped unless it is itself `html`. */
export const html = (s, ...v) => new Safe(s.reduce((a, x, i) => a + x + (i < v.length ? part(v[i]) : ''), ''));
export const $ = (q, el = document) => el.querySelector(q);
export const $$ = (q, el = document) => [...el.querySelectorAll(q)];
export const put = (el, h) => { el.innerHTML = part(h); };

let timer;
export function toast(msg, bad = false) {
  const t = $('#toast'); t.textContent = msg; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(timer); timer = setTimeout(() => { t.className = ''; }, bad ? 7000 : 4000);
}
/** Runs a click or submit action once at a time and shows any error in plain words. */
export async function busy(btn, label, fn) {
  if (btn.disabled) return;
  const old = btn.innerHTML; btn.disabled = true; btn.textContent = label;
  try { return await fn(t => { btn.textContent = t; }); }
  catch (e) { console.error(e); toast(say(e), true); }
  finally { btn.disabled = false; btn.innerHTML = old; }
}
const WRONG = 'The email or password is not correct.', OFFLINE = 'No internet connection. Please try again.';
export const say = e => ({
  'auth/invalid-credential': WRONG, 'auth/wrong-password': WRONG, 'auth/user-not-found': WRONG,
  'auth/email-already-in-use': 'This email already has an account. Log in instead.',
  'auth/weak-password': 'Use a password with at least 6 characters.',
  'auth/invalid-email': 'This email address does not look right.',
  'auth/too-many-requests': 'Too many tries. Please wait a few minutes.',
  'auth/popup-closed-by-user': 'Google login was closed before it finished.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups and try again.',
  'auth/network-request-failed': OFFLINE, unavailable: OFFLINE,
  'permission-denied': 'That was not allowed. Refresh the page and try again.',
})[e?.code] || e?.message || 'Something went wrong. Please try again.';

const photoUrl = (id, w, step = 0) => TEST ? `/photo/${id}`
  : step === 0 ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${w}`
    : `https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=w${w}`;
export const photo = (l, i, w, alt) => l.photos?.[i]
  ? html`<img src="${photoUrl(l.photos[i], w)}" data-photo="${l.photos[i]}" data-w="${w}" data-car="${i === 0 ? l.id : ''}" alt="${alt}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
  : html`<img class="missing" src="icons/mark.png" alt="No photo yet">`;
/** Drive can refuse a picture when busy: try its second address, then the small cover saved in the database. */
export function watchPhotos(getThumb) {
  document.addEventListener('error', async ev => {
    const im = ev.target;
    if (im.tagName !== 'IMG' || !im.dataset.photo) return;
    const step = Number(im.dataset.step || 0) + 1; im.dataset.step = step;
    if (step === 1) { im.src = photoUrl(im.dataset.photo, im.dataset.w, 1); return; }
    if (step === 2 && im.dataset.car) {
      const t = await getThumb(im.dataset.car).catch(() => null);
      if (t) { im.src = t; return; }
    }
    delete im.dataset.photo; im.src = 'icons/mark.png'; im.classList.add('missing');
  }, true);
}
export const card = l => html`<a class="card" href="#/car/${l.id}">
  <div class="pic">${photo(l, 0, 600, carTitle(l))}${l.package === 'premium' && html`<span class="tag">Featured</span>`}</div>
  <div class="body"><h3>${carTitle(l)}</h3><p class="price">${money(l.price)}</p>
  <p class="meta">${group(l.mileage)} km · ${l.gearbox} · ${l.fuel}</p><p class="meta">${l.town}</p></div></a>`;

export const options = (list, sel, first) => [first != null && html`<option value="">${first}</option>`,
  ...list.map(o => html`<option value="${o}" ${o === sel && html`selected`}>${o}</option>`)];
export const field = (label, name, control, { hint, wide } = {}) => html`<div class="field ${wide && 'wide'}">
  <label for="f-${name}">${label}</label>${control}${hint && html`<small>${hint}</small>`}<small class="err" id="e-${name}"></small></div>`;
export const input = (name, value = '', attrs = '') => html`<input id="f-${name}" name="${name}" value="${value ?? ''}" aria-describedby="e-${name}" ${attrs}>`;
export const select = (name, list, sel, first) => html`<select id="f-${name}" name="${name}" aria-describedby="e-${name}">${options(list, sel, first)}</select>`;
export function showErrors(form, errs) {
  $$('.err', form).forEach(e => { e.textContent = ''; });
  $$('[aria-invalid]', form).forEach(e => e.removeAttribute('aria-invalid'));
  for (const [k, m] of Object.entries(errs)) {
    const e = $('#e-' + k, form); if (e) e.textContent = m;
    $('#f-' + k, form)?.setAttribute('aria-invalid', 'true');
  }
  $('[aria-invalid]', form)?.focus();
  return !Object.keys(errs).length;
}
export const date = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const values = form => Object.fromEntries([...new FormData(form)].filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, v.trim()]));
