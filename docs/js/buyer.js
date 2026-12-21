// Pages anyone can open without an account.
import { html, $, $$, put, card, photo, field, input, select, options, date, values, busy } from './ui.js';
import { S, liveCars, getCar, liveAds } from './data.js';
import { billboard, runBoard, guidelines } from './board.js';
import { inApp, oldApp } from './native.js';
import { MAKES, TOWNS, BODIES, FUELS, GEARS, MAX_PHOTOS, PLANS, applyFilters, statusOf, carTitle, money, group, waLink, telLink, intlPhone, ms } from './logic.js';

const PRICES = [50000, 75000, 100000, 150000, 200000, 300000, 400000, 500000, 750000, 1000000];
const go = f => { location.hash = '#/cars?' + new URLSearchParams(Object.entries(f).filter(([, v]) => v)); };
const priceOptions = (sel, first) => [html`<option value="">${first}</option>`, ...PRICES.map(p => html`<option value="${p}" ${String(p) === sel && html`selected`}>${money(p)}</option>`)];
const modelList = make => html`<datalist id="models">${(MAKES[make] || []).map(m => html`<option value="${m}"></option>`)}</datalist>`;

const ABOUT = { d7: 'A quick sale, or a first try.', d14: 'More time for buyers to find you.', d30: 'A full month in front of buyers.' };
const INCLUDED = [`Up to ${MAX_PHOTOS} photos`, 'Contact by WhatsApp or phone', 'Picture, video and GIF to share', 'Time starts when it goes live'];
/** The package cards. The one that costs least per day is highlighted, whatever prices the admin sets. */
function packages() {
  const list = PLANS.map(x => ({ ...x, price: S.settings.plans[x.id].price })), daily = x => x.price / x.days, low = Math.min(...list.map(daily)), top = list.filter(x => daily(x) === low).pop();
  return html`<section class="wrap plans" id="packages"><h2>Advertise your car</h2><p>Choose how long your advert stays up. You pay once per car, and every package includes the same things.</p>
    <div class="plan-row">${list.map(x => html`<article class="plan ${x === top ? 'top' : ''}">
      <h3>${x.name}${x === top && html` <span class="flag">Best value</span>`}</h3><p>${ABOUT[x.id]}</p><p class="cost">${money(x.price)}</p><p class="daily">About ${money(Math.round(daily(x)))} a day</p>
      <a class="btn ${x === top ? '' : 'quiet'}" href="#/sell/new" data-plan="${x.id}">Choose ${x.name}</a>
      <ul><li>${x.days} days on the site</li>${INCLUDED.map(t => html`<li>${t}</li>`)}</ul></article>`)}
    <div class="plan all"><h3>Every package includes</h3><ul>${INCLUDED.map(t => html`<li>${t}</li>`)}</ul></div></div></section>`;
}
/** Recently posted cars drifting past. The second copy only closes the loop, so readers and the keyboard skip it. */
const recent = cars => html`<section class="latest"><div class="wrap row"><h2>Recently posted</h2>${cars.length > 0 && html`<button type="button" class="link" id="still">Pause</button>`}</div>
  ${cars.length ? html`<div class="marquee"><div class="belt"><div class="lap">${cars.slice(0, 12).map(card)}</div><div class="lap" aria-hidden="true">${cars.slice(0, 12).map(card)}</div></div></div>
    <p class="wrap all-cars"><a class="btn" href="#/cars">See full catalogue of cars</a></p>`
    : html`<div class="wrap"><div class="empty"><h3>The first cars are on their way</h3><p>Selling a car? Yours could be the first one buyers see.</p><a class="btn" href="#/sell/new">Sell your car</a></div></div>`}</section>`;
