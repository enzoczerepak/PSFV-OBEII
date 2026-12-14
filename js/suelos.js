/* PSFV-OBE II · Movimiento de suelos: avance por sector y etapa.
   Etapas en orden: desmonte, limpieza de la capa de suelo vegetal, nivelación, compactación y el OK para hincado (check de topografía).
   Cada registro guarda el porcentaje alcanzado en una etapa de un sector en una fecha (S.suelos.reg); el estado es el último registro.
   El avance del frente pondera cada sector por su superficie y cada etapa por igual. */

const SUE_ET = [
  { k: 'desm', n: 'Desmonte', c: '#8a6a3c' },
  { k: 'limp', n: 'Limpieza de capa vegetal', c: '#6f9a3b' },
  { k: 'niv', n: 'Nivelación', c: '#d39b2a' },
  { k: 'comp', n: 'Compactación', c: '#b5651d' },
  { k: 'topo', n: 'OK para hincado (check topografía)', c: '#2e9e6a', chk: true },
];
const SUE_ETN = Object.fromEntries(SUE_ET.map((e) => [e.k, e]));
const SUE_COL = '#a0703c';

// superficie de cada sector (ha) a partir del polígono del plano
function sueSectores() {
  const P = window.PLANO || {};
  return (P.sect || []).map((s) => { let a = 0; const p = s.p || []; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; }
    return { n: String(s.n), ha: Math.abs(a) / 2 / 1e4, s }; }).sort((a, b) => a.n.localeCompare(b.n, 'es', { numeric: true }));
}
const sueReg = () => { S.suelos = S.suelos || { reg: [] }; S.suelos.reg = S.suelos.reg || []; return S.suelos.reg; };
const sueOrd = (a, b) => (a.f || '').localeCompare(b.f || '') || (a.t || 0) - (b.t || 0);
// estado: sector → etapa → { p, f, reg }
function sueEstado() {
  const E = {}; sueSectores().forEach((x) => { E[x.n] = {}; SUE_ET.forEach((e) => { E[x.n][e.k] = { p: 0, f: '' }; }); });
  ((S.suelos || {}).reg || []).slice().sort(sueOrd).forEach((r) => { if (E[r.sec] && E[r.sec][r.et]) E[r.sec][r.et] = { p: Math.max(0, Math.min(100, Number(r.p) || 0)), f: r.f || '', reg: r }; });
  return E;
}
function sueInfo() {
  const SE = sueSectores(), E = sueEstado(), ha = SE.reduce((a, x) => a + x.ha, 0) || 1;
  const sec = SE.map((x) => { const ets = SUE_ET.map((e) => E[x.n][e.k]), p = ets.reduce((a, v) => a + v.p, 0) / SUE_ET.length / 100;
    // etapa actual: la primera que no está al 100 %
    const i = SUE_ET.findIndex((e) => E[x.n][e.k].p < 100), cur = i < 0 ? null : SUE_ET[i], pc = i < 0 ? 100 : E[x.n][SUE_ET[i].k].p;
    const fs = ets.map((v) => v.f).filter(Boolean).sort();
    return { n: x.n, ha: x.ha, p, E: E[x.n], cur, pc, ok: E[x.n].topo.p >= 100, ult: fs[fs.length - 1] || '' }; });
  const et = SUE_ET.map((e) => ({ e, p: sec.reduce((a, x) => a + x.ha * x.E[e.k].p, 0) / ha / 100 }));
  const p = sec.reduce((a, x) => a + x.ha * x.p, 0) / ha, haOk = sec.filter((x) => x.ok).reduce((a, x) => a + x.ha, 0);
  const fs = sec.map((x) => x.ult).filter(Boolean).sort();
  return { sec, et, p, ha, haOk, ult: fs[fs.length - 1] || '' };
}
const sueTot = () => { try { return sueInfo().p; } catch (_) { return 0; } };
// avance del frente por fecha (puntos de % de la obra de movimiento de suelos), sin la carga inicial
function sueDelta() {
  const SE = Object.fromEntries(sueSectores().map((x) => [x.n, x.ha])), ha = Object.values(SE).reduce((a, b) => a + b, 0) || 1, last = {}, by = new Map(), det = new Map();
  ((S.suelos || {}).reg || []).slice().sort(sueOrd).forEach((r) => {
    const k = r.sec + '|' + r.et, p0 = last[k] || 0, p1 = Math.max(0, Math.min(100, Number(r.p) || 0)); last[k] = p1;
    if (r.ini || !SE[r.sec] || !r.f) return;
    const d = ((p1 - p0) / 100) * (SE[r.sec] / ha) / SUE_ET.length * 100;
    by.set(r.f, (by.get(r.f) || 0) + d); (det.get(r.f) || det.set(r.f, []).get(r.f)).push({ sec: r.sec, et: r.et, p0, p1, obs: r.obs || '' });
  });
  return { by, det };
}

