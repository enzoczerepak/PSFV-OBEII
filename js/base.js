/* PSFV-OBE II · Base: utilidades, estado de la obra, interfaz común (modales, avisos) y navegación. */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n, d = 0) => (n == null || isNaN(n) ? '–' : Number(n).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d }));
const fmtM = (n) => { const v = Math.round(Number(n) * 100) / 100; return n == null || isNaN(n) ? '–' : v.toLocaleString('es-AR', { minimumFractionDigits: Number.isInteger(v) ? 0 : 1, maximumFractionDigits: 2 }); }; // metros: enteros sin decimales
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const uid = (p) => p + Math.random().toString(36).slice(2, 9);
const CATS = Engine.CATS;
const ED = window.EDICION || { blank: false, app: 'PSFV-OBE II', corto: 'PSFV-OBEII' };
const CATN = { BT: 'BT 0,8 kV', MT: 'MT 33 kV', PAT: 'PAT Cu desnudo', LA: 'LA 33 kV Prysalac', CC: 'Cable solar CC' };
const CATL = { BT: 'BT · 0,8 kV', MT: 'MT · 33 kV', PAT: 'PAT · Cu desnudo', LA: 'LA · Línea aérea', CC: 'CC · Cable solar' };
const CATK = Object.keys(CATS); // BT, MT, PAT, LA
// categorías a mostrar: la línea aérea aparece cuando se cargó algún tramo o bobina
// la línea aérea (LA) no tiene plan de corte: su avance se lleva en el apartado LMT; sus bobinas Prysalac siguen en Bobinas
const catsUso = () => CATK.filter((c) => c !== 'LA' && c !== 'CC'); // el cable solar (CC) va en su propio apartado
window.CATN = CATN;
let STSL = ['STS 1', 'STS 2', 'STS 3', 'STS 4'];
const kvTxt = (v) => String(v).replace('.', ',');
// datos del parque (versión en blanco): tensiones, sección de PAT y estaciones transformadoras
function aplicarParque(st) {
  const P = st.parque; if (!P) return;
  const bt = P.kvBT || 0.8, mt = P.kvMT || 33;
  CATN.BT = `BT ${kvTxt(bt)} kV`; CATN.MT = `MT ${kvTxt(mt)} kV`; CATL.BT = `BT · ${kvTxt(bt)} kV`; CATL.MT = `MT · ${kvTxt(mt)} kV`;
  Engine.CATS.BT.nombre = `Baja tensión ${kvTxt(bt)} kV`; Engine.CATS.MT.nombre = `Media tensión ${kvTxt(mt)} kV`;
  Engine.PAT_SEC.BT = `1x${P.patBT || 25} mm² Cu desnudo`; Engine.PAT_SEC.MT = `1x${P.patMT || 95} mm² Cu desnudo`;
  STSL = (P.sts || []).map((x) => x.id);
}
const ctag = (c) => `<i class="cdot c-${c}"></i>`;

let S = null, R = null, view = 'resumen', seedCache = null;
let NET = { modo: 'local' }, netStatus = { ok: null, msg: '' }, syncBusy = false, syncTimer = null;
let WEB = null, webTimer = null;
const ui = { sec: {}, est: {}, q: {}, sts: {}, cest: {}, zf: {}, sel: new Set(), bobCat: 'all', zTipo: 'all', zEst: 'all', zQ: '' };

