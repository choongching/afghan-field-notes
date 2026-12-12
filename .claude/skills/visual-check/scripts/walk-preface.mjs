// node walk-preface.mjs <url> <outdir> — the site's opening, the Preface (js/map3d/preface.js), end to end on the real GPU:
// screenshots at every stage (1-sky · 2-writing · 3-written · 4/5/6-move · 7-opening · 8-open-waiting · 9-folding ·
// 10/11-down · 12-handover · 13-after-0…15 every ~0.3 s through the hand-over to the map · 14-map), a JSON state line per
// shot (pf.t, its T() schedule, the map flight's t, the html classes, the Preface canvas' opacity) and any page errors.
// It presses "continue" (pf.press()) 1.5 s after the letter waits. Works on the live site too:
//   node walk-preface.mjs "https://afghan-field-notes.pages.dev/?nomusic" <scratchpad>/live
// Lay the shots out as a contact sheet (PIL) to read them at once. Shot names are by stage, not order: at short
// timings a later stage's moment can come first.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const [url, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const port = 9333 + Math.floor(Math.random() * 500);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--enable-gpu-rasterization', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required',
  '--hide-scrollbars', '--window-size=1440,860', `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/live-chrome-${port}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs;
for (let i = 0; i < 40 && !tabs; i++) { await sleep(150); tabs = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(), logs = [];
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id) pend.get(d.id)?.(d);
  if (d.method === 'Runtime.exceptionThrown') logs.push(`exception: ${d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text}`);
  if (d.method === 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(`${d.params.type}: ${d.params.args.map((a) => a.value ?? a.description).join(' ')}`);
};
const send = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
const shot = async (name) => fs.writeFileSync(`${out}/${name}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
await send('Runtime.enable'); await send('Page.enable');
await send('Page.navigate', { url });
const t0 = Date.now();
const state = () => ev(`(() => { const p = window.__preface, f = window.__flight; return { s: +((performance.now()/1000).toFixed(1)), pt: p ? +p.t.toFixed(2) : null, T: p ? Object.fromEntries(Object.entries(p.T()).map(([k, v]) => [k, +v.toFixed(2)])) : null, waiting: p?.waiting, ft: f ? +f.t.toFixed(2) : null, cls: document.documentElement.className, pc: !!document.getElementById('preface'), op: document.getElementById('preface') ? getComputedStyle(document.getElementById('preface')).opacity : null }; })()`);
const shots = new Set();
let pressed = false, after = null;
for (let i = 0; i < 400; i++) {
  const st = await state();
  const T = st?.T;
  if (T) {
    for (const [name, at] of [['1-sky', 0.5], ['2-writing', T.titleAt + 1.5], ['3-written', T.moveAt - 0.1], ['4-move-a', T.moveAt + 1.2], ['5-move-b', T.moveAt + 2.4], ['6-move-c', T.moveAt + 3.6], ['7-opening', T.openAt + 0.8]]) {
      if (!shots.has(name) && st.pt >= at) { shots.add(name); await shot(name); console.log(name, JSON.stringify(st)); }
    }
    if (st.waiting && !pressed) { await sleep(1500); await shot('8-open-waiting'); console.log('waiting', JSON.stringify(st)); await ev('window.__preface.press()'); pressed = true; }
    if (pressed) for (const [name, at] of [['9-folding', T.holdEnd + 0.6], ['10-down-a', T.downAt + 1], ['11-down-b', T.downAt + 2.2]]) {
      if (!shots.has(name) && st.pt >= at) { shots.add(name); await shot(name); console.log(name, JSON.stringify(st)); }
    }
  }
  if (pressed && st && !st.pc && after === null) after = Date.now();
  if (pressed && st?.cls?.includes('m3d-live') && !shots.has('12-handover')) { shots.add('12-handover'); await shot('12-handover'); console.log('handover', JSON.stringify(st)); }
  if (shots.has('12-handover')) {
    const k = [...shots].filter((s) => s.startsWith('13-')).length;
    if (k < 16) { await sleep(60); const s2 = await state(); await shot(`13-after-${k}`); shots.add(`13-after-${k}`); console.log(`13-after-${k}`, JSON.stringify(s2)); continue; }
  }
  if (after && Date.now() - after > 9000) { await shot('14-map'); console.log('end', JSON.stringify(st)); break; }
  if (Date.now() - t0 > 120000) { await shot('timeout'); console.log('timeout', JSON.stringify(st)); break; }
  await sleep(100);
}
if (logs.length) console.log(logs.join('\n'));
chrome.kill();
setTimeout(() => process.exit(0), 1000);
