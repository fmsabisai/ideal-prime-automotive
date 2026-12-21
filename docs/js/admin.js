// The admin desk: check payments and adverts, see everything, change prices.
import { html, $, $$, put, photo, field, input, busy, values, showErrors, toast, date } from './ui.js';
import * as D from './data.js';
import { statusOf, carTitle, money, group, ms, payRef, waLink, intlPhone, daysLeft, PLANS, daysText, paidDays, creditOf } from './logic.js';
import { hasApp, sendFile } from './native.js';
import { render } from './app.js';
import { chip, LABEL } from './seller.js';
import { manage } from './board-admin.js';

const { S } = D;
const TABS = [['', 'To check'], ['cars', 'All cars'], ['payments', 'Payments'], ['ads', 'AD Management'], ['settings', 'Prices and payment details']];
export async function desk(el, [tab = '']) {
  if (!S.admin) {
    put(el, html`<div class="wrap empty"><h1>Admin only</h1><p>You are logged in as ${S.user.email}, which is not an admin account.${!S.user.emailVerified && ' If it should be, open the verification email we sent you, then log in again.'}</p><a class="btn" href="#/my-cars">My cars</a></div>`);
    return 'Admin';
  }
  put(el, html`<div class="wrap"><h1>Admin</h1><nav class="tabs" aria-label="Admin">${TABS.map(([k, t]) => html`<a href="#/admin${k && '/' + k}" ${k === tab && html`aria-current="page"`}>${t}</a>`)}</nav><div id="desk"><p class="loading">Loading…</p></div></div>`);
  await ({ '': queue, cars, payments, ads: manage, settings }[tab] || queue)($('#desk', el));
  return 'Admin';
}

/** Shows a small form asking why; the seller sees the answer. */
function askReason(box, label, act) {
  put(box, html`<form>${field(label, 'reason', html`<textarea id="f-reason" name="reason" rows="3" maxlength="500"></textarea>`, { hint: 'The seller will see this.' })}<button class="btn">Send</button> <button type="button" class="link">Cancel</button></form>`);
  const f = $('form', box); f.reason.focus();
  $('.link', f).onclick = () => put(box, '');
  f.onsubmit = e => { e.preventDefault(); const { reason } = values(f); if (showErrors(f, reason ? {} : { reason: 'Say what the seller must fix.' })) busy($('.btn', f), 'Sending…', async () => { await act(reason); toast('Done.'); render(); }); };
}

