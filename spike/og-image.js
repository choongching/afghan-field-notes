// spike/og-image.html — the link preview's picture and line, shown as a shared link looks. Everything here is static:
// the pictures in spike/og/ were captured from the live site (1200×630); the pick goes into img/og.jpg + the meta tags.

const TITLE = 'Afghanistan field notes - Choong Ching, Teo'; // the user's mock, 2026-12-13 (was 'Afghanistan — Choong Ching, Teo')

const IMAGES = {
  land: ['F · The land alone', 'The user\'s mock, 2026-12-13: the 3D map\'s land alone, Kabul to the Wakhan, no frame or title.', './og/f-land.jpg', 'Photographs on a map of Afghanistan, Kabul to the Wakhan Corridor'],
  sky: ['A · Title in the sky', 'The first thing a visitor sees: "Field Notes from AFGHANISTAN" left hanging over the clouds.', './og/a-sky.jpg', 'Field Notes from Afghanistan, written in the sky over clouds'],
  skyCredit: ['B · Title in the sky + name', 'The same, with "Photographs by Choong Ching, Teo" written under it in the same hand.', './og/b-sky-credit.jpg', 'Field Notes from Afghanistan, photographs by Choong Ching, Teo, written in the sky over clouds'],
  map: ['C · The paper map (picked)', 'Now img/og.jpg (the user\'s pick, 2026-12-13). Where the visitor lands: the map at home in its frame, the photo stacks from Kabul to the Wakhan.', './og/c-map.jpg', 'Photographs pinned across a paper map of Afghanistan, Kabul to the Wakhan Corridor'],
  page: ['D · Title page', 'The site\'s paper in its frame: the title, the toranj and "Photographs by Choong Ching, Teo".', './og/d-title-page.jpg', 'Field Notes from Afghanistan, photographs by Choong Ching, Teo'],
  kabul: ['E · Up close at Kabul', 'The map leaned in on Kabul and Bamiyan: the prints themselves, bigger.', './og/e-kabul.jpg', 'Photographs on a paper map around Kabul and Bamiyan'],
  now: ['Before · the pencil map', 'What links showed until 2026-12-13: the old flat sketch map.', './og/old-pencil.jpg', 'A map of Afghanistan'],
};
const DESCS = {
  mock: ['Photographs from Afghanistan', 'The user\'s mock, 2026-12-13 (picked).'],
  now: ['Photographs, Kabul to the Wakhan Corridor.', 'The line until 2026-12-13.'],
  by: ['Photographs by Choong Ching, Teo, Kabul to the Wakhan Corridor.', 'Your name in the line too: what a search shows under the title.'],
  byFrom: ['Photographs by Choong Ching, Teo. From Kabul to the Wakhan Corridor.', 'The same, as two short sentences.'],
};

const pick = { image: 'map', description: 'mock' }; // the user's pick, pasted 2026-12-13
const $ = (s) => document.querySelector(s);

function render() {
  const [, , src] = IMAGES[pick.image];
  $('#bigImg').src = src; $('#smallImg').src = src;
  document.querySelectorAll('[data-k=title]').forEach((e) => (e.textContent = TITLE));
  document.querySelectorAll('[data-k=desc]').forEach((e) => (e.textContent = DESCS[pick.description][0]));
  document.querySelectorAll('#images button').forEach((b) => b.classList.toggle('on', b.dataset.k === pick.image));
  document.querySelectorAll('#descs button').forEach((b) => b.classList.toggle('on', b.dataset.k === pick.description));
  $('#out').textContent = JSON.stringify({ image: pick.image, imageAlt: IMAGES[pick.image][3], description: DESCS[pick.description][0] }, null, 2);
}

for (const [k, [name, note, src]] of Object.entries(IMAGES)) {
  const b = document.createElement('button'); b.dataset.k = k;
  const img = document.createElement('img'); img.src = src; img.alt = '';
  const span = document.createElement('span'); span.textContent = name;
  const small = document.createElement('small'); small.textContent = note; span.append(small);
  b.append(img, span); b.onclick = () => { pick.image = k; render(); };
  $('#images').append(b);
}
for (const [k, [line, note]] of Object.entries(DESCS)) {
  const b = document.createElement('button'); b.className = 'text'; b.dataset.k = k; b.textContent = line;
  const small = document.createElement('small'); small.textContent = note; b.append(small);
  b.onclick = () => { pick.description = k; render(); };
  $('#descs').append(b);
}
$('#copy').onclick = () => navigator.clipboard?.writeText($('#out').textContent).then(() => { $('#copy').textContent = 'Copied'; setTimeout(() => ($('#copy').textContent = 'Copy settings'), 1200); });
render();
