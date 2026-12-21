// Makes the Play Store pictures from the live site. Run again when real cars are listed: node store/make-images.mjs
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const SITE = 'https://ideal-prime-automotive.web.app/', OUT = new URL('.', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const path = f => decodeURIComponent(OUT) + f, b = await chromium.launch({ channel: 'chrome' });
const phone = async (n, act) => {
  const p = await b.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await p.goto(SITE); await p.locator('.card').first().waitFor(); await act(p);
  await p.waitForFunction(() => [...document.images].filter(i => { const r = i.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }).every(i => i.complete && i.naturalWidth)); await p.waitForTimeout(1500); await p.screenshot({ path: path(`screenshot-${n}.png`) }); await p.close();
};
const card = p => p.locator('.card').first();
await Promise.all([
  phone('1-home', async () => {}),
  phone('2-cars', async p => { await p.goto(SITE + '#/cars'); await card(p).waitFor(); await card(p).evaluate(e => scrollTo(0, e.getBoundingClientRect().top + scrollY - 80)); }),
  phone('3-car', async p => { await card(p).click(); await p.locator('#share').waitFor(); }),
  phone('4-share', async p => { await card(p).click(); await p.locator('#share').click(); await p.locator('.stage img').waitFor(); }),
  (async () => {
    const p = await b.newPage({ viewport: { width: 1024, height: 500 } }), mark = readFileSync(new URL('../docs/icons/mark-white.png', import.meta.url)).toString('base64');
    await p.setContent(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Red+Hat+Display:wght@700;900&display=swap"><style>body{margin:0;height:500px;background:#101012;color:#fff;font-family:"Red Hat Display";display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:40px;padding:0 70px;box-sizing:border-box;border-bottom:14px solid #b80a06}img{width:100%}h1{font-size:62px;line-height:1.05;margin:0;font-weight:900}</style><img src="data:image/png;base64,${mark}"><h1>Find your next car in Namibia</h1>`);
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500); await p.screenshot({ path: path('feature-graphic.png') });
  })(),
]);
await b.close();