// ======================= estado =======================
function normalizar(st) {
  if (typeof Sync !== 'undefined' && Sync.rescatar) Sync.rescatar(st); // usuarios / historial / montaje que una versión anterior guardó aparte
  st.params = Object.assign({ margen: 0, minUtil: 30, cola: 0, holgura: 8 }, st.params || {});
  st.fundaciones = st.fundaciones || {};
  st.patBT = st.patBT || { reg: [] }; st.patBT.reg = st.patBT.reg || [];
  st.cc = st.cc || { reg: [] }; st.cc.reg = st.cc.reg || [];
  normalizarHincado(st);
  if (typeof sueCargaInicial === 'function') sueCargaInicial(st);
  if (typeof sueCorr1214 === 'function') sueCorr1214(st);
  if (typeof salaMigrCS === 'function') salaMigrCS(st);
  if (typeof vgMigr1214 === 'function') vgMigr1214(st);
  if (typeof vgMigr1214b === 'function') vgMigr1214b(st);
  if (typeof vgMigr1215 === 'function') vgMigr1215(st);
  if (typeof vgMigr1215b === 'function') vgMigr1215b(st);
  if (typeof vgMigr1215c === 'function') vgMigr1215c(st);
  if (typeof vgMigr1219 === 'function') vgMigr1219(st);
  if (typeof vgMigr1224 === 'function') vgMigr1224(st);
  if (typeof vgMigr1224b === 'function') vgMigr1224b(st);
  if (typeof vgMigr1224c === 'function') vgMigr1224c(st);
  if (typeof vgMigr1228 === 'function') vgMigr1228(st);
  if (typeof vgMigr1228b === 'function') vgMigr1228b(st);
  if (typeof vgMigr1228c === 'function') vgMigr1228c(st);
  if (typeof hMigr1223 === 'function') hMigr1223(st);
  if (typeof hMigr1223c === 'function') hMigr1223c(st);
  if (typeof hMigr1228 === 'function') hMigr1228(st);
  if (typeof trkMigr1229 === 'function') trkMigr1229(st);
  if (typeof trkMigr1229b === 'function') trkMigr1229b(st);
  if (typeof hMigrDist === 'function') hMigrDist(st);
  st.cronoTareas = st.cronoTareas || [];
  st.partes = st.partes || [];
  // una vez: descartar borrados de fundaciones que generaba una versión anterior en red (no eran borrados reales)
  const y0 = st.__sync;
  if (y0 && !y0.fmig) { Object.keys(y0.meta || {}).forEach((k) => { if (k.startsWith('f:') && y0.meta[k].d) { delete y0.meta[k]; if (y0.pend) delete y0.pend[k]; if (y0.snap) delete y0.snap[k]; } }); y0.fmig = 1; }
  st.bobinas = (st.bobinas || []).map((b, i) => Object.assign({ id: uid('b'), cat: 'BT', _o: i }, b));
  st.circuitos = (st.circuitos || []).map((c) => {
    const o = Object.assign({ id: uid('c'), real: {}, fases: 3 }, c);
    if (o._o == null && !o.vinculo) o._o = st.circuitos.indexOf(c);
    if (!o.cat) o.cat = o.vinculo ? 'PAT' : 'BT';
    if (!o.vinculo && !o.zanjaId && !o.zanja) o.zanja = o.zanjaOk || Object.keys(o.real || {}).length ? 'abierta' : 'no abierta';
    delete o.zanjaOk; delete o.recorrido;
    return o;
  });
  delete st.tramos;
  st.nombre = (st.nombre || 'Obra').replace(/ – Cables BT$/, ' – Cables');
  Engine.sincronizarPAT(st);
  // ajustes de obra informados (se aplican una sola vez)
  st.migr = st.migr || {};
  if (ED.blank) Object.assign(st.migr, { mt120: true, lista0110: true, tx2_12: true, holgura: true, rest1114: true, rest1114b: true, rest1114c: true });
  aplicarParque(st);
  if (!st.migr.mt120) {
    const c = st.circuitos.find((x) => x.cat === 'MT' && x.designacion === 'C33-02');
    if (c && /95\/25/.test(c.formacion) && !Object.keys(c.real || {}).length) { c.formacion = '1x120/25 mm² Al/Cu'; c.obs = 'Sección reemplazada a 120 mm² (la lista rev.3 indica 95)'; }
    st.migr.mt120 = true;
  }
  if (!st.migr.lista0110) {
    // lista de cables actualizada (01/10/2026): cambios en MT y nuevo circuito C33-06
    const MT = { 'C33-01': ['STS 1', 'STS 2', '1x50/25 mm² Al/Cu', 3, 2874, 950, ''], 'C33-02': ['STS 2', 'Sala de celdas MT (celda S3)', '1x120/25 mm² Al/Cu', 3, 474, 150, ''],
      'C33-03': ['STS 4', 'STS 3', '1x50/25 mm² Al/Cu', 3, 1164, 380, ''], 'C33-04': ['STS 3', 'Sala de celdas MT (celda S4)', '1x150/25 mm² Al/Cu', 3, 744, 240, ''],
      'C33-05': ['Sala de celdas MT (celda S1)', '1er piquete LMT aérea', '2x1x120/25 mm² Al/Cu', 6, 648, 100, 'Dos ternas (6 conductores)'],
      'C33-06': ['Fin LMT aérea', 'Celda ET', '2x1x120/25 mm² Al/Cu', 6, 948, 150, 'Dos ternas (6 conductores). Nuevo en la lista del 01/10/2026'] };
    Object.entries(MT).forEach(([d, [de, ha, fo, n, q, L, ob]]) => {
      let c = st.circuitos.find((x) => x.cat === 'MT' && !x.vinculo && x.designacion === d);
      if (!c) { c = { id: 'm6', cat: 'MT', designacion: d, real: {}, zanja: 'no abierta', _o: 1e6 }; st.circuitos.push(c); }
      const tendido = Object.keys(c.real || {}).length > 0;
      if (!tendido) Object.assign(c, { formacion: fo, fases: n });
      Object.assign(c, { desde: de, hasta: ha, cantidad: q, lineal: L, obs: ob });
      const z = (st.zanjas || []).find((x) => x.id === c.zanjaId);
      if (z && !z.largoPlano && st.circuitos.filter((x) => x.zanjaId === z.id).length === 1) z.largo = L;
    });
    st.fuente = 'Circuitos BT y MT: OBEII-EL-LI-101 rev.3 (versión del 01/10/2026). Bobinas BT: planilla de control de ingreso. PAT: un conductor de Cu desnudo por zanja (25 mm² en BT, 95 mm² en MT) con el largo de la zanja.';
    st.migr.lista0110 = true;
    Engine.sincronizarPAT(st);
  }
  // holgura en el último corte de cada bobina (2.36.2): una sola vez se liberan los compromisos para replanificar lo listo con holgura
  if (!st.migr.holgura) { st.compromiso = {}; st.migr.holgura = true; }
  // 14/11: una PC con versión anterior y datos del miércoles pisó horómetros, lluvias y una zapata; se recupera lo que había (solo si sigue faltando)
  if (!st.migr.rest1114) {
    const L = {"ml101ltv|2026-11-09":{"2026-11-12":193,"2026-11-13":203},"msn2cn70|2026-11-09":{"2026-11-12":233,"2026-11-13":245},"matbmael|2026-11-09":{"2026-11-12":4452,"2026-11-13":4463},"m9q6csiw|2026-11-09":{"2026-11-12":5196.8,"2026-11-13":5201},"mz9bja4o|2026-11-09":{"2026-11-12":879.7,"2026-11-13":890}};
    (st.maqHoras || []).forEach((r) => { const v = L[r.id]; if (v && r.lect && r.lect['2026-11-12'] == null && r.lect['2026-11-13'] == null) r.lect = Object.assign({}, r.lect, v); });
    const D = st.lluvia && st.lluvia.dias;
    if (D) {
      const ant = { '2026-11-10': { trab: 'si' }, '2026-11-11': { man: false }, '2026-11-12': { mm: 1.3, man: true, trab: 'parcial' } };
      Object.entries(ant).forEach(([f, v]) => { const x = D[f]; if (!x || (x.trab == null && x.man == null)) D[f] = v; });
      ['2026-11-13', '2026-11-14'].forEach((f) => { const x = D[f]; if (x && Object.keys(x).length === 1 && x.mm === 0) delete D[f]; });
    }
    const av = st.sala && st.sala.av; if (av && av['exc|C4'] && !av['exc|C4'].ok && av['exc|C4'].ini === '2026-11-12') av['exc|C4'] = { ini: '2026-11-12', fin: '2026-11-14', ok: true };
    st.migr.rest1114 = true;
  }
  if (!st.migr.rest1114b) {
    const L = {"ml101ltv|2026-11-09":{"2026-11-12":193,"2026-11-13":203},"msn2cn70|2026-11-09":{"2026-11-12":233,"2026-11-13":245},"matbmael|2026-11-09":{"2026-11-12":4452,"2026-11-13":4463},"m9q6csiw|2026-11-09":{"2026-11-12":5196.8,"2026-11-13":5201},"mz9bja4o|2026-11-09":{"2026-11-12":879.7,"2026-11-13":890}};
    (st.maqHoras || []).forEach((r) => { const v = L[r.id]; if (v && r.lect && r.lect['2026-11-12'] == null && r.lect['2026-11-13'] == null) r.lect = Object.assign({}, r.lect, v); });
    const D = st.lluvia && st.lluvia.dias;
    if (D) {
      const ant = { '2026-11-10': { trab: 'si' }, '2026-11-11': { man: false }, '2026-11-12': { mm: 1.3, man: true, trab: 'parcial' } };
      Object.entries(ant).forEach(([f, v]) => { const x = D[f]; if (!x || (x.trab == null && x.man == null)) D[f] = v; });
      ['2026-11-13', '2026-11-14'].forEach((f) => { const x = D[f]; if (x && Object.keys(x).length === 1 && x.mm === 0) delete D[f]; });
    }
    const av = st.sala && st.sala.av; if (av && av['exc|C4'] && !av['exc|C4'].ok && av['exc|C4'].ini === '2026-11-12') av['exc|C4'] = { ini: '2026-11-12', fin: '2026-11-14', ok: true };
        (st.maquinas || []).forEach((m) => { if ((m.interno === 'HI-2' || m.interno === 'HI-3') && !m.inact) m.inact = [{ d: '2026-11-14', h: null }]; });
    st.migr.rest1114b = true;
  }
  if (!st.migr.rest1114c) {
    const antes = Sync.huellas(st);
    const L = {"ml101ltv|2026-11-09":{"2026-11-12":193,"2026-11-13":203},"msn2cn70|2026-11-09":{"2026-11-12":233,"2026-11-13":245},"matbmael|2026-11-09":{"2026-11-12":4452,"2026-11-13":4463},"m9q6csiw|2026-11-09":{"2026-11-12":5196.8,"2026-11-13":5201},"mz9bja4o|2026-11-09":{"2026-11-12":879.7,"2026-11-13":890}};
    (st.maqHoras || []).forEach((r) => { const v = L[r.id]; if (v && r.lect && r.lect['2026-11-12'] == null && r.lect['2026-11-13'] == null) r.lect = Object.assign({}, r.lect, v); });
    const D = st.lluvia && st.lluvia.dias;
    if (D) {
      const ant = { '2026-11-10': { trab: 'si' }, '2026-11-11': { man: false }, '2026-11-12': { mm: 1.3, man: true, trab: 'parcial' } };
      Object.entries(ant).forEach(([f, v]) => { const x = D[f]; if (!x || (x.trab == null && x.man == null)) D[f] = v; });
      ['2026-11-13', '2026-11-14'].forEach((f) => { const x = D[f]; if (x && Object.keys(x).length === 1 && x.mm === 0) delete D[f]; });
    }
    const av = st.sala && st.sala.av; if (av && av['exc|C4'] && !av['exc|C4'].ok && av['exc|C4'].ini === '2026-11-12') av['exc|C4'] = { ini: '2026-11-12', fin: '2026-11-14', ok: true };
        (st.maquinas || []).forEach((m) => { if ((m.interno === 'HI-2' || m.interno === 'HI-3') && !m.inact) m.inact = [{ d: '2026-11-14', h: null }]; });
    Sync.recordarViejos(st, antes); // los valores pisados quedan marcados: si una PC desactualizada los vuelve a mandar, se rechazan
    st.migr.rest1114c = true;
  }
  (st.personal || []).forEach((p) => { delete p.dni; delete p.tel; }); // el personal no guarda DNI ni teléfono
  if (!st.migr.obrador && (st.personal || []).length && typeof cuObrador === 'function') { cuObrador(st, today()); st.migr.obrador = true; }
  if (!st.migr.bk038) {
    // el manipulador terminado en 038 queda de backup (pedido del 30/11/2026)
    (st.maquinas || []).forEach((m) => { if (!m.bk && m.activa !== false && /manipul/i.test(m.descripcion || '') && (/038$/.test(String(m.interno || '').trim()) || /038$/.test(String(m.serie || '').trim()))) m.bk = [{ d: '2026-11-30', h: null }]; });
    st.migr.bk038 = true;
  }
  {
    // bobina 4/185: se cargaron metros de más; a la última terna tendida se le restan 2 m por fase (pedido del 02/12/2026).
    // Idempotente: solo corrige mientras lo tendido supere la entrada, así no se descuenta dos veces en otra PC.
    const b = (st.bobinas || []).find((x) => String(x.codigo).trim() === '4/185');
    if (b && !st.migr.b4185) {
      const usa = [], sum = { m: 0 };
      st.circuitos.forEach((c) => { const r = c.real || {}; let f0 = '';
        Object.entries(r).forEach(([f, v]) => { if (v && String(v.bobina).trim() === '4/185') { sum.m += +v.metros || 0; if ((v.fecha || '') > f0) f0 = v.fecha || ''; } });
        if (f0) usa.push({ c, f0 }); });
      if (sum.m > +b.entrada + 0.01 && usa.length) {
        usa.sort((x, y) => x.f0.localeCompare(y.f0) || (x.c._o || 0) - (y.c._o || 0));
        const c = usa[usa.length - 1].c, antes = Sync.huellas(st);
        ['R', 'S', 'T'].forEach((f) => { const v = c.real[f]; if (v && String(v.bobina).trim() === '4/185') c.real[f] = Object.assign({}, v, { metros: Math.round(((+v.metros || 0) - 2) * 100) / 100 }); });
        c.real = Object.assign({}, c.real);
        Sync.recordarViejos(st, antes);
      }
      st.migr.b4185 = true;
    }
  }
  if (!st.migr.tx2_12) {
    const a = st.circuitos.find((x) => x.cat === 'BT' && !x.vinculo && x.desde === 'TX2-INV1'), b = st.circuitos.find((x) => x.cat === 'BT' && !x.vinculo && x.desde === 'TX2-INV2');
    if (a && b && a.zanjaId !== b.zanjaId) Engine.unirZanjas(st, [a.zanjaId, b.zanjaId]);
    st.migr.tx2_12 = true;
    Engine.sincronizarPAT(st);
  }
  return st;
}
let saveT = null;
function commit(msg) {
  if (typeof RAMK !== 'undefined') RAMK = null; // el estado cambió: el ramming plan recalcula su clave
  // visor: nunca guarda · sin permiso en la vista: se bloquea lo que carga la persona (con mensaje), no lo automático
  if (window.VISOR || (window.READONLY && msg)) { Engine.sincronizarPAT(S); R = Engine.calcular(S); render(false); if (msg && !window.VISOR) toast('Tu usuario no tiene permiso para cambiar esta sección', { err: true }); return; }
  if (msg && typeof histAnotar === 'function') histAnotar(msg);
  Engine.sincronizarPAT(S);
  R = Engine.calcular(S);
  S.compromiso = R.compromiso;
  try { if (typeof cronoRealReg === 'function') cronoRealReg(); } catch (_) {}
  const nCambios = Sync.sellar(S, NET.modo);
  if (NET.modo === 'cliente' && nCambios) programarSync(400);
  if (nCambios) programarWeb();
  $('#saveState').textContent = 'Guardando…'; $('#saveState').classList.add('dirty');
  clearTimeout(saveT);
  saveT = setTimeout(async () => {
    S.modificado = new Date().toISOString();
    await window.api.save(JSON.stringify(S));
    $('#saveState').textContent = 'Guardado ' + new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
    $('#saveState').classList.remove('dirty');
  }, 350);
  render(false);
  if (msg) toast(msg);
}