function roll(el) {
  const m = $('.marquee', el), b = $('#still', el); if (!m) return;
  $$('img', m).forEach(i => { i.loading = 'eager'; }); $$('[aria-hidden] a', m).forEach(a => { a.tabIndex = -1; });
  $('.belt', m).style.animationDuration = Math.round($('.lap', m).offsetWidth / 45) + 's'; // same speed for 1 car or 12
  b.onclick = () => { b.textContent = m.classList.toggle('still') ? 'Play' : 'Pause'; m.scrollLeft = 0; };
}
export async function prices(el) { await home(el); $('#packages', el).scrollIntoView(); return 'Prices'; }
export async function advertise(el) { await home(el); $('#advertise', el).scrollIntoView(); return 'Advertise your business'; }

export async function home(el) {
  // The billboard must never stop the cars from showing
  const [all, ads] = await Promise.all([liveCars(), liveAds().catch(e => { console.warn('No billboard:', e.message); return []; })]), cars = applyFilters(all);
  const counts = {}; cars.forEach(c => { counts[c.make] = (counts[c.make] || 0) + 1; });
  const makes = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12);
  put(el, html`
  ${billboard(ads)}
  <section class="hero"><div class="wrap">
    <h1>Find your next car in Namibia</h1>
    <p>Every advert is checked before it goes live. Contact the seller directly.</p>
    <form class="search">
      ${field('Make', 'make', select('make', Object.keys(MAKES), '', 'Any make'))}
      ${field('Model', 'model', input('model', '', html`list="models" placeholder="Any model" autocomplete="off"`))}
      ${field('Top price', 'maxPrice', html`<select id="f-maxPrice" name="maxPrice">${priceOptions('', 'Any price')}</select>`)}
      <button class="btn">Search cars</button><div id="ml">${modelList('')}</div>
    </form></div></section>
  ${oldApp() && appBand()}
  ${recent(cars)}
  ${packages()}
  ${guidelines()}
  ${makes.length > 0 && html`<section class="wrap"><h2>Browse by make</h2><div class="makes">${makes.map(([m, n]) => html`<a href="#/cars?make=${encodeURIComponent(m)}">${m} <span>${n}</span></a>`)}</div></section>`}
  ${!oldApp() && appBand()}`);
  $$('[data-plan]', el).forEach(b => { b.onclick = () => sessionStorage.setItem('plan', b.dataset.plan); }); // the payment page starts with this one
  roll(el); runBoard(el, ads);
  const f = $('.search', el);
  f.make.onchange = () => put($('#ml', el), modelList(f.make.value));
  f.onsubmit = e => { e.preventDefault(); go(values(f)); };
}

