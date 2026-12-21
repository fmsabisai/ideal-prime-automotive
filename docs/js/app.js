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

function shell(page) {
  const link = (to, label, cls = '') => html`<a href="#/${to}" class="${cls}" ${page === to.split('/')[0] && html`aria-current="page"`}>${label}</a>`;
  put($('#top'), html`<div class="wrap bar"><a class="brand" href="#/" aria-label="Ideal Prime Automotive, home"><img src="icons/mark-white.png" alt="" width="545" height="273"><span><b>Ideal Prime</b> Automotive</span></a>
    <nav aria-label="Main">${link('cars', 'Browse cars')}${S.admin && link('admin', 'Admin')}${S.user ? [link('my-cars', 'My cars'), link('account', 'Account')] : link('login', 'Log in')}${link('sell/new', html`Sell<span>&nbsp;your car</span>`, 'btn')}</nav></div>`);
  const c = S.settings, msg = 'Hello Ideal Prime Automotive, ';
  put($('#foot'), html`<div class="wrap foot"><div><img src="icons/mark-white.png" alt="" width="545" height="273"><p><b>Ideal Prime Automotive Cc</b><br>Quality assured</p></div>
    <ul><li><a href="${telLink(c.contactPhone)}">${c.contactPhone}</a></li><li><a href="${waLink(c.contactPhone, msg)}" target="_blank" rel="noopener">WhatsApp us</a></li>
    <li><a href="mailto:${c.contactEmail}">${c.contactEmail}</a></li><li><a href="https://instagram.com/${c.instagram}" target="_blank" rel="noopener">Instagram</a></li></ul>
    <ul><li><a href="#/cars">Browse cars</a></li><li><a href="#/sell/new">Sell your car</a></li><li><a href="#/help">How it works</a></li><li><a href="#/terms">Terms and privacy</a></li>${!matchMedia('(display-mode: standalone)').matches && html`<li><a href="#/app">Get the Android app</a></li>`}</ul></div>`);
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
addEventListener('hashchange', () => { scrollTo(0, 0); render(); });
onAccount(() => { booted = true; render(); });
