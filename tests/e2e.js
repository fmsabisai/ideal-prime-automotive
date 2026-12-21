// Full journey in a real browser: register, post, pay, approve, find, contact, edit, sell.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { server, seed, files, mails } from './dev-server.js';

const OUT = process.env.SHOTS || 'node_modules/.shots', URL_ = 'http://localhost:5055/';
mkdirSync(OUT, { recursive: true });
await seed(); await new Promise(r => server.listen(5055, r));
const br = await chromium.launch({ channel: 'chrome' });
const problems = [], t0 = Date.now();
const open = async (name, phone) => {
  const c = await br.newContext({ viewport: phone ? { width: 360, height: 780 } : { width: 1280, height: 850 }, hasTouch: !!phone }), p = await c.newPage();
  p.setDefaultTimeout(12000);
  p.on('pageerror', e => problems.push(name + ': ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !/404|fonts/.test(m.text())) problems.push(name + ': ' + m.text()); });
  p.go = async h => { await p.goto(URL_ + '#/' + h); await p.reload(); await p.waitForFunction(() => !document.querySelector('.loading')); };
  p.shot = async n => {
    await p.waitForTimeout(250); await p.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
    const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) problems.push(`${n}: page is ${over}px too wide`);
  };
  return p;
};
const step = s => console.log(`ok ${((Date.now() - t0) / 1000).toFixed(0)}s  ${s}`);
const chip = (p, t) => p.locator('.chip', { hasText: t }).first().waitFor();

try {
  const [s, a, b] = await Promise.all([open('seller', true), open('admin'), open('buyer')]);
  // Draw simple stand-in photos in the browser
  const pic = async (hue, label, type = 'image/jpeg') => ({ name: label + '.jpg', mimeType: type, buffer: Buffer.from((await b.evaluate(([h, t]) => {
    const c = document.createElement('canvas'); c.width = 1800; c.height = 1350; const x = c.getContext('2d');
    x.fillStyle = '#cfd6dc'; x.fillRect(0, 0, 1800, 1350); x.fillStyle = '#8d8f8a'; x.fillRect(0, 900, 1800, 450); x.fillStyle = `hsl(${h} 45% 42%)`; x.fillRect(250, 640, 1300, 300); x.fillRect(560, 430, 640, 230);
    x.fillStyle = '#111'; for (const k of [520, 1280]) { x.beginPath(); x.arc(k, 940, 120, 0, 7); x.fill(); } x.font = '60px sans-serif'; x.fillText(t, 60, 100); return c.toDataURL('image/jpeg', .8).split(',')[1];
  }, [hue, label])), 'base64') });
  await b.go(''); await b.getByText('The first cars are on their way').waitFor(); step('empty home page');

  // The first admin login saves the prices that payments are checked against
  await a.go('login?next=admin'); await a.getByLabel('Email').fill('boss@example.com'); await a.getByLabel('Password').fill('secret123'); await a.getByRole('button', { name: 'Log in', exact: true }).click();
  await a.getByText('Nothing to check').waitFor(); step('admin logs in first');

  // Seller registers and is sent on to the form they wanted
  await s.go(''); assert.deepEqual(await s.locator('.plan .cost').allInnerTexts(), ['N$100', 'N$175', 'N$300']); assert.match(await s.locator('.plan.top h3').innerText(), /^30 days/); await s.getByRole('link', { name: 'Choose 2 weeks' }).click(); await s.waitForURL(/login/); await s.getByText('Create an account').click(); await s.getByRole('heading', { name: 'Create your account' }).waitFor();
  await s.getByLabel('Email').fill('anna@example.com'); await s.getByLabel('Password').fill('secret123');
  await s.getByRole('button', { name: 'Create account' }).click(); await s.getByText('Enter your name.').waitFor();
  await s.getByLabel('Your name or dealership').fill('Anna <b>Test</b>'); await s.getByLabel('Phone number').fill('081 234 5678'); await s.getByLabel('Town').selectOption('Oshakati');
  await s.shot('01-register-phone'); await s.getByRole('button', { name: 'Create account' }).click();
  await s.getByRole('heading', { name: 'Sell your car' }).waitFor(); await s.getByText('You chose 2 weeks for N$175.').waitFor(); step('register, then back to the sell form');

  // Form checks, photo limit, upload
  const save = () => s.locator('form > .btn').click();
  await save(); await s.getByText('Choose the make.').waitFor(); await s.getByText('Add at least one photo.').waitFor();
  await s.locator('.add input').setInputFiles(await Promise.all(Array.from({ length: 8 }, (_, i) => pic(0, 'Photo ' + (i + 1)))));
  await s.getByText('5 of 5 photos').waitFor(); step('required fields and the 5 photo limit');
  await s.getByLabel('Make', { exact: true }).selectOption('Toyota'); await s.getByLabel('Model').fill('Hilux 2.8 GD-6'); await s.getByLabel('Year').fill('2019'); await s.getByLabel('Kilometres').fill('98 000 km');
  await s.getByLabel('Gearbox').selectOption('Manual'); await s.getByLabel('Fuel').selectOption('Diesel'); await s.getByLabel('Body type').selectOption('Bakkie (double cab)'); await s.getByLabel('Colour').fill('Red');
  await s.getByLabel('Description').fill('Full service history.\n<script>window.hacked=1</script>'); await s.getByLabel('Price in N$').fill('N$ 385,000');
  await s.locator('.thumb').nth(2).getByText('Make cover').click(); await s.shot('02-sell-form-phone'); await save();
  await s.getByRole('heading', { name: /Pay to advertise/ }).waitFor(); assert.equal([...files.values()].filter(f => f.shared).length, 5); step('advert saved, 5 photos in Drive');

  // Pay
  assert.match(await s.locator('.total').innerText(), /N\$175/); await s.getByText('1 week').click(); assert.match(await s.locator('.total').innerText(), /N\$100/); await s.getByText('30 days').click(); assert.match(await s.locator('.total').innerText(), /N\$300/); await s.getByText('2 weeks').click(); assert.match(await s.locator('.total').innerText(), /N\$175/);
  await s.getByLabel('How will you pay?').selectOption('FNB eWallet'); await s.locator('.how', { hasText: '0810387732' }).waitFor(); await s.getByLabel('Name or number you paid from').fill('0812345678');
  await s.locator('#f-proof').setInputFiles(await pic(200, 'proof')); await s.shot('03-pay-phone'); await save();
  await chip(s, 'Being checked'); await s.shot('04-my-cars-phone');
  const proof = [...files.entries()].find(([, f]) => f.name.startsWith('proof-')); assert.equal(proof[1].shared, false);
  assert.equal((await fetch(URL_ + 'photo/' + proof[0])).status, 404); await b.go(''); await b.getByText('The first cars are on their way').waitFor(); step('N$175 for 2 weeks, proof is private, advert not public yet');

  assert.equal(await b.getByRole('link', { name: '@ideal_prime_automotive_cc' }).getAttribute('href'), 'https://www.instagram.com/ideal_prime_automotive_cc/');
  // Another account cannot use the script on this advert or see the proof
  const id = (await s.locator('article').getAttribute('data-id')), c = await open('other');
  await c.go('login?new=1'); await c.getByLabel('Email').fill('eve@example.com'); await c.getByLabel('Password').fill('secret123'); await c.getByLabel('Your name or dealership').fill('Eve'); await c.getByLabel('Phone number').fill('0850000000'); await c.getByLabel('Town').selectOption('Rundu'); await c.getByRole('button', { name: 'Create account' }).click(); await c.getByRole('heading', { name: 'My cars' }).waitFor();
  const err = await c.evaluate(async ([id, proof, photo]) => { const D = await import('/js/data.js'); const t = f => f().then(() => 'ALLOWED', e => e.message); return [await t(() => D.getProof(proof)), await t(() => D.uploadFile('car', id, '/9j/AAAA')), await t(() => D.removePhoto(id, photo)), await t(() => D.removePhoto(id, proof))]; }, [id, proof[0], [...files.keys()][0]]);
  assert.ok(err.every(e => e !== 'ALLOWED'), err.join()); await c.go('admin'); await c.getByText('Admin only').waitFor(); await c.go('sell/' + id); await c.getByText('We could not find that').waitFor(); await c.context().close(); step('other accounts are kept out: ' + err.join(' | '));

  const adm = await a.evaluate(async id => { const D = await import('/js/data.js'); const f = await D.uploadFile('car', id, '/9j/AAAA'); await D.removePhoto(id, f); return D.uploadFile('proof', id, '/9j/AAAA').then(() => 'ALLOWED', e => e.message); }, id); assert.match(adm, /another account/); step('admin may upload a car photo, never a proof');
  // Admin rejects the advert, seller fixes it, admin publishes
  await a.go('admin');
  await a.getByRole('heading', { name: '2019 Toyota Hilux 2.8 GD-6' }).waitFor(); await a.getByText('Show proof of payment').click(); await a.locator('.proof img').waitFor(); await a.shot('05-admin-queue');
  await a.getByText('Advert needs changes').click(); await a.getByLabel('What must the seller change?').fill('Please say if it has a spare key.'); await a.getByRole('button', { name: 'Send' }).click();
  await a.waitForFunction(() => document.querySelector('.check button[data-do=publish]')); await s.go('my-cars'); await s.getByText('spare key').waitFor();
  const before = await s.evaluate(async id => (await import('/js/data.js')).getCar(id), id);
  await s.getByRole('link', { name: 'Edit car details' }).click(); assert.ok(await s.getByLabel('Price in N$').isHidden() && await s.locator('.pics').isHidden()); await s.getByLabel('Description').fill('Full service history. Two keys.\n<script>window.hacked=1</script>'); await save(); await chip(s, 'Being checked');
  await a.go('admin'); await a.getByText('Confirm payment and publish').click(); await a.getByText('Nothing to check').waitFor(); step('rejected with a reason, fixed, published in one click');
  assert.ok(mails.some(m => m.to === 'anna@example.com' && /live/.test(m.subject)) && mails.some(m => m.to === 'boss@example.com' && /N\$175/.test(m.subject) && /14 days/.test(m.body))); step('emails: ' + mails.map(m => m.subject).join(' | '));

  // The admin asks for changes on a live advert: it stays live, and the seller sees what to change
  await a.go('admin/cars'); await a.getByRole('button', { name: 'Ask for changes' }).click(); await a.getByLabel('What must the seller change?').fill('Please replace photo 5.'); await a.getByRole('button', { name: 'Send' }).click(); await a.getByText('You asked for changes: Please replace photo 5.').waitFor(); await chip(a, 'Live'); await a.shot('22-admin-asked');
  assert.match(await a.getByRole('link', { name: 'WhatsApp seller' }).getAttribute('href'), /replace%20photo%205/); await s.go('my-cars'); await s.getByText('Please change: Please replace photo 5.').waitFor(); await chip(s, 'Live'); await s.shot('23-seller-asked');
  for (let i = 0; i < 50 && !mails.some(m => /^Please change your advert/.test(m.subject)); i++) await s.waitForTimeout(100);
  assert.ok(mails.some(m => m.to === 'anna@example.com' && /^Please change your advert/.test(m.subject) && /photo 5/.test(m.body))); step('admin asks for changes; the advert stays live and the seller is told');

  // Photos alone: swap the last one for a new one; nothing else on the advert changes
  const read = () => s.evaluate(async id => (await import('/js/data.js')).getCar(id), id), rest = ({ photos, status, updatedAt, description, rejectReason, ...x }) => JSON.stringify(x, Object.keys(x).sort()), was = await read();
  assert.equal(was.sellerName, before.sellerName); assert.deepEqual(was.photos, before.photos);
  await s.go('my-cars'); await chip(s, 'Live'); await s.getByRole('link', { name: 'Edit photos' }).click(); await s.getByText('Everything else on the advert stays as it is.').waitFor(); assert.ok(await s.getByLabel('Model').isHidden() && await s.getByLabel('Phone').isHidden());
  await s.shot('20-edit-photos'); await s.locator('.thumb').nth(4).getByText('Remove').click(); await s.locator('.add input').setInputFiles([await pic(0, 'Photo 9')]); await s.getByText('5 of 5 photos').waitFor(); await save(); await chip(s, 'Being checked');
  const now = await read(); assert.deepEqual(now.photos.slice(0, 4), was.photos.slice(0, 4)); assert.notEqual(now.photos[4], was.photos[4]); assert.equal(rest(now), rest(was)); assert.equal(now.description, was.description);
  await a.go('admin'); await a.locator('.check button[data-do=publish]').click(); await a.getByText('Nothing to check').waitFor(); await s.go('my-cars'); await chip(s, 'Live'); assert.equal(await s.getByText('Please change:').count(), 0); await s.shot('21-my-cars-live');
  // Price and contact alone
  await s.getByRole('link', { name: 'Edit price and contact' }).click(); assert.ok(await s.locator('.pics').isHidden() && await s.getByLabel('Model').isHidden()); await s.getByLabel('Price in N$').fill('abc'); await save(); await s.getByText('Enter the price in N$').waitFor(); await s.getByRole('link', { name: 'Cancel' }).click(); await chip(s, 'Live');
  step('a posted advert: edit photos, details or price alone, the rest untouched');

  // Buyer
  await b.evaluate(() => sessionStorage.clear()); await b.go(''); await b.locator('.card').first().waitFor();
  const at = () => b.locator('.card').first().evaluate(e => e.getBoundingClientRect().x), x0 = await at(); await b.waitForTimeout(400); assert.ok(await at() < x0 - 5, 'the cars move');
  await b.shot('06-home'); await b.getByRole('button', { name: 'Pause' }).click(); const x1 = await at(); await b.waitForTimeout(300); assert.equal(await at(), x1); assert.ok(await b.evaluate(() => document.querySelector('.marquee').getBoundingClientRect().bottom <= document.querySelector('.plan').getBoundingClientRect().top));
  await b.getByRole('link', { name: 'See full catalogue of cars' }).click(); await b.getByRole('heading', { name: 'Cars for sale' }).waitFor(); await b.go(''); step('recent cars move, can be paused, come before the packages, and lead to the catalogue');
  await b.getByLabel('Make').selectOption('Toyota'); await b.getByLabel('Top price').selectOption('400000'); await b.getByRole('button', { name: 'Search cars' }).click(); await b.getByText('1 car', { exact: true }).waitFor();
  await b.getByLabel('Top price').selectOption('200000'); await b.getByText('No cars match').waitFor(); await b.getByLabel('Top price').selectOption('400000'); await b.shot('07-browse'); await b.locator('.card').click();
  await b.getByRole('heading', { name: 'About this car' }).waitFor(); await b.shot('08-car');
  assert.match(await b.getByText('WhatsApp seller').getAttribute('href'), /wa\.me\/264812345678\?text=Hello/); assert.equal(await b.evaluate(() => window.hacked), undefined); assert.ok(await b.getByText('Anna <b>Test</b>').count()); step('buyer finds the car; WhatsApp link right; typed code stays text');
  // The stored photo itself carries a faint logo in the bottom right corner and is untouched in the middle, where the car is; saving is blocked
  const marked = await b.evaluate(async plain => {
    const px = async src => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = 400; c.height = 300; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 400, 300); return x; };
    const [p, q] = [await px(plain), await px(document.querySelector('.big img').src)], diff = (...r) => { const m = p.getImageData(...r).data, n = q.getImageData(...r).data; let t = 0; for (let i = 0; i < m.length; i++) t += Math.abs(m[i] - n[i]); return t / m.length; };
    const im = document.querySelector('.big img'), e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); im.dispatchEvent(e); const r = im.getBoundingClientRect();
    return { middle: diff(132, 116, 136, 68), corner: diff(282, 236, 109, 55), blocked: e.defaultPrevented, under: document.elementFromPoint(r.x + r.width / 2, r.y + 60).tagName };
  }, 'data:image/jpeg;base64,' + (await pic(0, 'Photo 3')).buffer.toString('base64'));
  assert.ok(marked.corner > marked.middle + 1 && marked.corner < 15 && marked.middle < 1.5 && marked.blocked && marked.under !== 'IMG', JSON.stringify(marked)); step('photo carries the logo, saving blocked: ' + JSON.stringify(marked));
  // Share box: real files of the right kind and shape
  await b.getByRole('button', { name: 'Share this car' }).click();
  for (const [name, ext, magic] of [['Picture', 'png', '89504e47'], ['GIF', 'gif', '47494638'], ['Video', 'mp4', '66747970']]) {
    await b.getByRole('button', { name, exact: true }).click(); await b.locator('[data-save]:not([disabled])').waitFor({ timeout: 40000 });
    const [dl] = await Promise.all([b.waitForEvent('download'), b.locator('[data-save]').click()]), file = `${OUT}/share.${ext}`; await dl.saveAs(file); const bytes = readFileSync(file);
    assert.equal(dl.suggestedFilename(), '2019-toyota-hilux-2-8-gd-6.' + ext); assert.ok(bytes.subarray(0, 8).toString('hex').includes(magic), ext); assert.ok(bytes.length < 16e6, ext + ' is small enough for WhatsApp');
    const size = await b.evaluate(async () => { const m = document.querySelector('.stage img, .stage video'); if (m.tagName === 'VIDEO') { while (m.readyState < 2) await new Promise(r => setTimeout(r, 50)); return [m.videoWidth, m.videoHeight, m.duration]; } await m.decode(); return [m.naturalWidth, m.naturalHeight]; });
    assert.equal(size[1] / size[0], 16 / 9); step(`share ${ext}: ${size.map(v => +v.toFixed(1)).join(' x ')}, ${(bytes.length / 1e6).toFixed(2)} MB`);
  }
  await b.screenshot({ path: `${OUT}/16-share.png` }); await b.getByRole('button', { name: 'Close' }).click(); await b.locator('dialog').waitFor({ state: 'detached' });
  const ph = await open('phone', true); await ph.go(''); await ph.shot('09-home-phone'); await ph.go('cars'); await ph.shot('10-browse-phone'); await ph.go('car/' + id); await ph.shot('11-car-phone'); await ph.getByRole('button', { name: 'Share this car' }).click(); await ph.locator('.stage img').waitFor(); await ph.waitForTimeout(400); await ph.screenshot({ path: `${OUT}/17-share-phone.png` });

  // Inside the Android app: a stand-in for LauncherActivity.java answers the same messages
  const m = await open('android app', true);
  await m.addInitScript(() => { window.sent = []; window.IdealApp = { postMessage(t) { const q = JSON.parse(t); window.sent.push({ ...q, data: q.data?.length }); setTimeout(() => this.onmessage({ data: JSON.stringify({ id: q.id, ok: q.do === 'google' ? JSON.stringify({ sub: 'g1', email: 'gina@gmail.com', email_verified: true }) : '' }) }), 50); } }; });
  await m.go('login'); await m.getByRole('button', { name: 'Continue with Google' }).click(); await m.getByRole('heading', { name: 'Finish your account' }).waitFor(); assert.equal(await m.getByText('Get the Android app').count(), 0); await m.go('admin'); await m.getByText('Admin only').waitFor();
  await m.go('car/' + id); await m.getByRole('button', { name: 'Share this car' }).click(); await m.locator('[data-send]:not([hidden])').waitFor(); await m.locator('[data-send]').click(); await m.locator('[data-save]').click(); await m.waitForFunction(() => window.sent.length === 2);
  const sent = await m.evaluate(() => window.sent); assert.deepEqual(sent.map(x => [x.do, x.type]), [['share', 'image/png'], ['save', 'image/png']]); assert.ok(sent.every(x => x.data > 50000)); await m.context().close(); step('in the app: phone Google login, seller only, share and save');

  // Version 1 of the app is offered the update
  const v1c = await br.newContext({ viewport: { width: 360, height: 780 }, userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile' }), v1 = await v1c.newPage();
  await v1.addInitScript(() => { const real = window.matchMedia.bind(window); window.matchMedia = q => q.includes('standalone') ? { matches: true } : real(q); });
  await v1.goto(URL_); await v1.getByRole('heading', { name: 'Update your app' }).waitFor(); assert.equal(await v1.getByRole('link', { name: 'Update now' }).count(), 1); await v1c.close();
  assert.equal(await b.getByRole('link', { name: 'wshaumbwa@gmail.com' }).count(), 1); step('old app is offered the update; footer email');

  // Live seller actions
  await s.go('my-cars'); await s.getByText('14 days left').waitFor(); await s.getByText('Change price').click(); await s.getByLabel('New price in N$').fill('370000'); await s.getByRole('button', { name: 'Save price' }).click(); await s.getByText('N$370 000').waitFor(); await chip(s, 'Live');
  await s.getByRole('link', { name: 'Add time' }).click(); await s.getByText('30 days').click(); await s.getByLabel('How will you pay?').selectOption('PayToday'); await s.getByLabel('Name or number you paid from').fill('Anna'); await s.locator('#f-proof').setInputFiles(await pic(90, 'proof2')); assert.match(await s.locator('.total').innerText(), /N\$300/); await save(); await s.getByText('checking your payment for more time').waitFor();
  await a.go('admin'); await a.getByText('Confirm payment and add time').click(); await a.getByText('Nothing to check').waitFor(); await s.go('my-cars'); await s.getByText('44 days left').waitFor(); step('price change stays live; renewal adds 30 days');

  // Admin pages
  await a.go('admin/cars'); await a.locator('.mine article').waitFor(); await a.shot('12-admin-cars'); await a.go('admin/payments'); assert.match(await a.locator('.sums').innerText(), /N\$475/); await a.shot('13-admin-payments');
  await a.go('admin/settings'); await a.getByLabel('1 week, N$', { exact: true }).fill('110'); await a.locator('form > .btn').click(); await a.getByText('Saved. Sellers see this now.').waitFor(); await a.shot('14-admin-settings'); await b.go('help'); await b.getByText('1 week for N$110').waitFor(); step('payments add up to N$475; price change shows on the site');

  // Billboard: the admin publishes two adverts; they take turns, can be opened, contacted and shared
  await b.go(''); await b.locator('.house', { hasText: 'N$50 a week' }).waitFor(); await b.getByText('1600 × 800 pixels').waitFor(); await b.shot('24-billboard-empty');
  const art = async (t, c, w = 1600, h = 800) => ({ name: t + '.png', mimeType: 'image/png', buffer: Buffer.from(await b.evaluate(([t, col, w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = `700 ${h / 5}px sans-serif`; x.textAlign = 'center'; x.fillText(t, w / 2, h * .57); return c.toDataURL('image/png').split(',')[1]; }, [t, c, w, h]), 'base64') });
  await a.go('admin/ads'); await a.getByRole('button', { name: 'New advert' }).click(); await a.getByRole('button', { name: 'Publish advert' }).click(); await a.getByText('Fill in at least one way').waitFor(); await a.getByText('Tick this once the payment').waitFor();
  const post = async (file, name, line, more) => {
    await a.locator('#f-image').setInputFiles(file); await a.locator('.preview img').waitFor(); await a.getByLabel('Business name').fill(name); await a.getByLabel('One line about it').fill(line);
    for (const [k, v] of Object.entries(more)) await a.locator('.promo-form #f-' + k).fill(v);
    await a.getByLabel('How long?').selectOption('2'); await a.getByText('payment of N$100').waitFor(); await a.locator('#f-paid').check(); await a.getByRole('button', { name: 'Publish advert' }).click(); await a.locator('.promos h3', { hasText: name }).waitFor();
  };
  await post(await art('KAPANA KING', '#7a3b12'), 'Kapana King', 'Fresh kapana every day', { whatsapp: '081 111 1111', phone: '081 111 1112', sms: '081 111 1113', email: 'king@example.com', instagram: '@kapana.king', about: 'Open from 10:00.\n<b>Oshakati</b> market' });
  await a.getByRole('button', { name: 'New advert' }).click(); await a.locator('#f-image').setInputFiles(await art('SQUARE', '#12507a', 900, 900)); await a.getByText('so it has bars beside it').waitFor(); await a.shot('25-ad-form');
  await post(await art('SALON', '#12507a'), 'Salon Meme', 'Braids and nails', { instagram: 'https://www.instagram.com/salon_meme/?hl=en' }); await a.getByText('2 on the billboard now').waitFor(); await a.getByText('14 days left').first().waitFor(); await a.shot('26-ad-management');
  await b.addInitScript(() => { window.TURN_MS = 2500; }); await b.go(''); const title = () => b.locator('.board-info h2').innerText(), first = await title(), second = first === 'Kapana King' ? 'Salon Meme' : 'Kapana King';
  await b.locator('.slats').waitFor(); await b.waitForTimeout(500); await b.screenshot({ path: `${OUT}/27-billboard-turning.png` }); await b.locator('.board-info h2', { hasText: second }).waitFor(); await b.locator('.board-info h2', { hasText: first }).waitFor();
  const adId = await a.locator('.promos article', { hasText: 'Kapana King' }).getAttribute('data-id');
  await b.locator('.board-info h2', { hasText: 'Kapana King' }).waitFor(); await b.waitForTimeout(100); await b.screenshot({ path: `${OUT}/28-billboard.png` }); await b.locator('.panel .face').first().click(); await b.waitForURL(/#\/business\//);
  await b.go('business/' + adId); await b.getByRole('heading', { name: 'Kapana King' }).waitFor(); await b.getByText('<b>Oshakati</b> market').waitFor(); await b.shot('29-business');
  const ways = await b.locator('.big-ways a').evaluateAll(l => l.map(x => x.getAttribute('href').slice(0, 45))); assert.deepEqual(ways.map(x => x.split(/[?]/)[0]), ['https://wa.me/264811111111', 'tel:+264811111112', 'sms:+264811111113', 'mailto:king@example.com', 'https://www.instagram.com/kapana.king/']);
  await b.getByRole('button', { name: 'Share this advert' }).click(); await b.locator('[data-save]:not([disabled])').waitFor(); await b.screenshot({ path: `${OUT}/30-share-ad.png` });
  for (const [n, host] of [['WhatsApp', 'https://wa.me/?text='], ['Facebook', 'https://www.facebook.com/sharer'], ['X', 'https://twitter.com/intent']]) assert.ok((await b.locator('dialog').getByRole('link', { name: n, exact: true }).getAttribute('href')).startsWith(host) && (await b.locator('dialog').getByRole('link', { name: n, exact: true }).getAttribute('href')).includes(encodeURIComponent('#/business/' + adId)));
  const [adFile] = await Promise.all([b.waitForEvent('download'), b.locator('dialog [data-save]').click()]); assert.equal(adFile.suggestedFilename(), 'kapana-king.jpg'); await b.getByRole('button', { name: 'Close' }).click();
  await ph.go(''); await ph.waitForTimeout(400); await ph.screenshot({ path: `${OUT}/31-billboard-phone.png` }); await ph.shot('32-home-phone');
  const king = a.locator('.promos article', { hasText: 'Kapana King' }), salon = a.locator('.promos article', { hasText: 'Salon Meme' });
  await king.getByRole('button', { name: 'Stop showing' }).click(); await king.getByText('Stopped', { exact: true }).waitFor(); await b.go(''); assert.equal(await title(), 'Salon Meme'); await b.go('business/' + adId); await b.getByText('This advert has ended').waitFor();
  await salon.getByRole('button', { name: 'Edit' }).click(); await a.getByLabel('One line about it').fill('Braids, nails and make-up'); await a.getByRole('button', { name: 'Save changes' }).click(); await salon.getByText('make-up').waitFor(); await salon.getByRole('button', { name: 'Add time' }).click(); await salon.locator('#f-paid').check(); await salon.locator('.ask .btn').click(); await salon.getByText('21 days left').waitFor();
  for (const x of [king, salon]) { await x.getByRole('button', { name: 'Delete' }).click(); await x.getByRole('button', { name: 'Delete advert' }).click(); await x.waitFor({ state: 'detached' }); } await b.go(''); await b.locator('.house').waitFor(); step('billboard: publish, take turns, open, contact, share, stop, edit, add time, delete');

  // Sold and deleted
  await s.getByText('Mark as sold').click(); await s.getByRole('button', { name: 'Mark as sold' }).last().click(); await chip(s, 'Sold'); await b.go('car/' + id); await b.getByText('This car is sold').waitFor();
  await s.getByRole('button', { name: 'Delete' }).click(); await s.getByRole('button', { name: 'Delete advert' }).click(); await s.getByText('You have no cars here yet').waitFor(); assert.ok([...files.values()].filter(f => f.shared).every(f => f.trashed)); await b.go('car/' + id); await b.getByText('We could not find that').waitFor(); step('sold, deleted, photos removed from Drive');
  await s.go('account'); await s.getByText('Delete my account', { exact: true }).click(); await s.getByLabel('Your password').fill('wrong-one'); await s.getByRole('button', { name: 'for good' }).click(); await s.locator('#toast', { hasText: /\S/ }).waitFor(); assert.ok(await s.locator('#del').count(), 'a wrong password deletes nothing');
  assert.ok(problems.length && problems.every(x => /400|wrong-password/.test(x)), 'only the refused password is logged'); problems.length = 0;
  await s.shot('18-delete'); await s.getByLabel('Your password').fill('secret123'); await s.getByRole('button', { name: 'for good' }).click(); await s.getByRole('link', { name: 'Log in' }).first().waitFor(); step('account deleted');
  await b.go('app'); assert.match(await b.getByRole('link', { name: 'Download for Android' }).getAttribute('href'), /\/downloads\/ideal-prime-automotive\.apk$/); await b.waitForFunction(() => document.querySelector('.getapp img').naturalWidth > 0); await b.shot('19-app'); await b.go('terms'); await b.shot('15-terms'); await b.go('nonsense'); await b.getByText('We could not find that').waitFor();
  assert.deepEqual(problems, []); console.log('ALL PASSED');
} catch (e) {
  console.error('FAILED:', e.message.slice(0, 900)); console.error('Problems:', problems.slice(0, 12)); process.exitCode = 1;
  await Promise.all(br.contexts().flatMap((c, i) => c.pages().map(p => p.screenshot({ path: `${OUT}/fail-${i}.png` }).catch(() => {}))));
} finally { await br.close(); server.close(); server.closeAllConnections(); }
