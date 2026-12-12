// The handwritten title in the sky, in the letter's own scene (js/map3d/letter-flight.js, entry title 'sky' | 'card';
// js/map3d/letter-entry.js). The user, 2026-12-12: the title on its paper page and the sky flying in as a picture looked
// like "some kind of window entering another new world … different feel and texture and different color mode": "place the
// big intro Title part to be part of the paper folding scene too … from the same universe and same sky".
// The overture's own title canvas (js/overture.js: written, then unwritten, by the scribbling hand) is the texture of a
// plane hanging in the sky, in the letter's frame, in front of the clouds:
//   'sky'   the ink alone, in the air
//   'card'  on a sheet of the letter's own paper (its colour and tooth, its light), left blank in the sky once unwritten
// The texture is uploaded only when the hand has drawn (the overture clears the canvas before each drawing).
//
// const st = createSkyTitle(pm, { canvas, mode, light, rough })
//   st.group (placed by the flight) · st.mesh · st.aspect · st.cssH (the title's height on the page, css px) · st.update() · st.dispose()
export const CARD_PAD = 0.2; // the sheet's margin round the title, × the title canvas's height

export function createSkyTitle(pm, { canvas, mode = 'sky', light = 0.62, rough = 0.9 }) {
  const { THREE } = pm;
  const g = canvas.getContext('2d');
  let dirty = true;
  const clear = g.clearRect.bind(g);
  g.clearRect = (...a) => { dirty = true; return clear(...a); };

  const card = mode === 'card';
  const out = card ? document.createElement('canvas') : canvas, og = card ? out.getContext('2d') : null;
  let paper = null, size = '';
  function paint() { // the letter's paper (js/map3d/fold-sheet.js): its colour and a fine tooth
    const pad = Math.round(canvas.height * CARD_PAD);
    out.width = canvas.width + 2 * pad; out.height = canvas.height + 2 * pad;
    paper = document.createElement('canvas'); paper.width = out.width; paper.height = out.height;
    const pg = paper.getContext('2d'), tooth = document.createElement('canvas'); tooth.width = tooth.height = 256;
    const tg = tooth.getContext('2d'), id = tg.createImageData(256, 256);
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < id.data.length; i += 4) { const v = rnd() < 0.5 ? 0 : 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 8 + rnd() * 10; }
    tg.putImageData(id, 0, 0);
    pg.fillStyle = '#ebe7dd'; pg.fillRect(0, 0, paper.width, paper.height);
    pg.fillStyle = pg.createPattern(tooth, 'repeat'); pg.fillRect(0, 0, paper.width, paper.height);
  }

  let tex = null;
  const mat = card
    ? new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: light, roughness: rough, metalness: 0, side: THREE.DoubleSide, fog: false, transparent: true, forceSinglePass: true })
    : new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, fog: false }); // (depth written: the depth of field keeps it sharp)
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.renderOrder = 1003; mesh.frustumCulled = false; // after the clouds' composites, as the letter
  const group = new THREE.Group(); group.add(mesh);

  const api = {
    group, mesh,
    get aspect() { return out.width / Math.max(1, out.height); },
    get cssH() { return (parseFloat(canvas.style.height) || canvas.height / 2) * (card ? 1 + 2 * CARD_PAD : 1); },
    update() {
      const k = `${canvas.width}x${canvas.height}`;
      if (k !== size) { // (re)built: the overture lays the title out again on a resize
        size = k; if (card) paint();
        tex?.dispose(); tex = new THREE.CanvasTexture(out); tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, pm.renderer.capabilities.getMaxAnisotropy());
        mat.map = tex; if (card) mat.emissiveMap = tex; mat.needsUpdate = true; dirty = true;
      }
      if (!dirty) return;
      dirty = false;
      if (card) { const pad = (out.width - canvas.width) / 2; og.drawImage(paper, 0, 0); og.drawImage(canvas, pad, pad); }
      tex.needsUpdate = true;
    },
    dispose() { g.clearRect = clear; tex?.dispose(); mat.dispose(); mesh.geometry.dispose(); },
  };
  return api;
}
