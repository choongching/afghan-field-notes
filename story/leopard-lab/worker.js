// Renders a leopard off the main thread: the kit's engine (engine.js, unchanged) for the
// engraved styles, and vector.js for the clean vector styles. They can be combined:
// with "Clean vector" on, the engine only adds its lines (no dots, outline or wear of its own).
importScripts('engine.js', 'vector.js');
const shapes = {};
onmessage = (e) => {
  const m = e.data;
  if (m.type === 'shape') { shapes[m.shape.name] = m.shape; return; }
  if (m.type === 'render') {
    const src = shapes[m.pose];
    if (!src) return postMessage({ id: m.id, error: 'shape not loaded: ' + m.pose });
    const t0 = performance.now();
    try {
      const p = m.params, out = { id: m.id, ink: '', paper: '', w: src.w, h: src.h };
      if (p.vector) {
        if (p.method !== 'none') {
          const r = Engrave.engrave(src, { ...p, outline: 0, dotMode: 'off', dots: 0, wear: 0 }, m.k, m.seed);
          out.ink = r.ink;
        }
        Object.assign(out, { vector: Vector.draw(src, p, m.k) });
      } else {
        const r = Engrave.engrave(src, p, m.k, m.seed);
        out.ink = r.ink; out.paper = r.paper;
      }
      out.ms = performance.now() - t0;
      postMessage(out);
    } catch (err) { postMessage({ id: m.id, error: String(err && err.message || err) }); }
  }
};
