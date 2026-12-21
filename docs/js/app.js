// Shell: header, footer and the address-bar router.
import { html, $, put, watchPhotos, say } from './ui.js';
import { S, onAccount, getThumb } from './data.js';
import { waLink, telLink } from './logic.js';
import { inApp } from './native.js';
import * as buyer from './buyer.js';
import * as account from './account.js';
import * as seller from './seller.js';
import * as admin from './admin.js';

const routes = {
  '': buyer.home, cars: buyer.browse, car: buyer.car, help: buyer.help, terms: buyer.terms, prices: buyer.prices, app: buyer.app,
  login: account.login, account: account.profile,
  sell: seller.edit, pay: seller.pay, 'my-cars': seller.dashboard, admin: admin.desk,
};
const PRIVATE = ['account', 'sell', 'pay', 'my-cars', 'admin'];

const ICONS = {
  chat: html`<path d="M4 20l1.3-4A8 8 0 1 1 8.2 18.8z"/>`,
  phone: html`<path d="M5 4h4l1.5 5-2.2 1.4a12 12 0 0 0 5.3 5.3L15 13.5l5 1.5v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z"/>`,
  mail: html`<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 7.5l8 6 8-6"/>`,
  // Instagram's own logo, from Simple Icons (CC0)
  instagram: html`<path fill="currentColor" stroke="none" d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/>`,
};

function shell(page) {
  const link = (to, label, cls = '') => html`<a href="#/${to}" class="${cls}" ${page === to.split('/')[0] && html`aria-current="page"`}>${label}</a>`;
  put($('#top'), html`<div class="wrap bar"><a class="brand" href="#/" aria-label="Ideal Prime Automotive, home"><img src="icons/mark-white.png" alt="" width="545" height="273"><span><b>Ideal Prime</b> Automotive</span></a>
    <nav aria-label="Main">${link('cars', 'Browse cars')}${link('prices', 'Prices', 'wide-only')}${S.admin && link('admin', 'Admin')}${S.user ? [link('my-cars', 'My cars'), link('account', 'Account')] : link('login', 'Log in')}${link('sell/new', html`Sell<span>&nbsp;your car</span>`, 'btn')}</nav></div>`);
  const c = S.settings, msg = 'Hello Ideal Prime Automotive, ';
  const out = html`target="_blank" rel="noopener"`, pill = (href, icon, label, cls = '', more = '') => html`<li><a class="pill ${cls}" href="${href}" ${more}>${icon && html`<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg>`}${label}</a></li>`;
  put($('#foot'), html`<div class="foot"><div class="foot-top"><div class="foot-brand"><img src="icons/mark-white.png" alt="" width="545" height="273"><p><b>Ideal Prime Automotive Cc</b><span>Quality assured</span></p></div>
    <ul aria-label="Contact us">${pill(waLink(c.contactPhone, msg), 'chat', 'WhatsApp us', 'wa', out)}${pill(telLink(c.contactPhone), 'phone', c.contactPhone)}${pill('mailto:' + c.contactEmail, 'mail', c.contactEmail)}${pill('https://www.instagram.com/' + c.instagram + '/', 'instagram', '@' + c.instagram, 'ig', out)}</ul></div>
    <ul class="foot-nav" aria-label="Pages">${pill('#/cars', '', 'Browse cars')}${pill('#/prices', '', 'Prices')}${pill('#/sell/new', '', 'Sell your car')}${pill('#/help', '', 'How it works')}${pill('#/terms', '', 'Terms and privacy')}${!inApp() && pill('#/app', '', 'Get the Android app')}</ul></div>`);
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
