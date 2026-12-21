// Seller pages: my cars, the advert form, and paying.
import { html, $, $$, put, photo, field, input, select, busy, values, showErrors, toast, date } from './ui.js';
import * as D from './data.js';
import { MAKES, TOWNS, BODIES, FUELS, GEARS, MAX_PHOTOS, PLANS, creditOf, daysText, statusOf, daysLeft, carTitle, money, ms, checkCar, parseAmount, amountDue, payRef } from './logic.js';
import { render } from './app.js';
import { missing } from './buyer.js';

const { S } = D;
export const LABEL = { draft: 'Not paid yet', pending: 'Being checked', live: 'Live', rejected: 'Needs changes', expired: 'Ended', sold: 'Sold' };
/** The package picked on the main page, if any. */
const chosen = () => PLANS.find(x => x.id === sessionStorage.getItem('plan'));
/** A posted advert can be edited one part at a time: only these fields are shown, checked and saved. */
const PARTS = {
  photos: { name: 'Edit photos', fields: [] },
  car: { name: 'Edit car details', fields: ['make', 'model', 'year', 'mileage', 'gearbox', 'fuel', 'body', 'colour', 'description'] },
  contact: { name: 'Edit price and contact', fields: ['price', 'negotiable', 'phone', 'whatsapp', 'town'] },
};
export const chip = st => html`<span class="chip ${st}">${LABEL[st]}</span>`;
const paidUp = l => creditOf(l) > 0 || ms(l.expiresAt) > Date.now();
/** A payment waiting for the admin; only the newest one matters for messages. */
const paymentFor = (l, pays) => pays.find(p => p.listingId === l.id);

export async function dashboard(el) {
  const [cars, pays] = await Promise.all([D.myCars(), D.myPayments()]);
  put(el, html`<div class="wrap"><div class="row"><h1>My cars</h1><a class="btn" href="#/sell/new">Add a car</a></div>
    ${cars.length ? html`<div class="mine">${cars.map(l => row(l, paymentFor(l, pays)))}</div>` : html`<div class="empty"><h3>You have no cars here yet</h3><p>Add your car, choose how long to advertise it, and pay by wallet or bank transfer.</p></div>`}</div>`);
  el.onclick = e => {
    const b = e.target.closest('[data-do]'); if (!b) return;
    const l = cars.find(c => c.id === b.closest('article').dataset.id), box = $('.ask', b.closest('article'));
    if (b.dataset.do === 'price') {
      put(box, html`<form>${field('New price in N$', 'price', input('price', l.price, html`inputmode="numeric"`))}<button class="btn">Save price</button></form>`);
      const f = $('form', box); f.price.select();
      f.onsubmit = ev => { ev.preventDefault(); const price = parseAmount(f.price.value);
        if (showErrors(f, price >= 1000 && price <= 50000000 ? {} : { price: 'Enter the price in N$, for example 185000.' })) busy($('button', f), 'Saving…', async () => { await D.saveCar(l.id, { price }); toast('Price updated.'); render(); }); };
      return;
    }
    const [text, yes, act] = {
      sold: ['Mark this car as sold? It comes off the site now.', 'Mark as sold', () => D.saveCar(l.id, { status: 'sold' })],
      remove: [`Delete this advert and its photos?${paidUp(l) ? ' You will lose the paid time left on it.' : ''}`, 'Delete advert', () => D.deleteCar(l)],
    }[b.dataset.do];
    put(box, html`<p>${text}</p><button class="btn">${yes}</button> <button class="link">Cancel</button>`);
    const [ok, no] = $$('button', box);
    no.onclick = () => put(box, ''); ok.onclick = () => busy(ok, 'Working…', async () => { await act(); toast('Done.'); render(); });
  };
  return 'My cars';
}
function row(l, pay) {
  const st = statusOf(l), waiting = pay?.status === 'submitted', d = daysLeft(l);
  const line = {
    draft: pay?.status === 'rejected' ? 'Your last payment was not accepted: ' + pay.reason : 'Finish the advert and pay to send it for checking.',
    pending: waiting ? `We are checking your payment of ${money(pay.amount)} and your advert.` : 'We are checking your advert.',
    live: `${daysText(d)} left, until ${date(ms(l.expiresAt))}.`,
    rejected: l.rejectReason, expired: 'Paid time ended on ' + date(ms(l.expiresAt)) + '. Add time to show it again.', sold: 'Well done.',
  }[st];
  const renew = (st === 'live' || st === 'expired') && (waiting ? html`<p class="meta">We are checking your payment for more time.</p>` : pay?.status === 'rejected' && html`<p class="meta bad">Your last payment was not accepted: ${pay.reason}</p>`);
  return html`<article data-id="${l.id}"><div class="pic">${photo(l, 0, 400, '')}</div><div>
    <h3>${st === 'live' ? html`<a href="#/car/${l.id}">${carTitle(l)}</a>` : carTitle(l)} ${chip(st)}</h3><p class="price">${money(l.price)}</p><p>${line}</p>${st === 'live' && l.rejectReason && html`<p class="note">Please change: ${l.rejectReason}</p>`}${renew}
    <div class="acts">
      ${!waiting && !paidUp(l) && ['draft', 'rejected', 'pending', 'expired'].includes(st) && l.photos.length > 0 && html`<a class="btn small" href="#/pay/${l.id}">${st === 'expired' ? 'Add time' : 'Pay'}</a>`}
      ${!waiting && st === 'live' && html`<a class="btn small quiet" href="#/pay/${l.id}">Add time</a>`}
      ${l.photos.length ? Object.entries(PARTS).map(([k, x]) => html`<a href="#/sell/${l.id}/${k}">${x.name}</a>`) : html`<a href="#/sell/${l.id}">Finish advert</a>`}
      ${st === 'live' && html`<button class="link" data-do="price">Change price</button><button class="link" data-do="sold">Mark as sold</button>`}
      <button class="link" data-do="remove">Delete</button></div><div class="ask"></div></div></article>`;
}

