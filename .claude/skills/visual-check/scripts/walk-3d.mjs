// node walk-3d.mjs <url> [shotPrefix] → a walk through index.html (the 3D front page) with real input (opening, rest, hover a stack, leave, click it
//   (held: glide in + lift), click it again (the gallery), Esc, wheel in, drag, Esc home, resize): per stage the frames drawn per second early (first 0.6 s) and late (last
//   1 s), and a screenshot at each stage end. Moving = ~60 draws/s; at rest = ~1/s (the engine skips unchanged frames).
//   Run it again with ?eager and compare the screenshots (only names mid-fade and the Kabul clock may differ).
//   env CONTINUE=1: the opening's folded letter waits for "continue" — click it once written (else SKIP=1: Skip, the moment it shows).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const [url, prefix] = process.argv.slice(2);
const port = 9500 + Math.floor(Math.random() * 90);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--enable-gpu-rasterization', '--ignore-gpu-blocklist', '--window-size=1440,860', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/lazy-${port}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs; for (let i = 0; i < 40 && !tabs; i++) { await sleep(150); tabs = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); const logs = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) return pend.get(d.id)?.(d);
  if (d.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
  if (d.method === 'Runtime.consoleAPICalled' && /error/.test(d.params.type)) logs.push('ERR ' + d.params.args.map((a) => a.value ?? a.description).join(' ')); };
const send = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send('Runtime.enable'); await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__rec = []; setInterval(() => { const p = window.__paper; if (p) window.__rec.push([performance.now(), p.drawn ?? 0, p.skipped ?? 0]); }, 50);` });
await send('Page.navigate', { url });
for (let i = 0; i < 80; i++) { await sleep(250); if (await ev('!!window.__paper && !!window.__stacks')) break; }
const tAt = () => ev('performance.now()');
const stages = [];
const stage = async (name, act, hold = 2600) => { const t0 = await tAt(); if (act) await act(); await sleep(hold); const t1 = await tAt(); stages.push({ name, t0, t1 });
  if (prefix) fs.writeFileSync(`${prefix}-${stages.length}-${name}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };
const mouse = (type, x, y, extra = {}) => send('Input.dispatchMouseEvent', { type, x, y, button: extra.button ?? 'none', buttons: extra.buttons ?? 0, clickCount: extra.clickCount ?? 0, ...extra });
// the opening
const tOpen = await tAt();
const go = process.env.CONTINUE ? `(() => { const b = document.querySelector('.fp-hit'); if (b && !b.hidden) b.click(); })()`
  // (the 3D site has no Skip button since 2026-12-12: SKIP=1 calls the flight's own quick landing)
  : process.env.SKIP ? `(() => { const b = document.querySelector('.ov-skip.on'); if (b) b.click(); else if (window.__flight?.started && !window.__flight.held) window.__flight.skip(); })()` : null;
for (let i = 0; i < 160; i++) { await sleep(250); if (go) await ev(go); if (!(await ev('document.documentElement.classList.contains("opening")'))) break; }
stages.push({ name: 'opening', t0: tOpen, t1: await tAt() });
await stage('rest', null, 3000);
const at = await ev(`(() => { const r = window.__stacks.rects(); const b = r.find((q) => q[0] > 300 && q[2] < 1200 && q[1] > 200 && q[3] < 700) || r[0]; return [Math.round((b[0] + b[2]) / 2), Math.round((b[1] + b[3]) / 2)]; })()`);
await stage('hover', async () => { await mouse('mouseMoved', at[0] - 40, at[1] + 60); await sleep(40); await mouse('mouseMoved', at[0], at[1]); });
await stage('leave', async () => { await mouse('mouseMoved', 1300, 700); });
await stage('click-stack', async () => { await mouse('mouseMoved', at[0], at[1]); await sleep(300); await mouse('mousePressed', at[0], at[1], { button: 'left', buttons: 1, clickCount: 1 }); await mouse('mouseReleased', at[0], at[1], { button: 'left', clickCount: 1 }); }, 3200);
// the held stack (glided in, lifted): a second click on it opens the gallery
const click = async ([x, y]) => { await mouse('mouseMoved', x, y); await sleep(300); await mouse('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 }); await mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 }); };
console.log('held:', await ev('window.__stacks.open?.s.place ?? null'), '· gallery:', await ev('!!document.querySelector(".pp-lightbox:not([hidden])")'));
const at2 = await ev(`(() => { const st = window.__stacks.open; const i = window.__stacks.STACKS.indexOf(st); const p = window.__stacks.map.latLngToContainerPoint(i); return [Math.round(p.x), Math.round(p.y - 40)]; })()`);
await stage('click-held', () => click(at2), 2500);
console.log('gallery after the 2nd click:', await ev('!!document.querySelector(".pp-lightbox:not([hidden])")'));
const key = async (k, code) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: 27 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: 27 }); };
await stage('esc', async () => { await key('Escape', 'Escape'); await sleep(400); if (await ev('!!document.querySelector(".pp-lightbox:not([hidden])")')) await key('Escape', 'Escape'); }, 3000);
await stage('wheel-in', async () => { await mouse('mouseMoved', 760, 430); for (let i = 0; i < 6; i++) { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 760, y: 430, deltaX: 0, deltaY: -120 }); await sleep(30); } }, 3000);
await stage('drag', async () => { await mouse('mousePressed', 700, 500, { button: 'left', buttons: 1, clickCount: 1 }); for (let i = 1; i <= 15; i++) { await mouse('mouseMoved', 700 + i * 14, 500 + i * 4, { buttons: 1 }); await sleep(30); } await mouse('mouseReleased', 910, 560, { button: 'left', clickCount: 1 }); await mouse('mouseMoved', 1300, 760); }, 3000);
await stage('esc-home', async () => { await key('Escape', 'Escape'); }, 3200);
await stage('dbl-off-land', async () => { await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 760, y: 430, deltaX: 0, deltaY: -600 }); await sleep(1500); for (const n of [1, 2]) { await mouse('mousePressed', 1400, 700, { button: 'left', buttons: 1, clickCount: n }); await mouse('mouseReleased', 1400, 700, { button: 'left', clickCount: n }); } }, 2500);
console.log('dist after the double click off the land:', await ev('window.__paper.tgt.dist.toFixed(2)'));
await stage('resize', async () => { await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 760, deviceScaleFactor: 1, mobile: false }); }, 2000);
const rec = await ev('window.__rec');
const rate = (a, b) => { const r = rec.filter((x) => x[0] >= a && x[0] <= b); if (r.length < 2) return null; const f = r[0], l = r.at(-1); const s = (l[0] - f[0]) / 1000; return [Math.round((l[1] - f[1]) / s), Math.round((l[2] - f[2]) / s)]; };
console.log('stage           draws/s early | late   (skipped/s late)');
for (const s of stages) { const e = rate(s.t0, s.t0 + 600), l = rate(s.t1 - 1000, s.t1); console.log(s.name.padEnd(14), String(e?.[0]).padStart(5), ' |', String(l?.[0]).padStart(5), `   (${l?.[1]})`); }
console.log(logs.length ? logs.join('\n') : 'no errors');
chrome.kill(); setTimeout(() => process.exit(0), 400);