async function queue(el) {
  const { payments: pays, cars: list } = await D.waiting();
  const items = list.map(l => ({ l, p: pays.find(p => p.listingId === l.id) }))
    .filter(({ l, p }) => p || l.status === 'pending').sort((a, b) => ms(a.p?.createdAt || a.l.updatedAt) - ms(b.p?.createdAt || b.l.updatedAt));
  const orphans = pays.filter(p => !list.some(l => l.id === p.listingId));
  put(el, items.length + orphans.length === 0 ? html`<div class="empty"><h3>Nothing to check</h3><p>New payments and adverts will appear here.</p></div>` : html`${items.map(({ l, p }) => {
    const review = l.status !== 'live', time = creditOf(l) > 0 || ms(l.expiresAt) > Date.now();
    return html`<article class="check" data-id="${l.id}"><header><h2>${carTitle(l)}</h2><span class="chip pending">${review ? (p ? 'Payment and advert' : 'Advert only') : 'Extra time'}</span></header>
      <div class="two"><section><h3>Payment</h3>
        ${p ? html`<p class="price">${money(p.amount)}</p><dl class="spec"><div><dt>For</dt><dd>${daysText(paidDays(p))}</dd></div><div><dt>Paid with</dt><dd>${p.method}</dd></div><div><dt>Paid from</dt><dd>${p.payerRef}</dd></div><div><dt>Reference</dt><dd>${payRef(l.id)}</dd></div><div><dt>Sent</dt><dd>${date(ms(p.createdAt))}</dd></div></dl>
          <button class="btn quiet small" data-do="proof">Show proof of payment</button><div class="proof"></div>`
        : html`<p>${time ? 'Already paid. Only the advert needs checking.' : 'No payment has been sent for this advert.'}</p>`}</section>
      <section><h3>Advert</h3><div class="strip static">${l.photos.map((_, i) => photo({ ...l, id: '' }, i, 400, `Photo ${i + 1}`))}</div>
        <p><b>${money(l.price)}</b> · ${group(l.mileage)} km · ${l.gearbox} · ${l.fuel} · ${l.body} · ${l.town}</p><p class="desc">${l.description}</p>
        <p>${l.sellerName}, ${l.sellerType}, ${l.phone}</p><p class="acts"><a href="#/car/${l.id}">Open as a buyer</a>${intlPhone(l.whatsapp || l.phone) && html`<a href="${waLink(l.whatsapp || l.phone, `Hello, this is Ideal Prime Automotive about your ${carTitle(l)}.`)}" target="_blank" rel="noopener">WhatsApp seller</a>`}</p></section></div>
      <div class="acts">${review ? [(p || time) && html`<button class="btn" data-do="publish">${p ? 'Confirm payment and publish' : 'Publish'}</button>`, p && html`<button class="btn quiet" data-do="confirm">Confirm payment only</button>`, !p && !time && html`<button class="btn quiet" data-do="give">Give 1 free week</button>`, html`<button class="link" data-do="reject">Advert needs changes</button>`]
        : html`<button class="btn" data-do="confirm">Confirm payment and add time</button>`}${p && html`<button class="link" data-do="nopay">Payment not received</button>`}</div><div class="ask"></div></article>`;
  })}${orphans.map(p => html`<article class="check" data-pay="${p.id}"><h2>${p.title}</h2><p>${money(p.amount)} from ${p.email} by ${p.method}. The seller deleted this advert, so there is nothing to publish.</p><div class="acts"><button class="btn quiet" data-do="close">Close this payment</button></div><div class="ask"></div></article>`)}`);
  el.onclick = e => {
    const b = e.target.closest('[data-do]'); if (!b) return;
    const art = b.closest('article'), box = $('.ask', art);
    if (b.dataset.do === 'close') return askReason(box, 'Why is this payment closed?', r => D.rejectPayment(orphans.find(p => p.id === art.dataset.pay), r));
    const { l, p } = items.find(x => x.l.id === art.dataset.id), done = (label, act, msg) => busy(b, label, async () => { await act(); toast(msg); render(); });
    ({
      publish: () => done('Publishing…', () => D.decide(l.id, { paymentId: p?.id, publish: true }), 'Published.'),
      confirm: () => done('Confirming…', () => D.decide(l.id, { paymentId: p.id, publish: false }), 'Payment confirmed.'),
      give: () => done('Adding…', () => D.giveWeek(l.id), 'One free week added. You can publish it now.'),
      reject: () => askReason(box, 'What must the seller change?', r => D.rejectCar(l.id, r)),
      nopay: () => askReason(box, 'What is wrong with the payment?', r => D.rejectPayment(p, r)),
      proof: () => busy(b, 'Opening…', async () => {
        const r = await D.getProof(p.proofId), pdf = r.mime === 'application/pdf';
        if (!pdf && r.mime !== 'image/jpeg') throw new Error('This file cannot be shown.');
        const blob = await (await fetch(`data:${r.mime};base64,${r.data}`)).blob();
        if (hasApp && pdf) { await sendFile('open', blob, 'proof.pdf'); return; }
        const url = URL.createObjectURL(blob);
        put($('.proof', art), pdf ? html`<a href="${url}" target="_blank" rel="noopener">Open the PDF</a>` : html`<a href="${url}" target="_blank" rel="noopener"><img src="${url}" alt="Proof of payment"></a>`);
      }),
    })[b.dataset.do]();
  };
}

async function cars(el) {
  const list = await D.allCars(), n = {}; list.forEach(l => { const s = statusOf(l); n[s] = (n[s] || 0) + 1; });
  put(el, html`<div class="row"><p>${Object.entries(n).map(([k, c]) => `${LABEL[k]}: ${c}`).join(' · ') || 'No cars yet.'}</p><label class="sort">Show <select><option value="">All</option>${Object.keys(LABEL).map(k => html`<option value="${k}">${LABEL[k]}</option>`)}</select></label></div><div class="mine"></div>`);
  const draw = () => { const want = $('select', el).value; put($('.mine', el), list.filter(l => !want || statusOf(l) === want).map(l => { const st = statusOf(l); return html`<article data-id="${l.id}"><div class="pic">${photo(l, 0, 400, '')}</div><div><h3><a href="#/car/${l.id}">${carTitle(l)}</a> ${chip(st)}</h3>
    <p>${money(l.price)} · ${l.sellerName}, ${l.phone}</p>${st === 'live' && html`<p class="meta">${daysText(daysLeft(l))} left, until ${date(ms(l.expiresAt))}</p>`}${l.rejectReason && html`<p class="meta">${st === 'live' && 'You asked for changes: '}${l.rejectReason}</p>`}
    ${st === 'live' && html`<div class="acts"><button class="btn small quiet" data-ask>Ask for changes</button>${l.rejectReason && intlPhone(l.whatsapp || l.phone) && html`<a href="${waLink(l.whatsapp || l.phone, `Hello, this is Ideal Prime Automotive. Please change this on your ${carTitle(l)} advert: ${l.rejectReason}`)}" target="_blank" rel="noopener">WhatsApp seller</a>`}<button class="link" data-off>Take off the site</button></div>`}<div class="ask"></div></div></article>`; })); };
  $('select', el).onchange = draw; draw();
  $('.mine', el).onclick = e => {
    const a = e.target.closest('article');
    if ('ask' in e.target.dataset) askReason($('.ask', a), 'What must the seller change? The advert stays on the site.', r => D.askChanges(a.dataset.id, r));
    if ('off' in e.target.dataset) askReason($('.ask', a), 'Why is it coming off the site?', r => D.rejectCar(a.dataset.id, r));
  };
}