export async function browse(el, _, f) {
  const cars = await liveCars(), makes = Object.keys(MAKES), years = Array.from({ length: 40 }, (_, i) => String(new Date().getFullYear() + 1 - i));
  const used = k => [...new Set(cars.map(c => c[k]).filter(Boolean))].sort();
  put(el, html`<div class="wrap browse"><h1>Cars for sale</h1>
    <details class="filters" ${matchMedia('(min-width: 900px)').matches && html`open`}><summary>Filter cars</summary><form>
      ${field('Search', 'q', input('q', f.q, html`type="search" placeholder="For example: white Hilux"`))}
      ${field('Make', 'make', select('make', makes, f.make, 'Any make'))}
      ${field('Model', 'model', input('model', f.model, html`list="models" placeholder="Any model" autocomplete="off"`))}<div id="ml">${modelList(f.make)}</div>
      <div class="pair">${field('Lowest price', 'minPrice', html`<select id="f-minPrice" name="minPrice">${priceOptions(f.minPrice, 'Any')}</select>`)}${field('Top price', 'maxPrice', html`<select id="f-maxPrice" name="maxPrice">${priceOptions(f.maxPrice, 'Any')}</select>`)}</div>
      <div class="pair">${field('From year', 'minYear', select('minYear', years, f.minYear, 'Any'))}${field('To year', 'maxYear', select('maxYear', years, f.maxYear, 'Any'))}</div>
      ${field('Most kilometres', 'maxKm', html`<select id="f-maxKm" name="maxKm"><option value="">Any</option>${[50000, 100000, 150000, 200000, 300000].map(k => html`<option value="${k}" ${String(k) === f.maxKm && html`selected`}>${group(k)} km</option>`)}</select>`)}
      ${field('Town', 'town', select('town', [...new Set([...used('town'), ...(f.town ? [f.town] : [])])], f.town, 'All towns'))}
      <div class="pair">${field('Gearbox', 'gearbox', select('gearbox', GEARS, f.gearbox, 'Any'))}${field('Fuel', 'fuel', select('fuel', FUELS, f.fuel, 'Any'))}</div>
      ${field('Body type', 'body', select('body', BODIES, f.body, 'Any'))}
      <button type="button" class="link" id="clear">Clear filters</button></form></details>
    <div class="results"><div class="row"><p id="count" role="status"></p><label class="sort">Sort <select id="sort">${[['', 'Newest'], ['priceLow', 'Lowest price'], ['priceHigh', 'Highest price'], ['yearNew', 'Newest model'], ['kmLow', 'Lowest kilometres']].map(([v, t]) => html`<option value="${v}" ${v === (f.sort || '') && html`selected`}>${t}</option>`)}</select></label></div>
      <div id="list"></div></div></div>`);
  const form = $('form', el), sort = $('#sort', el); let shown = 24;
  const draw = () => {
    const v = { ...values(form), sort: sort.value }, hits = applyFilters(cars, v);
    history.replaceState(null, '', '#/cars?' + new URLSearchParams(Object.entries(v).filter(([, x]) => x)));
    $('#count', el).textContent = hits.length === 1 ? '1 car' : hits.length + ' cars';
    put($('#list', el), hits.length ? html`<div class="grid">${hits.slice(0, shown).map(card)}</div>${hits.length > shown && html`<button class="btn quiet" id="more">Show more cars</button>`}`
      : html`<div class="empty"><h3>No cars match</h3><p>Try a higher price, another town, or fewer filters.</p></div>`);
    const more = $('#more', el); if (more) more.onclick = () => { shown += 24; draw(); };
  };
  form.oninput = e => { shown = 24; if (e.target.name === 'make') put($('#ml', el), modelList(form.make.value)); draw(); };
  form.onsubmit = e => { e.preventDefault(); draw(); if (!matchMedia('(min-width: 900px)').matches) $('details', el).open = false; };
  sort.onchange = draw;
  $('#clear', el).onclick = () => { $$('input,select', form).forEach(i => { i.value = ''; }); put($('#ml', el), modelList('')); draw(); };
  draw();
  return 'Cars for sale';
}

