/* PSFV-OBE II · Pull out test (ensayo de arrancamiento de hincas).
   Muestra: el 1 % de cada tipo de hinca (código) de cada sector, según la composición de ese sector (redondeado hacia arriba:
   al menos 1 por tipo y sector), elegida al azar entre todas las hincas de ese tipo en el sector.
   Datos: S.pullout [{id, _o, sec, cod, trk, pos, sorteo, f, carga, despl, res: ''|'ok'|'no', obs, por}]  (sync 'po:')
     pos = posición de la hinca en el tracker, contada de norte a sur desde 1. */
const PO_PCT = 1;
// función del poste según su posición: en 1P52 las puntas son damper y las segundas desde cada punta, reforzadas (matriz Trina); el motor, por código
const poRolDe = (t, pos, cod) => poRolN(t.t, posDe(t).length || (t.t === '1P26' ? 7 : 13), pos, cod);
function poProt(x) {
  const t = window.PLANO.trk.find((q) => q.id === x.trk); return t ? poProtT(t, posDe(t).length || (t.t === '1P26' ? 7 : 13), x.pos, x.cod) : null;
}
const poL = () => (S.pullout = S.pullout || []);
const poMue = () => poL().filter((x) => !x.seg); // muestra sorteada (sin los ensayos agregados por falla)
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
    const n = C[sec][cod].length, req = poMuestraN(n), sel = L.filter((x) => !x.seg && x.sec === sec && x.cod === cod);
    out.push({ sec, cod, n, req, sel: sel.length, ens: sel.filter((x) => x.res).length, ok: sel.filter((x) => x.res === 'ok').length, no: sel.filter((x) => x.res === 'no').length });
  }));
  return out;
}
// sorteo: completa lo que falta en cada sector y tipo (no toca lo ya sorteado); rehacer = vuelve a sortear lo no ensayado
function poSortear(rehacer) {
  const C = poComposicion(); let n = 0;
  if (rehacer) S.pullout = poL().filter((x) => x.res || x.seg);
  const hoy = today();
  Object.entries(C).forEach(([sec, cods]) => Object.entries(cods).forEach(([cod, hs]) => {
    const ya = poMue().filter((x) => x.sec === sec && x.cod === cod), falta = poMuestraN(hs.length) - ya.length; if (falta <= 0) return;
    const usados = new Set(poL().filter((x) => x.sec === sec && x.cod === cod).map((x) => x.trk + '|' + x.pos)), trkUs = new Set(ya.map((x) => x.trk));
    // mezcla y prioriza trackers distintos para repartir la muestra en el sector
    const pool = hs.filter((h) => !usados.has(h.trk + '|' + h.pos)).map((h) => [Math.random(), h]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const elegidas = []; pool.forEach((h) => { if (elegidas.length < falta && !trkUs.has(h.trk)) { elegidas.push(h); trkUs.add(h.trk); } });
    pool.forEach((h) => { if (elegidas.length < falta && !elegidas.includes(h)) elegidas.push(h); });
    elegidas.forEach((h, i) => { poL().push({ id: uid('po'), _o: Date.now() + n + i, sec, cod, trk: h.trk, pos: h.pos, sorteo: hoy, res: '' }); }); n += elegidas.length;
  }));
  return n;
}

// ---------- criterio de reemplazo cuando una hinca falla (protocolo, punto 2, pasos 4 a 9) ----------
// índice de todas las hincas del parque con su tipo de protocolo y su posición en el plano
function poIdx() {
  const P = window.PLANO; if (!P) return [];
  const out = []; P.trk.forEach((t) => { const L = posDe(t), n = L.length; L.forEach((cod, i) => { if (!cod) return; const pr = poProtT(t, n, i + 1, cod), [x, y] = poXY(t, i + 1); out.push({ trk: t.id, pos: i + 1, cod, sec: String(t.s), k: pr ? pr.k : '', x, y, t }); }); });
  return out;
}
const poClave = (x) => x.trk + '|' + x.pos;
// fila de trackers: los alineados de norte a sur (misma coordenada este-oeste)
const poMismaFila = (a, b) => Math.abs(a.x - b.x) < Math.max(a.w, b.w) * 0.75;
// candidatas de reemplazo para una hinca que falló; niv 0 = de la muestra, ≥1 = ya era de reemplazo
function poCandidatas(x, niv) {
  const I = poIdx(), yo = I.find((h) => h.trk === x.trk && h.pos === x.pos); if (!yo || !yo.k) return [];
  const ya = new Set(poL().map(poClave)), mismas = I.filter((h) => h.k === yo.k && h.sec === yo.sec && !ya.has(poClave(h)) && poClave(h) !== poClave(x));
  const d = (h) => Math.hypot(h.x - yo.x, h.y - yo.y), cerca = (l) => l.slice().sort((a, b) => d(a) - d(b))[0];
  if (!niv) return mismas.slice().sort((a, b) => d(a) - d(b)).slice(0, 2).map((h) => Object.assign({ por: 'más cercana del mismo tipo' }, h));
  const out = [], T = yo.t, propia = cerca(mismas.filter((h) => poMismaFila(h.t, T))); if (propia) out.push(Object.assign({ por: 'más cercana en su fila' }, propia));
  // filas contiguas: la columna de trackers más próxima al este y al oeste
  [1, -1].forEach((sg) => { const col = mismas.filter((h) => sg * (h.t.x - T.x) > Math.max(h.t.w, T.w) * 0.75); if (!col.length) return;
    const x0 = col.reduce((m, h) => (Math.abs(h.t.x - T.x) < Math.abs(m - T.x) ? h.t.x : m), col[0].t.x), c = cerca(col.filter((h) => Math.abs(h.t.x - x0) < h.t.w * 0.75));
    if (c && !out.some((o) => poClave(o) === poClave(c))) out.push(Object.assign({ por: `más cercana en la fila contigua al ${sg > 0 ? 'este' : 'oeste'}` }, c)); });
  return out;
}
// agrega los ensayos de reemplazo de una hinca rechazada (una sola vez por hinca)
function poSeguir(x) {
  if (x.res !== 'no' || (x.sigs && x.sigs.length) || x.seg && x.seg.rt) return 0;
  const niv = x.seg ? (x.seg.niv || 0) : 0, c = poCandidatas(x, niv), hoy = today();
  x.sigs = c.map((h, i) => { const id = uid('po'); poL().push({ id, _o: Date.now() + i, sec: h.sec, cod: h.cod, trk: h.trk, pos: h.pos, sorteo: hoy, res: '', seg: { de: x.id, niv: niv + 1, por: h.por } }); return id; });
  if (!c.length) x.sigs = ['-'];
  return c.length;
}
// re-ensayo de una hinca reparada con fundación alternativa: al menos una por tipo y sector (punto 2, paso 9)
function poReensayo(x) {
  const P = poProt(x); if (!P || !x.rep) return 0;
  const ya = poL().some((q) => q.seg && q.seg.rt && q.sec === x.sec && (poProt(q) || {}).k === P.k); if (ya) return 0;
  poL().push({ id: uid('po'), _o: Date.now(), sec: x.sec, cod: x.cod, trk: x.trk, pos: x.pos, sorteo: today(), res: '', seg: { de: x.id, niv: 0, rt: 1, por: 're-ensayo de hinca reparada (fundación alternativa)' } }); return 1;
}
const poRef = (id) => { const q = poL().find((y) => y.id === id); return q ? `${q.trk.replace('TRK-', 'T')} H${q.pos}` : '?'; };
const poSegTxt = (x) => (!x.seg ? '' : x.seg.rt ? `Re-ensayo de la hinca reparada` : `Reemplazo por falla de ${poRef(x.seg.de)} · ${x.seg.por}`);
// estado de validación de un sector y tipo: validada cuando todo lo ensayado da bien y lo rechazado está reparado
function poValid(L) {
  const no = L.filter((x) => x.res === 'no'), sinRep = no.filter((x) => !x.rep), pend = L.filter((x) => !x.res);
  return { no: no.length, sinRep: sinRep.length, pend: pend.length, ok: !pend.length && !sinRep.length };
}
// aplica un ensayo (desde el programa o desde un parte de campo) y dispara el criterio de reemplazo
function poAplicar(x, d) {
  const H = (d.h || []).map((v) => poNum(v)), V = (d.v || []).map((v) => poNum(v)), hr = poNum(d.hr), e = poEval({ h: H, hr, v: V });
  const res = d.res === 'auto' || d.res == null ? (e ? e.res : '') : d.res;
  Object.assign(x, { f: res ? d.f || today() : d.f || '', lh: poNum(d.lh), vt: d.vt || 'c', h: H, hr, v: V, res, resMan: !(d.res === 'auto' || d.res == null), rol: (poProt(x) || {}).rol, obs: d.obs || '', por: d.por || poAutor() });
  if (d.hi) x.hi = d.hi; if (d.equipo) x.equipo = d.equipo;
  return res === 'no' ? poSeguir(x) : 0;
}

// ---------- pantalla ----------
const poUi = () => (ui.po = ui.po || { sec: 'all', est: 'all', q: '' });
function vPullout(el) {
  const ro = window.READONLY, U = poUi(), I = hincInfo();
  if (!I || !I.completa) { el.innerHTML = `<div class="card empty"><b>Falta la distribución de hincas</b><p class="muted">El pull out test se arma con el código de cada posición de los trackers: completá la matriz de configuraciones en Hincado.</p></div>`; actions([]); return; }
  const plan = poPlan(), L = poL(), req = plan.reduce((a, x) => a + x.req, 0), ens = L.filter((x) => x.res), ok = ens.filter((x) => x.res === 'ok').length, no = ens.filter((x) => x.res === 'no').length;
  const segs = L.filter((x) => x.seg), segP = segs.filter((x) => !x.res).length, sinRep = L.filter((x) => x.res === 'no' && !x.rep).length;
  const pend = L.filter((x) => !x.res), listas = pend.filter((x) => poHincada(x.trk, x.pos)).length, faltaSort = plan.reduce((a, x) => a + Math.max(0, x.req - x.sel), 0);
  actions([['Planillas de relevamiento', 'btn', poPlanillas], ['PDF · plano por sector', 'btn', poPdf], ['Exportar Excel', 'btn', poExcel], ...(ro ? [] : [...(L.length ? [['Re-sortear pendientes', 'btn', poResortear]] : []), [faltaSort ? `Sortear muestra (${faltaSort})` : 'Muestra completa', 'btn pri' + (faltaSort ? '' : ' dis'), poSorteoBtn]])]);
  const secs = [...new Set(plan.map((x) => x.sec))];
  let V = L.slice(); if (U.sec !== 'all') V = V.filter((x) => x.sec === U.sec);
  if (U.est === 'pend') V = V.filter((x) => !x.res); else if (U.est === 'listas') V = V.filter((x) => !x.res && poHincada(x.trk, x.pos)); else if (U.est === 'ok') V = V.filter((x) => x.res === 'ok'); else if (U.est === 'no') V = V.filter((x) => x.res === 'no'); else if (U.est === 'seg') V = V.filter((x) => x.seg);
  if (U.q) { const q = U.q.toLowerCase(); V = V.filter((x) => `${x.trk} ${x.cod}`.toLowerCase().includes(q)); }
  V.sort((a, b) => a.sec.localeCompare(b.sec, 'es', { numeric: true }) || a.trk.localeCompare(b.trk, 'es', { numeric: true }) || a.pos - b.pos);
  const PS = {}; plan.forEach((x) => { const o = (PS[x.sec] = PS[x.sec] || { n: 0, req: 0, sel: 0, ens: 0, ok: 0, no: 0, tipos: 0 }); ['n', 'req', 'sel', 'ens', 'ok', 'no'].forEach((k) => { o[k] += x[k]; }); o.tipos++; });
  Object.keys(PS).forEach((sc) => { const Ls = L.filter((x) => x.sec === sc), v = poValid(Ls), sg = Ls.filter((x) => x.seg); PS[sc].val = v; PS[sc].seg = sg.length; PS[sc].segE = sg.filter((x) => x.res).length; PS[sc].noT = Ls.filter((x) => x.res === 'no').length; PS[sc].ensT = Ls.filter((x) => x.res).length; });
  const pill = (x) => x.res === 'no' && x.rep ? `<span class="pill p-done" style="background:#e8eefc;color:#1d4fa8">reparada${x.rep.f ? ' ' + fechaCorta(x.rep.f) : ''}</span>` : x.res === 'ok' ? `<span class="pill p-done">aprobada${x.f ? ' ' + fechaCorta(x.f) : ''}</span>` : x.res === 'no' ? `<span class="pill p-bad">rechazada${x.f ? ' ' + fechaCorta(x.f) : ''}</span>` : poHincada(x.trk, x.pos) ? '<span class="pill p-warn">lista para ensayar</span>' : '<span class="pill" style="opacity:.6">sin hincar</span>';
  el.innerHTML = `<div class="kpis k5" style="margin-bottom:14px">${kpi(`Muestra (${PO_PCT} % por tipo y sector)`, req, ' hincas', 0)}${kpi('Ensayadas', ens.length, '', 0)}${kpi('Aprobadas', ok, '', 0)}${kpi('Rechazadas', no, sinRep ? ` · ${sinRep} sin reparar` : '', 0)}${kpi('Listas para ensayar', listas, ` de ${pend.length} pendientes`, 0)}</div>
    ${segs.length ? `<div class="alert ${segP || sinRep ? 'warn' : 'info'}" style="margin-bottom:12px"><div><b>Criterio de reemplazo del protocolo:</b> ${segs.length} hinca${segs.length > 1 ? 's' : ''} agregada${segs.length > 1 ? 's' : ''} por fallas${segP ? `, <b>${segP} sin ensayar</b>` : ', todas ensayadas'}${sinRep ? ` · <b>${sinRep} rechazada${sinRep > 1 ? 's' : ''} sin reparar</b>` : ''}. El sector y tipo queda validado cuando todos los ensayos dan bien y lo rechazado está reparado.</div></div>` : ''}
    ${faltaSort && !ro ? `<div class="alert info" style="margin-bottom:12px"><div><b>Falta sortear ${faltaSort} hinca${faltaSort > 1 ? 's' : ''}.</b> Con <b>Sortear muestra</b> se eligen al azar, por sector y tipo de hinca, repartidas en trackers distintos. Lo ya sorteado no se toca.</div></div>` : ''}
    ${poMapaCard(L)}
    <div style="margin-bottom:14px">
      <div class="card"><h3>Avance por sector</h3><div class="tblwrap"><table class="tbl"><thead><tr><th>Sector</th><th class="n">Hincas</th><th class="n">Tipos</th><th class="n">Muestra</th><th class="n">Ensayadas</th><th class="n">Aprob.</th><th class="n">Rech.</th><th class="n" title="Hincas agregadas por el criterio de reemplazo del protocolo (ensayadas / agregadas)">Por falla</th><th>Avance</th><th>Validación</th></tr></thead><tbody>
        ${Object.entries(PS).map(([s, o]) => `<tr><td><i class="cdot" style="background:${SECT_COL[s] || '#888'}"></i>Sector ${s}</td><td class="n">${fmt(o.n)}</td><td class="n">${o.tipos}</td><td class="n"><b>${o.req}</b>${o.sel < o.req ? ` <small class="muted">(${o.sel} sort.)</small>` : ''}</td><td class="n">${o.ens}</td><td class="n" style="color:#1f7a45">${o.ok || ''}</td><td class="n" style="color:#b3261e">${o.noT || ''}</td><td class="n">${o.seg ? `${o.segE}/${o.seg}` : ''}</td><td style="min-width:110px"><div class="sbt"><div style="width:${o.req ? ((o.ens / o.req) * 100).toFixed(1) : 0}%;background:#2e9e6a"></div></div></td><td>${o.val.ok && o.ens >= o.req ? '<span class="pill p-done">validado</span>' : o.val.sinRep ? `<span class="pill p-bad">${o.val.sinRep} sin reparar</span>` : '<span class="muted">en curso</span>'}</td></tr>`).join('')}
        <tr class="rmrest"><td><b>Total</b></td><td class="n">${fmt(plan.reduce((a, x) => a + x.n, 0))}</td><td class="n">${new Set(plan.map((x) => x.cod)).size}</td><td class="n"><b>${req}</b></td><td class="n">${ens.length}</td><td class="n">${ok}</td><td class="n">${no}</td><td class="n">${segs.length ? `${segs.filter((x) => x.res).length}/${segs.length}` : ''}</td><td></td><td></td></tr></tbody></table></div>
        <p class="hint" style="display:block;margin:6px 0 0">Muestra = ${PO_PCT} % de las hincas de cada tipo en el sector, redondeado hacia arriba (al menos 1 por tipo).</p></div></div>
    <details class="card" style="margin-bottom:14px"><summary><b>Composición y muestra por sector y tipo de hinca</b> <span class="muted">· ${plan.length} combinaciones</span></summary>
      <div class="tblwrap" style="margin-top:8px"><table class="tbl"><thead><tr><th>Sector</th><th>Tipo de hinca</th><th class="n">Hincas en el sector</th><th class="n">Muestra</th><th class="n">Sorteadas</th><th class="n">Ensayadas</th><th class="n">Aprob.</th><th class="n">Rech.</th></tr></thead><tbody>
      ${plan.map((x) => `<tr><td>Sector ${x.sec}</td><td><span class="mono">${esc(poCodCorto(x.cod))}</span></td><td class="n">${fmt(x.n)}</td><td class="n"><b>${x.req}</b></td><td class="n">${x.sel < x.req ? `<b style="color:#b86200">${x.sel}</b>` : x.sel}</td><td class="n">${x.ens}</td><td class="n">${x.ok || ''}</td><td class="n">${x.no || ''}</td></tr>`).join('')}</tbody></table></div></details>
    ${poProtCard()}
    <div class="card"><div class="tools" style="margin-bottom:8px"><div class="seg" id="poS"><button data-v="all">Todos</button>${secs.map((s) => `<button data-v="${s}">S${s}</button>`).join('')}</div>
        <div class="seg" id="poE"><button data-v="all">Todas</button><button data-v="listas">Listas para ensayar</button><button data-v="pend">Pendientes</button><button data-v="ok">Aprobadas</button><button data-v="no">Rechazadas</button><button data-v="seg">Por falla${segs.length ? ` (${segs.length})` : ''}</button></div>
        <input type="search" id="poQ" placeholder="Tracker o código…" value="${esc(U.q)}" style="max-width:200px"><span class="muted">${V.length} hinca${V.length === 1 ? '' : 's'}</span></div>
      ${L.length ? `<div class="tblwrap" style="max-height:560px"><table class="tbl"><thead><tr><th>Sector</th><th>Tracker</th><th class="n" title="Posición de la hinca en el tracker, contada de norte a sur">Posición (N→S)</th><th>Tipo de hinca</th><th title="Tipo de fila y función del poste, protocolo Trina ${PO_DOC}">Tipo (protocolo)</th><th>Estado</th><th class="n" title="F1 / F2 al 100 % (kgf)">Cargas H</th><th class="n" title="Compresión al 100 % (kgf)">Fc</th><th class="n" title="Máximo horizontal / permanente / vertical (mm)">Desplaz. H / perm. / V</th><th>Observación</th>${ro ? '' : '<th></th>'}</tr></thead><tbody>
        ${V.map((x) => `<tr><td>S${esc(x.sec)}</td><td><b>${esc(x.trk.replace('TRK-', ''))}</b></td><td class="n">${x.pos} <small class="muted">de ${posDe((window.PLANO.trk.find((t) => t.id === x.trk) || {})).length}</small></td><td><span class="mono">${esc(poCodCorto(x.cod))}</span>${x.seg ? `<br><small style="color:#b86200">${esc(poSegTxt(x))}</small>` : ''}</td>${(() => { const P = poProt(x), e = poEval(x), mm = (v, lim) => (v == null ? '–' : `<span style="${v > lim ? 'color:#b3261e;font-weight:700' : ''}">${fmt(v, 1)}</span>`);
          return `<td><small>${P ? esc(P.tipo) + ` <span class="muted">§${P.sec}</span>` : ''}</small></td><td>${pill(x)}</td><td class="n">${P ? `${poKgTxt(P.F1[3])} / ${poKgTxt(P.F2[3])}` : ''}</td><td class="n">${P ? poKgTxt(P.Fc[3]) : ''}</td>
            <td class="n">${e ? `${mm(e.hMax, PO_LIM.h)} / ${mm(e.hr, PO_LIM.hr)} / ${mm(e.vMax, PO_LIM.v)}` : x.despl != null && x.despl !== '' ? fmt(x.despl, 1) : ''}</td>`; })()}<td style="white-space:normal;max-width:260px">${esc(x.obs || '')}</td>${ro ? '' : `<td style="white-space:nowrap"><button class="btn sm${x.res ? ' ghost' : ''}" data-po="${x.id}">${x.res ? 'Editar' : 'Registrar'}</button>${x.res === 'no' ? ` <button class="btn sm${x.rep ? ' ghost' : ' pri'}" data-por="${x.id}">${x.rep ? 'Reparación' : 'Reparar'}</button>` : ''}</td>`}</tr>`).join('')}</tbody></table></div>`
        : `<div class="empty"><b>Todavía no se sorteó la muestra</b><p class="muted">Tocá <b>Sortear muestra</b>: se eligen ${req} hincas al azar (${PO_PCT} % de cada tipo en cada sector).</p></div>`}
      <p class="hint" style="display:block;margin:6px 0 0">La posición se cuenta de norte a sur (1 = la hinca del extremo norte del tracker). Si la hinca sorteada todavía no está hincada, queda pendiente hasta que se hinque.</p></div>`;
  segBind('#poS', U.sec, (v) => { U.sec = v; render(false); }); segBind('#poE', U.est, (v) => { U.est = v; render(false); });
  const q = $('#poQ', el); q.oninput = () => { U.q = q.value; clearTimeout(q._t); q._t = setTimeout(() => { render(false); const n = $('#poQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 300); };
  $$('[data-po]', el).forEach((b) => { b.onclick = () => poRegistrar(b.dataset.po); });
  $$('[data-por]', el).forEach((b) => { b.onclick = () => poReparar(b.dataset.por); });
  const mc = $('#poMapa', el); if (mc) { const o = U.map;
    $$('[data-pms] button', mc).forEach((b) => { b.onclick = () => { o.sec = b.dataset.v; o.vb = null; render(false); }; });
    $$('.pomk', mc).forEach((g) => { g.onclick = () => { if (!ro && !mc._drag) poRegistrar(g.dataset.id); }; });
    hmZoom(mc, o); }
}
// tarjeta con las cargas y criterios del protocolo de Trina
function poProtCard() {
  const T = (a) => a.map(poKgTxt).join(' / ');
  return `<details class="card" style="margin-bottom:14px"><summary><b>Protocolo de validación de postes · Trina ${PO_DOC}</b> <span class="muted">· cargas por tipo de poste y criterios de aceptación</span></summary>
    <p class="hint" style="margin:8px 0">Cada hinca sorteada se ensaya con cargas horizontales (F1 a 0,10 m y F2 a 1,10 m del suelo, en el eje fuerte) y verticales (compresión, o tracción al 70 % si Trina lo autoriza), en escalones de 25, 50, 75 y 100 % de 60 s, descargando entre escalones.
      <b>Acepta</b> si el desplazamiento horizontal no pasa de ${PO_LIM.h} mm en ningún escalón ni queda más de ${PO_LIM.hr} mm permanente al descargar, y si el vertical no pasa de ${PO_LIM.v} mm en ningún escalón. Las cargas son las mismas en suelo normal y blando.
      La función del poste sale de la posición: en 1P52 las puntas son damper y las segundas desde cada punta, reforzadas.</p>
    <p class="hint" style="margin:0 0 4px"><b>Si una hinca no cumple</b> (punto 2, pasos 4 a 9), el programa lo aplica solo al registrar el ensayo:</p><ol class="hint" style="margin:0 0 8px 18px;padding:0">${PO_CRITERIO.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
    <div class="tblwrap"><table class="tbl"><thead><tr><th>Fila</th><th>Poste</th><th>§</th><th class="n">M (kgf·m)</th><th class="n">V (kgf)</th><th class="n">F1 25/50/75/100 % (kgf)</th><th class="n">F2 25/50/75/100 % (kgf)</th><th class="n">Fc 25/50/75/100 % (kgf)</th><th class="n">MRL / ARL normal (m)</th><th class="n">MRL / ARL blando (m)</th></tr></thead><tbody>
    ${Object.entries(PO_CARGAS).map(([k, c]) => { const [tt, z, r] = k.split('|'), lg = PO_LARGOS[k] || []; return `<tr><td>${tt} ${PO_FILA[z]}</td><td>${PO_ROL[r]}</td><td>${c[0]}</td><td class="n">${poKgTxt(c[1])}</td><td class="n">${poKgTxt(c[2])}</td><td class="n">${T(c[3])}</td><td class="n">${T(c[4])}</td><td class="n">${T(c[5])}${k === '1P52|Border|M' ? ' <span title="En el protocolo el 100 % no sigue la escala de los otros escalones: confirmar con Trina" style="color:#b86200">⚠</span>' : ''}</td><td class="n">${fmt(lg[0], 2)} / ${fmt(lg[1], 2)}</td><td class="n">${fmt(lg[2], 2)} / ${fmt(lg[3], 2)}</td></tr>`; }).join('')}</tbody></table></div></details>`;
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
  const fs = o.fs ? o.fs : o.print ? Math.max(vb0[2], vb0[3]) / 105 : Math.max(vb0[2], vb0[3]) / (foco ? 72 : 150); // rótulo (m)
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
    const l1 = `${x.trk.replace('TRK-', 'T')} · H${x.pos}${x.seg ? (x.seg.rt ? ' ↻' : ' ★') : ''}`, l2 = poCodCorto(x.cod), w = Math.max(l1.length * 0.6, l2.length * 0.56) * fs + fs * 0.6, hh = fs * 2.35;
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
  return `<div class="legend hmleg" style="margin-top:6px">${['lista', 'sin', 'ok', 'no'].map((e) => `<span><i style="background:${PO_EST_COL[e]}"></i>${PO_EST_TXT[e]}</span>`).join('')}<span><i style="background:#fff;border:1px solid #142033"></i>Tracker con hinca a ensayar</span><span><i style="background:#fff4e6;border:1px solid #c25e00"></i>Inversor</span><span><i style="background:#fff;border:1px solid #1f2a37"></i>STS</span>${L.some((x) => x.seg) ? '<span>★ reemplazo por falla · ↻ re-ensayo de hinca reparada</span>' : ''}</div>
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
  const hin = poHincada(x.trk, x.pos), P = poProt(x), pc = [25, 50, 75, 100], vt = x.vt || 'c';
  if (!P) { toast('No encontré las cargas del protocolo para esta hinca', { err: true }); return; }
  const inp = (nm, v) => `<input type="number" step="0.01" min="0" name="${nm}" value="${v != null && v !== '' ? v : ''}" style="width:90px">`;
  const fv = (tr) => pc.map((p, i) => `<tr><td>${p} %</td><td class="n">${poKgTxt((tr ? 0.7 : 1) * P.Fc[i])}</td><td>${inp('v' + i, (x.v || [])[i])}</td></tr>`).join('');
  const r = await modal({ title: `Pull out test · ${x.trk} · hinca ${x.pos}`, sub: `Sector ${x.sec} · ${poCodCorto(x.cod)} · ${P.tipo} · protocolo Trina ${PO_DOC} §${P.sec}${hin ? '' : ' · ⚠ figura sin hincar'}${x.seg ? ` · <b>${esc(poSegTxt(x))}</b>` : ''}`, wide: true,
    body: `<div class="form"><label>Fecha<input type="date" name="f" value="${x.f || today()}"></label><label>Largo hincado (m) <small class="muted">MRL ${fmt(P.mrl, 2)} · ARL ${fmt(P.arl, 2)}${P.blando ? ' · suelo blando' : ''}</small><input type="number" step="0.01" name="lh" value="${x.lh != null ? x.lh : ''}"></label></div>
      <div class="grid g2" style="gap:14px;margin-top:6px">
        <div><h4 style="margin:4px 0">Ensayo horizontal (2 cargas) · 60 s por escalón</h4><p class="hint" style="margin:0 0 4px">F1 a 0,10 m y F2 a 1,10 m del suelo, en el eje fuerte. Momento ${poKgTxt(P.M)} kgf·m · corte ${poKgTxt(P.V)} kgf. Desplazamiento medido a 5 cm del suelo.</p>
          <table class="tbl"><thead><tr><th>Escalón</th><th class="n">F1 (kgf)</th><th class="n">F2 (kgf)</th><th>Desplaz. (mm)</th></tr></thead><tbody>${pc.map((p, i) => `<tr><td>${p} %</td><td class="n">${poKgTxt(P.F1[i])}</td><td class="n">${poKgTxt(P.F2[i])}</td><td>${inp('h' + i, (x.h || [])[i])}</td></tr>`).join('')}
          <tr><td colspan="3">Permanente al descargar</td><td>${inp('hr', x.hr)}</td></tr></tbody></table><p class="hint" style="margin:4px 0 0">Acepta: ≤ ${PO_LIM.h} mm en cada escalón y ≤ ${PO_LIM.hr} mm permanente.</p></div>
        <div><h4 style="margin:4px 0">Ensayo vertical · 60 s por escalón</h4><div class="seg2" id="poVt" style="margin-bottom:4px"><button data-v="c" class="${vt === 'c' ? 'on' : ''}">Compresión</button><button data-v="t" class="${vt === 't' ? 'on' : ''}">Tracción al 70 %</button></div>
          <table class="tbl"><thead><tr><th>Escalón</th><th class="n" id="poVh">${vt === 't' ? 'T = 0,7·Fc (kgf)' : 'Fc (kgf)'}</th><th>Desplaz. (mm)</th></tr></thead><tbody id="poVb">${fv(vt === 't')}</tbody></table>
          <p class="hint" style="margin:4px 0 0">Acepta: ≤ ${PO_LIM.v} mm en cada escalón. La tracción al 70 % reemplaza a la compresión solo si Trina lo autoriza. Escalones de menos de 1,5 kN (153 kgf) se pueden omitir.${P.sec === '8.2.1' ? ' <b>Ojo:</b> en el protocolo el 100 % de compresión de este poste (533 kgf; 5,23 kN) no sigue la escala de los otros escalones: confirmarlo con Trina.' : ''}</p></div></div>
      <div class="form" style="margin-top:8px"><label>Hora de inicio<input type="time" name="hi" value="${esc(x.hi || '')}"></label><label>Equipo / dinamómetro<input type="text" name="equipo" value="${esc(x.equipo || '')}" placeholder="Gato, celda de carga, comparador…"></label><label>Resultado<select name="res"><option value="auto" ${!x.resMan ? 'selected' : ''}>Automático según el protocolo</option><option value="ok" ${x.resMan && x.res === 'ok' ? 'selected' : ''}>Aprobada (manual)</option><option value="no" ${x.resMan && x.res === 'no' ? 'selected' : ''}>Rechazada (manual)</option><option value="" ${x.resMan && !x.res ? 'selected' : ''}>Sin ensayar</option></select></label>
        <label class="full">Observación<input type="text" name="obs" value="${esc(x.obs || '')}" placeholder="Equipo, dinamómetro, operador, condición del suelo…"></label><div class="full" id="poRes" style="font-weight:600"></div></div>`,
    onOpen: (m) => { let t = vt === 't'; m._vt = vt;
      const calc = () => { const o = { h: [0, 1, 2, 3].map((i) => $(`input[name=h${i}]`, m).value), hr: $('input[name=hr]', m).value, v: [0, 1, 2, 3].map((i) => $(`input[name=v${i}]`, m).value) }, e = poEval(o), d = $('#poRes', m);
        const av = poAvisoLargo($('input[name=lh]', m).value, P);
        d.innerHTML = (!e ? '<span class="muted">Cargá los desplazamientos: el resultado sale solo.</span>' : e.res === 'ok' ? '<span style="color:#1f7a45">✔ Cumple el protocolo</span>' : e.res === 'no' ? `<span style="color:#b3261e">✘ No cumple: ${esc(e.mot.join(' · '))}. Al guardar se agregan las hincas de reemplazo según el protocolo.</span>` : '<span style="color:#b86200">Hasta ahora cumple; faltan escalones para aprobarla.</span>') + (av ? `<div style="color:#b86200;font-weight:500;margin-top:4px">⚠ ${esc(av)}</div>` : ''); };
      $$('#poVt button', m).forEach((b) => { b.onclick = () => { t = b.dataset.v === 't'; $$('#poVt button', m).forEach((q) => q.classList.toggle('on', q === b)); m._vt = b.dataset.v; const vals = [0, 1, 2, 3].map((i) => $(`input[name=v${i}]`, m).value); $('#poVh', m).textContent = t ? 'T = 0,7·Fc (kgf)' : 'Fc (kgf)'; $('#poVb', m).innerHTML = fv(t); vals.forEach((v, i) => { $(`input[name=v${i}]`, m).value = v; }); $$('#poVb input', m).forEach((q) => (q.oninput = calc)); calc(); }; });
      $$('input[type=number]', m).forEach((q) => (q.oninput = calc)); calc(); },
    buttons: [['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (b) => ({ f: $('input[name=f]', b).value || today(), lh: $('input[name=lh]', b).value, res: $('select[name=res]', b).value, vt: b._vt || vt,
      h: [0, 1, 2, 3].map((i) => $(`input[name=h${i}]`, b).value), hr: $('input[name=hr]', b).value, v: [0, 1, 2, 3].map((i) => $(`input[name=v${i}]`, b).value), obs: $('input[name=obs]', b).value.trim(), hi: $('input[name=hi]', b).value, equipo: $('input[name=equipo]', b).value.trim() })]] });
  if (!r) return;
  const n = poAplicar(x, Object.assign(r, { por: poAutor() }));
  commit(`Pull out test: ${x.trk} hinca ${x.pos} ${x.res === 'ok' ? 'aprobada' : x.res === 'no' ? `rechazada${n ? ` · ${n} hincas de reemplazo agregadas` : ''}` : 'sin terminar'}`);
  if (x.res === 'no') toast(n ? `Rechazada: se agregaron ${n} hincas de reemplazo para ensayar (${x.sigs.map(poRef).join(', ')}). Registrá la reparación de esta hinca.` : 'Rechazada: no quedan hincas del mismo tipo cerca para ensayar. Registrá la reparación.', { ms: 9000 });
}
// reparación de una hinca rechazada con solución alternativa (supervisada por Trina)
async function poReparar(id) {
  if (window.READONLY) return; const x = poL().find((q) => q.id === id); if (!x || x.res !== 'no') return; const R0 = x.rep || {};
  const r = await modal({ title: `Reparación · ${x.trk} · hinca ${x.pos}`, sub: `Rechazada${x.f ? ' el ' + fechaCorta(x.f) : ''}${poEval(x) && poEval(x).mot.length ? ' · ' + esc(poEval(x).mot.join(' · ')) : ''}`,
    body: `<div class="form"><label>Fecha<input type="date" name="f" value="${R0.f || today()}"></label><label>Solución<select name="sol">${['Fundación alternativa (hormigón)', 'Hinca de mayor largo', 'Pre-perforado y relleno', 'Otra (ver detalle)'].map((o) => `<option ${R0.sol === o ? 'selected' : ''}>${o}</option>`).join('')}</select></label>
      <label class="full">Aprobada por Trina / detalle<input type="text" name="det" value="${esc(R0.det || '')}" placeholder="Nombre del supervisor de Trina, número de nota…"></label></div>
      <p class="hint">Según el protocolo, de las hincas reparadas con fundación alternativa se ensaya al menos una por tipo y sector: si es la primera de su tipo en el sector, se agrega su re-ensayo a la lista.</p>`,
    buttons: [...(x.rep ? [['Quitar reparación', 'btn danger', () => ({ quitar: 1 })]] : []), ['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (b) => ({ f: $('input[name=f]', b).value || today(), sol: $('select[name=sol]', b).value, det: $('input[name=det]', b).value.trim() })]] });
  if (!r) return; if (r.quitar) { delete x.rep; commit(`Pull out test: quitada la reparación de ${x.trk} hinca ${x.pos}`); return; }
  x.rep = Object.assign(r, { por: poAutor() }); const n = poReensayo(x);
  commit(`Pull out test: ${x.trk} hinca ${x.pos} reparada (${r.sol})${n ? ' · re-ensayo agregado' : ''}`);
}
// ---------- planillas de relevamiento (una hoja A4 apaisada por hinca, para llevar al ensayo) ----------
// esquema del tracker de norte a sur con la hinca a ensayar marcada
function poTrkSVG(x) {
  const t = window.PLANO.trk.find((q) => q.id === x.trk) || {}, L = posDe(t), n = L.length || 1, W = 200, H = 34, dx = (W - 24) / n;
  let g = `<text x="2" y="21" font-size="8" font-weight="800" fill="#142033">N</text><text x="${W - 9}" y="21" font-size="8" font-weight="800" fill="#142033">S</text><line x1="12" y1="18" x2="${W - 12}" y2="18" stroke="#142033" stroke-width="2.2"/>`;
  for (let i = 1; i <= n; i++) { const cx = 12 + dx * (i - 0.5), on = i === x.pos, r = on ? 5.2 : 3.2, mo = poRolN(t.t, n, i, L[i - 1]) === 'M';
    g += `${on ? `<circle cx="${cx.toFixed(1)}" cy="18" r="9" fill="#f28e2b" fill-opacity=".3" stroke="#f28e2b" stroke-width="1.2"/>` : ''}<rect x="${(cx - r).toFixed(1)}" y="${18 - r}" width="${2 * r}" height="${2 * r}" fill="${on ? '#142033' : mo ? '#fff' : '#c3cad3'}" stroke="#142033" stroke-width="${mo ? 1 : 0.4}"/><text x="${cx.toFixed(1)}" y="${on ? 33 : 31}" font-size="${on ? 7.5 : 6}" text-anchor="middle" font-weight="${on ? 800 : 400}" fill="#142033">${i}</text>`; }
  return `<svg class="plrtrk" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${g}</svg>`;
}
function poPlanillaHTML(x, i, N, fecha) {
  const P = poProt(x) || {}, t = window.PLANO.trk.find((q) => q.id === x.trk) || {}, n = posDe(t).length, hc = poHColor(x.cod), e = poEval(x), pc = [25, 50, 75, 100];
  const val = (a, k) => (a && a[k] != null && a[k] !== '' ? fmt(a[k], 1) : ''), bad = (v, lim) => (v != null && v !== '' && +v > lim ? ' bad' : '');
  const ok = (v, lim) => (v == null || v === '' ? '' : +v > lim ? '✘' : '✔');
  // encuadre de unos 90 m alrededor del tracker
  const [cx, cy] = poXY(t, x.pos), R = 46, mapa = poMapaSVG([x], { sec: x.sec, vb: [cx - R * 0.75, cy - R, R * 1.5, 2 * R], print: true, fs: R / 13 });
  const niv = x.seg ? x.seg.niv || 0 : 0, cand = x.seg && x.seg.rt ? [] : poCandidatas(x, niv), yo = poIdx().find((h) => h.trk === x.trk && h.pos === x.pos);
  const dist = (h) => (yo ? ` · a ${fmt(Math.hypot(h.x - yo.x, h.y - yo.y), 0)} m` : '');
  const vt = x.vt || 'c', mot = x.seg ? poSegTxt(x) : `Muestra ${PO_PCT} % sorteada${x.sorteo ? ' el ' + fechaCorta(x.sorteo) : ''}`;
  return `<section class="rmpg popg" data-o="L" style="width:297mm;height:210mm">
    <div class="pohd"><div><b style="font-size:14pt">Planilla de relevamiento · Pull out test</b><span>${esc(S.nombre || 'PSFV Oberá II')} · protocolo Trina ${PO_DOC} §${esc(P.sec || '')} · ${esc(mot)}</span></div>
      <div class="pohr"><span><b style="font-size:12pt;display:inline">${esc(x.trk)} · hinca ${x.pos}</b></span><span>PO-S${esc(x.sec)}-${esc(x.trk.replace('TRK-', ''))}-H${x.pos} · hoja ${i + 1} de ${N} · ${fecha}</span></div></div>
    <div class="plr"><div class="col">
      <div><h5>Ubicación</h5><div class="pomap">${mapa}</div></div>
      <div><h5>Hinca en el tracker (norte → sur)</h5>${poTrkSVG(x)}<div style="font-size:7pt;color:#555">Cuadro oscuro: hinca a ensayar · cuadro blanco: motor · ${n} hincas, H1 = extremo norte</div></div>
      <table class="plrid"><tr><td>Sector · tracker</td><td><b>Sector ${esc(x.sec)} · ${esc(x.trk)}</b> (${esc(t.t || '')})</td></tr>
        <tr><td>Hinca</td><td><b>H${x.pos}</b> de ${n} contando desde el norte</td></tr>
        <tr><td>Código</td><td><i class="pohc"><i style="background:${hc.sup}"></i><i style="background:${hc.inf}"></i></i><b>${esc(x.cod)}</b> <span style="color:#555">· ${esc(hc.txt)}</span></td></tr>
        <tr><td>Tipo (protocolo)</td><td><b>${esc(P.tipo || '')}</b> · §${esc(P.sec || '')} · M ${poKgTxt(P.M || 0)} kgf·m · V ${poKgTxt(P.V || 0)} kgf</td></tr>
        <tr><td>Suelo · largos</td><td>${P.blando ? 'Blando' : 'Normal'} · MRL <b>${fmt(P.mrl || 0, 2)} m</b> · ARL <b>${fmt(P.arl || 0, 2)} m</b></td></tr></table>
      <div class="plrbox"><b>Si esta hinca no cumple</b> (protocolo, punto 2):<ol>
        <li>Se repara con solución alternativa supervisada por Trina y se informa a Trina.</li>
        <li>${niv ? 'Como ya es una hinca de reemplazo, se ensayan la más cercana del mismo tipo en su fila y la más cercana de cada fila contigua:' : 'Se ensayan las 2 hincas del mismo tipo más cercanas:'}
          <b>${cand.length ? cand.map((h) => `${h.trk.replace('TRK-', 'T')} H${h.pos}${dist(h)}`).join(' · ') : x.seg && x.seg.rt ? 'no aplica (re-ensayo)' : 'no quedan hincas del mismo tipo cerca'}</b></li>
        <li>Se sigue así hasta que todos los ensayos den bien.</li></ol></div>
    </div><div class="col">
      <div><h5>Datos del ensayo</h5><div class="plrf"><div><small>Fecha</small><b>${x.f ? fechaCorta(x.f) : ''}</b></div><div><small>Hora de inicio</small><b>${esc(x.hi || '')}</b></div><div><small>Largo hincado (m)</small><b>${x.lh != null && x.lh !== '' ? fmt(x.lh, 2) : ''}</b></div><div><small>Clima / suelo</small><b></b></div>
        <div style="grid-column:span 2"><small>Equipo (gato, celda de carga, comparadores)</small><b>${esc(x.equipo || '')}</b></div><div><small>Operador</small><b></b></div><div><small>Lluvia en las últimas 48 h</small><b><span class="plrck"></span>No<span class="plrck"></span>Sí</b></div></div></div>
      <div><h5>Ensayo horizontal · 2 cargas en el eje fuerte · 60 s por escalón · descargar entre escalones</h5>
        <table class="plrtb"><thead><tr><th>Escalón</th><th>F1 a 0,10 m (kgf)</th><th>F2 a 1,10 m (kgf)</th><th>Hora</th><th>60 s</th><th>Desplazamiento a 5 cm del suelo (mm)</th><th>≤ ${PO_LIM.h} mm</th></tr></thead><tbody>
        ${pc.map((p, k) => `<tr><td><b>${p} %</b></td><td>${poKgTxt(P.F1[k])}</td><td>${poKgTxt(P.F2[k])}</td><td></td><td><span class="plrck" style="margin:0"></span></td><td class="w${bad((x.h || [])[k], PO_LIM.h)}">${val(x.h, k)}</td><td>${ok((x.h || [])[k], PO_LIM.h)}</td></tr>`).join('')}
        <tr><td class="l" colspan="5"><b>Desplazamiento permanente al descargar</b></td><td class="w${bad(x.hr, PO_LIM.hr)}">${x.hr != null && x.hr !== '' ? fmt(x.hr, 1) : ''}</td><td>≤ ${PO_LIM.hr} ${ok(x.hr, PO_LIM.hr)}</td></tr></tbody></table></div>
      <div><h5>Ensayo vertical · 60 s por escalón <span style="font-weight:400;text-transform:none"><span class="plrck">${vt === 'c' ? '✔' : ''}</span>Compresión <span class="plrck">${vt === 't' ? '✔' : ''}</span>Tracción al 70 % (solo con autorización de Trina)</span></h5>
        <table class="plrtb"><thead><tr><th>Escalón</th><th>Compresión Fc (kgf)</th><th>Tracción 0,7·Fc (kgf)</th><th>Hora</th><th>60 s</th><th>Desplazamiento vertical (mm)</th><th>≤ ${PO_LIM.v} mm</th></tr></thead><tbody>
        ${pc.map((p, k) => `<tr><td><b>${p} %</b></td><td>${poKgTxt(P.Fc[k])}${P.sec === '8.2.1' && k === 3 ? ' ⚠' : ''}</td><td>${poKgTxt(P.Fc[k] * 0.7)}</td><td></td><td><span class="plrck" style="margin:0"></span></td><td class="w${bad((x.v || [])[k], PO_LIM.v)}">${val(x.v, k)}</td><td>${ok((x.v || [])[k], PO_LIM.v)}</td></tr>`).join('')}</tbody></table>
        ${P.sec === '8.2.1' ? '<div style="font-size:7pt;color:#b86200">⚠ El 100 % de compresión de este poste (533 kgf; 5,23 kN) no sigue la escala del protocolo: confirmar la carga con Trina antes del ensayo.</div>' : ''}</div>
      <div style="display:flex;gap:4mm;align-items:center;white-space:nowrap"><b>Resultado:</b><span><span class="plrck">${x.res === 'ok' ? '✔' : ''}</span>Aprobada</span><span><span class="plrck">${x.res === 'no' ? '✔' : ''}</span>Rechazada</span>
        <span style="color:#555;font-size:7.4pt;white-space:normal">Acepta: horizontal ≤ ${PO_LIM.h} mm en cada escalón y ≤ ${PO_LIM.hr} mm permanente; vertical ≤ ${PO_LIM.v} mm. Escalones de menos de 1,5 kN (153 kgf) se pueden omitir; no superar la carga del 100 %.</span></div>
      <div class="plrobs"><small style="color:#555">Observaciones</small><div>${esc(x.obs || '')}${e && e.mot.length ? ` · ${esc(e.mot.join(' · '))}` : ''}${x.rep ? ` · Reparada ${fechaCorta(x.rep.f)}: ${esc(x.rep.sol)}${x.rep.det ? ' (' + esc(x.rep.det) + ')' : ''}` : ''}</div></div>
      <div class="plrsig"><div></div><div></div><div>QA/QC · firma y aclaración</div></div>
    </div></div></section>`;
}
async function poPlanillas() {
  const L = poL(); if (!L.length) { toast('Primero sorteá la muestra'); return; }
  const secs = [...new Set(L.map((x) => x.sec))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  const cnt = (f) => L.filter(f).length, F = { listas: (x) => !x.res && poHincada(x.trk, x.pos), pend: (x) => !x.res, seg: (x) => x.seg && !x.res, todas: () => true };
  const r = await modal({ title: 'Planillas de relevamiento · Pull out test', sub: 'Una hoja A4 apaisada por hinca, con su ubicación en el plano, las cargas de cada escalón, el criterio de aceptación y las hincas de reemplazo por si falla.',
    body: `<div class="form"><label>Sector<select name="sec"><option value="all">Todos</option>${secs.map((s) => `<option value="${s}" ${poUi().sec === s ? 'selected' : ''}>Sector ${s}</option>`).join('')}</select></label>
      <label>Hincas<select name="q"><option value="listas">Listas para ensayar (${cnt(F.listas)})</option><option value="pend">Todas las pendientes (${cnt(F.pend)})</option><option value="seg">Reemplazos por falla pendientes (${cnt(F.seg)})</option><option value="todas">Todas, con lo ya cargado (${L.length})</option></select></label></div>`,
    buttons: [['Cancelar', 'btn', () => null], ['Exportar PDF', 'btn pri', (b) => ({ sec: $('select[name=sec]', b).value, q: $('select[name=q]', b).value })]] });
  if (!r) return;
  const V = L.filter((x) => (r.sec === 'all' || x.sec === r.sec) && F[r.q](x)).sort((a, b) => a.sec.localeCompare(b.sec, 'es', { numeric: true }) || a.trk.localeCompare(b.trk, 'es', { numeric: true }) || a.pos - b.pos);
  if (!V.length) { toast('No hay hincas con ese filtro'); return; }
  const fecha = new Date().toLocaleDateString('es-AR');
  await ramPrintPaginas(V.map((x, i) => poPlanillaHTML(x, i, V.length, fecha)).join(''), `Pull out test planillas ${r.sec === 'all' ? 'obra' : 'sector ' + r.sec} ${today()}.pdf`, 'A4');
}
async function poExcel() {
  const plan = poPlan(), L = poL().slice().sort((a, b) => a.sec.localeCompare(b.sec, 'es', { numeric: true }) || a.trk.localeCompare(b.trk, 'es', { numeric: true }) || a.pos - b.pos);
  const nv = (v) => (v === '' || v == null ? '' : v);
  const a = [['Sector', 'Tracker', 'Posición (N→S)', 'Tipo de hinca', 'Tipo (protocolo)', 'Sección', 'MRL (m)', 'ARL (m)', 'F1 100 % (kgf)', 'F2 100 % (kgf)', 'Fc 100 % (kgf)', 'Hincada', 'Fecha de ensayo', 'Largo hincado (m)', 'H 25 % (mm)', 'H 50 % (mm)', 'H 75 % (mm)', 'H 100 % (mm)', 'H permanente (mm)', 'Vertical', 'V 25 % (mm)', 'V 50 % (mm)', 'V 75 % (mm)', 'V 100 % (mm)', 'Resultado', 'Motivo', 'Observación', 'Cargó', 'Origen del ensayo', 'Reparación']].concat(L.map((x) => { const P = poProt(x) || {}, e = poEval(x);
    return [x.sec, x.trk, x.pos, x.cod, P.tipo || '', P.sec || '', P.mrl || '', P.arl || '', P.F1 ? poKg(P.F1[3]) : '', P.F2 ? poKg(P.F2[3]) : '', P.Fc ? poKg(P.Fc[3]) : '', poHincada(x.trk, x.pos) ? 'sí' : 'no', x.f || '', nv(x.lh), ...[0, 1, 2, 3].map((i) => nv((x.h || [])[i])), nv(x.hr), x.vt === 't' ? 'tracción 70 %' : 'compresión', ...[0, 1, 2, 3].map((i) => nv((x.v || [])[i])), x.res === 'ok' ? 'Aprobada' : x.res === 'no' ? 'Rechazada' : '', e && !e.ok ? e.mot.join(' · ') : '', x.obs || '', x.por || '', x.seg ? poSegTxt(x) : 'Muestra sorteada', x.rep ? `${x.rep.f} · ${x.rep.sol}${x.rep.det ? ' · ' + x.rep.det : ''}` : '']; }));
  const c = [['Fila', 'Poste', 'Sección', 'M (kgf·m)', 'V (kgf)', 'Escalón', 'F1 a 0,10 m (kgf)', 'F2 a 1,10 m (kgf)', 'Fc compresión (kgf)', 'Tracción 70 % (kgf)', 'Tiempo (s)', 'MRL normal (m)', 'ARL normal (m)', 'MRL blando (m)', 'ARL blando (m)']];
  Object.entries(PO_CARGAS).forEach(([k, q]) => { const [tt, z, r] = k.split('|'), lg = PO_LARGOS[k] || []; [25, 50, 75, 100].forEach((p, i) => c.push([`${tt} ${PO_FILA[z]}`, PO_ROL[r], q[0], poKg(q[1]), poKg(q[2]), p + ' %', poKg(q[3][i]), poKg(q[4][i]), poKg(q[5][i]), poKg(q[5][i] * 0.7), 60, lg[0], lg[1], lg[2], lg[3]])); });
  c.push([], [`Criterios (Trina ${PO_DOC}, punto 7): horizontal ≤ ${PO_LIM.h} mm en cada escalón y ≤ ${PO_LIM.hr} mm permanente al descargar; vertical ≤ ${PO_LIM.v} mm en cada escalón. Descarga entre escalones.`]);
  const b = [['Sector', 'Tipo de hinca', 'Hincas en el sector', `Muestra (${PO_PCT} %)`, 'Sorteadas', 'Ensayadas', 'Aprobadas', 'Rechazadas']].concat(plan.map((x) => [x.sec, x.cod, x.n, x.req, x.sel, x.ens, x.ok, x.no]));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(a), 'Hincas a ensayar'); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(b), 'Muestra por sector y tipo'); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(c), 'Cargas del protocolo');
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
      <p>Rótulo: T = tracker · H = posición de la hinca contada de norte a sur (H1 = extremo norte). Cuadro de la hinca: color de cabeza arriba, de punta abajo. Cargas al 100 % (F1 a 0,10 m y F2 a 1,10 m; Fc compresión) y escalones en la hoja de cargas del protocolo Trina ${PO_DOC}. Acepta: H ≤ ${PO_LIM.h} mm en cada escalón y ≤ ${PO_LIM.hr} mm permanente; V ≤ ${PO_LIM.v} mm. Tipo: O exterior · B borde · I interior.</p></div>`;
  const fila = (x) => { const h = poHColor(x.cod), e = poEst(x), P = poProt(x) || {}, E = poEval(x), mm = (v) => (v == null ? '' : fmt(v, 1));
    return `<tr><td><b>${esc(x.trk.replace('TRK-', ''))}</b></td><td class="n">${x.pos}/${posDe(window.PLANO.trk.find((t) => t.id === x.trk) || {}).length}</td><td><i class="pohc"><i style="background:${h.sup}"></i><i style="background:${h.inf}"></i></i>${esc(poCodCorto(x.cod))}</td><td>${P.k ? `${esc(P.k.split('|')[1][0])}·${esc(PO_ROL[P.rol])}` : ''}</td><td style="color:${PO_EST_COL[e]}">${x.res ? PO_EST_TXT[e] + (x.f ? ' ' + fechaCorta(x.f) : '') : e === 'lista' ? 'Lista' : 'Sin hincar'}</td><td class="n">${P.F1 ? `${poKgTxt(P.F1[3])}/${poKgTxt(P.F2[3])}` : ''}</td><td class="n">${P.Fc ? poKgTxt(P.Fc[3]) : ''}</td><td class="n">${E ? mm(E.hMax) : ''}</td><td class="n">${E ? mm(E.hr) : ''}</td><td class="n">${E ? mm(E.vMax) : ''}</td><td></td></tr>`; };
  const tabla = (l, fz) => `<table class="potb" style="font-size:${fz.toFixed(1)}pt"><thead><tr><th>Tracker</th><th class="n">Hinca</th><th>Código</th><th title="Fila (O exterior, B borde, I interior) · función">Tipo</th><th>Estado</th><th class="n">F1/F2 kgf</th><th class="n">Fc kgf</th><th class="n">H mm</th><th class="n">Perm. mm</th><th class="n">V mm</th><th>Firma</th></tr></thead><tbody>${l.map(fila).join('')}</tbody></table>`;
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
  const usados = new Set(hojas.flatMap(([, l]) => l.map((x) => (poProt(x) || {}).k).filter(Boolean)));
  const fx = (a) => a.map(poKgTxt).join(' · ');
  const prot = `<section class="rmpg popg" data-o="L" style="width:420mm;height:297mm">
    <div class="pohd"><div><b>Pull out test · cargas del protocolo</b><span>Trina ${PO_DOC} · Post Protocol Validation PS Oberá 22,41 MW (rev. B, 24/07/2026) · cargas iguales en suelo normal y blando</span></div><div class="pohr"><span>${fecha}</span></div></div>
    <div style="font-size:8.5pt;line-height:1.35;margin:2mm 0 3mm"><b>Ensayo horizontal (2 cargas):</b> F1 a 0,10 m y F2 a 1,10 m sobre el suelo, en el eje fuerte del perfil; desplazamiento medido a 5 cm del suelo. <b>Ensayo vertical:</b> compresión Fc, o tracción al 70 % de Fc si Trina lo autoriza. Escalones de 25, 50, 75 y 100 %, 60 s cada uno, descargando entre escalones; los de menos de 1,5 kN (153 kgf) se pueden omitir. No superar la carga del último escalón.<br>
      <b>Aceptación (punto 7):</b> horizontal ≤ ${PO_LIM.h} mm en cada escalón y ≤ ${PO_LIM.hr} mm permanente al descargar · vertical ≤ ${PO_LIM.v} mm en cada escalón. Función del poste en 1P52: puntas = damper, segundas desde cada punta = reforzado, centro = motor.</div>
    <table class="potb" style="font-size:8.6pt"><thead><tr><th>Fila</th><th>Poste</th><th>§</th><th class="n">M kgf·m</th><th class="n">V kgf</th><th class="n">F1 kgf (25·50·75·100 %)</th><th class="n">F2 kgf (25·50·75·100 %)</th><th class="n">Fc kgf (25·50·75·100 %)</th><th class="n">Tracción 70 % kgf (100 %)</th><th class="n">MRL/ARL normal m</th><th class="n">MRL/ARL blando m</th><th>En este PDF</th></tr></thead><tbody>
    ${Object.entries(PO_CARGAS).map(([k, c]) => { const [tt, z, rr] = k.split('|'), lg = PO_LARGOS[k] || []; return `<tr style="${usados.has(k) ? 'font-weight:600' : 'color:#777'}"><td>${tt} ${PO_FILA[z]}</td><td>${PO_ROL[rr]}</td><td>${c[0]}</td><td class="n">${poKgTxt(c[1])}</td><td class="n">${poKgTxt(c[2])}</td><td class="n">${fx(c[3])}</td><td class="n">${fx(c[4])}</td><td class="n">${fx(c[5])}${k === '1P52|Border|M' ? ' ⚠' : ''}</td><td class="n">${poKgTxt(c[5][3] * 0.7)}</td><td class="n">${fmt(lg[0], 2)} / ${fmt(lg[1], 2)}</td><td class="n">${fmt(lg[2], 2)} / ${fmt(lg[3], 2)}</td><td>${usados.has(k) ? '✔' : ''}</td></tr>`; }).join('')}</tbody></table>
    <p style="font-size:7.5pt;color:#555;margin-top:2mm">⚠ 1P52 borde, motor: en el protocolo los escalones de compresión son 301 · 601 · 901 kgf y el 100 % figura 533 kgf (5,23 kN) (igual a la reacción F3 de la tabla de reacciones). Confirmar con Trina antes de ensayar.</p></section>`;
  await ramPrintPaginas(html + prot, `Pull out test ${r.sec === 'all' ? 'por sector' : 'sector ' + r.sec} ${today()}.pdf`, 'A3');
}
// ---------- partes de campo «po»: un ensayo cargado desde el celular ----------
// p = { tipo:'po', fecha, po (id del ensayo), trk, pos, lh, vt, h[4], hr, v[4], hi, equipo, obs }
function poParteHTML(p) {
  const x = poL().find((q) => q.id === p.po), P = x ? poProt(x) : null, e = poEval(p), mm = (v, lim) => (v == null || v === '' ? '–' : `<b style="${+v > lim ? 'color:#b3261e' : ''}">${fmt(v, 1)}</b>`);
  const av = poAvisoLargo(p.lh, P);
  return `<div class="muted">${esc(p.trk)} · hinca ${p.pos}${P ? ` · ${esc(P.tipo)} §${P.sec}` : ''}${x && x.seg ? ` · ${esc(poSegTxt(x))}` : ''}${!x ? ' · <b style="color:var(--bad)">la hinca ya no está en la muestra</b>' : x.res ? ` · <b>ya tenía resultado (${x.res === 'ok' ? 'aprobada' : 'rechazada'}): se reemplaza</b>` : ''}</div>
    <div class="pt-row">Horizontal: ${[0, 1, 2, 3].map((i) => mm((p.h || [])[i], PO_LIM.h)).join(' · ')} mm · permanente ${mm(p.hr, PO_LIM.hr)} mm · ${p.vt === 't' ? 'tracción 70 %' : 'compresión'}: ${[0, 1, 2, 3].map((i) => mm((p.v || [])[i], PO_LIM.v)).join(' · ')} mm${p.lh != null && p.lh !== '' ? ` · largo hincado ${fmt(p.lh, 2)} m` : ''}</div>
    <div class="pt-row">${!e ? '<span class="muted">sin lecturas</span>' : e.res === 'ok' ? '<b style="color:#1f7a45">✔ Cumple el protocolo</b>' : e.res === 'no' ? `<b style="color:#b3261e">✘ No cumple: ${esc(e.mot.join(' · '))}</b> · al aprobar se agregan las hincas de reemplazo` : '<b style="color:#b86200">Incompleto: faltan escalones</b>'}${av ? ` <span style="color:#b86200">· ⚠ ${esc(av)}</span>` : ''}</div>`;
}
function poAplicarParte(p) {
  const x = poL().find((q) => q.id === p.po); if (!x) return 'la hinca ya no está en la muestra del pull out test';
  poAplicar(x, { f: p.fecha, lh: p.lh, vt: p.vt, h: p.h, hr: p.hr, v: p.v, res: 'auto', obs: p.obs, por: p.autor, hi: p.hi, equipo: p.equipo });
  return null;
}
