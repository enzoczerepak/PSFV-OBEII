/* Zoom y desplazamiento de planos SVG por viewBox, igual en todas las pantallas:
   rueda del mouse (acerca hacia el cursor, suave con touchpad), arrastre con mouse, dedo o lápiz, pellizco con dos dedos
   y doble clic para acercar. Los límites se respetan sin que el plano salte. Los eventos se atan al SVG (no a la ventana),
   así no se acumulan al redibujar la pantalla; si el mouse se suelta fuera, el arrastre termina igual.
   o = { get: () => [x, y, w, h], set: (vb) => {}, minW, maxW, dbl = true, marca: elemento donde avisar _drag }
   Devuelve { zoom(f, cx, cy), en(e) } — f < 1 acerca, f > 1 aleja; en(e) pasa un evento a coordenadas del plano. */
function panZoom(svg, o) {
  if (!svg) return null;
  if (svg._pz) svg._pz.off();
  svg.style.touchAction = 'none';
  const lim = (w) => Math.max(o.minW || 0, Math.min(o.maxW || Infinity, w));
  const en = (cx, cy, vb) => { const r = svg.getBoundingClientRect(), k = Math.max(vb[2] / r.width, vb[3] / r.height), ox = (r.width * k - vb[2]) / 2, oy = (r.height * k - vb[3]) / 2;
    return [vb[0] - ox + (cx - r.left) * k, vb[1] - oy + (cy - r.top) * k, k]; };
  const escala = (vb, f, px, py) => { const w = lim(vb[2] * f), g = w / vb[2]; return [px - (px - vb[0]) * g, py - (py - vb[1]) * g, vb[2] * g, vb[3] * g]; };
  const zoom = (f, cx, cy) => { const vb = o.get(); if (cx == null) { cx = vb[0] + vb[2] / 2; cy = vb[1] + vb[3] / 2; } o.set(escala(vb, f, cx, cy)); };
  const marca = (v) => { svg._drag = v; if (o.marca) o.marca._drag = v; };
  const H = {};
  H.wheel = (e) => { e.preventDefault(); let dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1); dy = Math.max(-240, Math.min(240, dy));
    const vb = o.get(), [x, y] = en(e.clientX, e.clientY, vb); o.set(escala(vb, Math.exp(dy * 0.0019), x, y)); };
  H.dblclick = (e) => { if (o.dbl === false) return; e.preventDefault(); const vb = o.get(), [x, y] = en(e.clientX, e.clientY, vb); o.set(escala(vb, 0.5, x, y)); };
  const P = new Map(); let d = null;
  const base = () => { const L = [...P.values()]; const vb = o.get().slice();
    if (L.length >= 2) { const [a, b] = L, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; d = { pinch: true, dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx, my, vb, p: en(mx, my, vb), mov: true }; }
    else if (L.length === 1) d = { x: L[0].x, y: L[0].y, vb, k: en(L[0].x, L[0].y, vb)[2], mov: d ? d.mov : false };
    else d = null; };
  H.pointerdown = (e) => { if (e.pointerType === 'mouse' && e.button !== 0) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 1) marca(false); base(); };
  H.pointermove = (e) => {
    if (!P.has(e.pointerId)) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) { H.pointerup(e); return; } // se soltó fuera del plano
    P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (!d) return;
    if (d.pinch && P.size >= 2) { const [a, b] = [...P.values()], dist = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const v = escala(d.vb, d.dist / dist, d.p[0], d.p[1]), k = Math.max(v[2] / svg.getBoundingClientRect().width, v[3] / svg.getBoundingClientRect().height);
      o.set([v[0] - (mx - d.mx) * k, v[1] - (my - d.my) * k, v[2], v[3]]); marca(true); return; }
    const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.mov && Math.hypot(dx, dy) < 5) return;
    if (!d.mov) { d.mov = true; marca(true); svg.classList.add('arr'); try { svg.setPointerCapture(e.pointerId); } catch (_) {} }
    o.set([d.vb[0] - dx * d.k, d.vb[1] - dy * d.k, d.vb[2], d.vb[3]]);
  };
  H.pointerup = (e) => { if (!P.has(e.pointerId)) return; P.delete(e.pointerId); const mov = d && d.mov; if (P.size) { base(); return; }
    d = null; svg.classList.remove('arr'); if (mov) setTimeout(() => marca(false), 0); };
  H.pointercancel = H.pointerup; H.lostpointercapture = (e) => { if (P.has(e.pointerId) && !(e.buttons & 1)) H.pointerup(e); };
  const opts = { wheel: { passive: false } };
  Object.entries(H).forEach(([k, f]) => svg.addEventListener(k, f, opts[k]));
  // el clic que termina un arrastre no cuenta como clic
  H.click = (e) => { if (svg._drag) { e.stopPropagation(); e.preventDefault(); marca(false); } }; svg.addEventListener('click', H.click, true);
  svg._pz = { zoom, off: () => { Object.entries(H).forEach(([k, f]) => svg.removeEventListener(k, f, k === 'click' ? true : opts[k])); } };
  return { zoom, en: (e) => en(e.clientX, e.clientY, o.get()) };
}
