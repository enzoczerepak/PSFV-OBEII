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
  actions([['Exportar Excel', 'btn', poExcel], ...(ro ? [] : [...(L.length ? [['Re-sortear pendientes', 'btn', poResortear]] : []), [faltaSort ? `Sortear muestra (${faltaSort})` : 'Muestra completa', 'btn pri' + (faltaSort ? '' : ' dis'), poSorteoBtn]])]);
  const secs = [...new Set(plan.map((x) => x.sec))];
  let V = L.slice(); if (U.sec !== 'all') V = V.filter((x) => x.sec === U.sec);
  if (U.est === 'pend') V = V.filter((x) => !x.res); else if (U.est === 'listas') V = V.filter((x) => !x.res && poHincada(x.trk, x.pos)); else if (U.est === 'ok') V = V.filter((x) => x.res === 'ok'); else if (U.est === 'no') V = V.filter((x) => x.res === 'no');
  if (U.q) { const q = U.q.toLowerCase(); V = V.filter((x) => `${x.trk} ${x.cod}`.toLowerCase().includes(q)); }
  V.sort((a, b) => a.sec.localeCompare(b.sec, 'es', { numeric: true }) || a.trk.localeCompare(b.trk, 'es', { numeric: true }) || a.pos - b.pos);
  const PS = {}; plan.forEach((x) => { const o = (PS[x.sec] = PS[x.sec] || { n: 0, req: 0, sel: 0, ens: 0, ok: 0, no: 0, tipos: 0 }); ['n', 'req', 'sel', 'ens', 'ok', 'no'].forEach((k) => { o[k] += x[k]; }); o.tipos++; });
  const pill = (x) => x.res === 'ok' ? `<span class="pill p-done">aprobada${x.f ? ' ' + fechaCorta(x.f) : ''}</span>` : x.res === 'no' ? `<span class="pill p-bad">rechazada${x.f ? ' ' + fechaCorta(x.f) : ''}</span>` : poHincada(x.trk, x.pos) ? '<span class="pill p-warn">lista para ensayar</span>' : '<span class="pill" style="opacity:.6">sin hincar</span>';
  el.innerHTML = `<div class="kpis k5" style="margin-bottom:14px">${kpi(`Muestra (${PO_PCT} % por tipo y sector)`, req, ' hincas', 0)}${kpi('Ensayadas', ens.length, '', 0)}${kpi('Aprobadas', ok, '', 0)}${kpi('Rechazadas', no, '', 0)}${kpi('Listas para ensayar', listas, ` de ${pend.length} pendientes`, 0)}</div>
    ${faltaSort && !ro ? `<div class="alert info" style="margin-bottom:12px"><div><b>Falta sortear ${faltaSort} hinca${faltaSort > 1 ? 's' : ''}.</b> Con <b>Sortear muestra</b> se eligen al azar, por sector y tipo de hinca, repartidas en trackers distintos. Lo ya sorteado no se toca.</div></div>` : ''}
    <div class="grid g2" style="margin-bottom:14px;align-items:start">
      <div class="card"><h3>Ubicación de la muestra</h3>${poPlanoSVG(L)}<div class="legend" style="margin-top:6px"><span><i style="background:#9aa5b1"></i>Sin hincar</span><span><i style="background:#f28e2b"></i>Lista para ensayar</span><span><i style="background:#2e9e6a"></i>Aprobada</span><span><i style="background:#d64545"></i>Rechazada</span></div></div>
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
  $$('.pomk', el).forEach((g) => { g.onclick = () => { if (!ro) poRegistrar(g.dataset.id); }; });
}
function poPlanoSVG(L) {
  const P = window.PLANO, ss = P.sect || []; if (!ss.length) return '';
  const xs = ss.flatMap((s) => s.p.map((q) => q[0])), ys = ss.flatMap((s) => s.p.map((q) => q[1])), m = 12, vb = [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) - Math.min(...xs) + 2 * m, Math.max(...ys) - Math.min(...ys) + 2 * m];
  const fs = Math.max(vb[2], vb[3]) / 40, TM = new Map(P.trk.map((t) => [t.id, t]));
  let g = ss.map((s) => `<polygon points="${s.p.map((q) => q.join(',')).join(' ')}" fill="${SECT_COL[s.n]}" fill-opacity=".06" stroke="${SECT_COL[s.n]}" stroke-opacity=".5" stroke-width="${(fs * 0.06).toFixed(2)}"/>`).join('');
  P.trk.forEach((t) => { g += `<rect x="${t.x - t.w / 2}" y="${t.y - t.h / 2}" width="${t.w}" height="${t.h}" fill="#142033" fill-opacity=".12"/>`; });
  L.forEach((x) => { const t = TM.get(x.trk); if (!t) return; const n = posDe(t).length || 1, y = t.y - t.h / 2 + ((x.pos - 0.5) / n) * t.h, c = x.res === 'ok' ? '#2e9e6a' : x.res === 'no' ? '#d64545' : poHincada(x.trk, x.pos) ? '#f28e2b' : '#9aa5b1';
    g += `<g class="pomk" data-id="${x.id}" style="cursor:pointer"><title>${esc(`${x.trk} · hinca ${x.pos} · ${poCodCorto(x.cod)}`)}</title><circle cx="${t.x}" cy="${y.toFixed(2)}" r="${(fs * 0.32).toFixed(2)}" fill="${c}" stroke="#fff" stroke-width="${(fs * 0.08).toFixed(2)}"/></g>`; });
  ss.forEach((s) => { g += `<text x="${s.lx}" y="${s.ly}" font-size="${fs.toFixed(1)}" text-anchor="middle" font-weight="800" fill="${SECT_COL[s.n]}" stroke="#fff" stroke-width="${(fs * 0.25).toFixed(2)}" paint-order="stroke" pointer-events="none">S${s.n}</text>`; });
  return `<svg viewBox="${vb.map((v) => v.toFixed(1)).join(' ')}" width="100%" style="width:100%;height:auto;max-height:460px;display:block">${g}</svg>`;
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