// ======================= utilidades UI =======================
function toast(msg, opts = {}) {
  const t = document.createElement('div');
  t.className = 'toast' + (opts.err ? ' err' : '');
  t.innerHTML = esc(msg);
  if (opts.action) { const a = document.createElement('a'); a.textContent = opts.action[0]; a.onclick = opts.action[1]; t.appendChild(a); }
  $('#toasts').appendChild(t);
  setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = 0; setTimeout(() => t.remove(), 300); }, opts.ms || 3600);
}
function modal({ title, sub, body, wide, buttons, onOpen }) {
  return new Promise((resolve) => {
    const m = $('#modal'), box = $('.mbox', m);
    box.className = 'mbox' + (wide ? ' wide' : '');
    box.innerHTML = `<button type="button" class="mx" title="Cerrar (Esc)" aria-label="Cerrar">✕</button><h2>${esc(title)}</h2>${sub ? `<div class="msub">${sub}</div>` : ''}<div class="mbody">${body || ''}</div><div class="mfoot"></div>`;
    const close = (v) => { m.classList.add('hidden'); document.removeEventListener('keydown', key); resolve(v); };
    (buttons || [['Cerrar', 'btn', () => true]]).forEach(([txt, cls, fn]) => {
      const b = document.createElement('button'); b.className = cls; b.textContent = txt;
      b.onclick = () => { const v = fn ? fn(box) : true; if (v !== false) close(v); };
      $('.mfoot', box).appendChild(b);
    });
    const key = (e) => { if (e.key === 'Escape') close(null); };
    document.addEventListener('keydown', key);
    m.classList.remove('hidden');
    // clic afuera no cierra (se perdían los formularios a medio cargar): solo la ✕, los botones o Esc
    m.onclick = null;
    $('.mx', box).onclick = () => close(null);
    if (onOpen) try { onOpen(box); } catch (e) { console.error(e); }
    setTimeout(() => $('input:not([type=checkbox]), select', box)?.focus(), 50);
  });
}
const confirmar = (title, txt, ok = 'Confirmar', cls = 'btn pri') => modal({ title, body: `<p>${txt}</p>`, buttons: [['Cancelar', 'btn', () => null], [ok, cls, () => true]] });
function countUp(root) {
  $$('[data-count]', root).forEach((el) => {
    const to = Number(el.dataset.count), d = Number(el.dataset.dec || 0), t0 = performance.now(), dur = 700;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.firstChild.nodeValue = fmt(to * e, d); if (k < 1) requestAnimationFrame(step); };
    el.firstChild.nodeValue = fmt(0, d); requestAnimationFrame(step);
  });
}
function growBars(root) { requestAnimationFrame(() => requestAnimationFrame(() => $$('[data-w]', root).forEach((el) => { el.style.width = el.dataset.w; }))); }
const pct = (a, b) => (b > 0 ? Math.max(0, Math.min(100, (a / b) * 100)) : 0).toFixed(2) + '%';
const kpi = (label, val, unit = 'm', dec = 0) => `<div class="kpi"><span>${label}</span><b data-count="${val}" data-dec="${dec}">${fmt(val, dec)}<small>${unit}</small></b></div>`;
const estPill = {
  'tendido': 'p-done', 'tendido parcial': 'p-done', 'listo para tender': 'p-ready', 'en espera de zanja': 'p-prov', 'en espera de postes': 'p-prov', 'falta bobina': 'p-bad',
  'sin abrir': 'p-prov', 'no se usa': 'p-prov', 'se usa completa': 'p-done', 'en uso': 'p-ready', 'terminada': 'p-done', 'descarte': 'p-bad', 'remanente útil': 'p-ok', 'no abierta': 'p-prov', 'abierta': 'p-warn', 'cerrada': 'p-done',
};
const pill = (t) => `<span class="pill ${estPill[t] || 'p-prov'}">${esc(t)}</span>`;
const phCls = { ejecutado: 'done', listo: 'ready', provisorio: 'prov', falta: 'bad' };
const phases = (c) => `<span class="ph">${c.fz.map((f) => { const p = c.fasesInfo[f] || {}; return `<span class="${phCls[p.estado] || 'prov'}" title="${f} · ${p.estado || ''} · ${fmtM(p.len)} m${p.manual ? ' · bobina elegida a mano' : ''}"><b>${f === 'C' ? '' : f}</b> ${esc(p.bobina || '—')}${p.manual ? '<i class="pin">●</i>' : ''}</span>`; }).join('')}</span>`;
function segBind(sel, cur, fn) { $$(`${sel} button`).forEach((b) => { b.classList.toggle('on', b.dataset.v === String(cur)); b.onclick = () => fn(b.dataset.v); }); }
function searchBind(sel, set) {
  const i = $(sel); if (!i) return; let t;
  i.oninput = () => { clearTimeout(t); t = setTimeout(() => { set(i.value); const pos = i.selectionStart; render(false); const n = $(sel); n.focus(); n.setSelectionRange(pos, pos); }, 200); };
}
function actions(btns) {
  const a = $('#vActions'); a.innerHTML = '';
  if (window.READONLY) btns = btns.filter(([t]) => /Exportar|PDF|Simular|Stock consolidado|Copiar texto/.test(t) || (window.__editor && /Actualizar cronograma/.test(t)));
  // las exportaciones (Excel / PDF) van juntas en un solo botón "Exportar"
  const esExp = ([t]) => /^(Exportar|PDF)/.test(t);
  const exp = btns.filter(esExp), resto = btns.filter((b) => !esExp(b));
  const mk = ([txt, cls, fn]) => { const b = document.createElement('button'); b.className = cls; b.innerHTML = txt; b.onclick = fn; return b; };
  if (exp.length >= 2) {
    const w = document.createElement('div'); w.className = 'expdd';
    const b = mk([`${ICO.exportar}<span>Exportar</span>${ICO.chev}`, 'btn', null]);
    const m = document.createElement('div'); m.className = 'expm';
    exp.forEach(([t, , fn]) => { const it = document.createElement('button'); it.textContent = t.replace(/^Exportar /, ''); it.onclick = () => { w.classList.remove('on'); fn(); }; m.appendChild(it); });
    b.onclick = (e) => { e.stopPropagation(); w.classList.toggle('on'); };
    w.appendChild(b); w.appendChild(m); a.appendChild(w);
  } else exp.forEach((x) => a.appendChild(mk(x)));
  resto.forEach((x) => a.appendChild(mk(x)));
}
document.addEventListener('click', () => $$('.expdd.on').forEach((x) => x.classList.remove('on')));

