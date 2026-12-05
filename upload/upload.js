// The private photo upload page (upload/index.html). Talks only to tools/dev-server.mjs (`npm run dev`):
//   choose photos → each original goes to ~/.field-notes/originals at once (private; nothing public yet)
//   → pick a place + captions → "Put on the map" → the importer makes the public WebPs + data/photos.json
//   → the server redraws the map tiles in the background.
// Everything shown here goes in via textContent / element properties — never as markup.

const $ = (id) => document.getElementById(id);
const status = (msg, kind = '') => { $('status').textContent = msg; $('status').className = `status ${kind}`; };
const api = async (path, opts) => {
  const r = await fetch(path, opts);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || j.report || `failed (${r.status})`), { data: j });
  return j;
};
const el = (tag, props = {}, kids = []) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const root = (u) => new URL(u, `${location.origin}/`).href; // photos.json paths are relative to the site root

// ---- places the map knows ----
api('/api/photos/places').then(({ places }) => {
  $('places').append(...places.map((p) => el('option', { value: p.name, label: p.kind === 'province' ? `province · at ${p.at}` : p.kind === 'town' ? '' : p.kind })));
}).catch(() => status('The upload desk needs the dev server: run  npm run dev  and open http://localhost:5174/upload/', 'err'));

// ---- photos: each one is sent as soon as it's chosen ----
const items = []; // { card, id?, busy, failed, caption }
function addFiles(files) {
  for (const f of files) {
    if (!/^image\//.test(f.type)) continue;
    const url = URL.createObjectURL(f);
    const img = el('img', { src: url, alt: '', decoding: 'async' });
    img.onload = () => URL.revokeObjectURL(url);
    const cap = el('input', { type: 'text', placeholder: 'caption', maxLength: 80 });
    const st = el('div', { className: 'st', textContent: 'uploading…' });
    const x = el('button', { type: 'button', className: 'x', textContent: '×', title: 'leave this one out' });
    const card = el('div', { className: 'card' }, [el('div', { className: 'ph' }, [img]), cap, st, x]);
    const it = { card, cap, busy: true };
    items.push(it);
    x.onclick = () => { items.splice(items.indexOf(it), 1); card.remove(); ready(); };
    $('grid').append(card);
    upload(f, it, st);
  }
  ready();
}
let queue = Promise.resolve(); // one at a time: big files, a local server
function upload(file, it, st) {
  queue = queue.then(async () => {
    try {
      const r = await api('/api/photos/original', { method: 'POST', headers: { 'content-type': file.type || 'application/octet-stream' }, body: file });
      Object.assign(it, { id: r.id, busy: false });
      st.textContent = [`${r.w} × ${r.h}`, r.w < r.h ? 'portrait' : '', r.when, r.near ? `GPS: near ${r.near}` : 'no GPS'].filter(Boolean).join(' · ');
      if (r.near && !$('place').value) $('place').value = r.near; // a suggestion — change it freely
    } catch (e) {
      Object.assign(it, { busy: false, failed: true });
      st.textContent = e.message; st.classList.add('err');
    }
    ready();
  });
}
$('pick').onclick = () => $('files').click();
$('files').onchange = (e) => { addFiles(e.target.files); e.target.value = ''; };
const drop = $('drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); addFiles(e.dataTransfer.files); });

function ready() {
  const good = items.filter((i) => i.id && !i.failed);
  const busy = items.some((i) => i.busy);
  $('go').disabled = busy || !good.length || !$('place').value.trim();
  $('go').textContent = busy ? 'Uploading…' : good.length ? `Put ${good.length} photo${good.length > 1 ? 's' : ''} on the map` : 'Put on the map';
}
$('place').addEventListener('input', ready);

// ---- save the stop ----
$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const place = $('place').value.trim(); // the server finds the place ("Wardak province" → Wardak)
  const photos = items.filter((i) => i.id && !i.failed).map((i) => ({ id: i.id, caption: i.cap.value }));
  $('go').disabled = true;
  status(`Making the prints (resizing, removing GPS & camera data)… a few seconds per photo`);
  try {
    const r = await api('/api/photos/stop', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ place, title: $('title').value, photos }) });
    status(`Done — ${photos.length} photo${photos.length > 1 ? 's' : ''} at ${r.place}.`, 'ok');
    items.splice(0).forEach((i) => i.card.remove());
    $('title').value = '';
    show(r.stops);
    refresh();
  } catch (err) {
    status(`Something went wrong:\n${err.message}`, 'err');
  }
  ready();
});

// ---- what's on the map ----
function show(stops) {
  const box = $('stops');
  box.replaceChildren();
  if (!stops.length) { box.append(el('div', { className: 'empty', textContent: 'nothing yet — the map still shows placeholder photos' })); return; }
  for (const s of stops) {
    const rm = el('button', { type: 'button', className: 'quiet', textContent: 'Remove' });
    rm.onclick = async () => {
      if (!rm.classList.contains('sure')) { rm.classList.add('sure'); rm.textContent = 'Sure? Remove'; setTimeout(() => { rm.classList.remove('sure'); rm.textContent = 'Remove'; }, 4000); return; }
      rm.disabled = true;
      try { const r = await api(`/api/photos/stop/${encodeURIComponent(s.id)}`, { method: 'DELETE' }); show(r.stops); refresh(); } catch (err) { status(err.message, 'err'); rm.disabled = false; }
    };
    const strip = el('div', { className: 'strip' }, s.photos.filter((p) => p.thumb).map((p) => el('img', { src: root(p.thumb), alt: '', title: p.caption })));
    box.append(el('div', { className: 'stop' }, [
      el('div', {}, [el('b', { textContent: s.title || s.place }), el('div', { className: 'meta', textContent: [s.place, `${s.photos.length} photo${s.photos.length > 1 ? 's' : ''}`].filter(Boolean).join(' · ') })]),
      rm, strip]));
  }
}
let poll;
async function refresh() {
  clearTimeout(poll);
  try {
    const { stops, tiles } = await api('/api/photos/stops');
    show(stops);
    const t = $('tiles');
    t.classList.toggle('busy', tiles.state === 'running');
    t.textContent = tiles.off ? '' : tiles.state === 'running' ? 'Redrawing the map so the new stops get their markers… about 90 s'
      : tiles.last ? (tiles.last.ok ? `Map up to date (redrawn in ${tiles.last.secs} s) — reload the map with Cmd+Shift+R` : `Map redraw failed — ask Claude:\n${tiles.last.tail}`) : '';
    if (tiles.state === 'running') poll = setTimeout(refresh, 4000);
  } catch { /* server not running: the places error above already says so */ }
}
refresh();