export async function edit(el, [id, only]) {
  const isNew = !id || id === 'new', [l, pays] = isNew ? [null, []] : await Promise.all([D.getCar(id), D.myPayments()]);
  if (!isNew && l?.ownerUid !== S.user.uid) return missing(el);
  const part = l && Object.hasOwn(PARTS, only || '') ? PARTS[only] : null, shows = k => !part || part === PARTS[k];
  const p = S.profile, v = l || { phone: p.phone, whatsapp: p.whatsapp, town: p.town, photos: [] };
  const inQueue = !!l && (l.status === 'pending' || paymentFor(l, pays)?.status === 'submitted');
  // Each picture is either already in Drive ({ id }) or waiting to be sent ({ data }).
  let pics = v.photos.map(x => ({ id: x })), draftId = l?.id, thumb = null;
  put(el, html`<div class="wrap form"><h1>${isNew ? 'Sell your car' : part ? part.name : 'Edit ' + carTitle(l)}</h1>
    ${part && html`<p>${carTitle(l)}. Everything else on the advert stays as it is.</p>`}
    ${isNew && chosen() && html`<p class="note">You chose ${chosen().name} for ${money(S.settings.plans[chosen().id].price)}. You can still change this when you pay.</p>`}
    ${l && statusOf(l) === 'live' && html`<p class="note">Saving sends this advert back for checking, and it is hidden until approved. To change only the price, use “Change price” under <a href="#/my-cars">My cars</a>.</p>`}
    ${['rejected', 'live'].includes(l?.status) && l.rejectReason && html`<p class="note">Please fix: ${l.rejectReason}</p>`}
    <form novalidate>
      <fieldset ${!shows('photos') && html`hidden`}><legend>Photos</legend><p id="pcount"></p><div class="pics"></div><small class="err" id="e-photos"></small></fieldset>
      <fieldset class="cols" ${!shows('car') && html`hidden`}><legend>The car</legend>
        ${field('Make', 'make', select('make', Object.keys(MAKES), v.make, 'Choose the make'))}
        ${field('Model', 'model', input('model', v.model, html`list="models" maxlength="60" autocomplete="off" placeholder="For example: Hilux 2.8 GD-6"`))}<datalist id="models"></datalist>
        ${field('Year', 'year', input('year', v.year, html`inputmode="numeric" maxlength="4"`))}
        ${field('Kilometres', 'mileage', input('mileage', v.mileage, html`inputmode="numeric"`))}
        ${field('Gearbox', 'gearbox', select('gearbox', GEARS, v.gearbox, 'Choose'))}
        ${field('Fuel', 'fuel', select('fuel', FUELS, v.fuel, 'Choose'))}
        ${field('Body type', 'body', select('body', BODIES, v.body, 'Choose'))}
        ${field('Colour', 'colour', input('colour', v.colour, html`maxlength="30"`))}
        ${field('Description', 'description', html`<textarea id="f-description" name="description" rows="6" maxlength="3000">${v.description || ''}</textarea>`, { wide: true, hint: 'Service history, extras, tyres, licence expiry, and any faults.' })}</fieldset>
      <fieldset class="cols" ${!shows('contact') && html`hidden`}><legend>Price and contact</legend>
        ${field('Price in N$', 'price', input('price', v.price, html`inputmode="numeric"`))}
        <label class="tick"><input type="checkbox" name="negotiable" ${v.negotiable !== false && html`checked`}> Price is negotiable</label>
        ${field('Phone', 'phone', input('phone', v.phone, html`type="tel" maxlength="25"`))}
        ${field('WhatsApp, if different', 'whatsapp', input('whatsapp', v.whatsapp, html`type="tel" maxlength="25"`))}
        ${field('Town where the car is', 'town', select('town', TOWNS, v.town, 'Choose a town'))}</fieldset>
      <button class="btn full">${l && paidUp(l) ? 'Save and send for checking' : inQueue ? 'Save' : 'Save and continue to payment'}</button>${l && html`<div class="acts"><a href="#/my-cars">Cancel</a></div>`}</form></div>`);
  const f = $('form', el);
  const models = () => put($('#models', el), (MAKES[f.make.value] || []).map(m => html`<option value="${m}"></option>`));
  models(); f.make.onchange = models;

  const draw = () => {
    $('#pcount', el).textContent = `${pics.length} of ${MAX_PHOTOS} photos. The first one is the cover. We add our logo to each photo.`;
    put($('.pics', el), html`${pics.map((x, i) => html`<div class="thumb" data-i="${i}">${x.data ? html`<img src="${x.data}" alt="Photo ${i + 1}">` : photo({ id: '', photos: [x.id] }, 0, 240, 'Photo ' + (i + 1))}
      ${i > 0 ? html`<button type="button" data-a="cover">Make cover</button>` : html`<span>Cover</span>`}<button type="button" data-a="off" aria-label="Remove photo ${i + 1}">Remove</button></div>`)}
      ${pics.length < MAX_PHOTOS && html`<label class="add"><input type="file" accept="image/*" multiple><span>Add photos</span></label>`}`);
    const file = $('.add input', el); if (file) file.onchange = () => add([...file.files]);
  };
  const add = async files => {
    const room = Math.max(0, MAX_PHOTOS - pics.length);
    if (files.length > room) toast(`An advert can have ${MAX_PHOTOS} photos. The rest were left out.`, true);
    for (const x of files.slice(0, room)) {
      try { pics.push({ data: await D.shrink(x, 1600, .82, true) }); $('#e-photos', el).textContent = ''; draw(); } catch (e) { toast(e.message, true); }
    }
    draw();
  };
  $('.pics', el).onclick = e => {
    const a = e.target.dataset.a; if (!a) return;
    const i = +e.target.closest('.thumb').dataset.i, [x] = pics.splice(i, 1);
    if (a === 'cover') pics.unshift(x);
    draw();
  };
  draw();

  f.onsubmit = e => {
    e.preventDefault();
    const n = values(f), all = {
      make: n.make, model: n.model, year: parseAmount(n.year), price: parseAmount(n.price), mileage: parseAmount(n.mileage), negotiable: f.negotiable.checked,
      gearbox: n.gearbox, fuel: n.fuel, body: n.body, colour: n.colour, town: n.town, description: n.description, phone: n.phone, whatsapp: n.whatsapp,
      sellerName: S.profile.name, sellerType: S.profile.sellerType,
    };
    const mine = o => part ? Object.fromEntries(Object.entries(o).filter(([k]) => part.fields.includes(k))) : o;
    const car = mine(all), errs = mine(checkCar(all)), few = !shows('photos') ? '' : !pics.length ? 'Add at least one photo.' : pics.length > MAX_PHOTOS ? `Remove ${pics.length - MAX_PHOTOS} photo(s). An advert can have ${MAX_PHOTOS}.` : '';
    const ok = showErrors(f, errs); $('#e-photos', el).textContent = few;
    if (!ok || few) { if (few && ok) $('.pics', el).scrollIntoView({ block: 'center' }); toast('Please fix the marked fields.', true); return; }
    busy($('form > .btn', el), 'Saving…', async say => {
      draftId ||= await D.createDraft(car); // kept, so trying again after a lost connection does not make a second advert
      // Three at a time: Drive takes several seconds per photo. Finished photos keep their id, so a retry sends only the rest.
      const todo = pics.filter(x => !x.id), total = todo.length; let k = 0;
      const tell = () => say(`Uploading photos: ${k} of ${total} done…`), send1 = async () => { for (let x; (x = todo.shift());) { x.id = await D.uploadFile('car', draftId, D.base64(x.data)); k++; tell(); } };
      if (total) tell();
      const failed = (await Promise.allSettled([send1(), send1(), send1()])).find(r => r.status === 'rejected');
      if (failed) throw failed.reason;
      say('Saving…');
      if (pics[0]?.data) thumb = await D.shrink(await (await fetch(pics[0].data)).blob(), 480, .6);
      const ids = pics.map(x => x.id), paid = l && paidUp(l), send = paid || inQueue;
      await D.saveCar(draftId, { ...car, ...(shows('photos') && { photos: ids }), status: send ? 'pending' : 'draft' }, thumb);
      (l?.photos || []).filter(x => !ids.includes(x)).forEach(x => D.removePhoto(draftId, x).catch(console.warn));
      if (send) { if (l.status !== 'pending') D.notify('review', draftId); toast('Saved. We will check it and publish it.'); location.hash = '#/my-cars'; }
      else location.hash = '#/pay/' + draftId;
    });
  };
  return isNew ? 'Sell your car' : 'Edit advert';
}