// ======================= navegación =======================
const VIEWS = {
  lmt: ['Línea aérea de media tensión (LMT)', () => 'Parque → ET · conductor desnudo Prysalac: el cable no se corta, el avance se lleva por etapas en cada piquete y vano'],
  foncu: ['Conexionado de NCU', () => 'Monotubo PEAD propio de cada NCU a su STS · recorrido a definir, estimado desde el plano de PAT'],
  fo: ['Fibra óptica', () => 'Tubo PEAD de fibra sobre los cables de MT (zanja cerrada o cargada) y cámaras de inspección · comunicaciones entre CTs y sala de celdas'],
  trec: ['Recepción de materiales de trackers', () => 'Control de lo que llega a obra contra el Bill of Materials de Trina · recibido, dañado y faltante por código'],
  tent: ['Entregas de materiales de trackers', () => 'Remitos y packing lists recibidos: lo declarado, lo contado conforme y lo dañado en cada entrega'],
  trecl: ['Reclamos al fabricante', () => 'Dentro de Entregas y remitos · Faltantes, dañados y códigos fuera del BOM de cada entrega · reportes para Trina y seguimiento hasta la reposición'],
  ctend: ['Tendido BT / MT', () => 'Lo listo para tender, en el orden del plan: inversor, bobina, teórico, seguro y riesgo'],
  campo: ['Carga rápida de campo', () => 'Lo de todos los días a un toque: hincado y montaje por rango, horas, paradas, lluvia y materiales'],
  pdia: ['Parte diario', () => 'Todo lo registrado en el día en todos los frentes · PDF y texto para WhatsApp'],
  hist: ['Historial de cambios', () => 'Quién cambió qué y cuándo, en todas las PCs de la red'],
  tarm: ['Armado de estructuras', () => 'Por tracker y por etapa: rodamientos, motor, vigas de torsión, amortiguadores, correas, TCU y torqueado'],
  trzinv: ['Trazabilidad de inversores', () => 'N.º de serie de cada inversor por STS · lector de códigos Bluetooth y app de campo'],
  trzpan: ['Trazabilidad de paneles', () => 'N.º de serie de cada módulo por tracker y posición · lector de códigos Bluetooth y app de campo'],
  tpan: ['Instalación de paneles solares', () => 'Por tracker: módulos colocados, fijación y conexionado de strings'],
  tstk: ['Stock de materiales en obra', () => 'Recibido conforme menos lo consumido por el hincado y el montaje, por código del BOM'],
  suelos: ['Movimiento de suelos', () => 'Avance por sector: desmonte, limpieza de la capa de suelo vegetal, nivelación, compactación y OK para hincado (check de topografía)'],
  sala: ['Edificio de operación y mantenimiento', () => 'Sala de celdas de MT, comunicaciones y control · avance de obra civil por etapa, zapata y viga de fundación'],
  maq: ['Horas de máquinas', () => 'Registro mensual con detalle diario por equipo: horómetro, horas trabajadas, paradas, mantenimientos y disponibilidad'],
  maqev: ['Paradas y mantenimientos', () => 'Horas de parada y de mantenimiento de cada equipo, con motivo y observaciones'],
  per: ['Personal de obra', () => 'Personal de Ingalfa en OBE-II: categoría, función, cuadrilla, locación, ingresos y bajas'],
  vig: ['Vigilancia – Rotación de serenos', () => 'Sector 1 día y noche, 2 serenos de noche en los Sectores 2–6 y refuerzo los martes y jueves · turnos de 12 h, 1 franco por semana y un domingo libre cada 5 semanas'],
  percu: ['Cuadrillas', () => 'Cuadrillas: responsable, integrantes, frente de obra, actividades y maquinistas con su equipo'],
  perros: ['Roster', () => 'Régimen de rotación del personal: 30 × 10, 21 × 7 o personalizado · quién está en obra cada día, próximas subidas y bajadas y dotación prevista'],
  permov: ['Ingresos y bajas', () => 'Historial de ingresos, bajas y cambios de cuadrilla, categoría o locación'],
  maqcal: ['Equipos por calendario', () => 'Equipos sin horómetro (motocompactadores 4T y similares): cambio de aceite y limpieza de filtro de aire por períodos de meses'],
  maqeq: ['Equipos', () => 'Máquinas de la obra: N° de interno, descripción, marca, modelo y horas acumuladas'],
  hpo: ['Pull out test', () => `Ensayo de arrancamiento: ${typeof PO_PCT !== 'undefined' ? PO_PCT : 1} % de cada tipo de hinca de cada sector, elegido al azar · resultados por hinca`],
  hincado: ['Avance de hincado', () => 'Trackers e hincas por sector y configuración de la discretización Trina · recepciones verificadas'],
  patbt: ['PAT de BT/MT', () => 'Puesta a tierra de BT (Cu desnudo 25 mm²) por tramo y malla de MT de la sala (Cu 95 mm²) · según plano OBEII-EL-PL-400 r1'],
  'PAT-malla': ['Malla de PAT de la sala de celdas', () => 'Malla de MT de la sala eléctrica y sala de comando: Cu desnudo 95 mm², 20 × 12,5 m, cuadrícula de 2,5 m · OBEII-EL-PL-400 r1'],
  hstk: ['Stock para hincar', () => 'Qué trackers se pueden hincar con las hincas que hay en obra, sector por sector · faltantes por código · PDF y Excel'],
  hdist: ['Plano de distribución', () => 'Hincas (código y colores Trina de cabeza y punta) y tubos de torque de cada tracker, con resumen por sector · para el acopio, el hincado y el montaje'],
  htrk: ['Distribución de hincas', () => 'Hincas dejadas junto a cada tracker, medidas en hincas · qué hinca va en cada posición, por color y código'],
  htub: ['Distribución de tubos de torque', () => 'Tubos de torque dejados junto a cada tracker, medidos en tubos · los tubos van después del hincado'],
  hinv: ['Hincado de inversores', () => 'Hincas de soporte de los inversores en campo, por STS · tocá el inversor para registrarlo como hincado'],
  hrec: ['Recepción de hincas', () => 'Cada entrega se verifica contra el manual de Trina CIV-DW-26050-2402-0B: código, color de cabeza y de punta, largo y perfil'],
  hcat: ['Catálogo y distribución Trina', () => 'Hincas del manual CIV-DW-26050-2402-0B y código por posición para cada configuración de tracker'],
  resumen: ['Resumen', () => `${esc(S.nombre)} · tendido de cables, fibra óptica, fundaciones STS, hincado y cronograma`],
  cables: ['Resumen de tendido', () => 'Stock, requerido, tendido y remanente por sección · zanjas · alertas'],
  avance: ['Avance', () => 'Gráficos de avance: movimiento de suelos, tendido de cables, fibra óptica, puntas, fundaciones STS, hincado y distribución en campo, y cronograma'],
  diario: ['Avance por fecha', () => 'Calendario de toda la obra: elegí un día para ver el avance de cada frente (cables, zanjas, hincado, montaje, fundaciones, sala, LMT, fibra…) · PDF y Excel del mes'],
  partes: ['Partes de campo', () => 'Lo que cargan los capataces desde el celular: revisá, corregí si hace falta y aprobá para registrarlo'],
  plano: ['Plano de obra', () => 'Sectores, trackers, inversores, STS y zanjas de BT y MT con su estado · tocá un elemento para ver su información'],
  crono: ['Resumen del cronograma', () => `${esc((S.cronoMeta || {}).nombre || 'Cronograma de obra')} · avance real vs. esperado al día de hoy`],
  gantt: ['Diagrama de Gantt', () => 'Actividades del cronograma en el tiempo · tocá una para cambiar fechas o avance'],
  fundaciones: ['Fundaciones STS', () => `Avance de las bases de ${STSL.length === 1 ? 'la STS' : `las ${STSL.length} STS`} por etapa: iniciá y finalizá cada etapa con su fecha`],
  puntas: ['Puntas de cable', () => 'Terminales colocados en cada extremo: lado inversor y lado STS en BT; entre STS, sala de celdas, piquete y ET en MT'],
  propuesta: ['Propuesta de tendido', () => 'Lotes de zanjas por zona, del tamaño de una bobina, en el orden sugerido para abrir'],
  zanjas: ['Zanjas', () => 'Estado de cada zanja (BT y MT). Se tiende de a un circuito; la PAT de MT se carga por zanja y al cerrar se confirma (la de BT se carga con «Cargar PAT» en la zanja, largo editable, o aparte en PAT de BT). Las compartidas admiten cierre parcial'],
  'BT-plan': ['Plan de corte', () => 'Cables de aluminio inversor → STS · los cortes listos quedan fijos en su bobina'],
  'BT-circ': ['Circuitos', () => 'Tendidos inversor → STS: zanja y registro de lo ejecutado'],
  'MT-plan': ['Plan de corte', () => 'Cables de media tensión entre STS, sala de celdas y LMT · los cortes listos quedan fijos en su bobina'],
  'MT-circ': ['Circuitos', () => (ED.blank ? 'Circuitos de media tensión: zanja y registro de lo ejecutado' : 'STS 4 → 3 → sala de celdas · STS 1 → 2 → sala de celdas · sala de celdas → LMT · fin LMT → ET')],
  'PAT-plan': ['Plan de corte', () => `Cobre desnudo: ${(S.parque && S.parque.patBT) || 25} mm² en zanjas de BT, ${(S.parque && S.parque.patMT) || 95} mm² en zanjas de MT · los cortes listos quedan fijos en su bobina`],
  ccpead: ['Tendido de monotubo PEAD', () => 'Monotubo PEAD de los trackers a los inversores: metros instalados por fecha y los inversores comprometidos'],
  cccab: ['Tendido de cable solar', () => 'Cable solar Prysmian 4 / 6 mm² rojo y negro de los trackers a los inversores: metros por fecha, inversores comprometidos y bobina'],
  ccstr: ['Cable solar por string', () => 'Largo real del conductor rojo (+) y negro (−) de cada string hasta su inversor, medido en campo · estimado desde el plano'],
  ccinv: ['Avance por inversor', () => 'Qué inversores ya tienen monotubo PEAD y cable solar (sin repartir metros)'],
  ccbob: ['Bobinas de cable solar', () => 'Stock de cable solar Prysmian: remito, N° de bobina, metros, código interno, sección y color'],
  'PAT-perim': ['Perímetros de PAT de los sectores', () => 'Anillo de Cu desnudo 25 mm² alrededor de cada sector, según OBEII-EL-PL-400 r1 · se carga por metros tendidos o como completo'],
  'PAT-circ': ['Tendidos', () => 'Un conductor de Cu desnudo por zanja (compartida o no), con el largo de la zanja'],
  'LA-plan': ['Plan de corte', () => 'Línea aérea de 33 kV parque → ET · conductor desnudo Prysalac (Al/Ac) · los cortes de los tramos listos quedan fijos en su bobina'],
  'LA-circ': ['Tramos', () => 'Tramos de la línea aérea (entre retenciones): sin zanja; se habilitan para cortar cuando los postes están listos'],
  bobinas: ['Bobinas', () => 'Ingreso de bobinas de BT, MT, PAT y línea aérea, saldo actual y remanente previsto'],
  ajustes: ['Ajustes', () => 'Parámetros del cálculo y datos del proyecto'],
};
function pillUpd(scroll) {
  const pl = $('#navPill'), b = $(`#nav button[data-view="${navKey}"]`);
  const vis = b && (!b.closest('.sect') || b.closest('.sect').classList.contains('open'));
  if (!b || !vis || view === 'ajustes') { pl.style.opacity = 0; return; }
  pl.style.setProperty('--pc', (getComputedStyle(b).getPropertyValue('--mc') || '').trim() || 'var(--acc)');
  pl.style.opacity = 1; pl.style.transform = `translateY(${b.offsetTop}px)`; pl.style.left = b.offsetLeft + 'px'; pl.style.width = b.offsetWidth + 'px'; pl.style.height = b.offsetHeight + 'px'; pl.style.right = 'auto';
  if (scroll && window.innerWidth > 860) b.scrollIntoView({ block: 'nearest' });
}
function abrirSect(x, open) {
  x.classList.toggle('open', open);
  try { const st = JSON.parse(localStorage.getItem('navSect') || '{}'); st[x.dataset.sect] = open; localStorage.setItem('navSect', JSON.stringify(st)); } catch (_) { /* sin storage */ }
  pillUpd(); setTimeout(() => pillUpd(), 320);
}
// grupos BT / MT / PAT del menú: se abren y cierran
const grpAbiertos = () => { try { return JSON.parse(localStorage.getItem('navGrp') || '[]'); } catch (_) { return []; } };
function grpToggle(cat, abrir) {
  const g = $(`#nav .grp[data-cat="${cat}"]`); if (!g) return;
  const on = abrir == null ? !g.classList.contains('open') : abrir;
  g.classList.toggle('open', on);
  try { const a = new Set(grpAbiertos()); on ? a.add(cat) : a.delete(cat); localStorage.setItem('navGrp', JSON.stringify([...a])); } catch (_) { /* nada */ }
}
setTimeout(() => {
  const ab = grpAbiertos();
  $$('#nav .grp[data-cat]').forEach((g) => { g.classList.toggle('open', ab.includes(g.dataset.cat)); const h = $('.gh', g); if (h) h.onclick = () => grpToggle(g.dataset.cat); });
}, 0);
let navKey = 'resumen';
const HINC_V = ['hincado', 'hplano', 'htrk', 'htub', 'hdist', 'hrec', 'hcat', 'hstk'];
function go(v) {
  if (v === 'hcat') { if (typeof DISTUI !== 'undefined') DISTUI.tab = 'tipo'; v = 'hdist'; } // el catálogo ahora está en Plano de distribución › Tipos de tracker
  if (window.VISOR && typeof SOLO_PC !== 'undefined' && SOLO_PC.includes(v)) v = 'resumen';
  // al entrar al menú Hincado desde otra sección, cartel de precarga
  if (HINC_V.includes(v) && !HINC_V.includes(navKey)) setTimeout(hincAvisoEntrada, 450);
  const gc = /^(BT|MT|PAT|LA)-/.exec(v); if (gc) { const g = $(`#nav .grp[data-cat="${gc[1]}"]`); if (g && !g.classList.contains('open')) grpToggle(gc[1], true); }
  if (v === 'hplano') { ui.pl = ui.pl || { capas: new Set(PL_CAPAS.map((c) => c[0])), color: 'disc', zcol: 'estado', vb: null, sel: null }; ui.pl.color = ui.pl.color === 'hinc' ? 'hinc' : 'disc'; view = 'plano'; navKey = 'hplano'; ui.sel.clear();
    $$('#nav button[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === 'hplano')); $$('.sfBtn').forEach((b) => b.classList.remove('on'));
    const sec = $('#nav [data-sect="trk"]'); if (sec && !sec.classList.contains('open')) abrirSect(sec, true); $$('#nav .sect').forEach((x) => x.classList.toggle('act', x === sec)); pillUpd(true); render(true); if (typeof movSync === 'function') movSync('hplano'); return; }
  if (v === 'ccbob') ui.bobCat = 'CC';
  view = v; ui.sel.clear(); navKey = MENU_ALIAS[v] || v;
  if (typeof aplicarPermiso === 'function') aplicarPermiso(v);
  $$('.sfBtn').forEach((b) => b.classList.toggle('on', b.dataset.view === v));
  $$('#nav button[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === navKey));
  const bt = $(`#nav button[data-view="${navKey}"]`), sec = bt && bt.closest('.sect');
  if (sec && !sec.classList.contains('open')) abrirSect(sec, true);
  $$('#nav .sect').forEach((x) => x.classList.toggle('act', x === sec));
  pillUpd(true);
  render(true);
  if (typeof movSync === 'function') movSync(v);
}
function render(anim) {
  setTimeout(margenAlDia, 0);
  if (S && S.parque) aplicarParque(S);
  const [t, sub] = VIEWS[view];
  const vc = view.split('-')[0];
  setTimeout(badgePartes, 0);
  $('#vMod').textContent = ['ajustes', 'resumen', 'avance', 'diario', 'plano', 'partes', 'pdia', 'hist', 'crono', 'campo', 'ctend'].includes(view) ? 'General' : view === 'puntas' ? 'Puntas de cable' : ['trec', 'tent', 'trecl', 'tarm', 'tpan', 'trzpan', 'trzinv', 'tstk'].includes(view) ? 'Trackers' : view === 'fundaciones' ? 'Fundaciones STS' : view === 'fo' || view === 'foncu' ? 'Fibra óptica' : view === 'lmt' ? 'Línea aérea MT' : ['per', 'percu', 'perros', 'permov'].includes(view) ? 'Personal de obra' : view === 'vig' ? 'Vigilancia' : view === 'sala' ? 'Edificio O&M' : view === 'suelos' ? 'Movimiento de suelos' : view.startsWith('cc') ? 'Tendido cable solar' : ['hincado', 'htrk', 'htub', 'hdist', 'hrec', 'hcat', 'hinv', 'hstk', 'hpo'].includes(view) ? 'Trackers · Hincado' : MAQ_V.includes(view) ? 'Maquinaria de obra' : view === 'crono' || view === 'gantt' ? 'Cronograma de obra' : 'Tendido y aprovechamiento de cables';
  $('#vTitle').innerHTML = (CATN[vc] && view.includes('-') ? `<span class="cchip c-${vc}">${CATL[vc]}</span>` : '') + esc(t); $('#vSub').innerHTML = sub();
  $('#projName').textContent = S.nombre;
  const el = $('#view'), sc = el.scrollTop;
  // posición de las listas con scroll propio, para no perder el lugar al redibujar
  const inner = $$('.tblwrap', el).map((x) => [x.scrollTop, x.scrollLeft]);
  const det = $$('details', el).map((d) => d.open);
  el.classList.remove('enter');
  const [cat, kind] = view.split('-');
  if (kind === 'plan') vPlan(el, cat);
  else if (kind === 'circ') vCircuitos(el, cat);
  else if (kind === 'perim') vPatPerim(el);
  else if (kind === 'malla') vPatMalla(el);
  else ({ htub: vHTub, hpo: vPullout, perros: vRoster, suelos: vSuelos, trzpan: vTrzPan, trzinv: vTrzInv, hinv: vHincInv, hstk: vHStock, vig: vVigilancia, ccstr: vCCStr, resumen: vResumen, cables: vCables, avance: vAvance, diario: vAvDia, puntas: vPuntas, fundaciones: vFund, crono: vCronoRes, gantt: vGantt, plano: vPlano, partes: vPartes, hincado: vHincado, htrk: vHTrk, hdist: vHDist, hrec: vHRec, hcat: vHCat, fo: vFibra, foncu: vNcu, lmt: vLMT, sala: vSala, trec: vTrkRec, tent: vTrkEnt, trecl: vTrkRecl, hist: vHist, pdia: vPdia, campo: vCampo, ctend: vCTend, tarm: (e) => vMont(e, 'arm'), tpan: (e) => vMont(e, 'pan'), tstk: vStock, maq: vMaq, maqev: vMaqEv, maqeq: vMaqEq, maqcal: vMaqCal, per: vPersonal, percu: vCuadrillas, permov: vPerMov, propuesta: vPropuesta, zanjas: vZanjas, patbt: vPatBT, bobinas: vBobinas, ccpead: (e) => vCC(e, 'pead'), cccab: (e) => vCC(e, 'cab'), ccinv: vCCInv, ccbob: vBobinas, ajustes: vAjustes })[view](el);
  if (typeof menuArchivar === 'function') menuArchivar();
  if (anim) { void el.offsetWidth; el.classList.add('enter'); el.scrollTop = 0; countUp(el); }
  else {
    el.scrollTop = sc;
    $$('.tblwrap', el).forEach((x, i) => { if (inner[i]) { x.scrollTop = inner[i][0]; x.scrollLeft = inner[i][1]; } });
    $$('details', el).forEach((d, i) => { if (det[i]) d.open = true; });
  }
  if (ui.flash && ui.flash.length) {
    const f = new Set(ui.flash); ui.flash = null;
    $$('[data-id]', el).forEach((r) => { if (f.has(r.dataset.id)) { r.classList.add('flash'); } });
  }
  growBars(el);
}

// zoom suave con la rueda del mouse para las vistas 3D: proporcional al giro (≈4 % por paso de rueda) y animado hacia el destino
function zoomRueda(st, e, mn, mx, dibujar) {
  e.preventDefault();
  let dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
  dy = Math.max(-120, Math.min(120, dy));
  if (!st._zr) st.distT = st.dist;
  st.distT = Math.max(mn, Math.min(mx, (st.distT || st.dist) * Math.exp(dy * 0.0004)));
  if (st._zr) return;
  st._zr = true;
  const paso = () => {
    const d = st.distT - st.dist;
    if (Math.abs(d) < st.dist * 0.001) { st.dist = st.distT; st._zr = false; dibujar(); return; }
    st.dist += d * 0.22; dibujar(); requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}
