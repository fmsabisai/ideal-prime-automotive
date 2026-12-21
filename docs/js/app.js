// Shell: header, footer and the address-bar router.
import { html, $, put, watchPhotos, say } from './ui.js';
import { S, onAccount, getThumb } from './data.js';
import { waLink, telLink } from './logic.js';
import { inApp } from './native.js';
import { ICONS } from './icons.js';
import { business } from './board.js';
import * as buyer from './buyer.js';
import * as account from './account.js';
import * as seller from './seller.js';
import * as admin from './admin.js';

const routes = {
  '': buyer.home, cars: buyer.browse, car: buyer.car, help: buyer.help, terms: buyer.terms, prices: buyer.prices, advertise: buyer.advertise, business, app: buyer.app,
  login: account.login, account: account.profile,
  sell: seller.edit, pay: seller.pay, 'my-cars': seller.dashboard, admin: admin.desk,
};
const PRIVATE = ['account', 'sell', 'pay', 'my-cars', 'admin'];


function shell(page) {
  const link = (to, label, cls = '') => html`<a href="#/${to}" class="${cls}" ${page === to.split('/')[0] && html`aria-current="page"`}>${label}</a>`;
  put($('#top'), html`<div class="wrap bar"><a class="brand" href="#/" aria-label="Ideal Prime Automotive, home"><img src="icons/mark-white.png" alt="" width="545" height="273"><span><b>Ideal Prime</b> Automotive</span></a>
    <nav aria-label="Main">${link('cars', 'Browse cars')}${link('prices', 'Prices', 'wide-only')}${S.admin && link('admin', 'Admin')}${S.user ? [link('my-cars', 'My cars'), link('account', 'Account')] : link('login', 'Log in')}${link('sell/new', html`Sell<span>&nbsp;your car</span>`, 'btn')}</nav></div>`);
  const c = S.settings, msg = 'Hello Ideal Prime Automotive, ';
  const out = html`target="_blank" rel="noopener"`, pill = (href, icon, label, cls = '', more = '') => html`<li><a class="pill ${cls}" href="${href}" ${more}>${icon && html`<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg>`}${label}</a></li>`;
  put($('#foot'), html`<div class="foot"><div class="foot-top"><div class="foot-brand"><img src="icons/mark-white.png" alt="" width="545" height="273"><p><b>Ideal Prime Automotive Cc</b><span>Quality assured</span></p></div>
    <ul aria-label="Contact us">${pill(waLink(c.contactPhone, msg), 'chat', 'WhatsApp us', 'wa', out)}${pill(telLink(c.contactPhone), 'phone', c.contactPhone)}${pill('mailto:' + c.contactEmail, 'mail', c.contactEmail)}${pill('https://www.instagram.com/' + c.instagram + '/', 'instagram', '@' + c.instagram, 'ig', out)}</ul></div>
    <ul class="foot-nav" aria-label="Pages">${pill('#/cars', '', 'Browse cars')}${pill('#/prices', '', 'Prices')}${pill('#/sell/new', '', 'Sell your car')}${pill('#/advertise', '', 'Advertise your business')}${pill('#/help', '', 'How it works')}${pill('#/terms', '', 'Terms and privacy')}${!inApp() && pill('#/app', '', 'Get the Android app')}</ul></div>`);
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