// ---------- plano de sectores ----------
function suePlanoSVG(I, o = {}) {
  const P = window.PLANO || {}, ss = P.sect || []; if (!ss.length) return '';
  const xs = ss.flatMap((s) => s.p.map((q) => q[0])), ys = ss.flatMap((s) => s.p.map((q) => q[1])), m = 14;
  const vb = [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) - Math.min(...xs) + 2 * m, Math.max(...ys) - Math.min(...ys) + 2 * m], fs = Math.max(vb[2], vb[3]) / (o.mini ? 26 : 36);
  let g = '';
  ss.forEach((s) => { const x = I.sec.find((q) => q.n === String(s.n)); if (!x) return; const c = x.ok ? '#2e9e6a' : x.cur ? x.cur.c : '#2e9e6a', op = x.ok ? 0.55 : 0.18 + 0.5 * (x.pc / 100);
    const tip = `Sector ${x.n} · ${fmt(x.ha, 1)} ha · ${SUE_ET.map((e) => `${e.n}: ${fmt(x.E[e.k].p)} %`).join(' · ')}`;
    g += `<g class="suesec" data-ss="${x.n}"><title>${esc(tip)}</title><polygon points="${s.p.map((q) => q.join(',')).join(' ')}" fill="${c}" fill-opacity="${op.toFixed(2)}" stroke="${c}" stroke-width="${(fs * 0.12).toFixed(2)}"/></g>`; });
  (P.trk || []).forEach((t) => { g += `<rect x="${t.x - t.w / 2}" y="${t.y - t.h / 2}" width="${t.w}" height="${t.h}" fill="#142033" fill-opacity=".10" pointer-events="none"/>`; });
  ss.forEach((s) => { const x = I.sec.find((q) => q.n === String(s.n)); if (!x) return; const st = x.ok ? 'OK para hincar' : `${x.cur.n.replace(' (check topografía)', '').replace('Limpieza de capa vegetal', 'Limpieza')} ${fmt(x.pc)} %`;
    g += `<text x="${s.lx}" y="${s.ly}" font-size="${fs.toFixed(1)}" text-anchor="middle" font-weight="800" fill="#142033" stroke="#fff" stroke-width="${(fs * 0.25).toFixed(2)}" paint-order="stroke" pointer-events="none">S${x.n}</text>
      <text x="${s.lx}" y="${(s.ly + fs * 1.05).toFixed(1)}" font-size="${(fs * 0.62).toFixed(1)}" text-anchor="middle" font-weight="700" fill="${x.ok ? '#1f7a45' : x.cur.c}" stroke="#fff" stroke-width="${(fs * 0.2).toFixed(2)}" paint-order="stroke" pointer-events="none">${esc(st)}</text>`; });
  return `<svg viewBox="${vb.map((v) => v.toFixed(1)).join(' ')}" width="100%" style="width:100%;height:auto;max-height:${o.mini ? 320 : 520}px;display:block">${g}</svg>`;
}
const sueLeyenda = () => `<div class="legend" style="flex-wrap:wrap;row-gap:6px">${SUE_ET.map((e) => `<span><i style="background:${e.c}"></i>${e.chk ? 'OK para hincar' : e.n}</span>`).join('')}<span class="muted">color = etapa en curso, más intenso cuanto más avanzada</span></div>`;

