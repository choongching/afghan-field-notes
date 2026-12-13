// node tools/og-capture.mjs <base url> <outdir> — link-preview candidates (spike/og-image.html), captured from the live site
// at 1200×630 (2×; scale down to 1200×630 for img/og.jpg). ONLY=abcd picks which; STACKS=0,8 which stacks to hold (d).
// Needs a running server, e.g. serve.py on :5178: node tools/og-capture.mjs http://localhost:5178/ <scratchpad>/og
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const [base, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const port = 9333 + Math.floor(Math.random() * 500);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--enable-gpu-rasterization', '--ignore-gpu-blocklist',
  '--hide-scrollbars', '--window-size=1200,630', `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/og-chrome-${port}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs;
for (let i = 0; i < 40 && !tabs; i++) { await sleep(150); tabs = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(), logs = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend.get(d.id)?.(d);
  if (d.method === 'Runtime.exceptionThrown') logs.push(`exception: ${d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text}`); };
const send = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
const shot = async (name) => { fs.writeFileSync(`${out}/${name}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); console.log('shot', name); };
await send('Runtime.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 2, mobile: false });
const go = async (q) => { await send('Page.navigate', { url: base + q }); await sleep(500); };
const only = (process.env.ONLY || 'abcd').split('');

if (only.includes('a')) { // the Preface: the title hanging in the sky, then the clouds rising over it
  await go('index.html?nomusic');
  await ev(`(async () => { const f = new FontFace('OG Kalam', 'url(./fonts/hand/kalam.ttf)'); await f.load(); document.fonts.add(f);
    const d = document.createElement('div'); d.id = 'ogCredit'; d.textContent = 'Photographs by Choong Ching, Teo';
    d.style.cssText = 'position:fixed;left:${process.env.CX || 346}px;top:${process.env.CY || 292}px;z-index:99999;font:${process.env.CS || 22}px/1 "OG Kalam";color:#37332e;opacity:.78;letter-spacing:.01em;visibility:hidden';
    document.body.append(d); return 1; })()`);
  const credit = (on) => ev(`document.getElementById('ogCredit').style.visibility = '${on ? 'visible' : 'hidden'}'`);
  const want = [['a4-title-credit', (T) => T.moveAt - 0.7, true], ['a1-title-sky', (T) => T.moveAt - 0.1], ['a2-title-clouds', (T) => T.moveAt + 0.5]];
  const done = new Set(); const t0 = Date.now();
  while (done.size < want.length && Date.now() - t0 < 60000) {
    const st = await ev(`(() => { const p = window.__preface; return p ? { pt: p.t, T: p.T() } : null; })()`);
    if (st) for (const [n, f, c] of want) if (!done.has(n) && st.pt >= f(st.T)) { done.add(n); await credit(!!c); await shot(n); await credit(false); }
    await sleep(40);
  }
}
if (only.includes('b') || only.includes('d')) { // the paper map at home, finished; then one stack held
  await go('index.html?nooverture&nomusic');
  await sleep(24000);
  await ev(`document.head.insertAdjacentHTML('beforeend', '<style>#hint, .fc-now { visibility: hidden !important; }</style>')`); await sleep(300);
  if (only.includes('b')) await shot('b-map-home');
  if (only.includes('d')) for (const k of (process.env.STACKS || '0,8,13').split(',')) {
    await ev(`window.__stacks.stops[${k}].deal()`); await sleep(4500); await shot(`d-held-${k}`);
    await ev(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`); await sleep(3000);
  }
}
if (only.includes('m')) { // the land alone (the user's mock, 2026-12-13): no frame, title, seals or hint; VIEW=lx,lz,dist[,elev,azim]
  await go('index.html?nooverture&nomusic');
  await sleep(24000);
  await ev(`document.head.insertAdjacentHTML('beforeend', '<style>#hint, .back-note, #lens, #readout, #titleBlock, .df, .fc, #music { visibility: hidden !important; opacity: 0 !important; }</style>')`);
  for (const [i, v] of (process.env.VIEWS || '2.2,-1.6,9.8').split(';').entries()) {
    const [lx, lz, dist, elev, azim] = v.split(',').map(Number);
    await ev(`Object.assign(window.__paper.tgt, ${JSON.stringify({ lx, lz, dist, ...(elev ? { elev } : {}), ...(Number.isFinite(azim) ? { azim } : {}) })}); 1`);
    await sleep(3500); await shot(`m-land-${i}`);
  }
}
if (only.includes('c')) { // the title page (the narrow-screen sheet) without the notice: title, toranj, credit
  await go('index.html?nooverture&nomusic&still');
  await sleep(3000);
  await ev(`import('./js/narrow-screen.js').then(async (m) => { const n = await m.mountNarrow(document, { as: 'computer', enter: 'none' }); await new Promise((r) => setTimeout(r, 1500)); n.el.querySelectorAll('.ns-note').forEach((e) => e.remove()); return 1; })`);
  await sleep(1500); await shot('c-title-page');
}
if (logs.length) console.log(logs.join('\n'));
chrome.kill();
setTimeout(() => process.exit(0), 500);