async function payments(el) {
  const list = await D.allPayments(), now = new Date(), month = new Date(now.getFullYear(), now.getMonth(), 1).getTime(), ok = list.filter(p => p.status === 'confirmed');
  const sum = a => a.reduce((t, p) => t + p.amount, 0), word = { submitted: 'To check', confirmed: 'Confirmed', rejected: 'Not accepted' };
  put(el, html`<dl class="sums"><div><dt>Confirmed this month</dt><dd>${money(sum(ok.filter(p => ms(p.createdAt) >= month)))}</dd></div><div><dt>Confirmed in total</dt><dd>${money(sum(ok))}</dd></div><div><dt>Waiting</dt><dd>${money(sum(list.filter(p => p.status === 'submitted')))}</dd></div></dl>
    ${list.length > 0 && html`<div class="scroll" tabindex="0" role="region" aria-label="Payments"><table><thead><tr><th>Sent</th><th>Car</th><th>Seller</th><th>Time</th><th>Paid with</th><th class="n">Amount</th><th>Status</th></tr></thead><tbody>
    ${list.map(p => html`<tr><td>${date(ms(p.createdAt))}</td><td>${p.title}</td><td>${p.email}</td><td>${daysText(paidDays(p))}</td><td>${p.method}</td><td class="n">${money(p.amount)}</td><td>${word[p.status]}${p.reason && ': ' + p.reason}</td></tr>`)}</tbody></table></div>`}`);
}

async function settings(el) {
  const s = S.settings;
  put(el, html`<form class="form" novalidate><fieldset class="cols"><legend>Prices</legend>
      ${PLANS.map(x => field(x.name + ', N$', x.id, input(x.id, s.plans[x.id].price, html`inputmode="numeric"`)))}${field('Billboard, 1 week, N$', 'boardPrice', input('boardPrice', s.boardPrice, html`inputmode="numeric"`))}</fieldset>
    <fieldset class="cols"><legend>Where sellers send money</legend>${field('Wallet number', 'walletNumber', input('walletNumber', s.walletNumber, html`type="tel"`))}${field('Name on the wallet', 'walletName', input('walletName', s.walletName))}</fieldset>
    <fieldset><legend>Ways to pay</legend><p>Tick the ones you accept. Leave the box empty to show the wallet number above, or type your own instructions, such as bank account details.</p>
      ${s.methods.map((m, i) => html`<div class="method"><label class="tick"><input type="checkbox" name="on${i}" ${m.on && html`checked`}> ${m.name}</label><textarea name="d${i}" rows="2" maxlength="600" aria-label="Instructions for ${m.name}">${m.details}</textarea></div>`)}<small class="err" id="e-methods"></small></fieldset>
    <fieldset class="cols"><legend>Contact details on the site</legend>${field('Phone and WhatsApp', 'contactPhone', input('contactPhone', s.contactPhone, html`type="tel"`))}${field('Email', 'contactEmail', input('contactEmail', s.contactEmail, html`type="email"`))}${field('Instagram name', 'instagram', input('instagram', s.instagram))}</fieldset>
    <button class="btn">Save changes</button></form>`);
  const f = $('form', el);
  f.onsubmit = e => {
    e.preventDefault(); const v = values(f), price = x => /^\d{1,6}$/.test(x) && +x > 0 ? +x : 0, methods = s.methods.map((m, i) => ({ name: m.name, on: f['on' + i].checked, details: v['d' + i] }));
    const errs = { ...Object.fromEntries(PLANS.filter(x => !price(v[x.id])).map(x => [x.id, 'Enter a whole number, for example 100.'])), ...(!price(v.boardPrice) && { boardPrice: 'Enter a whole number, for example 50.' }), ...(!intlPhone(v.walletNumber) && { walletNumber: 'This number does not look right.' }), ...(!intlPhone(v.contactPhone) && { contactPhone: 'This number does not look right.' }) };
    if (!methods.some(m => m.on)) errs.methods = 'Tick at least one way to pay.';
    if (methods.some(m => m.on && !m.details && /EFT/.test(m.name))) errs.methods = 'Type your bank account details for bank transfer, or untick it.';
    if (!showErrors(f, errs)) { toast('Please fix the marked fields.', true); return; }
    busy($('form > .btn', el), 'Saving…', async () => {
      await D.saveSettings({ ...s, plans: Object.fromEntries(PLANS.map(x => [x.id, { price: price(v[x.id]) }])), boardPrice: price(v.boardPrice), methods, walletNumber: v.walletNumber, walletName: v.walletName, contactPhone: v.contactPhone, contactEmail: v.contactEmail, instagram: v.instagram.replace(/^@/, '') });
      toast('Saved. Sellers see this now.');
    });
  };
}
