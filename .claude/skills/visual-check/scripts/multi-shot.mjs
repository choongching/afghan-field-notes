// One page load, many stills: for each step of a plan, evaluate a JS snippet in the page (pick an option, set knobs, seek a
// clock), wait, screenshot — then a labelled contact sheet (2 per row). Real GPU (WebGL 2 pages: the 3D map, its spikes).
//   node multi-shot.mjs "<path-or-url>" <outdir> <plan.json>
//   plan.json: [{ "name": "e_11.6", "js": "__fold.playing = false; __fold.seek(11.6)", "wait": 700 }, …]
//   env: SIZE=1200x720 · LOAD=10000 (ms after navigation before the first step) · SHEET=0 (no contact sheet)
// Run one at a time: parallel GPU Chromes starve each other (blank pages). Prints each step's result and page errors.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
let [url, out, planFile] = process.argv.slice(2);
if (!url || !out || !planFile) { console.error('usage: node multi-shot.mjs <path-or-url> <outdir> <plan.json>'); process.exit(2); }
if (!/^https?:/.test(url)) url = `http://localhost:5173/${url.replace(/^\//, '')}`;
const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
const [w, h] = (process.env.SIZE || '1200x720').split('x');
const port = 9333 + Math.floor(Math.random() * 500);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--enable-gpu-rasterization', '--ignore-gpu-blocklist',
  '--hide-scrollbars', `--window-size=${w},${h}`, '--force-device-scale-factor=1', `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/live-chrome-${port}`, 'about:blank'], { stdio: 'ignore' });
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
await send('Runtime.enable'); await send('Page.enable');
await send('Page.navigate', { url });
await sleep(+(process.env.LOAD || 10000));
fs.mkdirSync(out, { recursive: true });
const names = [];
for (const step of plan) {
  const expr = `(async () => { const r = await (async () => { ${step.js || ''} })(); await new Promise((ok) => setTimeout(ok, ${+step.wait || 700})); return r ?? null; })()`;
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  fs.writeFileSync(`${out}/${step.name}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
  names.push(step.name);
  console.log(step.name, JSON.stringify(r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description ?? null));
}
if (logs.length) console.log(logs.join('\n'));
chrome.kill();
if (process.env.SHEET !== '0') { // a contact sheet: 2 per row, 600×360 each, labelled (needs python3 + Pillow)
  const py = `import sys\nfrom PIL import Image, ImageDraw\nd, names = sys.argv[1], sys.argv[2:]\nims = [Image.open(f'{d}/{n}.png').convert('RGB').resize((600, 360)) for n in names]\nsheet = Image.new('RGB', (1200, 360 * ((len(ims) + 1) // 2)), 'white')\nfor i, im in enumerate(ims):\n    ImageDraw.Draw(im).text((8, 8), names[i], fill=(200, 0, 0)); sheet.paste(im, ((i % 2) * 600, (i // 2) * 360))\nsheet.save(f'{d}/sheet.png')\n`;
  const r = spawnSync('python3', ['-c', py, out, ...names], { encoding: 'utf8', cwd: out });
  console.log(r.status === 0 ? `sheet: ${out}/sheet.png` : `no sheet (${(r.stderr || '').trim().split('\n').pop()})`);
}
chrome.on('exit', () => { try { fs.rmSync(`/tmp/live-chrome-${port}`, { recursive: true, force: true }); } catch {} process.exit(0); });
setTimeout(() => process.exit(0), 3000);
