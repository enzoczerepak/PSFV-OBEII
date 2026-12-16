/* PSFV-OBE II · Planos y gráficos de avance de hincado y de distribución en campo.
   - Plano de avance de hincado (Avance de hincado y Avance de obra): cada tracker pintado según su estado.
   - Plano de distribución (Distribución por tracker y Avance de obra): hincas y tubos de torque dejados junto a cada tracker.
   - Ritmo de hincado: hincas por día (la métrica del frente), con acumulado y promedio. */

const HM_COL = { ok: '#2e9e6a', ult: '#f28e2b', par: '#2e9e6a', pend: '#d9dee6', dAmb: '#00939a', dH: '#7c5cbf', dT: '#d9952a' };

// estado de hincado de un tracker: ok (completo), par (a medio hincar, fr = fracción), '' (sin hincar) y su fecha
function hmEst(t) {
  const H = S.hincado || {}, av = (H.avance || {})[t.id];
  if (av) return { st: 'ok', fr: 1, f: av.f || '', f0: av.hd && av.hd.length ? av.hd.slice().sort()[0] : av.f || '' };
  const n = typeof hpHechas === 'function' ? hpHechas(t.id) : 0;
  if (n) { const fs = (((H.parc || {})[t.id] || {}).h || []).filter(Boolean).sort(), tot = nHincas(t) || n; return { st: 'par', fr: Math.min(1, n / tot), f: fs[fs.length - 1] || '', f0: fs[0] || '', n }; }
  return { st: '', fr: 0, f: '' };
}
// hincas por día (todas las fechas con hincado, completo o a medio hincar)
function hmRitmo() {
  const H = S.hincado || {}, fs = new Set();
  Object.values(H.avance || {}).forEach((v) => { if (v && v.f) fs.add(v.f); (v && v.hd || []).forEach((x) => x && fs.add(x)); });
  Object.values(H.parc || {}).forEach((v) => (v.h || []).forEach((x) => x && fs.add(x)));
  const by = new Map(); [...fs].sort().forEach((f) => { const n = hincDia(f).hincas; if (n > 0) by.set(f, n); });
  const ds = [...by.keys()], vals = ds.map((f) => by.get(f)), tot = vals.reduce((a, b) => a + b, 0);
  const u7 = vals.slice(-7), prom7 = u7.length ? u7.reduce((a, b) => a + b, 0) / u7.length : 0;
  return { by, ds, tot, dias: ds.length, prom: ds.length ? tot / ds.length : 0, prom7, ult: ds.length ? { f: ds[ds.length - 1], n: vals[vals.length - 1] } : null, max: vals.length ? Math.max(...vals) : 0 };
}
// distribución por tracker: trackers por día
function hmDistDia() {
  const D = ((S.hincado || {}).dist) || {}, h = new Map(), t = new Map();
  Object.values(D).forEach((v) => { if (v.h) h.set(v.h, (h.get(v.h) || 0) + 1); if (v.t) t.set(v.t, (t.get(v.t) || 0) + 1); });
  return { h, t };
}
// avance por sector y total: hincado y distribución de hincas medidos en hincas (dhH = hincas de los trackers con las hincas distribuidas, así se comparan con el hincado);
// distribución de tubos de torque medida en tubos (dtT de nt), con la misma lógica
function hmPorSector() {
  const P = window.PLANO, H = S.hincado || {}, D = H.dist || {}, out = {}, tot = { n: 0, hin: 0, hinH: 0, trkH: 0, par: 0, dh: 0, dhH: 0, dt: 0, nt: 0, dtT: 0, dok: 0 };
  P.trk.forEach((t) => { const s = (out[t.s] = out[t.s] || { n: 0, hin: 0, hinH: 0, trkH: 0, par: 0, dh: 0, dhH: 0, dt: 0, nt: 0, dtT: 0, dok: 0 }), e = hmEst(t), nh = nHincas(t), ntb = typeof nTubosT === 'function' ? nTubosT(t) : 0, d = D[t.id] || {};
    [s, tot].forEach((o) => { o.n++; o.hin += nh; o.hinH += e.st === 'ok' ? nh : e.st === 'par' ? e.n : 0; if (e.st === 'ok') o.trkH++; if (e.st === 'par') o.par++; if (d.h) { o.dh++; o.dhH += nh; } o.nt += ntb; if (d.t) { o.dt++; o.dtT += ntb; } if (d.h && d.t) o.dok++; }); });
  return { sec: out, tot };
}
const hmPc = (a, b) => (b ? (a / b) * 100 : 0);

