// The roadside billboard on the main page, one page per business advert, and how to advertise.
import { html, $, $$, put, photo, busy, toast } from './ui.js';
import { icon } from './icons.js';
import * as D from './data.js';
import { hasApp, sendFile } from './native.js';
import { TEST } from './config.js';
import { TURN_MS, BOARD_W, BOARD_H, turnAt, boardStatus, money, waLink, telLink, intlPhone } from './logic.js';

const { S } = D, SLATS = 14, calm = matchMedia('(prefers-reduced-motion: reduce)');
const linkOf = a => location.href.split('#')[0] + '#/business/' + a.id;
const picture = (a, w) => photo({ id: '', photos: [a.image] }, 0, w, `Advert: ${a.business}. ${a.headline}`);
const out = html`target="_blank" rel="noopener"`;

/** Every way to reach the business that the admin filled in. The Android app cannot open text messages, so SMS is left out there. */
function contacts(a, cls = 'pill') {
  const hi = `Hello ${a.business}, I saw your advert on Ideal Prime Automotive.`;
  return [
    intlPhone(a.whatsapp) && html`<a class="${cls} wa" href="${waLink(a.whatsapp, hi)}" ${out}>${icon('chat')}WhatsApp</a>`,
    intlPhone(a.phone) && html`<a class="${cls}" href="${telLink(a.phone)}">${icon('phone')}Call</a>`,
    !hasApp && intlPhone(a.sms) && html`<a class="${cls}" href="sms:+${intlPhone(a.sms)}">${icon('sms')}SMS</a>`,
    a.email && html`<a class="${cls}" href="mailto:${a.email}?subject=${encodeURIComponent('Your advert on Ideal Prime Automotive')}">${icon('mail')}Email</a>`,
    a.instagram && html`<a class="${cls} ig" href="https://www.instagram.com/${a.instagram}/" ${out}>${icon('instagram')}Instagram</a>`,
  ];
}

/* ---------- the billboard ---------- */
const sign = inner => html`<div class="sign"><div class="lamps" aria-hidden="true"><i></i><i></i><i></i></div><div class="panel">${inner}</div><div class="walk" aria-hidden="true"></div><div class="posts" aria-hidden="true"><i></i><i></i></div></div>`;
const face = a => html`<a class="face" href="#/business/${a.id}">${picture(a, 1600)}</a>`;
const info = (a, i, n) => html`<p class="small">Advertisement${n > 1 && ` ${i + 1} of ${n}`}</p><h2><a href="#/business/${a.id}">${a.business}</a></h2><p>${a.headline}</p>
  <div class="ways">${contacts(a)}<button type="button" class="pill" data-share>${icon('share')}Share</button></div><p class="small"><a href="#/advertise">Advertise here for ${money(S.settings.boardPrice)} a week</a></p>`;

export const billboard = ads => html`<section class="board" aria-label="Business adverts"><div class="wrap board-in">
  ${ads.length ? sign('') : sign(html`<a class="face house" href="#/advertise"><b>Your business here</b><span>${money(S.settings.boardPrice)} a week</span></a>`)}
  <div class="board-info">${!ads.length && html`<h2>Advertise on our billboard</h2><p>Whatever you do, show it to everyone who visits this page. People can reach you by WhatsApp, phone, SMS, email or Instagram.</p><div class="ways"><a class="pill" href="#/advertise">See how it works</a></div>`}</div></div></section>`;

/** Shows each advert for one full minute, then the next, round and round. */
export function runBoard(el, ads) {
  const box = $('.board', el); if (!box || !ads.length) return;
  const panel = $('.panel', box), text = $('.board-info', box), ms = (TEST && window.TURN_MS) || TURN_MS;
  let list = ads, i = turnAt(list.length);
  const tell = () => { put(text, info(list[i], i, list.length)); const a = list[i]; $('[data-share]', text).onclick = () => shareAd(a); };
  put(panel, face(list[i])); tell();
  const timer = setInterval(async () => {
    if (!box.isConnected) return clearInterval(timer);
    const shown = list[i]; list = list.filter(a => boardStatus(a) === 'live');
    if (!list.length) return clearInterval(timer);
    const was = list.indexOf(shown); i = was < 0 ? i % list.length : (was + 1) % list.length;
    if (list[i] === shown) return;
    await turn(panel, list[i]); tell();
  }, ms);
}
/** Turns the panel over in upright slats, as a rotating billboard does. */
async function turn(panel, a) {
  const old = $('.face', panel), hold = document.createElement('div'); put(hold, face(a));
  const next = hold.firstElementChild, from = $('img', old), to = $('img', next); to.loading = 'eager'; next.classList.add('wait'); panel.append(next);
  await Promise.race([to.decode().catch(() => {}), new Promise(r => setTimeout(r, 6000))]);
  if (!calm.matches && !document.hidden && to.naturalWidth && from?.naturalWidth) {
    const slats = document.createElement('div'); slats.className = 'slats';
    for (let k = 0; k < SLATS; k++) {
      const s = document.createElement('i'); s.style.animationDelay = k * 45 + 'ms';
      for (const im of [from, to]) { const f = document.createElement('b'); f.style.backgroundImage = `url("${im.currentSrc}")`; f.style.backgroundSize = SLATS * 100 + '% 100%'; f.style.backgroundPosition = k / (SLATS - 1) * 100 + '% 0'; s.append(f); }
      slats.append(s);
    }
    panel.append(slats); old.remove(); await new Promise(r => setTimeout(r, SLATS * 45 + 950)); next.classList.remove('wait'); slats.remove();
  } else { old.remove(); next.classList.remove('wait'); }
}

