// Shell: header, footer and the address-bar router.
import { html, $, put, watchPhotos, say } from './ui.js';
import { S, onAccount, getThumb } from './data.js';
import { waLink, telLink } from './logic.js';
import * as buyer from './buyer.js';
import * as account from './account.js';
import * as seller from './seller.js';
import * as admin from './admin.js';

const routes = {
  '': buyer.home, cars: buyer.browse, car: buyer.car, help: buyer.help, terms: buyer.terms, app: buyer.app,
  login: account.login, account: account.profile,
  sell: seller.edit, pay: seller.pay, 'my-cars': seller.dashboard, admin: admin.desk,
};
const PRIVATE = ['account', 'sell', 'pay', 'my-cars', 'admin'];

const ICONS = {
  chat: html`<path d="M4 20l1.3-4A8 8 0 1 1 8.2 18.8z"/>`,
  phone: html`<path d="M5 4h4l1.5 5-2.2 1.4a12 12 0 0 0 5.3 5.3L15 13.5l5 1.5v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/>`,
  mail: html`<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 7.5l8 6 8-6"/>`,
  camera: html`<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><path d="M16.5 7.5h.01"/>`,
};

function shell(page) {
  const link = (to, label, cls = '') => html`<a href="#/${to}" class="${cls}" ${page === to.split('/')[0] && html`aria-current="page"`}>${label}</a>`;
  put($('#top'), html`<div class="wrap bar"><a class="brand" href="#/" aria-label="Ideal Prime Automotive, home"><img src="icons/mark-white.png" alt="" width="545" height="273"><span><b>Ideal Prime</b> Automotive</span></a>
    <nav aria-label="Main">${link('cars', 'Browse cars')}${S.admin && link('admin', 'Admin')}${S.user ? [link('my-cars', 'My cars'), link('account', 'Account')] : link('login', 'Log in')}${link('sell/new', html`Sell<span>&nbsp;your car</span>`, 'btn')}</nav></div>`);
  const c = S.settings, msg = 'Hello Ideal Prime Automotive, ';
  const out = html`target="_blank" rel="noopener"`, pill = (href, icon, label, cls = '', more = '') => html`<li><a class="pill ${cls}" href="${href}" ${more}>${icon && html`<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg>`}${label}</a></li>`;
  put($('#foot'), html`<div class="foot"><div class="foot-top"><div class="foot-brand"><img src="icons/mark-white.png" alt="" width="545" height="273"><p><b>Ideal Prime Automotive Cc</b><span>Quality assured</span></p></div>
    <ul aria-label="Contact us">${pill(waLink(c.contactPhone, msg), 'chat', 'WhatsApp us', 'wa', out)}${pill(telLink(c.contactPhone), 'phone', c.contactPhone)}${pill('mailto:' + c.contactEmail, 'mail', c.contactEmail)}${pill('https://instagram.com/' + c.instagram, 'camera', 'Instagram', '', out)}</ul></div>
    <ul class="foot-nav" aria-label="Pages">${pill('#/cars', '', 'Browse cars')}${pill('#/sell/new', '', 'Sell your car')}${pill('#/help', '', 'How it works')}${pill('#/terms', '', 'Terms and privacy')}${!matchMedia('(display-mode: standalone)').matches && pill('#/app', '', 'Get the Android app')}</ul></div>`);
}

let turn = 0, booted = false;
export async function render() {
  if (!booted) return;
  const mine = ++turn, [path, qs = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [page = '', ...args] = path.split('/').map(decodeURIComponent), params = Object.fromEntries(new URLSearchParams(qs));
  shell(page);
  const box = document.createElement('div'); box.className = 'page p-' + (page || 'home');
  put(box, html`<p class="loading wrap">Loading…</p>`);
  $('#main').replaceChildren(box);
  if (S.user && !S.profile && ['sell', 'pay', 'my-cars'].includes(page)) { location.replace('#/account?next=' + encodeURIComponent(path)); return; }
  if (!S.user && PRIVATE.includes(page)) { location.replace('#/login?next=' + encodeURIComponent(path)); return; }
  try {
    const fn = Object.hasOwn(routes, page) ? routes[page] : buyer.missing;
    const title = await fn(box, args, params);
    if (mine === turn) document.title = (title ? title + ' | ' : '') + 'Ideal Prime Automotive';
  } catch (e) {
    console.error(e);
    if (mine !== turn) return;
    put(box, html`<div class="wrap empty"><h1>This page did not load</h1><p>${say(e)}</p><button class="btn">Try again</button></div>`);
    $('button', box).onclick = render;
  }
}

$('.skip').onclick = e => { e.preventDefault(); $('#main').focus(); };
watchPhotos(getThumb);
// Car photos offer no "Save image" menu and cannot be dragged out. The logo inside each photo covers screenshots.
for (const type of ['contextmenu', 'dragstart']) document.addEventListener(type, e => { if (e.target.closest?.('.gallery, .strip, .thumb') || e.target.dataset?.photo) e.preventDefault(); });
addEventListener('hashchange', () => { scrollTo(0, 0); render(); });
onAccount(() => { booted = true; render(); });