// ---------- plano SVG ----------
// modo: 'hinc' (estado o fecha) | 'dist' (ambos, solo hincas o solo tubos) · o.sec: sector a enfocar · o.mini: sin interacción
function hmMapaSVG(modo, o = {}) {
  const P = window.PLANO; if (!P) return '';
  const H = S.hincado || {}, D = H.dist || {}, PS = hmPorSector();
  const sects = P.sect || [], foco = o.sec && o.sec !== 'all' ? sects.find((s) => String(s.n) === String(o.sec)) : null;
  const pts = foco ? foco.p : sects.length ? sects.flatMap((s) => s.p) : P.trk.flatMap((t) => [[t.x - t.w / 2, t.y - t.h / 2], [t.x + t.w / 2, t.y + t.h / 2]]);
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), m = foco ? 12 : 20;
  const vb = [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) - Math.min(...xs) + 2 * m, Math.max(...ys) - Math.min(...ys) + 2 * m];
  const fsL = Math.max(vb[2], vb[3]) / (foco ? 34 : 42) * (o.mini ? 1.7 : 1);
  const vb0 = vb.slice(), vz = o.vb && o.vb.length === 4 ? o.vb : vb;
  // fecha: rampa del primer al último día con hincado
  const RR = modo === 'hinc' ? hmRitmo() : null, R = o.col === 'fecha' ? RR : null, ult = RR && RR.ult ? RR.ult.f : null;
  const ramp = (f) => { if (!R || !R.ds.length || !f) return HM_COL.ok; const i = R.ds.indexOf(f), k = R.ds.length > 1 ? Math.max(0, i) / (R.ds.length - 1) : 1;
    const a = [205, 236, 217], b = [8, 82, 52]; return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * k)).join(',')})`; };
  let g = '';
  sects.forEach((s) => { g += `<polygon points="${s.p.map((q) => q.join(',')).join(' ')}" fill="${SECT_COL[s.n]}" fill-opacity="${foco && foco !== s ? 0.02 : 0.06}" stroke="${SECT_COL[s.n]}" stroke-opacity=".45" stroke-width="${(fsL * 0.06).toFixed(2)}"/>`; });
  P.trk.forEach((t) => {
    const x = t.x - t.w / 2, y = t.y - t.h / 2, rx = Math.min(0.6, t.w / 3);
    let tip = `${t.id} · Sector ${t.s}`, body = '';
    if (modo === 'hinc') {
      const e = hmEst(t), nh = nHincas(t);
      if (e.st === 'ok') { const c = o.col === 'fecha' ? ramp(e.f) : e.f === ult ? HM_COL.ult : HM_COL.ok; body = `<rect x="${x}" y="${y}" width="${t.w}" height="${t.h}" rx="${rx}" fill="${c}"/>`; tip += ` · hincado ${fechaCorta(e.f)}${e.f0 && e.f0 !== e.f ? ` (empezó ${fechaCorta(e.f0)})` : ''} · ${nh} hincas`; }
      else if (e.st === 'par') { const c = o.col === 'fecha' ? ramp(e.f) : e.f === ult ? HM_COL.ult : HM_COL.par;
        body = `<rect x="${x}" y="${y}" width="${t.w}" height="${t.h}" rx="${rx}" fill="${HM_COL.pend}"/><rect x="${x}" y="${y}" width="${t.w}" height="${(t.h * e.fr).toFixed(2)}" rx="${rx}" fill="${c}"/><rect x="${x}" y="${y}" width="${t.w}" height="${t.h}" rx="${rx}" fill="none" stroke="${c}" stroke-width="${(t.w * 0.18).toFixed(2)}"/>`;
        tip += ` · a medio hincar: ${e.n} de ${nh} hincas · último ${fechaCorta(e.f)}`; }
      else { body = `<rect x="${x}" y="${y}" width="${t.w}" height="${t.h}" rx="${rx}" fill="${HM_COL.pend}"/>`; tip += ` · sin hincar · ${nh} hincas`; }
    } else {
      const d = D[t.id] || {}, v = o.ver || 'amb';
      const c = v === 'h' ? (d.h ? HM_COL.dH : HM_COL.pend) : v === 't' ? (d.t ? HM_COL.dT : HM_COL.pend) : d.h && d.t ? HM_COL.dAmb : d.h ? HM_COL.dH : d.t ? HM_COL.dT : HM_COL.pend;
      body = `<rect x="${x}" y="${y}" width="${t.w}" height="${t.h}" rx="${rx}" fill="${c}"/>`;
      tip += v === 't' ? ` · tubos de torque: ${d.t ? 'distribuidos ' + fechaCorta(d.t) : 'sin distribuir'}` : v === 'h' ? ` · hincas: ${d.h ? 'distribuidas ' + fechaCorta(d.h) : 'sin distribuir'}` : ` · hincas: ${d.h ? 'distribuidas ' + fechaCorta(d.h) : 'sin distribuir'} · tubos: ${d.t ? 'distribuidos ' + fechaCorta(d.t) : 'sin distribuir'}`;
    }
    if (o.selSet && o.selSet.has(t.id)) body += `<rect x="${x - t.w * 0.5}" y="${y - t.w * 0.5}" width="${t.w * 2}" height="${t.h + t.w}" rx="${t.w}" fill="none" stroke="#142033" stroke-width="${(t.w * 0.45).toFixed(2)}"/>`;
    if (!o.mini) { const fn = Math.min(t.w * 1.25, 2.6); body += `<text class="hmn" x="${t.x}" y="${t.y + fn * 0.35}" font-size="${fn.toFixed(2)}" text-anchor="middle" transform="rotate(-90 ${t.x} ${t.y})">${t.id.replace('TRK-', '')}</text>`; }
    g += `<g class="hmt" data-hm="${t.id}"><title>${esc(tip)}</title>${body}</g>`;
  });
  if (!o.mini || !foco) sects.forEach((s) => { if (foco && foco !== s) return; const x = PS.sec[s.n] || {}, p = modo === 'hinc' ? hmPc(x.hinH, x.hin) : (o.ver === 't' ? hmPc(x.dtT, x.nt) : hmPc(x.dhH, x.hin)), txt = modo === 'dist' && o.mini ? `S${s.n}` : modo === 'dist' && (o.ver || 'amb') === 'amb' ? `S${s.n} · H ${fmt(hmPc(x.dhH, x.hin), 0)} % · T ${fmt(hmPc(x.dtT, x.nt), 0)} %` : `S${s.n} · ${fmt(p, 0)} %`;
    g += `<g class="hmsl"><text x="${s.lx}" y="${s.ly}" font-size="${fsL.toFixed(1)}" text-anchor="middle" font-weight="800" fill="${SECT_COL[s.n]}" stroke="#fff" stroke-width="${(fsL * 0.28).toFixed(2)}" paint-order="stroke">${txt}</text></g>`; });
  return `<svg class="hmsvg${vz[2] < vb0[2] / 2.5 ? ' z' : ''}" data-vb0="${vb0.map((v) => v.toFixed(1)).join(' ')}" viewBox="${vz.map((v) => (+v).toFixed(1)).join(' ')}" width="100%" style="width:100%;height:auto;aspect-ratio:${(vb0[2] / vb0[3]).toFixed(3)}" preserveAspectRatio="xMidYMid meet">${g}</svg>`;
}
function hmLeyenda(modo, o = {}) {
  if (modo === 'hinc') {
    if (o.col === 'fecha') { const R = hmRitmo(); return `<div class="legend hmleg"><span class="hmgrad"><i></i>${R.ds.length ? `${fechaCorta(R.ds[0])} → ${fechaCorta(R.ds[R.ds.length - 1])}` : 'sin fechas'}</span><span><i style="background:${HM_COL.pend}"></i>Sin hincar</span><span class="muted">más oscuro = más reciente · a medio hincar: pintado en parte</span></div>`; }
    const u = hmRitmo().ult; return Charts.legend([[HM_COL.ok, 'Hincado'], [HM_COL.ult, u ? `Último día (${fechaCorta(u.f)})` : 'Último día'], [HM_COL.pend, 'Sin hincar']]).replace('</div>', '<span class="muted">A medio hincar: pintado en parte, desde el norte</span></div>');
  }
  const v = o.ver || 'amb';
  return v === 'h' ? Charts.legend([[HM_COL.dH, 'Hincas distribuidas'], [HM_COL.pend, 'Sin distribuir']]) : v === 't' ? Charts.legend([[HM_COL.dT, 'Tubos distribuidos'], [HM_COL.pend, 'Sin distribuir']])
    : Charts.legend([[HM_COL.dAmb, 'Hincas y tubos'], [HM_COL.dH, 'Solo hincas'], [HM_COL.dT, 'Solo tubos'], [HM_COL.pend, 'Sin distribuir']]);
}
// panel lateral: avance por sector y total (hincado, distribución de hincas o de tubos de torque)
function hmSectPanel(modo, ver) {
  const PS = hmPorSector(), ks = Object.keys(PS.sec).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  const bar = (p, c) => `<div class="hmb"><div style="width:${Math.min(100, p).toFixed(1)}%;background:${c}"></div></div>`;
  const tub = modo !== 'hinc' && ver === 't';
  const fila = (lbl, x, col, tot) => { const [a, b, c, u, tk] = modo === 'hinc' ? [x.hinH, x.hin, HM_COL.ok, 'hincas', `${x.trkH}/${x.n} trackers${x.par ? ` · ${x.par} a medio` : ''}`] : tub ? [x.dtT, x.nt, HM_COL.dT, 'tubos', `${x.dt}/${x.n} trackers`] : [x.dhH, x.hin, HM_COL.dH, 'hincas', `${x.dh}/${x.n} trackers`];
    return `<div class="hmr${tot ? ' tot' : ''}"><div class="hmrh"><span>${tot ? '' : `<i class="cdot" style="background:${col}"></i>`}${lbl}</span><b>${fmt(hmPc(a, b), 1)} %</b></div>${bar(hmPc(a, b), tot ? '#142033' : c)}<div class="hms">${fmt(a)} / ${fmt(b)} ${u} · ${tk}</div></div>`; };
  return `<div class="hmside"><h4>${modo === 'hinc' ? 'Hincas hincadas por sector' : tub ? 'Tubos de torque distribuidos por sector' : 'Hincas distribuidas por sector'}</h4>${ks.map((s) => fila('Sector ' + s, PS.sec[s], SECT_COL[s], false)).join('')}${fila('Total de la obra', PS.tot, '', true)}</div>`;
}
// tarjeta completa con plano, selector de sector y de vista, y panel lateral
// modo: 'hinc' (avance de hincado) · 'disth' (distribución de hincas) · 'distt' (distribución de tubos de torque)
function hmCard(modo) {
  ui.hm = ui.hm || {}; const dist = modo !== 'hinc', ver = modo === 'distt' ? 't' : 'h';
  const o = (ui.hm[modo] = ui.hm[modo] || { sec: 'all', col: 'estado' }); if (dist) o.ver = ver;
  const secs = (window.PLANO.sect || []).map((s) => String(s.n)), cl = dist && !window.READONLY;
  const vistas = modo === 'hinc' ? [['estado', 'Estado'], ['fecha', 'Fecha de hincado']] : [];
  return `<div class="card hmcard" data-hmc="${modo}" style="margin-bottom:16px"><div class="hmtop"><h3>${modo === 'hinc' ? 'Plano de avance de hincado' : modo === 'distt' ? 'Plano de distribución de tubos de torque' : 'Plano de distribución de hincas'}</h3>
      ${vistas.length ? `<div class="seg" data-hmv>${vistas.map(([k, n]) => `<button data-v="${k}" class="${o.col === k ? 'on' : ''}">${n}</button>`).join('')}</div>` : ''}
      <div class="seg" data-hms><button data-v="all" class="${o.sec === 'all' ? 'on' : ''}">Toda la obra</button>${secs.map((s) => `<button data-v="${s}" class="${o.sec === s ? 'on' : ''}">S${s}</button>`).join('')}</div></div>
    <div class="hmwrap"><div class="hmzwrap"><div class="hmzb"><button data-z="1" title="Acercar">+</button><button data-z="-1" title="Alejar">−</button><button data-z="0" title="Ver todo">⟲</button></div><div class="hmplano${cl ? ' clic' : ''}">${hmMapaSVG(dist ? 'dist' : 'hinc', Object.assign({}, o, dist ? { selSet: ui.sel } : {}))}</div></div>${hmSectPanel(dist ? 'dist' : 'hinc', o.ver)}</div>${hmLeyenda(dist ? 'dist' : 'hinc', o)}
    <p class="hint" style="display:block;margin:4px 0 0">Pasá el mouse por un tracker para ver su número, estado y fecha. Zoom con la rueda del mouse (o los botones + −), arrastrá para moverte y doble clic para acercar; con zoom se ven los números de tracker.${cl ? ` Tocá trackers en el plano para seleccionarlos y después <b>Registrar ${modo === 'distt' ? 'tubos' : 'hincas'}</b>.` : ''}</p></div>`;
}
function hmBind(el, onTrk) {
  $$('[data-hmc]', el).forEach((c) => { const modo = c.dataset.hmc, o = ui.hm[modo];
    if (onTrk && modo !== 'hinc') $$('.hmt', c).forEach((g) => { g.onclick = () => { if (c._drag) return; onTrk(g.dataset.hm); }; });
    $$('[data-hmv] button', c).forEach((b) => { b.onclick = () => { if (modo === 'hinc') o.col = b.dataset.v; else o.ver = b.dataset.v; render(false); }; });
    $$('[data-hms] button', c).forEach((b) => { b.onclick = () => { o.sec = b.dataset.v; o.vb = null; render(false); }; });
    hmZoom(c, o);
  });
}

// zoom y desplazamiento del plano (rueda, arrastre, doble clic y botones); el encuadre queda guardado en o.vb
function hmZoom(c, o) {
  const svg = $('.hmplano svg', c); if (!svg) return;
  const vb0 = svg.dataset.vb0.split(' ').map(Number); let vb = svg.getAttribute('viewBox').split(' ').map(Number);
  const set = () => { svg.setAttribute('viewBox', vb.map((v) => v.toFixed(1)).join(' ')); svg.classList.toggle('z', vb[2] < vb0[2] / 2.5); o.vb = vb.slice(); };
  const pto = (e) => { const r = svg.getBoundingClientRect(), k = Math.max(vb[2] / r.width, vb[3] / r.height), ox = (r.width * k - vb[2]) / 2, oy = (r.height * k - vb[3]) / 2;
    return [vb[0] - ox + (e.clientX - r.left) * k, vb[1] - oy + (e.clientY - r.top) * k, k]; };
  const zoom = (f, cx, cy) => { const w = Math.max(vb0[2] / 40, Math.min(vb0[2] * 1.2, vb[2] * f)), h = w * (vb[3] / vb[2]); if (cx == null) { cx = vb[0] + vb[2] / 2; cy = vb[1] + vb[3] / 2; }
    vb = [cx - (cx - vb[0]) * (w / vb[2]), cy - (cy - vb[1]) * (h / vb[3]), w, h]; set(); };
  svg.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = pto(e); zoom(e.deltaY > 0 ? 1.25 : 0.8, x, y); }, { passive: false });
  svg.addEventListener('dblclick', (e) => { e.preventDefault(); const [x, y] = pto(e); zoom(0.5, x, y); });
  let d = null;
  svg.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; d = { x: e.clientX, y: e.clientY, vb: vb.slice(), k: pto(e)[2], mov: false }; c._drag = false; });
  svg.addEventListener('pointermove', (e) => { if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.mov && Math.hypot(dx, dy) < 4) return;
    if (!d.mov) { d.mov = true; svg.classList.add('arr'); try { svg.setPointerCapture(e.pointerId); } catch (_) {} } vb = [d.vb[0] - dx * d.k, d.vb[1] - dy * d.k, d.vb[2], d.vb[3]]; set(); });
  svg.addEventListener('pointerup', () => { if (!d) return; c._drag = d.mov; d = null; svg.classList.remove('arr'); setTimeout(() => { c._drag = false; }, 0); });
  $$('[data-z]', c).forEach((b) => { b.onclick = () => { const z = +b.dataset.z; if (!z) { vb = vb0.slice(); set(); o.vb = null; } else zoom(z > 0 ? 0.6 : 1.6); }; });
}
// ---------- gráfico por día: acumulado arriba y cantidad del día abajo (con promedio) ----------
function hmDiaSVG(by, o = {}) {
  const ds = [...by.keys()].sort(); if (!ds.length) return `<p class="muted">${o.vacio || 'Todavía no hay registros con fecha.'}</p>`;
  const col = o.color || HM_COL.ok, unit = o.unit || '', total = o.total || 0;
  const dia = (f) => Math.round((new Date(f + 'T12:00:00') - new Date(ds[0] + 'T12:00:00')) / 864e5), nd = dia(ds[ds.length - 1]) + 1;
  const W = 640, L = 52, Rr = 110, pw = W - L - Rr, X = (f) => L + ((dia(f) + 0.5) / nd) * pw, bw = Math.max(3, Math.min(26, (pw / nd) * 0.7));
  let acc = 0; const pts = ds.map((f) => { acc += by.get(f); return [f, acc, by.get(f)]; });
  const maxA = Math.max(1, acc * 1.12), maxD = Math.max(1, ...ds.map((f) => by.get(f))), prom = acc / ds.length;
  const H1 = 110, H2 = 64, T = 14, G = 18, Y = (v) => T + H1 - (v / maxA) * H1, Yb = (v) => T + H1 + G + H2 - (v / maxD) * H2, H = T + H1 + G + H2 + 18;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block">`;
  [0, 0.5, 1].forEach((k) => { const v = maxA * k; s += `<line x1="${L}" x2="${L + pw}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3e8ee"/><text x="${L - 6}" y="${Y(v) + 3}" text-anchor="end" font-size="9" fill="#667">${fmt(v)}</text>`; });
  let path = `M${L},${Y(0)}`; pts.forEach(([f, a]) => { path += ` H${X(f)} V${Y(a)}`; }); path += ` H${L + pw}`;
  s += `<path d="${path} V${Y(0)} H${L} Z" fill="${col}" opacity=".12"/><path d="${path}" fill="none" stroke="${col}" stroke-width="2.4"/>`;
  pts.forEach(([f, a, n]) => { s += `<circle cx="${X(f)}" cy="${Y(a)}" r="3" fill="${col}"><title>${fechaCorta(f)}: +${fmt(n)} ${unit} · acumulado ${fmt(a)}</title></circle>`; });
  s += `<text x="${L + pw + 8}" y="${Y(acc) + 4}" font-size="12" font-weight="800" fill="${col}">${fmt(acc)} ${unit}</text>${total ? `<text x="${L + pw + 8}" y="${Y(acc) + 18}" font-size="10" fill="#556">${fmt(hmPc(acc, total), 1)} % de ${fmt(total)}</text>` : ''}`;
  s += `<line x1="${L}" x2="${L + pw}" y1="${Yb(0)}" y2="${Yb(0)}" stroke="#c9d2dc"/><text x="${L - 6}" y="${Yb(maxD) + 8}" text-anchor="end" font-size="9" fill="#667">${fmt(maxD)}</text><text x="${L - 6}" y="${Yb(0)}" text-anchor="end" font-size="8.5" fill="#889">por día</text>`;
  ds.forEach((f) => { const n = by.get(f); s += `<rect x="${X(f) - bw / 2}" y="${Yb(n)}" width="${bw}" height="${Math.max(1, Yb(0) - Yb(n))}" rx="2" fill="${col}"><title>${fechaCorta(f)}: ${fmt(n)} ${unit}</title></rect>${n >= maxD * 0.5 || ds.length <= 14 ? `<text x="${X(f)}" y="${Yb(n) - 3}" text-anchor="middle" font-size="8.5" fill="#334">${fmt(n)}</text>` : ''}`; });
  s += `<line x1="${L}" x2="${L + pw}" y1="${Yb(prom)}" y2="${Yb(prom)}" stroke="#142033" stroke-dasharray="4 3" stroke-width="1"/><text x="${L + pw + 8}" y="${Yb(prom) + 3}" font-size="9.5" fill="#142033">promedio ${fmt(prom)}/día</text>`;
  const nt = Math.min(7, ds.length), ticks = [...new Set(Array.from({ length: nt }, (_, i) => ds[Math.round((i * (ds.length - 1)) / Math.max(1, nt - 1))]))];
  ticks.forEach((f) => { s += `<text x="${X(f)}" y="${H - 4}" text-anchor="middle" font-size="9" fill="#556">${fechaCorta(f).slice(0, 5)}</text>`; });
  if (o.titulo) s += `<text x="${L}" y="10" font-size="11" font-weight="800" fill="${col}">${esc(o.titulo)}</text>`;
  return s + '</svg>';
}
// KPI de ritmo (hincas/día)
function hmRitmoKpi(R) {
  return `<div class="card kpi"><div class="kl">Ritmo de hincado</div><div class="kv">${R.dias ? fmt(R.prom7) : '–'}<small> hincas/día</small></div>
    <div class="muted">${R.dias ? `promedio de los últimos ${Math.min(7, R.dias)} días con hincado · último día ${fechaCorta(R.ult.f)}: ${fmt(R.ult.n)} hincas · máx. ${fmt(R.max)}` : 'todavía no hay hincado registrado'}</div></div>`;
}

