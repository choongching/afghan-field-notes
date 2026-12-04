/* Opening scene — "I went to Afghanistan for snow leopards, instead I found …"
 *
 * One engraved print, drawn by engrave.js from the tone plates in plates.js. The print
 * is six cut-out layers (sky, mountains, town & fields, near ledge, the leopard,
 * the arch frame) engraved with one line screen, so it reads as one piece.
 * Scroll drives a GSAP timeline (ScrollTrigger + Lenis):
 *   1. the leopard walks off behind the pillar — gone;
 *   2. the camera pushes through the arch; each layer scales at its own rate (depth);
 *   3. the title arrives as the frame passes the screen edges.
 * `?p=0.5` holds a moment (for screenshots).
 */
(async () => {
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const canvas = document.getElementById('print');
  const eng = createEngraver(canvas, { ink: hex('#22356b'), paper: hex('#efe7d4'), desk: hex('#1b1a18') });
  const plates = await buildPlates();
  plates.forEach((p) => eng.addLayer(p));

  // how fast each layer grows relative to the frame (1 = with the frame)
  const RATE = [0.12, 0.22, 0.36, 0.55, 0.55, 1];
  const O = [300, 450];                     // zoom origin: centre of the arch window
  // the leopard stands on the near ledge: leopard space (paws at y 268) → stamp, scale K
  const K = 0.52, CAT = { x: 300 - 370 * K, y: 594 - 268 * K };
  const view = { z: 1, walk: 0 };

  // affine maps as [a,b,c,d,e,f]: x' = a x + c y + e, y' = b x + d y + f
  const scaleAbout = (s, o) => [1 / s, 0, 0, 1 / s, o[0] * (1 - 1 / s), o[1] * (1 - 1 / s)];
  const then = (A, B) => [ // B after A
    B[0] * A[0] + B[2] * A[1], B[1] * A[0] + B[3] * A[1],
    B[0] * A[2] + B[2] * A[3], B[1] * A[2] + B[3] * A[3],
    B[0] * A[4] + B[2] * A[5] + B[4], B[1] * A[4] + B[3] * A[5] + B[5]];

  function draw() {
    const W = innerWidth, H = innerHeight, unit = 0.74 * H / 860;
    const ox = W / 2 + (O[0] - 300) * unit, oy = H / 2 + (O[1] - 430) * unit;
    const toStamp = [1 / unit, 0, 0, 1 / unit, O[0] - ox / unit, O[1] - oy / unit];
    const layers = RATE.map((r) => ({ m: scaleAbout(1 + (view.z - 1) * r, O) }));
    // the leopard moves with the near ledge (layer 3) and walks off to the left
    const toCat = [1 / K, 0, 0, 1 / K, -(CAT.x - view.walk) / K, -CAT.y / K];
    layers[4].m = then(layers[3].m, toCat);
    eng.render({ toStamp, layers, clip: layers[5].m, clipBits: 0b011111 });
  }

  const title = document.getElementById('title'), cue = document.getElementById('cue');
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' }, onUpdate: draw });
  tl.to(cue, { opacity: 0, duration: 0.6 }, 0)
    // the leopard turns away into the mountains: it walks left, behind the pillar, gone
    .to(view, { walk: 300, duration: 2.4, ease: 'power1.in' }, 0.4)
    .to(view, { z: 1.9, duration: 2.6, ease: 'power1.inOut' }, 1.8)
    .to(view, { z: 11, duration: 4.2, ease: 'power3.in' }, 4.4)
    .fromTo(title, { opacity: 0, scale: 0.94, y: 14 }, { opacity: 1, scale: 1, y: 0, duration: 1.6, ease: 'power2.out' }, 5.6)
    .to({}, { duration: 1.2 });
  addEventListener('resize', draw);

  const held = new URLSearchParams(location.search).get('p');
  document.documentElement.classList.add('ready');
  if (held !== null) { tl.progress(+held); draw(); return; }

  gsap.registerPlugin(ScrollTrigger);
  const lenis = new Lenis({ lerp: 0.085 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  ScrollTrigger.create({ trigger: '.scroller', start: 'top top', end: 'bottom bottom', onUpdate: (st) => tl.progress(st.progress) });
  draw();
})();
