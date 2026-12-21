// AD Management: the admin publishes, changes and stops business adverts on the billboard.
import { html, $, $$, put, photo, field, input, busy, values, showErrors, toast, date } from './ui.js';
import * as D from './data.js';
import { BOARD_W, BOARD_H, boardStatus, checkAd, daysLeft, daysText, money, ms } from './logic.js';

const NAME = { live: 'Live', paused: 'Stopped', ended: 'Ended' }, CHIP = { live: 'live', paused: 'pending', ended: 'expired' };
const weeks = () => html`<select id="f-weeks" name="weeks">${Array.from({ length: 12 }, (_, i) => html`<option value="${i + 1}">${i + 1} week${i > 0 && 's'}</option>`)}</select>`;
const paid = html`<label class="tick"><input type="checkbox" name="paid" id="f-paid" aria-describedby="e-paid"> I have received the payment of <b class="sum"></b></label><small class="err" id="e-paid"></small>`;
const total = f => { const show = () => { $('.sum', f).textContent = money(D.S.settings.boardPrice * f.weeks.value); }; f.weeks.onchange = show; show(); };
const NOT_PAID = { paid: 'Tick this once the payment has arrived.' };

export async function manage(el) {
  const ads = await D.allAds(), live = ads.filter(a => boardStatus(a) === 'live').length;
  put(el, html`<div class="row"><p>${live ? `${live} on the billboard now. Each shows for 1 minute, in turn.` : 'Nothing on the billboard now. Visitors see an invitation to advertise.'}</p><button class="btn" id="new">New advert</button></div>
    <div id="form"></div><div class="mine promos">${ads.map(a => { const st = boardStatus(a); return html`<article data-id="${a.id}"><div class="pic">${photo({ id: '', photos: [a.image] }, 0, 600, '')}</div><div>
      <h3><a href="#/business/${a.id}">${a.business}</a> <span class="chip ${CHIP[st]}">${NAME[st]}</span></h3><p>${a.headline}</p>
      <p class="meta">${st === 'ended' ? 'Ended on ' + date(ms(a.expiresAt)) : `${daysText(daysLeft(a))} left, until ${date(ms(a.expiresAt))}${st === 'paused' ? '. The time keeps running while it is stopped.' : ''}`}</p>
      <div class="acts"><button class="btn small quiet" data-do="time">Add time</button><button class="link" data-do="edit">Edit</button>${st !== 'ended' && html`<button class="link" data-do="flip">${a.on ? 'Stop showing' : 'Show again'}</button>`}<button class="link" data-do="remove">Delete</button></div><div class="ask"></div></div></article>`; })}</div>`);
  const again = () => manage(el);
  $('#new', el).onclick = () => form($('#form', el), null, again);
  $('.mine', el).onclick = e => {
    const b = e.target.closest('[data-do]'); if (!b) return;
    const art = b.closest('article'), a = ads.find(x => x.id === art.dataset.id), box = $('.ask', art);
    ({
      edit: () => form($('#form', el), a, again),
      flip: () => busy(b, 'Saving…', async () => { await D.changeAd(a.id, { on: !a.on }); toast(a.on ? 'Taken off the billboard.' : 'Showing again.'); again(); }),
      remove: () => {
        put(box, html`<p>Delete this advert and its picture?${boardStatus(a) !== 'ended' && ' The time left on it is lost.'}</p><button class="btn">Delete advert</button> <button class="link">Cancel</button>`);
        const [ok, no] = $$('button', box); no.onclick = () => put(box, ''); ok.onclick = () => busy(ok, 'Deleting…', async () => { await D.deleteAd(a); toast('Deleted.'); again(); });
      },
      time: () => {
        put(box, html`<form novalidate>${field('Add how long?', 'weeks', weeks())}${paid}<button class="btn">Add time</button></form>`); const f = $('form', box); total(f);
        f.onsubmit = ev => { ev.preventDefault(); if (showErrors(f, f.paid.checked ? {} : NOT_PAID)) busy($('.btn', f), 'Saving…', async () => { await D.addAdTime(a, +f.weeks.value); toast('Time added.'); again(); }); };
      },
    })[b.dataset.do]();
  };
}

function form(box, a, done) {
  const v = a || {}; let data = null;
  put(box, html`<form class="form promo-form" novalidate><h2>${a ? 'Edit ' + a.business : 'New advert'}</h2>
    <div class="field"><label for="f-image">Picture</label><input type="file" id="f-image" accept="image/*" aria-describedby="e-image"><small>${BOARD_W} × ${BOARD_H} pixels, JPG or PNG. Any other shape is shown whole, with dark bars beside it.</small><small class="err" id="e-image"></small></div>
    <div class="preview">${a && photo({ id: '', photos: [a.image] }, 0, 800, 'Picture now')}</div>
    <div class="cols">${field('Business name', 'business', input('business', v.business, html`maxlength="60"`))}${field('One line about it', 'headline', input('headline', v.headline, html`maxlength="100" placeholder="For example: Fresh kapana every day in Oshakati"`))}
      ${field('More information, if any', 'about', html`<textarea id="f-about" name="about" rows="4" maxlength="1000">${v.about || ''}</textarea>`, { wide: true, hint: 'Shown when someone opens the advert: prices, opening hours, address.' })}</div>
    <fieldset class="cols"><legend>How people reach them</legend>${field('WhatsApp', 'whatsapp', input('whatsapp', v.whatsapp, html`type="tel" maxlength="25"`))}${field('Phone calls', 'phone', input('phone', v.phone, html`type="tel" maxlength="25"`))}
      ${field('SMS', 'sms', input('sms', v.sms, html`type="tel" maxlength="25"`))}${field('Email', 'email', input('email', v.email, html`type="email" maxlength="100"`))}${field('Instagram name', 'instagram', input('instagram', v.instagram, html`maxlength="60"`))}</fieldset><small class="err" id="e-contact"></small>
    ${!a && html`<fieldset><legend>Time</legend>${field('How long?', 'weeks', weeks())}${paid}</fieldset>`}
    <button class="btn">${a ? 'Save changes' : 'Publish advert'}</button> <button type="button" class="link">Cancel</button></form>`);
  const f = $('form', box), file = $('#f-image', f); if (!a) total(f);
  box.scrollIntoView({ block: 'start' }); $('.link', f).onclick = () => put(box, '');
  file.onchange = async () => {
    data = null; const x = file.files[0]; if (!x) return;
    try { const r = await D.fitBoard(x); data = r.data; put($('.preview', f), html`<img src="${data}" alt="How the picture will look"><small>${r.note}</small>`); $('#e-image', f).textContent = ''; } catch (e) { toast(e.message, true); }
  };
  f.onsubmit = e => {
    e.preventDefault();
    const n = values(f), ad = { business: n.business, headline: n.headline, about: n.about, whatsapp: n.whatsapp, phone: n.phone, sms: n.sms, email: n.email, instagram: n.instagram.replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '') };
    const errs = { ...(!a && !data && { image: 'Add the picture.' }), ...checkAd(ad), ...(!a && !f.paid.checked && NOT_PAID) };
    if (!showErrors(f, errs)) { toast('Please fix the marked fields.', true); return; }
    busy($('form > .btn', box), a ? 'Saving…' : 'Publishing…', async () => { await D.saveAd(a, ad, data, a ? 0 : +n.weeks); toast(a ? 'Saved.' : 'Published on the billboard.'); done(); });
  };
}
