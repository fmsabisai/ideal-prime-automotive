// "Share this car": makes a portrait picture, video or GIF of an advert on the person's own device.
import { html, $, $$, put, busy, toast, say } from './ui.js';
import { getThumb } from './data.js';
import { hasApp, sendFile } from './native.js';
import { TEST } from './config.js';
import { carTitle, money, group } from './logic.js';

const W = 1080, H = 1920, PHOTO_Y = 300, PHOTO_H = 810, FPS = 30, SLIDE = 2.2, FADE = .5, MAX_PHOTOS = 5;
const HEAD = 'Montserrat, system-ui, sans-serif', TEXT = HEAD;
const pause = () => new Promise(r => setTimeout(r));

/* ---------- the design ---------- */
const image = src => new Promise((ok, no) => {
  const i = new Image(); i.crossOrigin = 'anonymous'; i.referrerPolicy = 'no-referrer';
  i.onload = () => ok(i); i.onerror = () => no(new Error('photo')); i.src = src;
});
async function prepare(l) {
  await Promise.allSettled([document.fonts.load(`500 80px ${HEAD}`), document.fonts.load(`500 48px ${TEXT}`), document.fonts.load(`400 44px ${TEXT}`)]);
  // This address, unlike Drive's own, lets a page reuse the photo in a drawing.
  const url = id => TEST ? `/photo/${id}` : `https://lh3.googleusercontent.com/d/${encodeURIComponent(id)}=w1400`;
  const got = await Promise.allSettled(l.photos.slice(0, MAX_PHOTOS).map(id => image(url(id))));
  let photos = got.filter(r => r.status === 'fulfilled').map(r => r.value);
  if (!photos.length) { const t = await getThumb(l.id).catch(() => null); if (t) photos = [await image(t)]; }
  if (!photos.length) throw new Error('The photos did not load. Check your connection and try again.');
  return { l, photos, mark: await image('icons/mark-white.png'), length: Math.max(6, photos.length * SLIDE) };
}
/** Splits a title over at most two lines, shrinking the letters until it fits. */
function fitTitle(x, text, width) {
  for (let size = 88; ; size -= 6) {
    x.font = `500 ${size}px ${HEAD}`;
    const lines = [''];
    for (const w of text.split(/\s+/)) {
      const next = (lines.at(-1) + ' ' + w).trim();
      if (x.measureText(next).width <= width || !lines.at(-1)) lines[lines.length - 1] = next; else lines.push(w);
    }
    if ((lines.length <= 2 && lines.every(s => x.measureText(s).width <= width)) || size <= 46) return { size, lines: lines.slice(0, 2) };
  }
}
function drawPhoto(x, im, zoom, alpha) {
  const cover = Math.max(W / im.width, PHOTO_H / im.height) * zoom, put = (k, a) => { x.globalAlpha = a; x.drawImage(im, (W - im.width * k) / 2, PHOTO_Y + (PHOTO_H - im.height * k) / 2, im.width * k, im.height * k); };
  x.save(); x.beginPath(); x.rect(0, PHOTO_Y, W, PHOTO_H); x.clip();
  if (im.width >= im.height) put(cover, alpha);
  else { // tall phone photos are shown whole, over a dimmed copy
    put(cover, alpha); x.globalAlpha = alpha * .65; x.fillStyle = '#101012'; x.fillRect(0, PHOTO_Y, W, PHOTO_H); put(PHOTO_H / im.height * zoom, alpha);
  }
  x.restore();
}
/** Draws one moment. `at` is seconds into the film; a still picture is moment 0 without the progress bars. */
function draw(x, d, at, { moving = false, zoom = moving, scale = 1 } = {}) {
  const { l, photos, mark } = d, n = photos.length, each = d.length / n;
  x.setTransform(scale, 0, 0, scale, 0, 0); x.globalAlpha = 1; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#101012'; x.fillRect(0, 0, W, H);
  x.drawImage(mark, 60, 128, 236, 236 * mark.height / mark.width);
  x.fillStyle = '#fff'; x.font = `500 54px ${HEAD}`; x.fillText('Ideal Prime', 326, 186); x.font = `500 40px ${HEAD}`; x.fillText('Automotive', 326, 236);

  const i = Math.min(n - 1, Math.floor(at / each)), into = at - i * each, z = t => zoom ? 1 + .07 * t / each : 1;
  drawPhoto(x, photos[i], z(into), 1);
  const left = each - into;
  if (moving && n > 1 && left < FADE) drawPhoto(x, photos[(i + 1) % n], z(0), 1 - left / FADE);
  if (zoom && n > 1) photos.forEach((_, k) => {
    const w = (W - 120 - 12 * (n - 1)) / n, px = 60 + k * (w + 12), done = k < i ? 1 : k > i ? 0 : into / each;
    x.fillStyle = 'rgba(255,255,255,.45)'; x.fillRect(px, PHOTO_Y + 24, w, 8); x.fillStyle = '#fff'; x.fillRect(px, PHOTO_Y + 24, w * done, 8);
  });

  x.font = `500 104px ${HEAD}`; const price = money(l.price), pw = x.measureText(price).width + 60 + 80;
  x.fillStyle = '#d9160f'; x.beginPath(); x.moveTo(0, 1036); x.lineTo(pw + 36, 1036); x.lineTo(pw, 1190); x.lineTo(0, 1190); x.fill();
  x.fillStyle = '#fff'; x.fillText(price, 60, 1150);

  const { size, lines } = fitTitle(x, carTitle(l), W - 120); let y = 1200;
  x.font = `500 ${size}px ${HEAD}`; for (const s of lines) { y += size * 1.12; x.fillText(s, 60, y); }
  x.fillStyle = '#d6d6da'; x.font = `400 44px ${TEXT}`; y += 72;
  x.fillText(`${group(l.mileage)} km  ·  ${l.gearbox}  ·  ${l.fuel}`, 60, y, W - 120); y += 60; x.fillText(l.town, 60, y, W - 120);
  y += 44; x.fillStyle = '#d9160f'; x.fillRect(60, y, 120, 8);
  x.fillStyle = '#fff'; x.font = `500 50px ${TEXT}`; y += 78; x.fillText('WhatsApp or call ' + (l.whatsapp || l.phone), 60, y, W - 120);
  x.fillStyle = '#d6d6da'; x.font = `400 40px ${TEXT}`; y += 58; x.fillText('ideal-prime-automotive.web.app', 60, y, W - 120);
}
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: w < 600 })]; };

