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
const face = `<style>@font-face{font-family:Montserrat;font-weight:100 900;src:url(data:font/woff2;base64,${readFileSync(new URL('../docs/fonts/montserrat.woff2', import.meta.url)).toString('base64')})}</style>`;
await p.setContent(`${face}<style>
body{margin:0;height:1440px;box-sizing:border-box;background:#101012;color:#fff;text-align:center;font:300 36px/1.4 Montserrat;padding:70px 0 0}
img{width:340px}h1{font:300 68px/1.1 Montserrat;margin:34px 0 40px}.q{width:700px;height:700px;margin:0 auto 36px;background:#fff;border-radius:48px;overflow:hidden}.q svg{width:100%;height:100%;display:block}p{margin:0}b{font-weight:500}</style>
<img src="data:image/png;base64,${mark}"><h1>Get our Android app</h1><div class="q">${svg}</div><p><b>Scan with your phone camera to download</b></p><p>ideal-prime-automotive.web.app</p>`);
await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600); await p.screenshot({ path: at('img/app-qr-card.png') }); await b.close();