export async function pay(el, [id]) {
  const [l, pays] = await Promise.all([D.getCar(id), D.myPayments()]);
  if (l?.ownerUid !== S.user.uid) return missing(el);
  if (paymentFor(l, pays)?.status === 'submitted') {
    put(el, html`<div class="wrap empty"><h1>We are checking your payment</h1><p>You have already sent proof for ${carTitle(l)}. You do not need to pay again.</p><a class="btn" href="#/my-cars">My cars</a></div>`); return 'Payment';
  }
  if (!l.photos.length) { location.replace('#/sell/' + id); return; }
  const s = S.settings, methods = s.methods.filter(m => m.on), ref = payRef(id), renewing = l.status === 'live';
  put(el, html`<div class="wrap narrow"><h1>${renewing ? 'Add time for' : 'Pay to advertise'} ${carTitle(l)}</h1>
    <form novalidate>
      <fieldset><legend>How long?</legend><div class="picks">${PLANS.map((x, i) => html`<label class="pick"><input type="radio" name="plan" value="${x.id}" ${x === (chosen() || PLANS[0]) && html`checked`}><span><b>${x.name}</b><br>${money(s.plans[x.id].price)}</span></label>`)}</div><small>${renewing ? 'The new time is added to the time you have left.' : 'Your time starts when the advert goes live.'}</small></fieldset>
      <p class="total">To pay <b></b></p>
      ${field('How will you pay?', 'method', select('method', methods.map(m => m.name), '', 'Choose'))}
      <div class="how" hidden></div>
      ${field('Name or number you paid from', 'payerRef', input('payerRef', '', html`maxlength="120"`), { hint: 'This helps us match your payment.' })}
      <div class="field"><label for="f-proof">Proof of payment</label><input type="file" id="f-proof" accept="image/*,application/pdf" aria-describedby="e-proof"><small>A screenshot, photo or PDF. Only you and Ideal Prime Automotive can see it.</small><small class="err" id="e-proof"></small></div>
      <button class="btn full">Send for checking</button></form></div>`);
  const f = $('form', el), total = () => amountDue(s, f.elements.plan.value);
  const draw = () => {
    $('.total b', el).textContent = money(total());
    const m = methods.find(x => x.name === f.method.value), how = $('.how', el); how.hidden = !m;
    if (m) put(how, html`<p>${m.details ? html`<span class="desc">${m.details}</span>` : html`Send <b>${money(total())}</b> to <b>${s.walletNumber}</b><br>${s.walletName}`}</p><p>Use this reference: <b>${ref}</b></p><p>Then upload your proof below.</p>`);
  };
  f.onchange = draw; draw();
  f.onsubmit = e => {
    e.preventDefault(); const file = $('#f-proof', f).files[0], v = values(f), isPdf = file?.type === 'application/pdf';
    if (!showErrors(f, { ...(!v.method && { method: 'Choose how you paid.' }), ...(!v.payerRef && { payerRef: 'Enter the name or number you paid from.' }), ...(!file ? { proof: 'Add your proof of payment.' } : isPdf && file.size > 4e6 && { proof: 'This PDF is too large. Send a screenshot instead.' }) })) return;
    busy($('form > .btn', el), 'Sending proof…', async () => {
      const proofId = await D.uploadFile('proof', id, D.base64(isPdf ? await D.readFile(file) : await D.shrink(file, 1800, .85)));
      await D.submitPayment(l, { plan: f.elements.plan.value, method: v.method, payerRef: v.payerRef, proofId });
      sessionStorage.removeItem('plan'); toast('Thank you. We will check your payment and email you.'); location.hash = '#/my-cars';
    });
  };
  return 'Pay';
}
