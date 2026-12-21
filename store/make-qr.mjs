// Makes the QR code for the Android download and a card to print or send: node store/make-qr.mjs
import qrcode from 'qrcode-generator';
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const APK = 'https://fmsabisai.github.io/ideal-prime-automotive/downloads/ideal-prime-automotive.apk';
const at = f => fileURLToPath(new URL('../docs/' + f, import.meta.url));
const q = qrcode(0, 'M'); q.addData(APK); q.make();
const n = q.getModuleCount(), all = n + 8; let d = '';
for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${all} ${all}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${all}v${all}H0z"/><path fill="#101012" d="${d}"/></svg>`;
writeFileSync(at('img/app-qr.svg'), svg);
const mark = readFileSync(at('icons/mark-white.png')).toString('base64'), b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ viewport: { width: 1080, height: 1440 } });
await p.setContent(`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Red+Hat+Display:wght@800;900&family=Red+Hat+Text:wght@500;700&display=swap"><style>
body{margin:0;height:1440px;box-sizing:border-box;background:#101012;color:#fff;text-align:center;font:500 36px/1.4 "Red Hat Text";padding:70px 0 0}
img{width:340px}h1{font:900 72px/1.1 "Red Hat Display";margin:34px 0 40px}.q{width:700px;height:700px;margin:0 auto 36px;background:#fff;border-radius:48px;overflow:hidden}.q svg{width:100%;height:100%;display:block}p{margin:0}b{font-weight:700}</style>
<img src="data:image/png;base64,${mark}"><h1>Get our Android app</h1><div class="q">${svg}</div><p><b>Scan with your phone camera to download</b></p><p>ideal-prime-automotive.web.app</p>`);
await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600); await p.screenshot({ path: at('img/app-qr-card.png') }); await b.close();
