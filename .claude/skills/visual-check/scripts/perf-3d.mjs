// node perf-3d.mjs <url> <fast|slow4g|none> → for index.html, the 3D front page (real GPU: the 3D page needs WebGL 2, perf.mjs runs without):
//   every failed request, marks (overture_plays · skip_clicked · engine_built · stacks_mounted · map_live · opening_done),
//   long tasks, rAF frame gaps > 40 ms (= visible hitches in the story), fps idle/moving, request KB by category.
// env: REDUCED=1 · SKIP=1 (click Skip the moment it shows; on the 3D site, which has none, __flight.skip()) · EARLY=1 (stop once the overture plays: its start time) ·
//   CAP=ms (how long to wait for the opening to end; the whole story is ~85 s) · WAIT · LIST=1 (waterfall) · CPU=4
import { spawn } from 'node:child_process';
const [url, prof = 'fast'] = process.argv.slice(2);
const NET = { fast: { latency: 20, downloadThroughput: 30e6 / 8, uploadThroughput: 10e6 / 8 }, slow4g: { latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 0.75e6 / 8 }, none: null }[prof];
const port = 9300 + Math.floor(Math.random() * 300);
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--enable-gpu-rasterization', '--ignore-gpu-blocklist', '--window-size=1440,860', '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=/tmp/perf3d-${port}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs; for (let i = 0; i < 40 && !tabs; i++) { await sleep(150); tabs = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); const reqs = new Map(); let t0 = 0; const logs = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) return pend.get(d.id)?.(d);
  const p = d.params;
  if (d.method === 'Network.requestWillBeSent') { if (!t0) t0 = p.timestamp; reqs.set(p.requestId, { url: p.request.url, start: p.timestamp }); }
  if (d.method === 'Network.responseReceived') { const r = reqs.get(p.requestId); if (r) r.status = p.response.status; }
  if (d.method === 'Network.loadingFinished') { const r = reqs.get(p.requestId); if (r) { r.end = p.timestamp; r.bytes = p.encodedDataLength; } }
  if (d.method === 'Network.loadingFailed') { const r = reqs.get(p.requestId); if (r) { r.failed = p.errorText; r.end = p.timestamp; } }
  if (d.method === 'Runtime.consoleAPICalled' && /error|warn/.test(p.type)) logs.push(`${p.type}: ${p.args.map((a) => a.value ?? a.description).join(' ')}`.slice(0, 200));
  if (d.method === 'Runtime.exceptionThrown') logs.push(`EXC: ${p.exceptionDetails.exception?.description || p.exceptionDetails.text}`.slice(0, 300));
};
const send = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value;
await send('Network.enable'); await send('Page.enable'); await send('Runtime.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
if (NET) await send('Network.emulateNetworkConditions', { offline: false, ...NET });
if (process.env.CPU) await send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
if (process.env.REDUCED) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__marks = {}; const mark = (k) => { window.__marks[k] ??= Math.round(performance.now()); };
  new MutationObserver(() => { const c = document.documentElement.className;
    if (c.includes('m3d-live') || c.includes('op-play')) mark('map_live'); if (window.__marks.map_live && !c.includes('op-drawing') && !c.includes('m3d-live')) mark('drawing_done'); if (window.__marks.map_live && !c.includes('opening')) mark('opening_done');
    const p = document.getElementById('preload'); if (p && p.classList.contains('out')) mark('preloader_out'); }).observe(document, { attributes: true, subtree: true, attributeFilter: ['class'] });
  setInterval(() => { if (window.__paper) mark('engine_built'); if (window.__stacks) mark('stacks_mounted'); if (window.__overture?.playing) mark('overture_plays'); const b = document.getElementById('ovSkip');
    if (b?.classList.contains('on')) { mark('skip_shown'); if (${process.env.SKIP ? 'true' : 'false'} && !window.__marks.skip_clicked) { mark('skip_clicked'); b.click(); } }
    // (no Skip button on the 3D site since 2026-12-12: SKIP=1 calls the flight's own quick landing once it has started)
    else if (!b && ${process.env.SKIP ? 'true' : 'false'} && !window.__marks.skip_clicked && window.__flight?.started && !window.__flight.held) { mark('skip_clicked'); window.__flight.skip(); } }, 50);
  window.__gaps = []; { let lastF = 0; const g = (now) => { if (lastF && now - lastF > 40) window.__gaps.push([Math.round(lastF), Math.round(now - lastF)]); lastF = now; requestAnimationFrame(g); }; requestAnimationFrame(g); }
  window.__lt = 0; window.__ltMax = 0; window.__lts = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__lt += e.duration - 50; window.__ltMax = Math.max(window.__ltMax, e.duration); window.__lts.push([Math.round(e.startTime), Math.round(e.duration)]); } }).observe({ type: 'longtask', buffered: true });