/* ---------- one advert ---------- */
export async function business(el, [id]) {
  const a = id && await D.getAd(id), live = a && boardStatus(a) === 'live';
  if (!a || (!live && !S.admin)) {
    put(el, html`<div class="wrap empty"><h1>This advert has ended</h1><p>The business is no longer on our billboard.</p><a class="btn" href="#/">Go to the main page</a></div>`); return 'Advert';
  }
  put(el, html`<section class="board"><div class="wrap one">${sign(html`<div class="face">${picture(a, 1600)}</div>`)}</div></section>
    <div class="wrap text">${!live && html`<p class="note">Only admins can see this page. This advert is not showing.</p>`}<p class="meta">Advertisement</p><h1>${a.business}</h1><p><b>${a.headline}</b></p>${a.about && html`<p class="desc">${a.about}</p>`}
      <div class="ways big-ways">${contacts(a)}<button type="button" class="pill" data-share>${icon('share')}Share this advert</button></div>
      <p class="meta">You deal directly with ${a.business}. Ideal Prime Automotive only shows the advert.</p></div>`);
  $('[data-share]', el).onclick = () => shareAd(a);
  return a.business;
}

/* ---------- sharing ---------- */
export function shareAd(a) {
  const box = document.createElement('dialog'), url = linkOf(a), text = `${a.business}: ${a.headline}`, enc = encodeURIComponent; let file;
  box.className = 'share'; box.setAttribute('aria-labelledby', 'share-t');
  put(box, html`<div class="row"><h2 id="share-t">Share this advert</h2><button class="x" data-x aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="share-pic">${picture(a, 800)}</div><p class="meta">For Instagram and TikTok, share or save the picture, then add it in the app.</p>
    <div class="go"><button class="btn" data-send hidden>Share picture and link</button>
      <a class="btn wa" href="https://wa.me/?text=${enc(text + ' ' + url)}" ${out}>WhatsApp</a>
      <a class="btn quiet" href="https://www.facebook.com/sharer/sharer.php?u=${enc(url)}" ${out}>Facebook</a>
      <a class="btn quiet" href="https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}" ${out}>X</a>
      <button class="btn quiet" data-save disabled>Save picture</button><button class="btn quiet" data-copy>Copy link</button></div>`);
  document.body.append(box);
  const send = $('[data-send]', box), save = $('[data-save]', box), close = () => box.close(); addEventListener('hashchange', close);
  box.onclose = () => { removeEventListener('hashchange', close); box.remove(); };
  box.onclick = e => { if (e.target === box) close(); }; $('[data-x]', box).onclick = close;
  // Fetched before the tap: a phone only opens its share menu straight after a tap.
  D.adPicture(a).then(b => {
    file = new File([b], a.business.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() + '.jpg', { type: 'image/jpeg' });
    save.disabled = false; send.hidden = !hasApp && !navigator.canShare?.({ files: [file] });
  }).catch(console.warn);
  send.onclick = async () => { try { if (hasApp) await sendFile('share', file, file.name, text + ' ' + url); else await navigator.share({ files: [file], title: a.business, text: text + ' ' + url }); } catch (e) { if (e.name !== 'AbortError') toast('Your phone could not share it. Save the picture, then add it in the app.', true); } };
  save.onclick = () => { if (hasApp) { sendFile('save', file, file.name).catch(e => toast(e.message, true)); return; } const l = document.createElement('a'), u = URL.createObjectURL(file); l.href = u; l.download = file.name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
  $('[data-copy]', box).onclick = e => busy(e.currentTarget, 'Copying…', async () => { try { await navigator.clipboard.writeText(url); } catch { throw new Error('Copy the address from your browser instead.'); } toast('Link copied.'); });
  box.showModal();
}

/* ---------- how to advertise, on the main page ---------- */
export function guidelines() {
  const s = S.settings, hi = 'Hello, I want to advertise my business on your billboard.';
  return html`<section class="wrap rules" id="advertise"><h2>Advertise your business</h2><p>Our billboard is at the top of this page and is open to any business, not only cars. It costs <b>${money(s.boardPrice)} a week</b>.</p>
    <div class="rule-row"><div><h3>How to get on the billboard</h3><ol><li>Make your picture, using the size below.</li><li>Send it to us on WhatsApp or by email, with your business name, one line about what you do, and how many weeks you want.</li><li>Tell us how people can reach you: WhatsApp, phone call, SMS, email or Instagram. Choose one or all of them.</li><li>Pay for your weeks and send your proof of payment. We check the advert and publish it. Your time starts then.</li></ol></div>
    <div><h3>Guidelines</h3><ul><li><b>Size:</b> ${BOARD_W} × ${BOARD_H} pixels, twice as wide as it is high. It is the same for everyone.</li><li><b>File:</b> JPG or PNG.</li><li><b>Text:</b> few words in large letters, so it can be read on a phone.</li><li><b>Turns:</b> each advert shows for 1 minute, then the next one. After the last, it starts again.</li><li><b>Content:</b> honest, legal and suitable for everyone, with pictures you may use. We may refuse or remove an advert and will tell you why.</li></ul></div></div>
    <p class="row2"><a class="btn wa" href="${waLink(s.contactPhone, hi)}" ${out}>Send your advert on WhatsApp</a><a class="btn quiet" href="mailto:${s.contactEmail}?subject=${encodeURIComponent('Billboard advert')}&body=${encodeURIComponent(hi)}">Send it by email</a></p></section>`;
}