// ---------- sección para Avance de obra ----------
function hincAvanceHTML() {
  if (!window.PLANO || !S.hincado) return '';
  const PS = hmPorSector(), T = PS.tot, R = hmRitmo(), DD = hmDistDia();
  if (!T.hinH && !T.dh && !T.dt) return '';
  const tile = (p, col, lbl, tit, l1, l2) => `<div class="card tile"><div>${Charts.ring(p, col, lbl)}</div><div><h3 style="margin-bottom:6px">${tit}</h3><div class="muted">${l1}</div>${l2 ? `<div class="muted" style="margin-top:4px">${l2}</div>` : ''}</div></div>`;
  const ks = Object.keys(PS.sec).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  const fila = (lbl, x, tot) => `<tr class="${tot ? 'hmtot' : ''}"><td>${tot ? '<b>Total</b>' : `<i class="cdot" style="background:${SECT_COL[lbl]}"></i>Sector ${lbl}`}</td>
    <td><div class="hmcell"><div class="hmb"><div style="width:${hmPc(x.hinH, x.hin).toFixed(1)}%;background:${HM_COL.ok}"></div></div><b>${fmt(hmPc(x.hinH, x.hin), 1)} %</b></div><small class="muted">${fmt(x.hinH)}/${fmt(x.hin)} hincas</small></td>
    <td><div class="hmcell"><div class="hmb"><div style="width:${hmPc(x.dhH, x.hin).toFixed(1)}%;background:${HM_COL.dH}"></div></div><b>${fmt(hmPc(x.dhH, x.hin), 0)} %</b></div><small class="muted">${fmt(x.dhH)}/${fmt(x.hin)} hincas</small></td>
    <td><div class="hmcell"><div class="hmb"><div style="width:${hmPc(x.dtT, x.nt).toFixed(1)}%;background:${HM_COL.dT}"></div></div><b>${fmt(hmPc(x.dtT, x.nt), 0)} %</b></div><small class="muted">${fmt(x.dtT)}/${fmt(x.nt)} tubos</small></td></tr>`;
  return `<h2 class="sech">Hincado y distribución en campo</h2>
    <div class="grid g3 stagger" style="margin-bottom:16px">
      ${tile(hmPc(T.hinH, T.hin) / 100, HM_COL.ok, 'hincado', 'Hincado', `<b>${fmt(T.hinH)}</b> de ${fmt(T.hin)} hincas · ${T.trkH}/${T.n} trackers${T.par ? ` · ${T.par} a medio hincar` : ''}`, R.dias ? `Ritmo: <b>${fmt(R.prom7)} hincas/día</b> (últimos ${Math.min(7, R.dias)} días) · último ${fechaCorta(R.ult.f)}: ${fmt(R.ult.n)}` : '')}
      ${tile(hmPc(T.dhH, T.hin) / 100, HM_COL.dH, 'hincas', 'Distribución de hincas', `<b>${fmt(T.dhH)}</b> de ${fmt(T.hin)} hincas · ${T.dh}/${T.n} trackers`, DD.h.size ? `Último registro: ${fechaCorta([...DD.h.keys()].sort().pop())}` : '')}
      ${tile(hmPc(T.dtT, T.nt) / 100, HM_COL.dT, 'tubos', 'Distribución de tubos de torque', `<b>${fmt(T.dtT)}</b> de ${fmt(T.nt)} tubos · ${T.dt}/${T.n} trackers`, DD.t.size ? `Último registro: ${fechaCorta([...DD.t.keys()].sort().pop())}` : '')}
    </div>
    <div class="grid g3 stagger" style="margin-bottom:16px">
      <div class="card"><h3>Plano de avance de hincado <a href="#" class="muted" data-go="hincado" style="font-weight:400;font-size:12px">· ver detalle</a></h3><div class="hmplano hmmini">${hmMapaSVG('hinc', { mini: true })}</div>${hmLeyenda('hinc')}</div>
      <div class="card"><h3>Distribución de hincas <a href="#" class="muted" data-go="htrk" style="font-weight:400;font-size:12px">· ver detalle</a></h3><div class="hmplano hmmini">${hmMapaSVG('dist', { mini: true, ver: 'h' })}</div>${hmLeyenda('dist', { ver: 'h' })}</div>
      <div class="card"><h3>Distribución de tubos de torque <a href="#" class="muted" data-go="htub" style="font-weight:400;font-size:12px">· ver detalle</a></h3><div class="hmplano hmmini">${hmMapaSVG('dist', { mini: true, ver: 't' })}</div>${hmLeyenda('dist', { ver: 't' })}</div>
    </div>
    <div class="grid g2 stagger" style="margin-bottom:16px">
      <div class="card"><h3>Avance por sector</h3><div class="tblwrap"><table class="tbl hmtbl"><thead><tr><th>Sector</th><th>Hincado</th><th>Distribución de hincas</th><th>Distribución de tubos</th></tr></thead><tbody>${ks.map((s) => fila(s, PS.sec[s], false)).join('')}${fila('', T, true)}</tbody></table></div>
        <p class="hint" style="display:block;margin:6px 0 0">Hincado y distribución de hincas en hincas (el hincado incluye las de trackers a medio hincar); distribución de tubos de torque en tubos.</p></div>
      <div class="card"><h3>Hincas por día <span class="muted" style="font-weight:400">· acumulado arriba, hincas de cada día abajo</span></h3>${hmDiaSVG(R.by, { color: HM_COL.ok, unit: 'hincas', total: T.hin, vacio: 'Todavía no hay hincado con fecha.' })}</div>
    </div>`;
}