/* ---------- picture, video, GIF ---------- */
async function picture(d) {
  const [c, x] = canvas(W, H); draw(x, d, 0);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Your browser could not make the picture.')), 'image/png'));
}
async function videoSetup() {
  if (!window.VideoEncoder) return null;
  for (const [w, h, bitrate] of [[1080, 1920, 5e6], [720, 1280, 3e6]]) for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.42e01f']) {
    const cfg = { codec, width: w, height: h, bitrate, framerate: FPS, avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch { /* try the next one */ }
  }
  return null;
}
async function video(d, tell, stop) {
  const cfg = await videoSetup();
  if (!cfg) return recorded(d, tell, stop);
  const { Muxer, ArrayBufferTarget } = await import('./vendor/mp4-muxer.mjs');
  const [c, x] = canvas(cfg.width, cfg.height), target = new ArrayBufferTarget(), total = Math.round(d.length * FPS); let broke = null;
  const mux = new Muxer({ target, video: { codec: 'avc', width: cfg.width, height: cfg.height, frameRate: FPS }, fastStart: 'in-memory' });
  const enc = new VideoEncoder({ output: (chunk, meta) => mux.addVideoChunk(chunk, meta), error: e => { broke = e; } });
  try {
    enc.configure(cfg);
    for (let f = 0; f < total; f++) {
      stop.throwIfAborted(); if (broke) throw broke;
      draw(x, d, f / FPS, { moving: true, scale: cfg.width / W });
      const frame = new VideoFrame(c, { timestamp: Math.round(f * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
      enc.encode(frame, { keyFrame: f % (FPS * 2) === 0 }); frame.close();
      if (f % 6 === 0) { tell(f / total); await pause(); }
      while (enc.encodeQueueSize > 10) await new Promise(r => setTimeout(r, 5));
    }
    await enc.flush(); if (broke) throw broke;
    mux.finalize();
  } finally { if (enc.state !== 'closed') enc.close(); }
  return new Blob([target.buffer], { type: 'video/mp4' });
}
/** Older browsers: film the drawing as it plays, which takes as long as the video itself. */
async function recorded(d, tell, stop) {
  const type = window.MediaRecorder && ['video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  if (!type || !HTMLCanvasElement.prototype.captureStream) throw new Error('This browser cannot make videos. Choose Picture or GIF, or open the site in Chrome.');
  const [c, x] = canvas(720, 1280), parts = []; draw(x, d, 0, { moving: true, scale: 720 / W });
  const rec = new MediaRecorder(c.captureStream(FPS), { mimeType: type, videoBitsPerSecond: 3e6 }), ended = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = () => no(new Error('The video could not be made.')); });
  rec.ondataavailable = e => parts.push(e.data); rec.start();
  const t0 = performance.now();
  try {
    for (let t = 0; t < d.length; t = (performance.now() - t0) / 1000) { stop.throwIfAborted(); draw(x, d, t, { moving: true, scale: 720 / W }); tell(t / d.length); await new Promise(r => setTimeout(r, 1000 / FPS)); }
  } finally { rec.stop(); }
  await ended; return new Blob(parts, { type: type.split(';')[0] });
}
async function gif(d, tell, stop) {
  const { GIFEncoder, quantize, applyPalette } = await import('./vendor/gifenc.mjs');
  const w = 432, h = 768, [c, x] = canvas(w, h), out = GIFEncoder(), n = d.photos.length, each = d.length / n, shots = [];
  // One held frame per photo and three quick blends keeps the file small enough for WhatsApp.
  for (let i = 0; i < n; i++) { shots.push([i * each, 1600]); if (n > 1) for (const k of [.75, .5, .25]) shots.push([(i + 1) * each - FADE * k, 90]); }
  for (const [k, [t, delay]] of shots.entries()) {
    stop.throwIfAborted(); draw(x, d, t, { moving: true, zoom: false, scale: w / W });
    const { data } = x.getImageData(0, 0, w, h), palette = quantize(data, 256);
    out.writeFrame(applyPalette(data, palette), w, h, { palette, delay }); tell((k + 1) / shots.length); await pause();
  }
  out.finish(); return new Blob([out.bytes()], { type: 'image/gif' });
}

/* ---------- the box on the page ---------- */
const KINDS = {
  picture: { make: picture, name: 'Picture', hint: 'A PNG for WhatsApp status, Facebook and Instagram stories.' },
  video: { make: video, name: 'Video', hint: 'A short MP4 for Reels, Shorts, TikTok and WhatsApp status. It has no sound, so you can add music in the app.' },
  gif: { make: gif, name: 'GIF', hint: 'A moving picture that repeats, for WhatsApp chats.' },
};
export function openShare(l, url) {
  const box = document.createElement('dialog'), title = carTitle(l), text = `${title}, ${money(l.price)}. ${url}`, made = {}, stop = new AbortController();
  box.className = 'share'; box.setAttribute('aria-labelledby', 'share-t');
  put(box, html`<div class="row"><h2 id="share-t">Share this car</h2><button class="x" data-x aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="kinds" role="group" aria-label="What to share">${Object.entries(KINDS).map(([k, v]) => html`<button type="button" data-kind="${k}" aria-pressed="false">${v.name}</button>`)}</div>
    <p class="meta" id="share-h"></p><div class="stage"><p role="status"></p></div>
    <div class="go"><button class="btn" data-send hidden>Share</button><button class="btn quiet" data-save disabled>Save to device</button><button class="btn quiet" data-copy>Copy link only</button></div>`);
  document.body.append(box);
  const stage = $('.stage', box), send = $('[data-send]', box), save = $('[data-save]', box); let kind, prep;
  const close = () => box.close(); addEventListener('hashchange', close);
  box.onclose = () => { stop.abort(); removeEventListener('hashchange', close); Object.values(made).forEach(m => m.src && URL.revokeObjectURL(m.src)); box.remove(); };
  box.onclick = e => { if (e.target === box) close(); };

  const show = m => {
    put(stage, m.file.type.startsWith('video') ? html`<video src="${m.src}" autoplay loop muted playsinline controls></video>` : html`<img src="${m.src}" alt="${KINDS[m.kind].name} of ${title}">`);
    $('video', stage)?.play?.().catch(() => {});
    save.disabled = false; send.hidden = !hasApp && !navigator.canShare?.({ files: [m.file] });
    $('#share-h', box).textContent = KINDS[m.kind].hint + (m.file.type === 'video/webm' ? ' This browser made a WebM file, which WhatsApp may refuse. Use Chrome for an MP4.' : '') + ` ${(m.file.size / 1e6).toFixed(1)} MB.`;
  };
  const pick = async k => {
    kind = k; $$('[data-kind]', box).forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === k));
    $('#share-h', box).textContent = KINDS[k].hint; save.disabled = true; send.hidden = true;
    if (made[k]?.file) return show(made[k]);
    put(stage, html`<p role="status">Making your ${KINDS[k].name === 'GIF' ? 'GIF' : k}…</p><progress max="1"></progress>`);
    if (made[k]) return; // already being made; it will show itself
    const m = made[k] = { kind: k };
    try {
      prep ||= prepare(l); const d = await prep; stop.signal.throwIfAborted();
      const blob = await KINDS[k].make(d, p => { const bar = kind === k && $('progress', stage); if (bar) bar.value = p; }, stop.signal);
      const ext = { 'image/png': 'png', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm' }[blob.type];
      m.file = new File([blob], `${title.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase()}.${ext}`, { type: blob.type }); m.src = URL.createObjectURL(blob);
      if (stop.signal.aborted) URL.revokeObjectURL(m.src); else if (kind === k) show(m);
    } catch (e) {
      delete made[k]; if (stop.signal.aborted) return;
      console.error(e); if (!prep || (await prep.then(() => 0, () => 1))) prep = null;
      if (kind === k) { put(stage, html`<p role="status">${say(e)}</p><button class="btn quiet small">Try again</button>`); $('button', stage).onclick = () => pick(k); }
    }
  };
  $$('[data-kind]', box).forEach(b => { b.onclick = () => pick(b.dataset.kind); });
  $('[data-x]', box).onclick = close;
  send.onclick = async () => { try { if (hasApp) await sendFile('share', made[kind].file, made[kind].file.name, text); else await navigator.share({ files: [made[kind].file], title, text }); } catch (e) { if (e.name !== 'AbortError') toast('Your phone could not share it. Save it, then add it in the app.', true); } };
  save.onclick = () => { if (hasApp) { sendFile('save', made[kind].file, made[kind].file.name).catch(e => toast(e.message, true)); return; } const a = document.createElement('a'); a.href = made[kind].src; a.download = made[kind].file.name; a.click(); };
  $('[data-copy]', box).onclick = e => busy(e.currentTarget, 'Copying…', async () => {
    try { await navigator.clipboard.writeText(url); } catch { throw new Error('Copy the address from your browser instead.'); }
    $('[data-copy]', box).textContent = 'Link copied'; toast('Link copied.');
  });
  box.showModal(); pick('picture');
}
