// node tools/favicon.mjs — writes the site's icons from the favicon pick (GEM_DEFAULTS in spike/favicon-gem.js, the
// user's pick on spike/favicon.html, 2026-12-13):
//   img/favicon.svg            the icon itself (modern browsers, Google)
//   img/apple-touch-icon.png   180 × 180, a phone's home screen: the ground square to the edges (iOS rounds the corners
//                              itself and fills see-through corners with black)
//   favicon.ico                16 + 32 + 48 (PNG inside), at the root, where browsers and crawlers look by default
// The PNGs are drawn by headless Chrome from the same SVG. Re-run after changing the pick.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gemSVG, GEM_DEFAULTS } from '../spike/favicon-gem.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const svg = gemSVG(GEM_DEFAULTS);
const touch = gemSVG({ ...GEM_DEFAULTS, shape: 'square' });
fs.writeFileSync(join(root, 'img/favicon.svg'), svg + '\n');

const port = 9333 + Math.floor(Math.random() * 500);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`,
  `--user-data-dir=/tmp/favicon-chrome-${port}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs;
for (let i = 0; i < 40 && !tabs; i++) { await sleep(150); tabs = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend.get(d.id)?.(d); };
const send = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const png = async (markup, n) => {
  const url = 'data:image/svg+xml,' + encodeURIComponent(markup);
  const expr = `new Promise((res, rej) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = c.height = ${n};
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, ${n}, ${n}); res(c.toDataURL('image/png').split(',')[1]); }; i.onerror = rej; i.src = ${JSON.stringify(url)}; })`;
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  return Buffer.from(r.result.result.value, 'base64');
};
const p32 = await png(svg, 32), p16 = await png(svg, 16), p48 = await png(svg, 48), p180 = await png(touch, 180);
chrome.kill();
fs.writeFileSync(join(root, 'img/apple-touch-icon.png'), p180);

// favicon.ico: a header, one directory entry per size, then the PNGs as they are
const imgs = [[16, p16], [32, p32], [48, p48]];
const head = Buffer.alloc(6 + 16 * imgs.length);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(imgs.length, 4);
let off = head.length;
imgs.forEach(([n, buf], i) => {
  const e = 6 + 16 * i;
  head.writeUInt8(n, e); head.writeUInt8(n, e + 1); head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3);
  head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6); head.writeUInt32LE(buf.length, e + 8); head.writeUInt32LE(off, e + 12);
  off += buf.length;
});
fs.writeFileSync(join(root, 'favicon.ico'), Buffer.concat([head, ...imgs.map(([, b]) => b)]));
console.log('img/favicon.svg', svg.length, 'B · img/apple-touch-icon.png', p180.length, 'B · favicon.ico', off, 'B');
setTimeout(() => process.exit(0), 300);
