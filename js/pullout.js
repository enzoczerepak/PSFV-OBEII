/* PSFV-OBE II · Pull out test (ensayo de arrancamiento de hincas).
   Muestra: el 1 % de cada tipo de hinca (código) de cada sector, según la composición de ese sector (redondeado hacia arriba:
   al menos 1 por tipo y sector), elegida al azar entre todas las hincas de ese tipo en el sector.
   Datos: S.pullout [{id, _o, sec, cod, trk, pos, sorteo, f, carga, despl, res: ''|'ok'|'no', obs, por}]  (sync 'po:')
     pos = posición de la hinca en el tracker, contada de norte a sur desde 1. */
const PO_PCT = 1;
const poL = () => (S.pullout = S.pullout || []);
const poAutor = () => (typeof USR !== 'undefined' && USR ? USR.nombre : '');
const poCodCorto = (c) => String(c || '').replace(/^26050-/, '');
// composición: sector → código → lista de hincas [{trk, pos}]
function poComposicion() {
  const P = window.PLANO; if (!P) return {};
  const C = {}; P.trk.forEach((t) => posDe(t).forEach((c, i) => { if (!c) return; const s = (C[t.s] = C[t.s] || {}); (s[c] = s[c] || []).push({ trk: t.id, pos: i + 1 }); }));
  return C;
}
const poMuestraN = (n) => (n ? Math.max(1, Math.ceil((n * PO_PCT) / 100)) : 0);
// estado de hincado de una hinca: hincada (tracker completo o esa posición registrada a medio hincar)
function poHincada(trk, pos) {
  const H = S.hincado || {}; if ((H.avance || {})[trk]) return true;
  const pc = (((H.parc || {})[trk] || {}).h || []); return !!pc[pos - 1];
}
function poPlan() {
  const C = poComposicion(), L = poL(), out = [];
  Object.keys(C).sort((a, b) => a.localeCompare(b, 'es', { numeric: true })).forEach((sec) => Object.keys(C[sec]).sort().forEach((cod) => {
    const n = C[sec][cod].length, req = poMuestraN(n), sel = L.filter((x) => x.sec === sec && x.cod === cod);
    out.push({ sec, cod, n, req, sel: sel.length, ens: sel.filter((x) => x.res).length, ok: sel.filter((x) => x.res === 'ok').length, no: sel.filter((x) => x.res === 'no').length });
  }));
  return out;
}
// sorteo: completa lo que falta en cada sector y tipo (no toca lo ya sorteado); rehacer = vuelve a sortear lo no ensayado
function poSortear(rehacer) {
  const C = poComposicion(); let n = 0;
  if (rehacer) S.pullout = poL().filter((x) => x.res);
  const hoy = today();
  Object.entries(C).forEach(([sec, cods]) => Object.entries(cods).forEach(([cod, hs]) => {
    const ya = poL().filter((x) => x.sec === sec && x.cod === cod), falta = poMuestraN(hs.length) - ya.length; if (falta <= 0) return;
    const usados = new Set(ya.map((x) => x.trk + '|' + x.pos)), trkUs = new Set(ya.map((x) => x.trk));
    // mezcla y prioriza trackers distintos para repartir la muestra en el sector
    const pool = hs.filter((h) => !usados.has(h.trk + '|' + h.pos)).map((h) => [Math.random(), h]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const elegidas = []; pool.forEach((h) => { if (elegidas.length < falta && !trkUs.has(h.trk)) { elegidas.push(h); trkUs.add(h.trk); } });
    pool.forEach((h) => { if (elegidas.length < falta && !elegidas.includes(h)) elegidas.push(h); });
    elegidas.forEach((h, i) => { poL().push({ id: uid('po'), _o: Date.now() + n + i, sec, cod, trk: h.trk, pos: h.pos, sorteo: hoy, res: '' }); }); n += elegidas.length;
  }));
  return n;
}

// ---------- pantalla ----------
const poUi = () => (ui.po = ui.po || { sec: 'all', est: 'all', q: '' });
function vPullout(el) {
  const ro = window.READONLY, U = poUi(), I = hincInfo();
  if (!I || !I.completa) { el.innerHTML = `<div class="card empty"><b>Falta la distribución de hincas</b><p class="muted">El pull out test se arma con el código de cada posición de los trackers: completá la matriz de configuraciones en Hincado.</p></div>`; actions([]); return; }
  const plan = poPlan(), L = poL(), req = plan.reduce((a, x) => a + x.req, 0), ens = L.filter((x) => x.res), ok = ens.filter((x) => x.res === 'ok').length, no = ens.filter((x) => x.res === 'no').length;
  const pend = L.filter((x) => !x.res), listas = pend.filter((x) => poHincada(x.trk, x.pos)).length, faltaSort = plan.reduce((a, x) => a + Math.max(0, x.req - x.sel), 0);
  actions([['PDF · plano por sector', 'btn', poPdf], ['Exportar Excel', 'btn', poExcel], ...(ro ? [] : [...(L.length ? [['Re-sortear pendientes', 'btn', poResortear]] : []), [faltaSort ? `Sortear muestra (${faltaSort})` : 'Muestra completa', 'btn pri' + (faltaSort ? '' : ' dis'), poSorteoBtn]])]);
  const secs = [...new Set(plan.map((x) => x.sec))];
  let V = L.slice(); if (U.sec !== 'all') V = V.filter((x) => x.sec === U.sec);
  if (U.est === 'pend') V = V.filter((x) => !x.res); else if (U.est === 'listas') V = V.filter((x) => !x.res && poHincada(x.trk, x.pos)); else if (U.est === 'ok') V = V.filter((x) => x.res === 'ok'); else if (U.est === 'no') V = V.filter((x) => x.res === 'no');
  if (U.q) { const q = U.q.toLowerCase(); V = V.filter((x) => `${x.trk} ${x.cod}`.toLowerCase().includes(q)); }
  V.sort((a, b) => a.sec.localeCompare(b.sec, 'es', { numeric: true }) || a.trk.localeCompare(b.trk, 'es', { numeric: true }) || a.pos - b.pos);
  const PS = {}; plan.forEach((x) => { const o = (PS[x.sec] = PS[x.sec] || { n: 0, req: 0, sel: 0, ens: 0, ok: 0, no: 0, tipos: 0 }); ['n', 'req', 'sel', 'ens', 'ok', 'no'].forEach((k) => { o[k] += x[k]; }); o.tipos++; });
  const pill = (x) => x.res === 'ok' ? `<span class="pill p-done">aprobada${x.f ? ' ' + fechaCorta(x.f) : ''}</span>` : x.res === 'no' ? `<span class="pill p-bad">rechazada${x.f ? ' ' + fechaCorta(x.f) : ''}</span>` : poHincada(x.trk, x.pos) ? '<span class="pill p-warn">lista para ensayar</span>' : '<span class="pill" style="opacity:.6">sin hincar</span>';
  el.innerHTML = `<div class="kpis k5" style="margin-bottom:14px">${kpi(`Muestra (${PO_PCT} % por tipo y sector)`, req, ' hincas', 0)}${kpi('Ensayadas', ens.length, '', 0)}${kpi('Aprobadas', ok, '', 0)}${kpi('Rechazadas', no, '', 0)}${kpi('Listas para ensayar', listas, ` de ${pend.length} pendientes`, 0)}</div>
    ${faltaSort && !ro ? `<div class="alert info" style="margin-bottom:12px"><div><b>Falta sortear ${faltaSort} hinca${faltaSort > 1 ? 's' : ''}.</b> Con <b>Sortear muestra</b> se eligen al azar, por sector y tipo de hinca, repartidas en trackers distintos. Lo ya sorteado no se toca.</div></div>` : ''}
    ${poMapaCard(L)}
    <div style="margin-bottom:14px">
      <div class="card"><h3>Avance por sector</h3><div class="tblwrap"><table class="tbl"><thead><tr><th>Sector</th><th class="n">Hincas</th><th class="n">Tipos</th><th class="n">Muestra</th><th class="n">Ensayadas</th><th class="n">Aprob.</th><th class="n">Rech.</th><th>Avance</th></tr></thead><tbody>
        ${Object.entries(PS).map(([s, o]) => `<tr><td><i class="cdot" style="background:${SECT_COL[s] || '#888'}"></i>Sector ${s}</td><td class="n">${fmt(o.n)}</td><td class="n">${o.tipos}</td><td class="n"><b>${o.req}</b>${o.sel < o.req ? ` <small class="muted">(${o.sel} sort.)</small>` : ''}</td><td class="n">${o.ens}</td><td class="n" style="color:#1f7a45">${o.ok || ''}</td><td class="n" style="color:#b3261e">${o.no || ''}</td><td style="min-width:110px"><div class="sbt"><div style="width:${o.req ? ((o.ens / o.req) * 100).toFixed(1) : 0}%;background:#2e9e6a"></div></div></td></tr>`).join('')}
        <tr class="rmrest"><td><b>Total</b></td><td class="n">${fmt(plan.reduce((a, x) => a + x.n, 0))}</td><td class="n">${new Set(plan.map((x) => x.cod)).size}</td><td class="n"><b>${req}</b></td><td class="n">${ens.length}</td><td class="n">${ok}</td><td class="n">${no}</td><td></td></tr></tbody></table></div>
        <p class="hint" style="display:block;margin:6px 0 0">Muestra = ${PO_PCT} % de las hincas de cada tipo en el sector, redondeado hacia arriba (al menos 1 por tipo).</p></div></div>
    <details class="card" style="margin-bottom:14px"><summary><b>Composición y muestra por sector y tipo de hinca</b> <span class="muted">· ${plan.length} combinaciones</span></summary>
      <div class="tblwrap" style="margin-top:8px"><table class="tbl"><thead><tr><th>Sector</th><th>Tipo de hinca</th><th class="n">Hincas en el sector</th><th class="n">Muestra</th><th class="n">Sorteadas</th><th class="n">Ensayadas</th><th class="n">Aprob.</th><th class="n">Rech.</th></tr></thead><tbody>
      ${plan.map((x) => `<tr><td>Sector ${x.sec}</td><td><span class="mono">${esc(poCodCorto(x.cod))}</span></td><td class="n">${fmt(x.n)}</td><td class="n"><b>${x.req}</b></td><td class="n">${x.sel < x.req ? `<b style="color:#b86200">${x.sel}</b>` : x.sel}</td><td class="n">${x.ens}</td><td class="n">${x.ok || ''}</td><td class="n">${x.no || ''}</td></tr>`).join('')}</tbody></table></div></details>
    <div class="card"><div class="tools" style="margin-bottom:8px"><div class="seg" id="poS"><button data-v="all">Todos</button>${secs.map((s) => `<button data-v="${s}">S${s}</button>`).join('')}</div>
        <div class="seg" id="poE"><button data-v="all">Todas</button><button data-v="listas">Listas para ensayar</button><button data-v="pend">Pendientes</button><button data-v="ok">Aprobadas</button><button data-v="no">Rechazadas</button></div>
        <input type="search" id="poQ" placeholder="Tracker o código…" value="${esc(U.q)}" style="max-width:200px"><span class="muted">${V.length} hinca${V.length === 1 ? '' : 's'}</span></div>
      ${L.length ? `<div class="tblwrap" style="max-height:560px"><table class="tbl"><thead><tr><th>Sector</th><th>Tracker</th><th class="n" title="Posición de la hinca en el tracker, contada de norte a sur">Posición (N→S)</th><th>Tipo de hinca</th><th>Estado</th><th class="n">Carga (kN)</th><th class="n">Desplaz. (mm)</th><th>Observación</th>${ro ? '' : '<th></th>'}</tr></thead><tbody>
        ${V.map((x) => `<tr><td>S${esc(x.sec)}</td><td><b>${esc(x.trk.replace('TRK-', ''))}</b></td><td class="n">${x.pos} <small class="muted">de ${posDe((window.PLANO.trk.find((t) => t.id === x.trk) || {})).length}</small></td><td><span class="mono">${esc(poCodCorto(x.cod))}</span></td><td>${pill(x)}</td><td class="n">${x.carga != null && x.carga !== '' ? fmt(x.carga, 1) : ''}</td><td class="n">${x.despl != null && x.despl !== '' ? fmt(x.despl, 1) : ''}</td><td style="white-space:normal;max-width:260px">${esc(x.obs || '')}</td>${ro ? '' : `<td><button class="btn sm${x.res ? ' ghost' : ''}" data-po="${x.id}">${x.res ? 'Editar' : 'Registrar'}</button></td>`}</tr>`).join('')}</tbody></table></div>`
        : `<div class="empty"><b>Todavía no se sorteó la muestra</b><p class="muted">Tocá <b>Sortear muestra</b>: se eligen ${req} hincas al azar (${PO_PCT} % de cada tipo en cada sector).</p></div>`}
      <p class="hint" style="display:block;margin:6px 0 0">La posición se cuenta de norte a sur (1 = la hinca del extremo norte del tracker). Si la hinca sorteada todavía no está hincada, queda pendiente hasta que se hinque.</p></div>`;
  segBind('#poS', U.sec, (v) => { U.sec = v; render(false); }); segBind('#poE', U.est, (v) => { U.est = v; render(false); });
  const q = $('#poQ', el); q.oninput = () => { U.q = q.value; clearTimeout(q._t); q._t = setTimeout(() => { render(false); const n = $('#poQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 300); };
  $$('[data-po]', el).forEach((b) => { b.onclick = () => poRegistrar(b.dataset.po); });
  const mc = $('#poMapa', el); if (mc) { const o = U.map;
    $$('[data-pms] button', mc).forEach((b) => { b.onclick = () => { o.sec = b.dataset.v; o.vb = null; render(false); }; });
    $$('.pomk', mc).forEach((g) => { g.onclick = () => { if (!ro && !mc._drag) poRegistrar(g.dataset.id); }; });
    hmZoom(mc, o); }
}
// ---------- plano de la muestra ----------
const PO_EST_COL = { ok: '#2e9e6a', no: '#d64545', lista: '#f28e2b', sin: '#7d8794' };
const poEst = (x) => (x.res === 'ok' ? 'ok' : x.res === 'no' ? 'no' : poHincada(x.trk, x.pos) ? 'lista' : 'sin');
const PO_EST_TXT = { ok: 'Aprobada', no: 'Rechazada', lista: 'Lista para ensayar', sin: 'Sin hincar todavía' };
function poHColor(cod) { const k = hcat(cod) || {}, sup = HCOL[hColSup(k)], inf = HCOL[k.color];
  const ok = (c) => c && c !== 'transparent'; return { sup: ok(sup) ? sup : ok(inf) ? inf : '#ffffff', inf: ok(inf) ? inf : '#ffffff', txt: [hColSup(k), k.color].filter((c) => c && c !== 'Sin marca').join(' / ') || 'sin color' }; }
// posición de una hinca en el plano (de norte a sur, repartidas a lo largo del tracker)
function poXY(t, pos) { const n = posDe(t).length || 1; return [t.x, t.y - t.h / 2 + ((pos - 0.5) / n) * t.h]; }
// o.sec: sector a enfocar · o.vb: encuadre (zoom) · o.print: para el PDF (sin interacción, rótulos siempre visibles)
function poMapaSVG(L, o = {}) {
  const P = window.PLANO, ss = P.sect || []; if (!ss.length) return '';
  const foco = o.sec && o.sec !== 'all' ? ss.find((s) => String(s.n) === String(o.sec)) : null;
  const pts = foco ? foco.p : ss.flatMap((s) => s.p), xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), m = foco ? 8 : 14;
  const vb0 = [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) - Math.min(...xs) + 2 * m, Math.max(...ys) - Math.min(...ys) + 2 * m];
  const TM = new Map(P.trk.map((t) => [t.id, t])), dentro = (t) => !foco || String(t.s) === String(foco.n);
  const M = L.filter((x) => TM.has(x.trk) && (!foco || String(x.sec) === String(foco.n)));
  const obj = new Map(); M.forEach((x) => { if (!obj.has(x.trk)) obj.set(x.trk, []); obj.get(x.trk).push(x); });
  const C = [...obj.keys()].map((id) => TM.get(id));
  const fs = o.print ? Math.max(vb0[2], vb0[3]) / 105 : Math.max(vb0[2], vb0[3]) / (foco ? 72 : 150); // rótulo (m)
  let g = '';
  ss.forEach((s) => { const on = !foco || s === foco; g += `<polygon points="${s.p.map((q) => q.join(',')).join(' ')}" fill="${SECT_COL[s.n]}" fill-opacity="${on ? 0.05 : 0.015}" stroke="${SECT_COL[s.n]}" stroke-opacity="${on ? 0.55 : 0.2}" stroke-width="${(fs * 0.08).toFixed(2)}"/>`; });
  // sombra (halo) de los trackers que tienen una hinca a ensayar: abajo de todo
  C.forEach((t) => { if (!dentro(t)) return; [[5.5, 0.07], [3.8, 0.12], [2.3, 0.2]].forEach(([e, a]) => { g += `<rect x="${(t.x - t.w / 2 - e).toFixed(2)}" y="${(t.y - t.h / 2 - e).toFixed(2)}" width="${(t.w + 2 * e).toFixed(2)}" height="${(t.h + 2 * e).toFixed(2)}" rx="${e.toFixed(2)}" fill="#142033" fill-opacity="${a}"/>`; }); });
  // resto de los trackers: más tenues cuanto más lejos de una hinca a ensayar (degradé que lleva la vista a la hinca)
  P.trk.forEach((t) => { if (obj.has(t.id)) return; let d = Infinity; C.forEach((c) => { const dx = Math.max(0, Math.abs(c.x - t.x) - (c.w + t.w) / 2), dy = Math.max(0, Math.abs(c.y - t.y) - (c.h + t.h) / 2), v = Math.hypot(dx, dy); if (v < d) d = v; });
    const a = !dentro(t) ? 0.04 : C.length ? 0.06 + 0.46 * Math.exp(-d / 20) : 0.3;
    g += `<rect x="${(t.x - t.w / 2).toFixed(2)}" y="${(t.y - t.h / 2).toFixed(2)}" width="${t.w}" height="${t.h}" rx="${Math.min(0.6, t.w / 3)}" fill="#5b6778" fill-opacity="${a.toFixed(3)}"><title>${t.id}</title></rect>`; });
  // referencias: STS e inversores
  const box = []; C.forEach((t) => box.push([t.x - t.w / 2 - 0.4, t.y - t.h / 2 - 0.4, t.x + t.w / 2 + 0.4, t.y + t.h / 2 + 0.4]));
  const extra = [];
  (P.sts || []).forEach((st) => { box.push([st.x - 4.2, st.y - 2.2, st.x + 4.2, st.y + 2.2 + fs * 1.1]);
    g += `<g class="poref"><rect x="${st.x - 4}" y="${st.y - 2}" width="8" height="4" fill="#fff" stroke="#1f2a37" stroke-width="${(fs * 0.09).toFixed(2)}"/><text x="${st.x}" y="${(st.y + 2 + fs * 0.95).toFixed(2)}" font-size="${(fs * 0.85).toFixed(2)}" text-anchor="middle" font-weight="700" fill="#1f2a37">${esc(st.id)}</text></g>`; });
  (P.inv || []).forEach((v) => { const nm = typeof ramInvNom === 'function' ? ramInvNom(v.id) : v.id; box.push([v.x - 1.4, v.y - 0.7, v.x + 1.4 + fs * 2.6, v.y + 0.7]);
    g += `<g class="poref"><title>${esc(v.id)}</title><rect x="${v.x - 1.3}" y="${v.y - 0.6}" width="2.6" height="1.2" fill="#fff4e6" stroke="#c25e00" stroke-width="${(fs * 0.06).toFixed(2)}"/><text class="poinv" x="${(v.x + 1.6).toFixed(2)}" y="${(v.y + fs * 0.22).toFixed(2)}" font-size="${(fs * 0.6).toFixed(2)}" font-weight="700" fill="#a34e00">${esc(nm)}</text></g>`; });
  // trackers con hinca a ensayar: dibujados enteros con todas sus hincas
  C.forEach((t) => { const n = posDe(t).length || 1, r = Math.min(t.w * 0.22, (t.h / n) * 0.35);
    let h = `<rect x="${(t.x - t.w / 2).toFixed(2)}" y="${(t.y - t.h / 2).toFixed(2)}" width="${t.w}" height="${t.h}" rx="${Math.min(0.6, t.w / 3)}" fill="#ffffff" stroke="#142033" stroke-width="${(t.w * 0.09).toFixed(2)}"/>`;
    for (let i = 1; i <= n; i++) { const [x, y] = poXY(t, i); h += `<circle cx="${x}" cy="${y.toFixed(2)}" r="${r.toFixed(2)}" fill="#c3cad3"/>`; }
    g += `<g><title>${t.id} · ${n} hincas</title>${h}</g>`; });
  // hincas sorteadas: halo de color de estado + cuadro con colores de la hinca (cabeza arriba, punta abajo) + rótulo
  const lab = [], libre = (b) => !box.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
  M.forEach((x) => { const t = TM.get(x.trk), [cx, cy] = poXY(t, x.pos), e = poEst(x), ce = PO_EST_COL[e], hc = poHColor(x.cod), a = Math.max(t.w * 0.55, fs * 0.42), rh = Math.max(t.w * 1.3, fs * 1.15);
    let h = `<circle cx="${cx}" cy="${cy.toFixed(2)}" r="${rh.toFixed(2)}" fill="${ce}" fill-opacity=".3" stroke="${ce}" stroke-width="${(rh * 0.16).toFixed(2)}"/>`;
    h += `<rect x="${(cx - a).toFixed(2)}" y="${(cy - a).toFixed(2)}" width="${(2 * a).toFixed(2)}" height="${a.toFixed(2)}" fill="${hc.sup}"/><rect x="${(cx - a).toFixed(2)}" y="${cy.toFixed(2)}" width="${(2 * a).toFixed(2)}" height="${a.toFixed(2)}" fill="${hc.inf}"/><rect x="${(cx - a).toFixed(2)}" y="${(cy - a).toFixed(2)}" width="${(2 * a).toFixed(2)}" height="${(2 * a).toFixed(2)}" fill="none" stroke="#142033" stroke-width="${(a * 0.16).toFixed(2)}"/>`;
    // rótulo: tracker y posición arriba, código abajo; a la derecha o a la izquierda del tracker, corrido si choca
    const l1 = `${x.trk.replace('TRK-', 'T')} · H${x.pos}`, l2 = poCodCorto(x.cod), w = Math.max(l1.length * 0.6, l2.length * 0.56) * fs + fs * 0.6, hh = fs * 2.35;
    let b = null; const xr = t.x + t.w / 2 + fs * 0.6, xl = t.x - t.w / 2 - fs * 0.6 - w;
    for (let k = 0; k < 10 && !b; k++) for (const sg of k ? [1, -1] : [1]) { const yy = cy - hh / 2 + sg * k * hh * 0.55;
      for (const x0 of [xr, xl]) { const c = [x0, yy, x0 + w, yy + hh]; if (libre(c)) { b = c; break; } } if (b) break; }
    if (!b) b = [xr, cy - hh / 2, xr + w, cy + hh / 2]; box.push(b); extra.push(b);
    const lx = b[0] < cx ? b[2] : b[0], ly = Math.max(b[1], Math.min(b[3], cy));
    lab.push(`<g class="pol"><line x1="${(cx + (lx > cx ? a : -a)).toFixed(2)}" y1="${cy.toFixed(2)}" x2="${lx.toFixed(2)}" y2="${ly.toFixed(2)}" stroke="${ce}" stroke-width="${(fs * 0.1).toFixed(2)}"/><rect x="${b[0].toFixed(2)}" y="${b[1].toFixed(2)}" width="${w.toFixed(2)}" height="${hh.toFixed(2)}" rx="${(fs * 0.3).toFixed(2)}" fill="#fff" stroke="${ce}" stroke-width="${(fs * 0.12).toFixed(2)}"/><rect x="${b[0].toFixed(2)}" y="${b[1].toFixed(2)}" width="${(fs * 0.32).toFixed(2)}" height="${hh.toFixed(2)}" fill="${ce}"/>`
      + `<text x="${(b[0] + fs * 0.5).toFixed(2)}" y="${(b[1] + fs * 1.0).toFixed(2)}" font-size="${fs.toFixed(2)}" font-weight="800" fill="#142033">${esc(l1)}</text><text x="${(b[0] + fs * 0.5).toFixed(2)}" y="${(b[1] + fs * 2.0).toFixed(2)}" font-size="${(fs * 0.88).toFixed(2)}" fill="#334">${esc(l2)}</text></g>`);
    g += `<g class="pomk" data-id="${x.id}"><title>${esc(`${x.trk} · hinca ${x.pos} de ${posDe(t).length} (N→S) · ${poCodCorto(x.cod)} · ${hc.txt} · ${PO_EST_TXT[e]}`)}</title>${h}</g>`; });
  g += lab.join('');
  ss.forEach((s) => { if (foco && s !== foco) return; const f = foco ? fs * 1.8 : Math.max(vb0[2], vb0[3]) / 40; g += `<text x="${s.lx}" y="${s.ly}" font-size="${f.toFixed(1)}" text-anchor="middle" font-weight="800" fill="${SECT_COL[s.n]}" fill-opacity=".35" pointer-events="none">S${s.n}</text>`; });
  if (foco || o.print) extra.forEach((b) => { const x1 = Math.max(vb0[0] + vb0[2], b[2] + 2), y1 = Math.max(vb0[1] + vb0[3], b[3] + 2); vb0[0] = Math.min(vb0[0], b[0] - 2); vb0[1] = Math.min(vb0[1], b[1] - 2); vb0[2] = x1 - vb0[0]; vb0[3] = y1 - vb0[1]; });
  const vz = o.vb && o.vb.length === 4 ? o.vb : vb0, asp = (vb0[2] / vb0[3]).toFixed(3);
  return `<svg class="posvg hmsvg${foco || o.print ? ' foc' : ''}${vz[2] < vb0[2] / 2.5 ? ' z' : ''}" data-vb0="${vb0.map((v) => v.toFixed(1)).join(' ')}" viewBox="${vz.map((v) => (+v).toFixed(1)).join(' ')}" width="100%" style="width:100%;height:${o.print ? '100%' : 'auto'};${o.print ? '' : `aspect-ratio:${asp}`}" preserveAspectRatio="xMidYMid meet">${g}</svg>`;
}
function poLeyenda(L) {
  const cods = [...new Set(L.map((x) => x.cod))].sort();
  return `<div class="legend hmleg" style="margin-top:6px">${['lista', 'sin', 'ok', 'no'].map((e) => `<span><i style="background:${PO_EST_COL[e]}"></i>${PO_EST_TXT[e]}</span>`).join('')}<span><i style="background:#fff;border:1px solid #142033"></i>Tracker con hinca a ensayar</span><span><i style="background:#fff4e6;border:1px solid #c25e00"></i>Inversor</span><span><i style="background:#fff;border:1px solid #1f2a37"></i>STS</span></div>
    ${cods.length ? `<div class="pocods">${cods.map((c) => { const h = poHColor(c); return `<span title="${esc(h.txt)}"><i class="pohc"><i style="background:${h.sup}"></i><i style="background:${h.inf}"></i></i>${esc(poCodCorto(c))}</span>`; }).join('')}<span class="muted">cuadro de la hinca: color de cabeza arriba, de punta abajo</span></div>` : ''}`;
}
function poMapaCard(L) {
  const U = poUi(), secs = (window.PLANO.sect || []).map((s) => String(s.n)), o = (U.map = U.map || { sec: 'all', vb: null });
  return `<div class="card hmcard" id="poMapa" style="margin-bottom:14px"><div class="hmtop"><h3>Ubicación de las hincas a ensayar</h3>
      <div class="seg" data-pms><button data-v="all" class="${o.sec === 'all' ? 'on' : ''}">Toda la obra</button>${secs.map((s) => `<button data-v="${s}" class="${o.sec === s ? 'on' : ''}">S${s}</button>`).join('')}</div></div>
    <div class="hmzwrap"><div class="hmzb"><button data-z="1" title="Acercar">+</button><button data-z="-1" title="Alejar">−</button><button data-z="0" title="Ver todo">⟲</button></div><div class="hmplano${window.READONLY ? '' : ' clic'}">${poMapaSVG(L, o)}</div></div>
    ${poLeyenda(L.filter((x) => o.sec === 'all' || x.sec === o.sec))}
    <p class="hint" style="display:block;margin:4px 0 0">Cada hinca sorteada se marca con su tracker, su posición de norte a sur (H1 = la del extremo norte) y su código. El tracker que la tiene va con sombra y el resto se aclara a medida que se aleja. Zoom con la rueda (o + −), arrastrá para moverte; elegí un sector para ver los rótulos.${window.READONLY ? '' : ' Tocá una hinca para cargar el resultado.'}</p></div>`;
}
async function poSorteoBtn() {
  if (window.READONLY) return; const falta = poPlan().reduce((a, x) => a + Math.max(0, x.req - x.sel), 0); if (!falta) { toast('La muestra ya está completa'); return; }
  const n = poSortear(false); commit(`Pull out test: sorteadas ${n} hincas (${PO_PCT} % por tipo y sector)`);
}
async function poResortear() {
  if (window.READONLY) return; const p = poL().filter((x) => !x.res).length; if (!p) { toast('No hay hincas pendientes para re-sortear'); return; }
  if (!(await confirmar('Re-sortear pendientes', `Se vuelven a elegir al azar las ${p} hincas que todavía no se ensayaron. Las ya ensayadas se mantienen.`, 'Re-sortear'))) return;
  const n = poSortear(true); commit(`Pull out test: re-sorteadas ${n} hincas pendientes`);
}
async function poRegistrar(id) {
  if (window.READONLY) return; const x = poL().find((q) => q.id === id); if (!x) return;
  const hin = poHincada(x.trk, x.pos);
  const r = await modal({ title: `Pull out test · ${x.trk} · hinca ${x.pos}`, sub: `Sector ${x.sec} · ${poCodCorto(x.cod)}${hin ? '' : ' · ⚠ figura sin hincar'}`,
    body: `<div class="form"><label>Fecha<input type="date" name="f" value="${x.f || today()}"></label>
      <label>Resultado<select name="res"><option value="">— sin ensayar —</option><option value="ok" ${x.res === 'ok' ? 'selected' : ''}>Aprobada</option><option value="no" ${x.res === 'no' ? 'selected' : ''}>Rechazada</option></select></label>
      <label>Carga aplicada (kN)<input type="number" step="0.1" name="carga" value="${x.carga != null ? x.carga : ''}"></label>
      <label>Desplazamiento (mm)<input type="number" step="0.1" name="despl" value="${x.despl != null ? x.despl : ''}"></label>
      <label class="full">Observación<input type="text" name="obs" value="${esc(x.obs || '')}" placeholder="Equipo, operador, condición del suelo…"></label></div>`,
    buttons: [['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (b) => ({ f: $('input[name=f]', b).value || today(), res: $('select[name=res]', b).value, carga: $('input[name=carga]', b).value, despl: $('input[name=despl]', b).value, obs: $('input[name=obs]', b).value.trim() })]] });
  if (!r) return;
  Object.assign(x, { f: r.res ? r.f : '', res: r.res, carga: r.carga === '' ? '' : Number(r.carga), despl: r.despl === '' ? '' : Number(r.despl), obs: r.obs, por: poAutor() });
  commit(`Pull out test: ${x.trk} hinca ${x.pos} ${r.res === 'ok' ? 'aprobada' : r.res === 'no' ? 'rechazada' : 'sin ensayar'}`);
}
async function poExcel() {
  const plan = poPlan(), L = poL().slice().sort((a, b) => a.sec.localeCompare(b.sec, 'es', { numeric: true }) || a.trk.localeCompare(b.trk, 'es', { numeric: true }) || a.pos - b.pos);
  const a = [['Sector', 'Tracker', 'Posición (N→S)', 'Tipo de hinca', 'Hincada', 'Fecha de ensayo', 'Resultado', 'Carga (kN)', 'Desplazamiento (mm)', 'Observación', 'Cargó']].concat(L.map((x) => [x.sec, x.trk, x.pos, x.cod, poHincada(x.trk, x.pos) ? 'sí' : 'no', x.f || '', x.res === 'ok' ? 'Aprobada' : x.res === 'no' ? 'Rechazada' : '', x.carga ?? '', x.despl ?? '', x.obs || '', x.por || '']));
  const b = [['Sector', 'Tipo de hinca', 'Hincas en el sector', `Muestra (${PO_PCT} %)`, 'Sorteadas', 'Ensayadas', 'Aprobadas', 'Rechazadas']].concat(plan.map((x) => [x.sec, x.cod, x.n, x.req, x.sel, x.ens, x.ok, x.no]));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(a), 'Hincas a ensayar'); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(b), 'Muestra por sector y tipo');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Pull out test ${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel exportado', { action: ['Abrir', () => window.api.openPath(p)] });
}
// ---------- PDF: una hoja A3 apaisada por sector, con plano y planilla de campo ----------
async function poPdf() {
  const L = poL(); if (!L.length) { toast('Primero sorteá la muestra', { err: true }); return; }
  const secs = [...new Set(L.map((x) => x.sec))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })), U = poUi();
  const r = await modal({ title: 'PDF del pull out test', sub: 'Una hoja A3 apaisada por sector: plano con las hincas a ensayar (tracker, posición, código y colores), STS e inversores de referencia, y la planilla para anotar los resultados en campo.',
    body: `<div class="form"><label>Sector<select id="poPs"><option value="all">Todos (una hoja por sector)</option>${secs.map((s) => `<option value="${s}" ${U.map && U.map.sec === s ? 'selected' : ''}>Sector ${s}</option>`).join('')}</select></label>
      <label class="rmchk full" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="poPp" style="width:auto"><span>Solo las hincas pendientes de ensayar</span></label></div>`,
    buttons: [['Cancelar', 'btn', () => null], ['Generar PDF', 'btn pri', (m) => ({ sec: $('#poPs', m).value, pend: $('#poPp', m).checked })]] });
  if (!r) return;
  const hojas = (r.sec === 'all' ? secs : [r.sec]).map((s) => [s, L.filter((x) => x.sec === s && (!r.pend || !x.res)).sort((a, b) => a.trk.localeCompare(b.trk, 'es', { numeric: true }) || a.pos - b.pos)]).filter(([, l]) => l.length);
  if (!hojas.length) { toast('No hay hincas para ese filtro', { err: true }); return; }
  const fecha = new Date().toLocaleDateString('es-AR');
  const ley = (cods) => `<div class="poley"><div>${['lista', 'sin', 'ok', 'no'].map((e) => `<span><i style="background:${PO_EST_COL[e]}"></i>${PO_EST_TXT[e]}</span>`).join('')}<span><i style="background:#fff;border:.3mm solid #142033"></i>Tracker con hinca a ensayar</span><span><i style="background:#fff4e6;border:.3mm solid #c25e00"></i>Inversor</span><span><i style="background:#fff;border:.3mm solid #1f2a37"></i>STS</span></div>
      <div>${cods.map((c) => { const h = poHColor(c); return `<span><i class="pohc"><i style="background:${h.sup}"></i><i style="background:${h.inf}"></i></i>${esc(poCodCorto(c))} <small>${esc(h.txt)}</small></span>`; }).join('')}</div>
      <p>Rótulo: T = tracker · H = posición de la hinca contada de norte a sur (H1 = extremo norte). Cuadro de la hinca: color de cabeza arriba, de punta abajo. Carga y desplazamiento admisibles: Protocolo de Validación de Postes de Trina.</p></div>`;
  const fila = (x) => { const h = poHColor(x.cod), e = poEst(x); return `<tr><td><b>${esc(x.trk.replace('TRK-', ''))}</b></td><td class="n">${x.pos}/${posDe(window.PLANO.trk.find((t) => t.id === x.trk) || {}).length}</td><td><i class="pohc"><i style="background:${h.sup}"></i><i style="background:${h.inf}"></i></i>${esc(poCodCorto(x.cod))}</td><td style="color:${PO_EST_COL[e]}">${x.res ? PO_EST_TXT[e] + (x.f ? ' ' + fechaCorta(x.f) : '') : e === 'lista' ? 'Lista' : 'Sin hincar'}</td><td class="n">${x.carga !== '' && x.carga != null ? fmt(x.carga, 1) : ''}</td><td class="n">${x.despl !== '' && x.despl != null ? fmt(x.despl, 1) : ''}</td><td></td></tr>`; };
  const tabla = (l, fz) => `<table class="potb" style="font-size:${fz.toFixed(1)}pt"><thead><tr><th>Tracker</th><th class="n">Hinca (N→S)</th><th>Código</th><th>Estado</th><th class="n">Carga kN</th><th class="n">Despl. mm</th><th>Firma</th></tr></thead><tbody>${l.map(fila).join('')}</tbody></table>`;
  const BW = 406, BH = 262; // cuerpo de la hoja A3 apaisada (mm), debajo del encabezado
  const html = hojas.map(([s, l], i) => { const cods = [...new Set(l.map((x) => x.cod))].sort(), svg = poMapaSVG(l, { sec: s, print: true }), v = (/data-vb0="([^"]+)"/.exec(svg) || [])[1].split(' ').map(Number), asp = v[2] / v[3];
    let cuerpo;
    if (asp < 1.35) { // sector alto: plano a la izquierda, planilla y referencias a la derecha
      const fz = Math.max(6.2, Math.min(9, 205 / (l.length + 2) / 0.47));
      cuerpo = `<div class="pobd"><div class="pomap">${svg}</div><div class="pocol">${tabla(l, fz)}${ley(cods)}</div></div>`;
    } else { // sector apaisado: plano arriba a todo el ancho y la planilla abajo, repartida en columnas
      const legH = 24, rh = 4.3; let mh = Math.min(BW / asp, BH - legH - 60), nc, rpc;
      for (;;) { rpc = Math.max(1, Math.floor((BH - legH - mh - 8 - 5) / rh)); nc = Math.ceil(l.length / rpc); if (nc <= 3 || mh < 90) break; mh -= 8; }
      const cols = Array.from({ length: nc }, (_, k) => l.slice(k * rpc, (k + 1) * rpc));
      cuerpo = `<div class="pobd pobv"><div class="pomap" style="height:${mh.toFixed(1)}mm;flex:none">${svg}</div><div class="pocols" style="grid-template-columns:repeat(${nc},1fr)">${cols.map((c) => tabla(c, 7.4)).join('')}</div>${ley(cods)}</div>`;
    }
    return `<section class="rmpg popg" data-o="L" style="width:420mm;height:297mm">
      <div class="pohd"><div><b>Pull out test · Sector ${esc(s)}</b><span>${esc(S.nombre || 'PSFV Oberá II')} · ensayo de arrancamiento de hincas · muestra ${PO_PCT} % de cada tipo de hinca del sector, elegida al azar</span></div><div class="pohr"><span>${l.length} hinca${l.length > 1 ? 's' : ''} · ${fecha}</span><span>Hoja ${i + 1} de ${hojas.length} · Norte ▲</span></div></div>${cuerpo}</section>`; }).join('');
  await ramPrintPaginas(html, `Pull out test ${r.sec === 'all' ? 'por sector' : 'sector ' + r.sec} ${today()}.pdf`, 'A3');
}