const icon = d => html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const CHAT = icon('M4 20l1.3-4A8 8 0 1 1 8.2 18.8z'), CALL = icon('M5 4h4l1.5 5-2.2 1.4a12 12 0 0 0 5.3 5.3L15 13.5l5 1.5v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z');
const SHARE = icon('M12 15V4M8 7.5L12 3.5l4 4M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12'), FLAG = icon('M6 21V4M6 5c4-2.5 7 2 12 0v9c-5 2-8-2.500-12 0');
export async function car(el, [id]) {
  const l = id && await getCar(id);
  if (!l) return missing(el);
  const st = statusOf(l), mine = S.user?.uid === l.ownerUid, t = carTitle(l);
  if (st !== 'live' && !mine && !S.admin) {
    put(el, html`<div class="wrap empty"><h1>${st === 'sold' ? 'This car is sold' : 'This advert has ended'}</h1><p>${t} is no longer advertised here.</p><a class="btn" href="#/cars?make=${encodeURIComponent(l.make)}">See other ${l.make === 'Other' ? 'cars' : l.make + ' cars'}</a></div>`);
    return t;
  }
  const url = location.href.split('#')[0] + '#/car/' + id, hi = `Hello, I saw your ${t} (${money(l.price)}) on Ideal Prime Automotive. Is it still available? ${url}`;
  const spec = [['Year', l.year], ['Kilometres', group(l.mileage) + ' km'], ['Gearbox', l.gearbox], ['Fuel', l.fuel], ['Body', l.body], ['Colour', l.colour], ['Town', l.town]].filter(([, v]) => v);
  put(el, html`<div class="wrap car">
    ${st !== 'live' && html`<p class="note">Only you can see this page. This advert is not live.</p>`}
    <div class="gallery"><button type="button" class="big" aria-label="Open photo full screen">${photo(l, 0, 1600, t)}</button>
      ${l.photos.length > 1 && html`<div class="strip">${l.photos.map((_, i) => html`<button type="button" data-i="${i}" aria-label="Photo ${i + 1} of ${l.photos.length}" ${i === 0 && html`aria-current="true"`}>${photo({ ...l, id: '' }, i, 240, '')}</button>`)}</div>`}</div>
    <div class="info"><h1>${t}</h1><p class="price">${money(l.price)}${l.negotiable && html` <small>Negotiable</small>`}</p>
      <dl class="spec">${spec.map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
      <div class="contact"><p><b>${l.sellerName}</b> · ${l.sellerType}</p>
        ${intlPhone(l.whatsapp || l.phone) && html`<a class="btn wa" href="${waLink(l.whatsapp || l.phone, hi)}" target="_blank" rel="noopener">${CHAT}WhatsApp seller</a>`}
        <a class="btn quiet" href="${telLink(l.phone)}">${CALL}Call ${l.phone}</a>
      ${st === 'live' && html`<button class="btn quiet full" id="share">${SHARE}Share this car</button>`}<a class="btn report" href="${waLink(S.settings.contactPhone, 'I want to report this advert: ' + url)}" target="_blank" rel="noopener">${FLAG}Report this advert</a></div></div>
    <div class="about">${l.description && html`<h2>About this car</h2><p class="desc">${l.description}</p>`}
      <h2>Buy safely</h2><ul><li>See and drive the car before you pay anything.</li><li>Check that the registration papers and the seller’s ID match.</li><li>Meet in a public place, and do not send a deposit to hold a car you have not seen.</li></ul>
      ${ms(l.publishedAt) > 0 && html`<p class="meta">Advertised ${date(ms(l.publishedAt))}</p>`}</div></div>`);
  const big = $('.big', el);
  $$('.strip button', el).forEach(b => { b.onclick = () => {
    put(big, photo(l, +b.dataset.i, 1600, `${t}, photo ${+b.dataset.i + 1}`));
    $$('.strip button', el).forEach(x => x.toggleAttribute('aria-current', x === b)); b.setAttribute('aria-current', 'true');
  }; });
  big.onclick = () => (document.fullscreenElement ? document.exitFullscreen() : big.requestFullscreen?.())?.catch?.(() => {});
  const share = $('#share', el);
  if (share) share.onclick = () => busy(share, 'Opening…', async () => (await import('./share.js')).openShare(l, url));
  return t;
}