` });
await send('Page.navigate', { url });
// wait until the opening is over (or a cap)
const cap = +(process.env.CAP || (prof === 'slow4g' ? 90000 : 45000)); const tStart = Date.now();
while (Date.now() - tStart < cap) { await sleep(500); const m = await ev('JSON.stringify(window.__marks||{})'); if (process.env.EARLY && m && JSON.parse(m).overture_plays) { console.log('EARLY', m); chrome.kill(); process.exit(0); } if (m && JSON.parse(m).opening_done) break; if (m && JSON.parse(m).map_live && process.env.REDUCED) break; if (m && JSON.parse(m).drawing_done && !JSON.parse(m).map_live) { await sleep(4000); break; } }
await sleep(+(process.env.WAIT || 1500));
const fpsOf = (moving) => ev(`new Promise((ok) => { const pm = window.__paper; let n = 0, t0 = performance.now(), a = pm?.tgt?.azim ?? 0;
  const f = (now) => { n++; if (${moving}) pm.tgt.azim = a + (now - t0) / 3000 * 25; if (now - t0 < 3000) requestAnimationFrame(f); else { if (${moving}) pm.tgt.azim = a; ok(Math.round(n * 1000 / (now - t0))); } }; requestAnimationFrame(f); })`);
const has3d = await ev('!!window.__paper');
const idle = has3d ? await fpsOf(false) : null, moving = has3d ? await fpsOf(true) : null;
// GPU work per frame: time the engine's frame (render submitted + finished via gl.finish) over 60 frames
const gpu = !has3d ? null : await ev(`new Promise((ok) => { const pm = window.__paper, r = pm.renderer, gl = r.getContext(); const ts = []; let n = 0;
  const f = () => { const t = performance.now(); gl.finish(); ts.push(performance.now() - t); if (++n < 60) requestAnimationFrame(f); else { ts.sort((a,b)=>a-b); ok({ finishMedMs: +ts[30].toFixed(2), finishP90Ms: +ts[54].toFixed(2), info: r.info.memory, calls: r.info.render.calls, tris: r.info.render.triangles, px: [r.domElement.width, r.domElement.height] }); } };
  requestAnimationFrame(f); })`);
const heap = await ev('Math.round(performance.memory.usedJSHeapSize/1048576)');
const st = JSON.parse(await ev(`JSON.stringify({ marks: window.__marks, longTaskMs: Math.round(window.__lt), longTaskMax: Math.round(window.__ltMax), longTasks: window.__lts.slice(0, 40), gaps: window.__gaps.filter((g) => g[1] > 40).slice(0, 60), url: location.pathname })`));
const all = [...reqs.values()];
const bad = all.filter((r) => r.failed || r.status >= 400);
const cat = (u) => /three-0/.test(u) ? 'three.js' : /\/data\//.test(u) ? 'data' : /\/tiles\/intro\//.test(u) ? 'intro plates' : /\/tiles\//.test(u) ? 'tiles' : /local-r2/.test(u) ? 'photos' : /fonts\.(googleapis|gstatic)/.test(u) ? 'google fonts' : /\/fonts\//.test(u) ? 'own fonts' : /youtube|ytimg|google/.test(u) ? 'youtube' : /\.m?js$/.test(u.split('?')[0]) ? 'own js' : 'other';
const by = {}; for (const r of all.filter((r) => r.end)) { const k = cat(r.url); by[k] ??= { n: 0, kb: 0, lastMs: 0 }; by[k].n++; by[k].kb += (r.bytes || 0) / 1024; by[k].lastMs = Math.max(by[k].lastMs, Math.round((r.end - t0) * 1000)); }
for (const k in by) by[k].kb = Math.round(by[k].kb);
console.log(prof, process.env.REDUCED ? 'REDUCED' : '', url);
console.log(JSON.stringify({ ...st, fpsIdle: idle, fpsMoving: moving, heapMB: heap, gpu }));
console.log('total', all.length, 'requests', Math.round(all.reduce((s, r) => s + (r.bytes || 0), 0) / 1024), 'KB');
console.table(by);
console.log('FAILED:', bad.length ? bad.map((r) => `${r.status || r.failed} ${r.url}`).join('\n  ') : 'none');
console.log('console:', logs.length ? '\n  ' + logs.join('\n  ') : 'clean');
if (process.env.LIST) for (const r of all.filter((r) => r.end).sort((a, b) => a.start - b.start)) console.log(String(Math.round((r.start - t0) * 1000)).padStart(6), String(Math.round((r.end - t0) * 1000)).padStart(6), String(Math.round((r.bytes || 0) / 1024)).padStart(5) + 'K', r.url.replace(/^https?:\/\/127.0.0.1:\d+/, '').slice(0, 90));
chrome.kill(); setTimeout(() => process.exit(0), 500);
