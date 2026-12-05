// Background music (js/music.js) in headless Chrome: real clicks (sticky user activation), then the player's state
// every 2.5 s — music classes, on, activation, YouTube state (1 = playing, 5 = cued, -1 = unstarted), time, volume.
//   node music-check.mjs <url> <clickSkip 0|1> <secs>
//   node music-check.mjs "http://localhost:5173/index.html" 1 20            # Skip clicked → fades in by itself
//   CLICKMUSIC=1 node music-check.mjs "http://localhost:5173/index.html?nooverture" 0 12   # "Play music?" → press ♪
//   SHOT=<scratchpad>/m.png …  saves a screenshot before the ♪ press
// Use localhost (not 127.0.0.1) and keep the normal-Chrome user agent below: YouTube answers the headless UA / an IP
// origin with error 150 ("embedding not allowed") and nothing plays.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const [url, click = '1', secs = '25'] = process.argv.slice(2);
const port = 9333 + Math.floor(Math.random() * 500);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--autoplay-policy=document-user-activation-required',
  '--window-size=1440,860', '--user-agent=Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/live-chrome-${port}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs;
for (let i = 0; i < 40 && !tabs; i++) { await sleep(150); tabs = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(), logs = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend.get(d.id)?.(d);
  if (d.method === 'Runtime.exceptionThrown') logs.push(`exception: ${d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text}`);
  if (d.method === 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(`${d.params.type}: ${d.params.args.map((a) => a.value ?? a.description).join(' ')}`);
  if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') logs.push(`log: ${d.params.entry.text} ${d.params.entry.url || ''}`); };
const send = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable');
await send('Page.navigate', { url });
const STATE = `(() => { const m = document.getElementById('music'), M = window.__music, p = M?.yt.player;
  return { t: +performance.now().toFixed(0), cls: m.className, hidden: m.hidden, on: M?.on, act: navigator.userActivation.hasBeenActive,
    yt: p?.getPlayerState?.(), at: p?.getCurrentTime?.()?.toFixed(1), vol: p?.getVolume?.(), iframe: !!m.querySelector('iframe'), html: document.documentElement.className }; })()`;
if (click === '1') {
  await sleep(3500);
  const r = await ev(`(() => { const b = document.getElementById('ovSkip').getBoundingClientRect(); return [b.x + b.width/2, b.y + b.height/2]; })()`);
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: r[0], y: r[1], button: 'left', clickCount: 1 });
  console.log('clicked Skip at', r);
}
for (let s = 0; s < +secs; s += 2.5) { await sleep(2500); console.log(JSON.stringify(await ev(STATE))); }
if (process.env.SHOT) fs.writeFileSync(process.env.SHOT, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
if (process.env.CLICKMUSIC) {
  const r = await ev(`(() => { const b = document.querySelector('.fc-music').getBoundingClientRect(); return [b.x + b.width/2, b.y + b.height/2]; })()`);
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: r[0], y: r[1], button: 'left', clickCount: 1 });
  console.log('clicked ♪');
  for (let s = 0; s < 10; s += 2.5) { await sleep(2500); console.log(JSON.stringify(await ev(STATE))); }
}
console.log(logs.join('\n'));
chrome.kill();
chrome.on('exit', () => { try { fs.rmSync(`/tmp/live-chrome-${port}`, { recursive: true, force: true }); } catch {} process.exit(0); });
setTimeout(() => process.exit(0), 3000);