export function missing(el) {
  put(el, html`<div class="wrap empty"><h1>We could not find that</h1><p>The advert may have ended or been removed.</p><a class="btn" href="#/cars">Browse cars</a></div>`);
  return 'Not found';
}
export function help(el) {
  put(el, html`<div class="wrap text"><h1>How it works</h1>
    <h2>Selling</h2><ol><li>Create an account with your name and phone number.</li><li>Add your car: details, price and photos.</li>
    <li>Add up to ${MAX_PHOTOS} photos, then choose how long to advertise: ${PLANS.map((x, i) => `${i ? (i === PLANS.length - 1 ? ' or ' : ', ') : ''}${x.name} for ${money(S.settings.plans[x.id].price)}`)}.</li>
    <li>Pay by wallet or bank transfer and upload your proof of payment.</li><li>We check the payment and the advert, then publish it. Your paid time starts when the advert goes live, not before.</li></ol>
    <h2>While your car is live</h2><p>You can change the price or mark the car as sold at any time. Any other change is checked again before buyers see it, and your paid time keeps running during that check. You can add more time whenever you like.</p>
    <h2>Buying</h2><p>Browsing is free and needs no account. You deal directly with the seller by WhatsApp or phone.</p>
    <p><a class="btn" href="#/sell/new">Sell your car</a></p></div>`);
  return 'How it works';
}
// GitHub Pages holds the APK: free Firebase Hosting refuses app files.
const APK = 'https://fmsabisai.github.io/ideal-prime-automotive/downloads/ideal-prime-automotive.apk';
/** Nothing to offer to someone who is already inside the app. */
const appBand = here => !inApp() && html`<section class="${here ? '' : 'wrap'}"><div class="getapp">
  <img src="img/app-qr.svg" alt="QR code that downloads the Android app" width="180" height="180"><div><h2>${oldApp() ? 'Update your app' : 'Get the Android app'}</h2><p>${oldApp() ? 'A new version is ready. Tap the button, then open the file to update. You may need to log in again.' : 'Scan the code with your phone camera, or tap the button if you are on your phone. Free, about 4 MB.'}</p>
  <p class="row2"><a class="btn" href="${APK}">${oldApp() ? 'Update now' : 'Download for Android'}</a>${!here && html`<a class="btn quiet" href="#/app">How to install it</a>`}</p></div></div></section>`;
export function app(el) {
  put(el, html`<div class="wrap text"><h1>Android app</h1><p>Everything on this site, opened from its own icon on your phone.</p>${appBand(true)}
    <h2>How to install it</h2><ol><li>Scan the code, or tap Download for Android. The download starts straight away.</li><li>Open the downloaded file.</li><li>If your phone asks, allow your browser to install apps, then go back and tap Install.</li></ol>
    <p>Your phone may warn you because the app did not come from the Play Store. Only install it from this site.</p>
    <h2>Share it</h2><p>Print this card or send it on WhatsApp. Anyone who scans it gets the app.</p><p><a class="btn quiet" href="img/app-qr-card.png" download="ideal-prime-app-qr.png">Save the QR card</a></p>
    <h2>On an iPhone</h2><p>The Android app does not work on iPhones. Open this site in Safari, tap Share, then Add to Home Screen.</p></div>`);
  return 'Android app';
}
export function terms(el) {
  put(el, html`<div class="wrap text"><h1>Terms and privacy</h1>
    <h2>Adverts</h2><p>Ideal Prime Automotive Cc advertises cars for their sellers. The sale is between the buyer and the seller. We check adverts before publishing them, but we do not inspect the cars and cannot guarantee their condition or ownership.</p>
    <p>Sellers must own the car or have permission to sell it, and must describe it honestly with their own photos. We add our logo to every photo. We may refuse or remove an advert and will give the reason.</p>
    <h2>Billboard</h2><p>The billboard on the main page shows paid adverts from other businesses. You deal directly with them, and we do not guarantee what they offer. We may refuse or remove an advert and will give the reason.</p>
    <h2>Payment</h2><p>Advertising is paid per car, in advance, for the time you choose. Paid time starts when the advert goes live. If we refuse an advert after confirming payment, you can fix it and use the time you paid for. For refunds, contact us.</p>
    <h2>Your information</h2><p>Your name, phone numbers, town and car details appear on your public adverts. Your email address and proof of payment are seen only by you and Ideal Prime Automotive. Accounts and adverts are stored with Google Firebase, and photos with Google Drive.</p>
    <p>You can delete your adverts under My cars, and your whole account under Account. We keep payment records for our accounts. <a href="privacy.html">Read the full privacy policy</a>.</p></div>`);
  return 'Terms and privacy';
}