// ---------- vista ----------
function vSuelos(el) {
  const I = sueInfo(), ro = window.READONLY;
  actions(ro ? [['Exportar Excel', 'btn', sueExcel]] : [['Exportar Excel', 'btn', sueExcel], ['+ Registrar avance', 'btn pri', () => sueCargar()]]);
  const enCurso = I.sec.filter((x) => !x.ok && SUE_ET.some((e) => x.E[e.k].p > 0)).length;
  const kp = (t, v, sub, pct, col) => `<div class="card kpi"><div class="kl">${t}</div><div class="kv">${v}</div>${pct != null ? `<div class="sbt"><div style="width:${(pct * 100).toFixed(1)}%;background:${col}"></div></div>` : ''}<div class="muted">${sub}</div></div>`;
  const cel = (x, e) => { const v = x.E[e.k];
    if (e.chk) return `<td class="suc${ro ? '' : ' ed'}" data-sc="${x.n}|${e.k}">${v.p >= 100 ? `<span class="pill p-done">✓ OK ${v.f ? fechaCorta(v.f) : ''}</span>` : '<span class="pill" style="opacity:.6">pendiente</span>'}</td>`;
    return `<td class="suc${ro ? '' : ' ed'}" data-sc="${x.n}|${e.k}"><div class="sucb"><div class="sbt"><div style="width:${v.p}%;background:${e.c}"></div></div><b style="color:${v.p >= 100 ? '#1f7a45' : v.p > 0 ? e.c : '#99a'}">${fmt(v.p)} %</b></div>${v.f ? `<small class="muted">${fechaCorta(v.f)}${v.reg && v.reg.ini ? ' · carga inicial' : ''}</small>` : ''}</td>`; };
  const R0 = (S.suelos || {}).reg || [], hist = R0.slice().sort((a, b) => sueOrd(b, a)).slice(0, 60);
  el.innerHTML = `<div class="grid g4" style="margin-bottom:14px">
      ${kp('Avance del movimiento de suelos', `${fmt(I.p * 100, 1)}<small> %</small>`, `ponderado por superficie · ${fmt(I.ha, 1)} ha en ${I.sec.length} sectores`, I.p, SUE_COL)}
      ${kp('Liberado para hincar', `${fmt(I.haOk, 1)}<small> ha</small>`, `${I.sec.filter((x) => x.ok).length} de ${I.sec.length} sectores con OK de topografía`, I.haOk / I.ha, '#2e9e6a')}
      ${kp('Sectores en ejecución', `${enCurso}`, I.sec.filter((x) => !x.ok && x.cur).map((x) => `S${x.n}: ${x.cur.n.replace(' (check topografía)', '')} ${fmt(x.pc)} %`).join(' · ') || 'ninguno', null)}
      ${kp('Último registro', I.ult ? fechaCorta(I.ult) : '—', 'la carga inicial cuenta como estado de partida', null)}</div>
    <div class="grid g2" style="margin-bottom:14px;align-items:start">
      <div class="card"><h3>Plano de avance por sector</h3>${suePlanoSVG(I)}${sueLeyenda()}${ro ? '' : '<p class="hint" style="display:block;margin:4px 0 0">Tocá un sector para registrar su avance.</p>'}</div>
      <div class="card"><h3>Avance por etapa · toda la obra</h3>${I.et.map(({ e, p }) => `<div class="mrow sue-r"><span><i class="cdot" style="background:${e.c}"></i>${e.chk ? 'OK para hincado' : e.n}</span><div class="sbt"><div style="width:${(p * 100).toFixed(1)}%;background:${e.c}"></div></div><b>${fmt(p * 100)} %</b></div>`).join('')}
        <p class="hint" style="display:block;margin:10px 0 0">Las etapas van en orden: desmonte, limpieza de la capa de suelo vegetal, nivelación, compactación y, al final, el <b>OK para hincado</b> con el check de topografía. Cada etapa pesa lo mismo y cada sector según su superficie.</p></div></div>
    <div class="card" style="margin-bottom:14px"><h3>Avance por sector y etapa</h3><div class="tblwrap"><table class="tbl suetbl"><thead><tr><th>Sector</th><th class="n">Superficie</th>${SUE_ET.map((e) => `<th>${e.chk ? 'OK para hincado<br><small class="muted">check topografía</small>' : e.n}</th>`).join('')}<th>Avance</th></tr></thead><tbody>
      ${I.sec.map((x) => `<tr><td><b><i class="cdot" style="background:${SECT_COL[x.n] || '#888'}"></i>Sector ${x.n}</b></td><td class="n">${fmt(x.ha, 1)} ha</td>${SUE_ET.map((e) => cel(x, e)).join('')}<td><b>${fmt(x.p * 100)} %</b></td></tr>`).join('')}
      <tr class="rmrest"><td><b>Total</b></td><td class="n">${fmt(I.ha, 1)} ha</td>${I.et.map(({ p }) => `<td><b>${fmt(p * 100)} %</b></td>`).join('')}<td><b>${fmt(I.p * 100, 1)} %</b></td></tr></tbody></table></div>
      ${ro ? '' : '<p class="hint" style="display:block;margin:6px 0 0">Tocá una celda para cargar el porcentaje alcanzado en esa etapa (con su fecha).</p>'}</div>
    <div class="card"><h3>Registros</h3>${hist.length ? `<div class="tblwrap" style="max-height:420px"><table class="tbl"><thead><tr><th>Fecha</th><th>Sector</th><th>Etapa</th><th class="n">Avance</th><th>Observación</th><th>Cargó</th>${ro ? '' : '<th></th>'}</tr></thead><tbody>
      ${hist.map((r) => `<tr><td>${r.f ? fechaCorta(r.f) : ''}</td><td>Sector ${esc(r.sec)}</td><td>${esc((SUE_ETN[r.et] || {}).n || r.et)}</td><td class="n"><b>${fmt(r.p)} %</b></td><td style="white-space:normal">${esc(r.obs || '')}${r.ini ? ' <span class="muted">(carga inicial)</span>' : ''}</td><td>${esc(r.por || '')}</td>${ro ? '' : `<td><button class="btn sm" data-sd="${r.id}" title="Borrar">✕</button></td>`}</tr>`).join('')}
      </tbody></table></div>` : '<div class="empty"><b>Sin registros</b></div>'}</div>`;
  if (ro) return;
  $$('[data-sc]', el).forEach((c) => { c.onclick = () => { const [s, e] = c.dataset.sc.split('|'); sueCargar(s, e); }; });
  $$('.suesec', el).forEach((g) => { g.onclick = () => sueCargar(g.dataset.ss); });
  $$('[data-sd]', el).forEach((b) => { b.onclick = async () => { const r = sueReg().find((x) => x.id === b.dataset.sd); if (!r) return;
    if (!(await confirmar('Borrar registro', `Se borra el ${fmt(r.p)} % de ${esc((SUE_ETN[r.et] || {}).n || r.et)} en el sector ${esc(r.sec)} (${r.f ? fechaCorta(r.f) : 'sin fecha'}).`, 'Borrar', 'btn danger'))) return;
    S.suelos.reg = sueReg().filter((x) => x.id !== r.id); commit(`Movimiento de suelos: borrado ${(SUE_ETN[r.et] || {}).n || r.et} sector ${r.sec}`); }; });
}
async function sueCargar(sec, et) {
  if (window.READONLY) return;
  const I = sueInfo(), SE = I.sec; sec = sec || (SE.find((x) => !x.ok) || SE[0] || {}).n; const x = SE.find((q) => q.n === String(sec)) || SE[0];
  et = et || (x && x.cur ? x.cur.k : 'desm');
  const val = (s, e) => ((SE.find((q) => q.n === s) || { E: {} }).E[e] || { p: 0 }).p;
  const r = await modal({ title: 'Avance de movimiento de suelos', sub: 'Porcentaje alcanzado en la etapa a la fecha',
    body: `<div class="form"><label>Sector<select id="sS">${SE.map((q) => `<option value="${q.n}" ${q.n === x.n ? 'selected' : ''}>Sector ${q.n} · ${fmt(q.ha, 1)} ha</option>`).join('')}</select></label>
      <label>Fecha<input type="date" id="sF" value="${today()}"></label>
      <label class="full">Etapa<select id="sE">${SUE_ET.map((e) => `<option value="${e.k}" ${e.k === et ? 'selected' : ''}>${e.n}</option>`).join('')}</select></label>
      <label class="full" id="sPw">Avance alcanzado (%) <span class="muted" id="sAct"></span><input type="number" id="sP" min="0" max="100" step="5"><div class="suerap">${[25, 50, 75, 100].map((v) => `<button type="button" class="btn sm" data-sv="${v}">${v} %</button>`).join('')}</div></label>
      <label class="full rmchk" id="sKw" style="display:none"><input type="checkbox" id="sK"> Topografía dio el OK: el sector queda liberado para hincar</label>
      <label class="full">Observación<input type="text" id="sO" placeholder="Opcional: equipos, frente, zona del sector…"></label></div>`,
    onOpen: (b) => { const sync = () => { const s = $('#sS', b).value, e = $('#sE', b).value, v = val(s, e), chk = SUE_ETN[e].chk;
        $('#sPw', b).style.display = chk ? 'none' : ''; $('#sKw', b).style.display = chk ? '' : 'none'; $('#sAct', b).textContent = `· actual ${fmt(v)} %`; $('#sP', b).value = chk ? '' : Math.min(100, v >= 100 ? 100 : v); $('#sK', b).checked = v >= 100; };
      $('#sS', b).onchange = sync; $('#sE', b).onchange = sync; $$('[data-sv]', b).forEach((q) => { q.onclick = () => { $('#sP', b).value = q.dataset.sv; }; }); sync(); },
    buttons: [['Cancelar', 'btn', () => null], ['Registrar', 'btn pri', (b) => { const e = $('#sE', b).value, chk = SUE_ETN[e].chk, p = chk ? ($('#sK', b).checked ? 100 : 0) : Number($('#sP', b).value);
      if (!chk && !(p >= 0 && p <= 100) || (!chk && $('#sP', b).value === '')) { $('#sP', b).classList.add('bad'); return false; }
      return { sec: $('#sS', b).value, et: e, p: Math.round(p), f: $('#sF', b).value || today(), obs: $('#sO', b).value.trim() }; }]] });
  if (!r) return;
  const reg = Object.assign({ id: uid('su'), t: Date.now(), por: typeof USR !== 'undefined' && USR ? USR.nombre : '' }, r); if (!reg.obs) delete reg.obs;
  sueReg().push(reg);
  commit(`Movimiento de suelos: sector ${r.sec} · ${SUE_ETN[r.et].n} ${SUE_ETN[r.et].chk ? (r.p ? 'OK' : 'sin OK') : r.p + ' %'} (${fechaCorta(r.f)})`);
}
async function sueExcel() {
  const I = sueInfo(), wb = XLSX.utils.book_new();
  const a = [['Sector', 'Superficie (ha)'].concat(SUE_ET.map((e) => e.n + ' (%)'), ['Avance del sector (%)'])].concat(I.sec.map((x) => [x.n, +x.ha.toFixed(2)].concat(SUE_ET.map((e) => x.E[e.k].p), [+(x.p * 100).toFixed(1)])));
  a.push(['Total', +I.ha.toFixed(2)].concat(I.et.map(({ p }) => +(p * 100).toFixed(1)), [+(I.p * 100).toFixed(1)]));
  const r = [['Fecha', 'Sector', 'Etapa', 'Avance (%)', 'Observación', 'Cargó', 'Carga inicial']].concat(((S.suelos || {}).reg || []).slice().sort(sueOrd).map((x) => [x.f, x.sec, (SUE_ETN[x.et] || {}).n || x.et, x.p, x.obs || '', x.por || '', x.ini ? 'sí' : '']));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(a), 'Avance por sector'); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(r), 'Registros');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Movimiento de suelos ${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel exportado', { action: ['Abrir', () => window.api.openPath(p)] });
}

