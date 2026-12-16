/* PSFV-OBE II · Inicio "Para hoy", carga rápida de campo (botones grandes) y frentes terminados archivados en el menú. */

// ---------- pendientes del día ----------
function pendientesHoy() {
  const P = [], hoy = today(), ayer = sumDias(hoy, -1);
  const add = (ico, txt, go, col, fn) => P.push({ ico, txt, go, col: col || '#f0a23b', fn });
  try { [ayer, hoy].forEach((f) => { const e = lluEstado(f); if (e.k === 'sindato') add('🌧️', `${f === hoy ? 'Hoy' : 'Ayer'} llovió: indicar si se trabajó`, null, '#3d86d6', () => verLluvias()); }); } catch (_) {}
  try { const ec = evCurso(); if (ec.length) add('🛑', `${ec.length} parada${ec.length > 1 ? 's' : ''} / mantenimiento${ec.length > 1 ? 's' : ''} en curso`, 'maqev', '#d9573f'); } catch (_) {}
  try { const sin = maqL().filter((m) => m.activa !== false && !m.sinHoro && !(typeof inactEn === 'function' && inactEn(m, ayer)) && !(typeof bkEn === 'function' && bkEn(m, ayer)) && datoDia(m.id, ayer).v == null && lecturas(m.id).length);
    const dSem = new Date(ayer + 'T12:00:00').getDay(); if (sin.length && dSem !== 0) add('⏱️', `${sin.length} equipo${sin.length > 1 ? 's' : ''} sin horómetro de ayer`, 'maq'); } catch (_) {}
  try { const mp = mcPendientes(); if (mp.length) { const v = mp.filter((x) => x.s.est === 'venc').length; add('🛢️', mp.length === 1 ? `${mp[0].m.interno}: ${MC_SERV[mp[0].t][0].toLowerCase()} ${mp[0].s.est === 'venc' ? 'vencido' : 'por vencer'}` : `${mp.length} servicios de equipos por calendario ${v ? `(${v} vencido${v > 1 ? 's' : ''})` : 'por vencer'}`, 'maqcal', v ? '#d9573f' : '#f0a23b'); } } catch (_) {}
  try { const I = trkInfo(); const sinR = I.difs.filter((d) => !d.recl).length; if (sinR) add('📦', `${sinR} diferencia${sinR > 1 ? 's' : ''} de entregas sin reclamar a Trina`, 'trecl', '#d9573f');
    const borr = trkS().recl.filter((r) => r.estado === 'borrador').length; if (borr) add('✉️', `${borr} reclamo${borr > 1 ? 's' : ''} en borrador sin enviar`, 'trecl'); } catch (_) {}
  try { if (window.PLANO) { const HA = (S.hincado || {}).avance || {}, ix = monIdx(), T = monTrk();
    const fa = T.filter((t) => HA[t.id] && monEstado(ix.get('arm|' + t.id), 'arm') === 0).length, fp = T.filter((t) => monEstado(ix.get('arm|' + t.id), 'arm') === 2 && monEstado(ix.get('pan|' + t.id), 'pan') === 0).length;
    if (fa) add('🔩', `${fa} tracker${fa > 1 ? 's' : ''} hincado${fa > 1 ? 's' : ''} listos para armar`, 'tarm', '#3fb27f');
    if (fp) add('☀️', `${fp} tracker${fp > 1 ? 's' : ''} con estructura lista para paneles`, 'tpan', '#3fb27f'); } } catch (_) {}
  try { const pp = window.VISOR ? 0 : (S.partes || []).filter((p) => p.estado === 'pendiente').length; if (pp) add('📲', `${pp} parte${pp > 1 ? 's' : ''} de campo para revisar`, 'partes'); } catch (_) {}
  try { const zc = R.zlist.filter((z) => z.estado === 'abierta' && z.listoCerrar).length; if (zc) add('🚧', `${zc} zanja${zc > 1 ? 's' : ''} con cable tendido sin tapar`, 'zanjas'); } catch (_) {}
  return P;
}
function avanceGeneral() {
  const F = [];
  try { const t = R.resumen.reduce((a, r) => a + r.tendido + (r.parcial || 0), 0), q = R.resumen.reduce((a, r) => a + r.requerido, 0); if (q) F.push(['Cables', t / q, '#2fc4b2', 'cables']); } catch (_) {}
  try { if (typeof sueTot === 'function' && ((S.suelos || {}).reg || []).length) F.push(['Movimiento de suelos', sueTot(), '#a0703c', 'suelos']); } catch (_) {}
  try { F.push(['Fundaciones STS', fundTot(), '#f2b33d', 'fundaciones']); } catch (_) {}
  try { F.push(['Edificio O&M', salaInfo().p, '#b294ff', 'sala']); } catch (_) {}
  try { const T = foTotales(); if (T.n) F.push(['Fibra óptica', T.tubo ? T.col / T.tubo : 0, '#5ab8ff', 'fo']); } catch (_) {}
  try { if (lmtPq().length) F.push(['Línea MT', lmtInfo().p, '#8b9dff', 'lmt']); } catch (_) {}
  try { const HI = hincInfo(); if (HI) { const T = hmPorSector().tot; F.push(['Hincado', T.hin ? T.hinH / T.hin : 0, '#2e9e6a', 'hincado']); F.push(['Distribución de hincas', T.hin ? T.dhH / T.hin : 0, '#7c5cbf', 'htrk']); F.push(['Distribución de tubos de torque', T.nt ? T.dtT / T.nt : 0, '#d9952a', 'htub']); } } catch (_) {}
  try { if (window.PLANO) { F.push(['Estructuras', monInfo('arm').p, '#3fb27f', 'tarm']); F.push(['Paneles', monInfo('pan').p, '#f0a23b', 'tpan']); } } catch (_) {}
  return F;
}
// estado de cada frente: en ejecución (avance entre 0 y 100 %), sin iniciar (0 %) o terminado
function estadoFrentes() {
  const F = avanceGeneral();
  try { const cs = R.circuitos.filter((c) => c.cat !== 'PAT' && c.cat !== 'LA').map((c) => puntasDe(c)), a = cs.reduce((q, x) => q + x.col, 0), b = cs.reduce((q, x) => q + x.tot, 0); if (b) F.splice(1, 0, ['Puntas de cable', a / b, '#e0457b', 'puntas']); } catch (_) {}
  try { const I = trkInfo(); if (I.B) F.push(['Materiales de trackers', I.p, '#3fb27f', 'trec']); } catch (_) {}
  try { const H = hvInfo(); if (H.h) F.push(['Hincado de inversores', H.h / H.tot, '#6b4f2a', 'hinv']); } catch (_) {}
  try { const Z = tzInfo(); if (Z.reg) F.push(['Trazabilidad de paneles', Z.reg / Z.tot, '#1f5fae', 'trzpan']); } catch (_) {}
  const U = frUltimas();
  return F.map(([n, p, col, go]) => { const u = frUlt(U, FR_KEYS_N[n]); return { n, p, col, go, ult: u, dias: u ? frDias(u) : null, st: p >= 0.9999 ? 'term' : p > 0 ? 'curso' : 'sin' }; });
}
// última carga de cada frente (del calendario de Avance por fecha), para ordenar el inicio: lo que se está moviendo arriba
const FR_KEYS_N = { 'Movimiento de suelos': ['msu'], 'Cables': ['cab', 'zan', 'pat', 'cc'], 'Puntas de cable': ['cab'], 'Fundaciones STS': ['fund'], 'Edificio O&M': ['sala'], 'Fibra óptica': ['fo'], 'Línea MT': ['lmt'], 'Hincado': ['hinc'], 'Distribución de hincas': ['hdh'], 'Distribución de tubos de torque': ['hdt'], 'Estructuras': ['mont'], 'Paneles': ['mont'], 'Materiales de trackers': ['rec'] };
const FR_KEYS_GO = { suelos: ['msu'], cables: ['cab', 'zan', 'pat', 'cc'], puntas: ['cab'], fundaciones: ['fund'], sala: ['sala'], fo: ['fo'], lmt: ['lmt'], hincado: ['hinc'], htrk: ['hdh'], htub: ['hdt'], trec: ['rec', 'mont'] };
const FR_RECIENTE = 7; // días sin carga a partir de los que un frente baja al grupo «sin carga reciente»
function frUltimas() { const U = {}; try { avdCalc().M.forEach((o, f) => Object.keys(o).forEach((k) => { if (o[k] > 0 && (!U[k] || f > U[k])) U[k] = f; })); } catch (_) {} return U; }
const frUlt = (U, ks) => (ks || []).map((k) => U[k]).filter(Boolean).sort().pop() || null;
const frDias = (f) => Math.max(0, Math.round((new Date(today() + 'T12:00:00') - new Date(f + 'T12:00:00')) / 864e5));
const frHace = (d) => (d == null ? 'sin cargas' : d === 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`);
// orden: con carga reciente (más nueva primero), después los demás (más nueva primero), los sin fecha al final
const frOrden = (a, b) => { const r = (x) => (x.dias != null && x.dias <= FR_RECIENTE ? 0 : x.dias != null ? 1 : 2); return r(a) - r(b) || (b.ult || '').localeCompare(a.ult || ''); };
function paraHoyHTML() {
  const P = pendientesHoy(), E = estadoFrentes(), FC = E.filter((f) => f.st === 'curso').sort(frOrden), F = FC.map((f) => [f.n, f.p, f.col, f.go, f]), D = pdiaDatos(today());
  const chips = (k) => E.filter((f) => f.st === k).map((f) => `<button class="phchip" data-go="${f.go}">${esc(f.n)}</button>`).join('');
  const hecho = [];
  if ((D.cab || []).length) hecho.push(`${fmt(D.cab.reduce((a, c) => a + c.m, 0))} m de cable`);
  if (D.hinc && D.hinc.hincas) hecho.push(`${fmt(D.hinc.hincas)} hincas`);
  if ((D.suelos || []).length) hecho.push(`movimiento de suelos en ${[...new Set(D.suelos.map((x) => 'S' + x.sec))].join(', ')}`);
  if (D.hdis) { if (D.hdis.h.length) hecho.push(`hincas distribuidas en ${D.hdis.h.length} trackers`); if (D.hdis.t.length) hecho.push(`tubos distribuidos en ${D.hdis.t.length} trackers`); }
  if (D.mont && D.mont.n) hecho.push(`${D.mont.n} etapas de montaje`);
  if ((D.fund || []).length) hecho.push(`${D.fund.length} etapas de fundaciones`);
  if (D.sala.length) hecho.push(`${D.sala.length} tareas en la sala`);
  if (D.rec.length) hecho.push(`${D.rec.length} entrega${D.rec.length > 1 ? 's' : ''} recibida${D.rec.length > 1 ? 's' : ''}`);
  const crono = typeof cronoInicioHTML === 'function' ? cronoInicioHTML() : '';
  return `<div class="phoy${crono ? ' c3' : ''}">
    <div class="card phc"><div class="phh"><h3>${window.VISOR ? 'Situación de hoy' : 'Para hoy'}</h3>${window.VISOR ? '' : '<button class="btn acc" data-go="campo">⚡ Carga rápida de campo</button>'}</div>
      ${P.length ? `<div class="phl">${P.map((p, i) => `<button class="phi" style="--c:${p.col}" ${p.go ? `data-go="${p.go}"` : `data-ph="${i}"`}><span class="phe">${p.ico}</span><span>${esc(p.txt)}</span><i class="pha">›</i></button>`).join('')}</div>`
        : '<p class="muted" style="margin:6px 0">Todo al día: no hay pendientes.</p>'}
      <div class="phd"><span><b>Hoy se cargó:</b> ${hecho.length ? hecho.join(' · ') : '<span class="muted">nada todavía</span>'}</span><button class="btn sm" data-go="pdia">Parte diario</button></div></div>
    <div class="card phc"><div class="phh"><h3>Frentes en ejecución</h3><button class="btn sm" data-go="avance">Detalle</button></div>
      ${F.length ? F.map(([n, p, c, g, f], i) => `${i && (F[i - 1][4].dias != null && F[i - 1][4].dias <= FR_RECIENTE) && !(f.dias != null && f.dias <= FR_RECIENTE) ? '<div class="phsep">Sin carga en los últimos ' + FR_RECIENTE + ' días</div>' : ''}<div class="mrow phr${f.dias != null && f.dias <= FR_RECIENTE ? '' : ' phq'}" data-go="${g}"><span>${n}<small class="phult">${frHace(f.dias)}</small></span><div class="sbt"><div style="width:${(Math.min(1, p) * 100).toFixed(1)}%;background:${c}"></div></div><b>${fmt(p * 100, p > 0 && p < 0.1 ? 1 : 0)}%</b></div>`).join('') : '<p class="muted" style="margin:6px 0">Ningún frente con avance cargado todavía.</p>'}
      ${chips('sin') ? `<div class="phfr"><span class="muted">Sin iniciar:</span>${chips('sin')}</div>` : ''}${chips('term') ? `<div class="phfr"><span class="muted">Terminados:</span>${chips('term')}</div>` : ''}</div>
    ${crono}</div>`;
}
function bindParaHoy(el) {
  const P = pendientesHoy();
  $$('[data-ph]', el).forEach((b) => { b.onclick = () => { const p = P[+b.dataset.ph]; if (p && p.fn) p.fn(); }; });
}

// ---------- carga rápida de campo ----------
const CAMPO = [
  ['tend', '🧵', 'Tendido BT / MT', 'Lo listo para tender, en orden', '#2fc4b2'],
  ['hinc', '🔨', 'Hincado', 'Marcar trackers hincados', '#7c5cbf'],
  ['arm', '🔩', 'Armado de estructura', 'Etapas por rango de trackers', '#3fb27f'],
  ['pan', '☀️', 'Paneles', 'Módulos, fijación y strings', '#f0a23b'],
  ['zanjas', '🚧', 'Zanjas', 'Abrir, unir y tapar', '#c97b12'],
  ['suelos', '🚜', 'Movimiento de suelos', 'Avance por sector y etapa', '#a0703c'],
  ['fundaciones', '🏗️', 'Fundaciones STS', 'Etapas de las bases', '#f2b33d'],
  ['sala', '🏢', 'Edificio O&M', 'Zapatas, vigas y muros', '#b294ff'],
  ['maq', '⏱️', 'Horas de equipos', 'Horómetro del día', '#ff8f57'],
  ['maqev', '🛑', 'Parada / mantenimiento', 'Iniciar o finalizar', '#d9573f'],
  ['rec', '📦', 'Llegó material', 'Registrar una entrega', '#4f8fe6'],
  ['llu', '🌧️', 'Lluvia / jornada', 'Marcar el día', '#3d86d6'],
  ['pdia', '📋', 'Parte diario', 'PDF y texto WhatsApp', '#556070'],
];
function vCampo(el) {
  actions([]);
  el.innerHTML = `<div class="cgrid">${CAMPO.map(([k, e, t, s, c]) => `<button class="cbtn" data-c="${k}" style="--c:${c}"><span class="ce">${e}</span><b>${t}</b><small>${s}</small></button>`).join('')}</div>
    <p class="hint">Pensada para la tablet o el celular: lo de todos los días a un toque. Hincado y montaje se cargan por rango de trackers (por ejemplo <b>120-180, 200</b>).</p>`;
  $$('[data-c]', el).forEach((b) => { b.onclick = () => campoAccion(b.dataset.c); });
}
// "120-180, 200, TRK-305" → ids de trackers existentes
function parseRango(txt) {
  const T = new Set(monTrk().map((t) => t.id)), out = new Set();
  const id = (n) => 'TRK-' + String(n).padStart(3, '0');
  String(txt || '').toUpperCase().replace(/TRK-?/g, '').replace(/\s*(?:-|\bAL\b|\bA\b)\s*/g, '-').split(/[,;\s]+/).forEach((p) => {
    const m = p.match(/^(\d+)-(\d+)$/);
    if (m) { const a = +m[1], b = +m[2]; for (let i = Math.min(a, b); i <= Math.max(a, b); i++) if (T.has(id(i))) out.add(id(i)); }
    else if (/^\d+$/.test(p) && T.has(id(+p))) out.add(id(+p));
  });
  return [...out];
}
async function campoRango(tit, sub) {
  return modal({ title: tit, sub, body: `<div class="form"><label>Trackers<input type="text" id="cR" placeholder="Ej.: 120-180, 200" style="font-size:20px;padding:10px" autofocus></label><p class="hint" id="cRn">Escribí uno o varios rangos.</p></div>`,
    buttons: [['Cancelar', 'btn', () => null], ['Seguir', 'btn pri', (b) => { const ids = parseRango($('#cR', b).value); if (!ids.length) { $('#cRn', b).textContent = 'No encontré trackers en ese rango.'; return false; } return ids; }]] });
}
document.addEventListener('input', (e) => { if (e.target && e.target.id === 'cR') { const n = parseRango(e.target.value).length, h = document.getElementById('cRn'); if (h) h.textContent = n ? `${n} tracker${n > 1 ? 's' : ''}` : 'Escribí uno o varios rangos.'; } });
async function campoAccion(k) {
  if (k === 'hinc') { const ids = await campoRango('Hincado', 'Trackers con todas sus hincas hincadas'); if (ids) setTimeout(() => marcarHincado(ids, true), 50); return; }
  if (k === 'arm' || k === 'pan') { const ids = await campoRango(MON_T[k][0], 'Después elegís las etapas y la fecha'); if (ids) setTimeout(() => monMarcar(k, ids), 50); return; }
  if (k === 'tend') { go('ctend'); return; }
  if (k === 'rec') { trkEditEnt(); return; }
  if (k === 'llu') { verLluvias(); return; }
  go(k);
}

// ---------- tendido BT / MT: lo listo para tender, por inversor y en orden ----------
const CTEND = { cat: 'BT' };
function vCTend(el) {
  actions([['Volver a carga rápida', 'btn', () => go('campo')]]);
  const cats = ['BT', 'MT'].concat(R.circuitos.some((c) => c.cat === 'LA') ? ['LA'] : []), cat = CTEND.cat;
  const ps = R.piezas.filter((p) => p.cat === cat && p.bobina && (p.estado === 'listo' || (p.estado === 'ejecutado' && p.fecha === today())));
  const porC = new Map(); ps.forEach((p) => { if (!porC.has(p.cid)) porC.set(p.cid, []); porC.get(p.cid).push(p); });
  const lista = [...porC.entries()].map(([cid, arr]) => [R.circuitos.find((c) => c.id === cid), arr]).filter(([c]) => c).sort((a, b) => (a[1].some((p) => p.estado === 'listo') ? 0 : 1) - (b[1].some((p) => p.estado === 'listo') ? 0 : 1) || a[0].idx - b[0].idx);
  const dest = (c) => (c.cat === 'BT' ? c.desde : `${c.desde} → ${c.hasta}`);
  const tolP = (c, p) => { const g = mgDe(c.key); return Margen.topeBobina(g ? Margen.tolerancia(g, c.lenFase, tolF()) : null, p, R, c.lenFase); };
  // bobinas a llevar
  const porB = new Map(); ps.filter((p) => p.estado === 'listo').forEach((p) => porB.set(p.bobina, (porB.get(p.bobina) || 0) + p.len));
  const pend = lista.filter(([, arr]) => arr.some((p) => p.estado === 'listo'));
  el.innerHTML = `<div class="tools"><div class="seg" id="ctC">${cats.map((c) => `<button data-v="${c}">${CATN[c] || c}</button>`).join('')}</div><span class="sp"></span><span class="muted">${pend.length} tendido${pend.length === 1 ? '' : 's'} listo${pend.length === 1 ? '' : 's'}</span></div>
    ${porB.size ? `<div class="card ctbob"><b>Bobinas a llevar</b>${[...porB.entries()].sort((a, b) => a[0].localeCompare(b[0], 'es', { numeric: true })).map(([cod, m]) => { const b = R.bobinas.find((x) => x.codigo === cod && x.cat === cat) || {}; return `<span class="ctb"><b>${esc(cod)}</b> ${fmt(m)} m <small>· saldo ${fmt(b.saldoActual)}</small></span>`; }).join('')}</div>` : ''}
    ${lista.length ? `<div class="ctgrid">${lista.map(([c, arr]) => {
      const pe = arr.filter((p) => p.estado === 'listo'), todo = !pe.length;
      const ts = pe.map((p) => tolP(c, p)).filter(Boolean), w = ts.length ? ts.reduce((a, t) => (t.seg < a.seg ? t : a)) : null;
      const box = (l, v, k) => `<div class="ctt ${k}"><small>${l}</small><b>${v}</b></div>`;
      return `<div class="card ctc ${todo ? 'ok' : ''}"><div class="cth"><span class="kst" style="--c:${SERIE[c.cat] || '#00939a'}">${c.cat}</span><b>${esc(dest(c))}</b>${c.cat === 'BT' ? `<span class="muted">→ ${esc(c.hasta)}</span>` : ''}${todo ? '<span class="pill p-done" style="margin-left:auto">✓ tendido hoy</span>' : ''}</div>
        ${todo ? '' : `<div class="cttol">${box('Teórico', fmtM(c.lenFase) + ' m', 'teo')}${w ? (w.sinMargen ? box(w.bob ? 'Tope de bobina' : 'Sin margen', 'no pasarse de ' + fmtM(Math.min(w.L, w.max)) + ' m', 'bad') : box('Seguro hasta', fmtM(w.seg) + ' m', 'ok') + box('Riesgo hasta', fmtM(w.max) + ' m', 'warn')) : box('Seguro / riesgo', 'calculando…', 'calc')}</div>`}
        <div class="ctf">${arr.map((p) => `<div class="${p.estado === 'ejecutado' ? 'hecho' : ''}"><b>${p.fase === 'C' ? 'Cu' : p.fase}</b><span>Bobina <b>${esc(p.bobina)}</b></span><span class="m">${fmtM(p.len)} m</span></div>`).join('')}</div>
        ${todo ? '' : `<button class="btn acc" data-tend="${c.id}">Registrar tendido</button>`}
        <div class="muted ctsec">${esc(c.designacion)} · ${c.seccion} mm²${c.zTitulo && c.zTitulo !== c.desde + ' → ' + c.hasta ? ` · zanja ${esc(c.zTitulo)}` : ''}</div></div>`; }).join('')}</div>`
      : `<div class="card empty"><b>No hay nada listo para tender en ${CATN[cat] || cat}</b><p class="muted">Los tendidos aparecen cuando se abre la zanja (o se unen inversores en la misma zanja) en <b>Zanjas</b>.</p></div>`}
    <p class="hint">En el orden del plan: cada tarjeta es un inversor con la bobina de cada conductor. <b>Seguro</b>: no cambia el plan de corte. <b>Riesgo</b>: el plan reubica otros cortes, sin faltante. Metros enteros, ya con la holgura de la bobina.</p>`;
  segBind('#ctC', cat, (v) => { CTEND.cat = v; render(false); });
  $$('[data-tend]', el).forEach((b) => { b.onclick = () => tender(b.dataset.tend); });
}

// ---------- frentes terminados: se archivan al final del menú ----------
function frentesP() {
  const p = {};
  try { p.fundaciones = fundTot(); } catch (_) {}
  try { p.sala = salaInfo().p; } catch (_) {}
  try { const T = foTotales(); if (T.n) p.fo = T.tubo ? T.col / T.tubo : 0; } catch (_) {}
  try { if (lmtPq().length) p.lmt = lmtInfo().p; } catch (_) {}
  try { const t = R.resumen.reduce((a, r) => a + r.tendido + (r.parcial || 0), 0), q = R.resumen.reduce((a, r) => a + r.requerido, 0); if (q) p.cables = t / q; } catch (_) {}
  try { if (window.PLANO) { const HI = hincInfo(); p.trk = Math.min(HI ? HI.nH / (HI.trk.length || 1) : 0, monInfo('arm').p, monInfo('pan').p); } } catch (_) {}
  return p;
}
let archTimer = 0;
function menuArchivar() {
  clearTimeout(archTimer); archTimer = setTimeout(() => {
    const nav = document.getElementById('nav'); if (!nav) return;
    let box = document.getElementById('navArch');
    if (!box) { box = document.createElement('div'); box.id = 'navArch'; box.innerHTML = '<button class="archh" type="button"><span>Frentes terminados</span><em></em></button><div class="archb"></div>'; nav.appendChild(box);
      box.querySelector('.archh').onclick = () => box.classList.toggle('open'); }
    const body = box.querySelector('.archb'), P = frentesP();
    Object.keys(MCOL).forEach((k) => {
      const node = nav.querySelector(`:scope > .sect[data-sect="${k}"], :scope > button[data-view="${k}"]`) || body.querySelector(`.sect[data-sect="${k}"], button[data-view="${k}"]`); if (!node) return;
      const term = P[k] != null && P[k] >= 0.9999, enArch = node.parentNode === body;
      if (term && !enArch) { node._ph = document.createComment('arch-' + k); node.parentNode.insertBefore(node._ph, node); body.appendChild(node); }
      else if (!term && enArch && node._ph) { node._ph.parentNode.insertBefore(node, node._ph); node._ph.remove(); node._ph = null; }
    });
    const n = body.children.length; box.style.display = n ? '' : 'none'; box.querySelector('em').textContent = n;
  }, 400);
}