// ---------- inicio y avance de obra ----------
function sueModHTML() {
  if (!(window.PLANO && (window.PLANO.sect || []).length)) return '';
  const I = sueInfo();
  return `<div class="card mcard" data-go="suelos" title="Ver movimiento de suelos"><div class="mh"><div>${Charts.ring(I.p, SUE_COL, 'suelos')}</div><div><h3>Movimiento de suelos</h3><div class="muted">${fmt(I.haOk, 1)} de ${fmt(I.ha, 1)} ha liberadas para hincar · ${I.sec.filter((x) => x.ok).length}/${I.sec.length} sectores</div></div></div>
    ${I.sec.map((x) => `<div class="mrow"><span>Sector ${x.n}</span><div class="sbt"><div style="width:${(x.p * 100).toFixed(1)}%;background:${x.ok ? '#2e9e6a' : x.cur.c}"></div></div><b>${x.ok ? '✓' : fmt(x.p * 100) + '%'}</b></div>`).join('')}
    <div class="muted" style="margin-top:6px">${I.sec.filter((x) => !x.ok && x.cur).map((x) => `S${x.n}: ${x.cur.n.replace(' (check topografía)', '').toLowerCase()} ${fmt(x.pc)} %`).join(' · ')}</div></div>`;
}
function sueAvanceHTML() {
  if (!(window.PLANO && (window.PLANO.sect || []).length) || !((S.suelos || {}).reg || []).length) return '';
  const I = sueInfo();
  return `<h2 class="sech">Movimiento de suelos</h2><div class="grid g2 stagger" style="margin-bottom:16px;align-items:start">
    <div class="card"><h3>Avance por sector <a href="#" class="muted" data-go="suelos" style="font-weight:400;font-size:12px">· ver detalle</a></h3>${suePlanoSVG(I, { mini: true })}${sueLeyenda()}</div>
    <div class="card"><h3>${fmt(I.p * 100, 1)} % · ${fmt(I.haOk, 1)} de ${fmt(I.ha, 1)} ha liberadas para hincar</h3>
      <div class="tblwrap"><table class="tbl"><thead><tr><th>Sector</th>${SUE_ET.map((e) => `<th class="n">${e.chk ? 'OK hincado' : e.n.replace('Limpieza de capa vegetal', 'Limpieza')}</th>`).join('')}</tr></thead><tbody>
      ${I.sec.map((x) => `<tr><td><i class="cdot" style="background:${SECT_COL[x.n] || '#888'}"></i>S${x.n}</td>${SUE_ET.map((e) => { const v = x.E[e.k].p; return `<td class="n" style="color:${v >= 100 ? '#1f7a45' : v > 0 ? e.c : '#99a'};font-weight:${v > 0 ? 700 : 400}">${e.chk ? (v >= 100 ? '✓' : '–') : fmt(v) + ' %'}</td>`; }).join('')}</tr>`).join('')}
      <tr class="rmrest"><td><b>Total</b></td>${I.et.map(({ e, p }) => `<td class="n"><b>${fmt(p * 100)} %</b></td>`).join('')}</tr></tbody></table></div></div></div>`;
}

// carga de partida informada el 14/12/2026 (ids fijos: si la aplica más de una PC no se duplica)
function sueCargaInicial(st) {
  st.migr = st.migr || {}; if (st.migr.suelos1214) return; st.migr.suelos1214 = true;
  st.suelos = st.suelos || { reg: [] }; st.suelos.reg = st.suelos.reg || []; if (st.suelos.reg.length) return;
  const f = '2026-12-14', full = { desm: 100, limp: 100, niv: 100, comp: 100, topo: 100 };
  const V = { 1: { desm: 100, limp: 100 }, 2: full, 3: full, 4: { desm: 100, limp: 100, niv: 90, comp: 90 }, 5: { desm: 100, limp: 100, niv: 50, comp: 50 }, 6: { desm: 100, limp: 50 } };
  Object.entries(V).forEach(([s, ets]) => Object.entries(ets).forEach(([e, p]) => st.suelos.reg.push({ id: `su-ini-${s}-${e}`, sec: s, et: e, p, f, ini: true, t: 0, por: 'carga inicial' })));
}
// corrección informada el 14/12/2026: el sector 4 no tiene el OK de topografía; nivelación y compactación al 90 %
function sueCorr1214(st) {
  st.migr = st.migr || {}; if (st.migr.suelos1214b) return; st.migr.suelos1214b = true;
  const R = ((st.suelos || {}).reg) || []; if (!R.length) return;
  st.suelos.reg = R.filter((r) => r.id !== 'su-ini-4-topo');
  st.suelos.reg.forEach((r) => { if (r.id === 'su-ini-4-niv' || r.id === 'su-ini-4-comp') r.p = 90; });
}
