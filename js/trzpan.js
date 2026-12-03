/* PSFV-OBE II · Trackers · Trazabilidad de paneles: N.º de serie de cada módulo por tracker y posición.
   Se carga con el lector de códigos (OCOM OCBS-W32 u otro en modo teclado: escribe el código y Enter) en la PC
   o desde la app de campo (partes «pan» que se aprueban en la oficina). Exporta PDF y Excel con el formato de planilla
   Sector · Tracker · Posición · N.º de serie · Potencia (Wp) · Estado · Observaciones.
   Datos: S.trzPan = { cfg: { wp }, t: { [trackerId]: { s: [serie por posición], wp, wx: {pos: Wp}, e: {pos: estado}, o: {pos: obs}, f, u } } } */
const TZ_EST = ['OK', 'Observado', 'Dañado', 'Reemplazado'];
const TZ_WP = [625, 630, 635];
const TZUI = { sec: 'all', q: '', sel: null, pos: null, f: 'all', msg: null };
const tzS = () => { const T = (S.trzPan = S.trzPan || {}); T.cfg = T.cfg || { wp: 630 }; T.t = T.t || {}; return T; };
const tzTrk = () => (window.PLANO ? window.PLANO.trk : []);
const tzNP = (t) => (t.t === '1P26' ? 26 : 52);
const tzNum = (id) => String(id).replace('TRK-', '');
const tzRec = (id) => ((S.trzPan || {}).t || {})[id] || null;
const tzCnt = (r) => (r && r.s ? r.s.filter(Boolean).length : 0);
const tzWp = (r, pos) => (r && r.wx && r.wx[pos]) || (r && r.wp) || tzS().cfg.wp;
const tzNorm = (v) => String(v || '').trim().toUpperCase().replace(/\s+/g, '');
// serie → dónde está (puede haber más de un lugar: duplicado)
function tzIdx() {
  const m = new Map(); Object.entries((S.trzPan || {}).t || {}).forEach(([id, r]) => (r.s || []).forEach((sn, i) => { if (sn) { const k = tzNorm(sn); (m.get(k) || m.set(k, []).get(k)).push({ id, pos: i + 1 }); } }));
  return m;
}
function tzInfo() {
  const T = tzTrk(), ix = tzIdx(), dup = [...ix.entries()].filter(([, l]) => l.length > 1), sec = new Map();
  let tot = 0, reg = 0, comp = 0, obs = 0;
  T.forEach((t) => { const r = tzRec(t.id), n = tzNP(t), c = tzCnt(r); tot += n; reg += c; if (c >= n) comp++; obs += r && r.e ? Object.values(r.e).filter((x) => x && x !== 'OK').length : 0;
    const q = sec.get(t.s) || sec.set(t.s, { tot: 0, reg: 0, trk: 0, comp: 0 }).get(t.s); q.tot += n; q.reg += c; q.trk++; if (c >= n) q.comp++; });
  return { tot, reg, comp, obs, dup, ix, sec, ntrk: T.length };
}
function tzVacia(t, r) { const n = tzNP(t); for (let i = 1; i <= n; i++) if (!(r && r.s && r.s[i - 1])) return i; return null; }
// asigna una serie a una posición; devuelve texto de error o null
function tzAsignar(t, pos, sn, wp) {
  sn = tzNorm(sn); if (!sn) return 'código vacío';
  if (sn.length < 6 || !/^[A-Z0-9\-_.\/]+$/.test(sn)) return `el código «${sn}» no parece un N.º de serie`;
  const n = tzNP(t); if (!(pos >= 1 && pos <= n)) return 'el tracker ya tiene todas las posiciones cargadas';
  const ya = (tzIdx().get(sn) || []).find((x) => !(x.id === t.id && x.pos === pos));
  if (ya) return `${sn} ya está cargado en TR ${tzNum(ya.id)} posición ${ya.pos}`;
  const T = tzS(), r = Object.assign({ s: [] }, T.t[t.id] || {}); r.s = (r.s || []).slice(); while (r.s.length < n) r.s.push(null);
  r.s[pos - 1] = sn; if (!r.wp) r.wp = wp || T.cfg.wp; if (wp && wp !== r.wp) { r.wx = Object.assign({}, r.wx, { [pos]: wp }); } else if (r.wx && r.wx[pos]) { r.wx = Object.assign({}, r.wx); delete r.wx[pos]; }
  r.f = today(); r.u = (typeof USR !== 'undefined' && USR ? USR.nombre : '') || r.u || ''; T.t[t.id] = r; return null;
}
// el historial no registra cada escaneo: junta los de un tracker y anota uno solo al terminar la tanda
const TZH = { n: {}, t: null };
function tzAnotar(id) {
  TZH.n[id] = (TZH.n[id] || 0) + 1; clearTimeout(TZH.t);
  TZH.t = setTimeout(() => { const m = Object.entries(TZH.n).map(([k, n]) => `TR ${tzNum(k)} (${n})`).join(', '); TZH.n = {}; if (typeof histAnotar === 'function') { histAnotar(`Trazabilidad de paneles: series escaneadas en ${m}`); commit(null); } }, 20000);
}
function tzBeep(ok) {
  try { const A = (tzBeep.a = tzBeep.a || new AudioContext()), o = A.createOscillator(), g = A.createGain(); o.frequency.value = ok ? 1650 : 220; o.type = ok ? 'sine' : 'square'; g.gain.value = 0.06; o.connect(g); g.connect(A.destination); o.start(); o.stop(A.currentTime + (ok ? 0.07 : 0.28)); } catch (_) { /* sin audio */ }
}

function vTrzPan(el) {
  const ro = window.READONLY, I = tzInfo(), T = tzTrk();
  actions([['Exportar Excel', 'btn', () => tzExcel()], ['Exportar PDF', 'btn', () => tzPdf()], ...(ro ? [] : [['Importar Excel', 'btn', tzImport], ['Potencia por defecto', 'btn', tzCfg]])]);
  if (!T.length) { el.innerHTML = '<div class="card empty"><b>Sin plano de trackers</b>No se encontró el layout con los trackers del proyecto.</div>'; return; }
  const secs = [...I.sec.keys()].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })), pc = (a, b) => (b ? (a / b) * 100 : 0);
  const q = tzNorm(TZUI.q);
  // búsqueda: N.º de serie (lleva al tracker y la posición) o número de tracker
  if (q && q.length >= 6 && I.ix.has(q)) { const w = I.ix.get(q)[0]; TZUI.sel = w.id; TZUI.pos = w.pos; }
  let L = T.filter((t) => TZUI.sec === 'all' || t.s === TZUI.sec);
  if (q && !(q.length >= 6 && I.ix.has(q))) L = L.filter((t) => tzNum(t.id).includes(q.replace(/^TR-?/, '')) || (tzRec(t.id) && (tzRec(t.id).s || []).some((x) => x && x.includes(q))));
  const est = (t) => { const c = tzCnt(tzRec(t.id)); return c >= tzNP(t) ? 'comp' : c ? 'par' : 'sin'; };
  if (TZUI.f !== 'all') L = L.filter((t) => est(t) === TZUI.f);
  const sel = T.find((t) => t.id === TZUI.sel) || null;
  let h = `<div class="tz">
    <div class="tzk"><div><small>Paneles registrados</small><b>${fmt(I.reg)}</b><span>de ${fmt(I.tot)} · ${fmt(pc(I.reg, I.tot), 1)} %</span><i class="tzbar"><i style="width:${pc(I.reg, I.tot).toFixed(1)}%"></i></i></div>
      <div><small>Trackers completos</small><b>${fmt(I.comp)}</b><span>de ${fmt(I.ntrk)}</span></div>
      <div class="${I.dup.length ? 'bad' : ''}"><small>Series duplicadas</small><b>${I.dup.length}</b><span>${I.dup.length ? I.dup.slice(0, 2).map(([sn, l]) => `${esc(sn)}: ${l.map((x) => 'TR ' + tzNum(x.id) + '/' + x.pos).join(', ')}`).join(' · ') : 'ninguna'}</span></div>
      <div><small>Con observación</small><b>${I.obs}</b><span>observados, dañados o reemplazados</span></div></div>
    <div class="tzbar2"><div class="seg" id="tzSec"><button data-v="all">Todos</button>${secs.map((s) => `<button data-v="${s}">S${s} <small>${fmt(pc(I.sec.get(s).reg, I.sec.get(s).tot))} %</small></button>`).join('')}</div>
      <div class="seg" id="tzF"><button data-v="all">Todos</button><button data-v="sin">Sin cargar</button><button data-v="par">En curso</button><button data-v="comp">Completos</button></div>
      <input id="tzQ" class="tzq" placeholder="Buscar N.º de serie o tracker…" value="${esc(TZUI.q)}"></div>
    <div class="tzg"><div class="card tzl"><table class="tbl"><thead><tr><th>Tracker</th><th>Sector</th><th class="n">Paneles</th><th>Avance</th><th>Última carga</th></tr></thead><tbody>
      ${L.map((t) => { const r = tzRec(t.id), c = tzCnt(r), n = tzNP(t), e = est(t);
        return `<tr data-t="${t.id}" class="${t.id === TZUI.sel ? 'on' : ''}"><td><b>TR ${tzNum(t.id)}</b> <small class="muted">${t.t}</small></td><td>S${t.s}</td><td class="n">${c}/${n}</td><td><i class="tzbar"><i class="${e}" style="width:${pc(c, n).toFixed(1)}%"></i></i></td><td class="muted">${r && r.f ? fechaCorta(r.f).slice(0, 5) + (r.u ? ' · ' + esc(r.u) : '') : ''}</td></tr>`; }).join('') || '<tr><td colspan="5" class="muted">Sin trackers para el filtro.</td></tr>'}</tbody></table></div>
    <div class="card tzd">${sel ? tzDetalle(sel, ro) : '<div class="tzvac"><b>Elegí un tracker</b><p class="muted">Con el lector conectado por Bluetooth (modo teclado), cada código escaneado se carga en la posición activa y pasa a la siguiente libre.</p></div>'}</div></div></div>`;
  el.innerHTML = h;
  segBind('#tzSec', TZUI.sec, (v) => { TZUI.sec = v; render(false); });
  segBind('#tzF', TZUI.f, (v) => { TZUI.f = v; render(false); });
  searchBind('#tzQ', (v) => { TZUI.q = v; });
  $$('tr[data-t]', el).forEach((tr) => { tr.onclick = () => { TZUI.sel = tr.dataset.t; TZUI.pos = null; TZUI.msg = null; render(false); }; });
  if (sel) tzBind(el, sel, ro);
}
function tzDetalle(t, ro) {
  const r = tzRec(t.id), n = tzNP(t), c = tzCnt(r), act = TZUI.pos && TZUI.pos <= n ? TZUI.pos : tzVacia(t, r), cfg = tzS().cfg, wpAct = TZUI.wp || (r && r.wp) || cfg.wp;
  const filas = Array.from({ length: n }, (_, i) => { const p = i + 1, sn = r && r.s ? r.s[i] : null, e = (r && r.e && r.e[p]) || (sn ? 'OK' : ''), o = (r && r.o && r.o[p]) || '';
    return `<tr data-p="${p}" class="${p === act ? 'act' : ''} ${sn ? '' : 'vac'}"><td class="n"><b>${p}</b></td><td>${ro ? esc(sn || '') : `<input class="tzsn" value="${esc(sn || '')}" placeholder="—">`}</td><td class="n">${sn ? tzWp(r, p) : ''}</td>
      <td>${ro || !sn ? esc(sn ? e : '') : `<select class="tze">${TZ_EST.map((x) => `<option ${x === e ? 'selected' : ''}>${x}</option>`).join('')}</select>`}</td><td>${ro || !sn ? esc(o) : `<input class="tzo" value="${esc(o)}" placeholder="">`}</td></tr>`; }).join('');
  return `<div class="tzdh"><div><b>TR ${tzNum(t.id)}</b><span class="muted"> · Sector ${t.s} · ${t.t} · ${n} módulos</span></div><div class="tzdc"><b>${c}</b>/${n}</div></div>
    ${ro ? '' : `<div class="tzsc"><div class="tzpos"><small>Posición</small><b>${act || '—'}</b></div><input id="tzScan" autocomplete="off" spellcheck="false" placeholder="${act ? 'Escaneá el N.º de serie (o escribilo y Enter)' : 'Tracker completo'}" ${act ? '' : 'disabled'}>
      <label class="tzwp">Wp<select id="tzWp">${[...new Set([...TZ_WP, wpAct])].sort().map((w) => `<option ${w === wpAct ? 'selected' : ''}>${w}</option>`).join('')}</select></label></div>
      <div class="tzmsg ${TZUI.msg ? TZUI.msg[0] : ''}">${TZUI.msg ? esc(TZUI.msg[1]) : 'Tocá una fila para cambiar la posición activa.'}</div>`}
    <div class="tzpl"><table class="tbl"><thead><tr><th class="n">Pos.</th><th>N.º de serie</th><th class="n">Wp</th><th>Estado</th><th>Observaciones</th></tr></thead><tbody>${filas}</tbody></table></div>
    ${ro || !c ? '' : '<div class="tzdf"><button class="btn sm danger" id="tzBorrar">Borrar las series de este tracker</button></div>'}`;
}
function tzBind(el, t, ro) {
  const pl = $('.tzpl', el), fa = $('tr.act', pl); if (fa) fa.scrollIntoView({ block: 'center' });
  if (ro) return;
  const sc = $('#tzScan', el);
  if (sc) { sc.focus(); sc.onkeydown = (e) => { if (e.key !== 'Enter' && e.key !== 'Tab') return; e.preventDefault(); const v = sc.value; if (!v.trim()) return;
    const r = tzRec(t.id), pos = TZUI.pos && TZUI.pos <= tzNP(t) ? TZUI.pos : tzVacia(t, r), wp = Number($('#tzWp', el).value) || tzS().cfg.wp;
    const err = tzAsignar(t, pos, v, wp);
    if (err) { tzBeep(false); TZUI.msg = ['bad', err]; sc.value = ''; render(false); return; }
    tzBeep(true); TZUI.msg = ['ok', `✓ Posición ${pos}: ${tzNorm(v)}`]; TZUI.pos = null; tzAnotar(t.id); commit(null); }; }
  const wsel = $('#tzWp', el); if (wsel) wsel.onchange = () => { TZUI.wp = Number(wsel.value); if (sc) sc.focus(); };
  $$('tr[data-p]', pl).forEach((tr) => { tr.onclick = (e) => { if (e.target.closest('input,select')) return; TZUI.pos = Number(tr.dataset.p); TZUI.msg = null; render(false); }; });
  $$('.tzsn', pl).forEach((i) => { i.onchange = () => { const p = Number(i.closest('tr').dataset.p), v = tzNorm(i.value), T = tzS(), r = T.t[t.id];
    if (!v) { if (r && r.s) { const x = Object.assign({}, r, { s: r.s.slice() }); x.s[p - 1] = null; ['e', 'o', 'wx'].forEach((k) => { if (x[k]) { x[k] = Object.assign({}, x[k]); delete x[k][p]; } }); T.t[t.id] = x; commit(`Trazabilidad TR ${tzNum(t.id)}: se borró la posición ${p}`); } return; }
    const err = tzAsignar(t, p, v, tzWp(r, p)); if (err) { tzBeep(false); TZUI.msg = ['bad', err]; render(false); return; } commit(`Trazabilidad TR ${tzNum(t.id)}: posición ${p} ${v}`); }; });
  const setK = (k, p, v) => { const T = tzS(), r = Object.assign({}, T.t[t.id]); r[k] = Object.assign({}, r[k]); if (v && !(k === 'e' && v === 'OK')) r[k][p] = v; else delete r[k][p]; T.t[t.id] = r; };
  $$('.tze', pl).forEach((s) => { s.onchange = () => { const p = Number(s.closest('tr').dataset.p); setK('e', p, s.value); commit(`Trazabilidad TR ${tzNum(t.id)}: posición ${p} ${s.value}`); }; });
  $$('.tzo', pl).forEach((i) => { i.onchange = () => { const p = Number(i.closest('tr').dataset.p); setK('o', p, i.value.trim()); commit(`Trazabilidad TR ${tzNum(t.id)}: observación en posición ${p}`); }; });
  const bb = $('#tzBorrar', el); if (bb) bb.onclick = async () => {
    const ok = await modal({ title: `Borrar series de TR ${tzNum(t.id)}`, sub: `${tzCnt(tzRec(t.id))} números de serie`, body: '<p>Se borran todos los números de serie, estados y observaciones de este tracker. No se puede deshacer.</p>', buttons: [['Cancelar', 'btn', () => null], ['Borrar', 'btn danger', () => true]] });
    if (!ok) return; delete tzS().t[t.id]; commit(`Trazabilidad TR ${tzNum(t.id)}: series borradas`); };
}
async function tzCfg() {
  const c = tzS().cfg;
  const r = await modal({ title: 'Potencia por defecto', sub: 'Se asigna a cada módulo escaneado (se puede cambiar al escanear)', body: `<div class="form"><label>Potencia (Wp)<input type="number" name="wp" value="${c.wp}" min="300" max="800"></label></div>`,
    buttons: [['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (b) => Number($('[name=wp]', b).value)]] });
  if (!(r > 0)) return; tzS().cfg = Object.assign({}, c, { wp: r }); commit(`Trazabilidad de paneles: potencia por defecto ${r} Wp`);
}
// ---------- exportaciones ----------
async function tzAlcance(titulo, pdf) {
  const secs = [...new Set(tzTrk().map((t) => t.s))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  return modal({ title: titulo, sub: 'Elegí qué incluir', body: `<div class="form"><label>Alcance<select id="tzA"><option value="all">Todo el parque</option>${secs.map((s) => `<option value="s${s}" ${TZUI.sec === s ? 'selected' : ''}>Sector ${s}</option>`).join('')}${TZUI.sel ? `<option value="t">Solo TR ${tzNum(TZUI.sel)}</option>` : ''}</select></label>
      <label class="chk full"><input type="checkbox" id="tzV" ${pdf ? '' : ''}> Incluir posiciones vacías de los trackers con carga</label><label class="chk full"><input type="checkbox" id="tzN"> Incluir trackers sin ninguna serie</label></div>`,
    buttons: [['Cancelar', 'btn', () => null], [pdf ? 'PDF' : 'Excel', 'btn pri', (b) => ({ a: $('#tzA', b).value, v: $('#tzV', b).checked, n: $('#tzN', b).checked })]] });
}
function tzSel(o) { return tzTrk().filter((t) => (o.a === 'all' || (o.a === 't' ? t.id === TZUI.sel : 's' + t.s === o.a)) && (o.n || tzCnt(tzRec(t.id)) > 0)); }
function tzFilas(t, vac) { const r = tzRec(t.id), n = tzNP(t), out = []; for (let p = 1; p <= n; p++) { const sn = r && r.s ? r.s[p - 1] : null; if (!sn && !vac) continue; out.push({ p, sn: sn || '', wp: sn ? tzWp(r, p) : '', e: sn ? (r.e && r.e[p]) || 'OK' : '', o: (r && r.o && r.o[p]) || '' }); } return out; }
async function tzExcel() {
  const o = await tzAlcance('Exportar trazabilidad a Excel'); if (!o) return;
  const L = tzSel(o); if (!L.length) { toast('No hay series cargadas para ese alcance', { err: true }); return; }
  const wb = XLSX.utils.book_new(), I = tzInfo(), hoja = (a, w) => { const ws = XLSX.utils.aoa_to_sheet(a); ws['!cols'] = w.map((c) => ({ wch: c })); return ws; };
  const res = [['Sector', 'Tracker', 'Tipo', 'Módulos', 'Registrados', 'Faltan', 'Estado', 'Última carga', 'Cargó']];
  L.forEach((t) => { const r = tzRec(t.id), c = tzCnt(r), n = tzNP(t); res.push(['Sector ' + t.s, Number(tzNum(t.id)), t.t, n, c, n - c, c >= n ? 'Completo' : c ? 'En curso' : 'Sin cargar', r && r.f ? r.f : '', (r && r.u) || '']); });
  XLSX.utils.book_append_sheet(wb, hoja(res, [10, 9, 7, 9, 11, 8, 11, 12, 16]), 'Resumen');
  [...new Set(L.map((t) => t.s))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })).forEach((s) => {
    const a = [['Sector', 'Tracker', 'Posición', 'N.º de Serie', 'Potencia (Wp)', 'Estado', 'Observaciones', 'Fecha de carga', 'Cargó']];
    L.filter((t) => t.s === s).forEach((t) => { const r = tzRec(t.id); tzFilas(t, o.v).forEach((f) => a.push(['Sector ' + s, Number(tzNum(t.id)), f.p, f.sn, f.wp, f.e, f.o, f.sn && r ? r.f || '' : '', f.sn && r ? r.u || '' : ''])); });
    XLSX.utils.book_append_sheet(wb, hoja(a, [10, 9, 9, 20, 13, 12, 28, 13, 16]), 'SECTOR ' + s);
  });
  if (I.dup.length) { const d = [['N.º de Serie', 'Aparece en']]; I.dup.forEach(([sn, l]) => d.push([sn, l.map((x) => `TR ${tzNum(x.id)} pos. ${x.pos}`).join(' · ')])); XLSX.utils.book_append_sheet(wb, hoja(d, [20, 60]), 'Duplicados'); }
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Trazabilidad de paneles ${o.a === 't' ? 'TR ' + tzNum(TZUI.sel) + ' ' : o.a !== 'all' ? 'Sector ' + o.a.slice(1) + ' ' : ''}${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel guardado', { action: ['Abrir', () => window.api.openPath(p)] });
}
async function tzPdf() {
  const o = await tzAlcance('Exportar trazabilidad a PDF', true); if (!o) return;
  const L = tzSel(o); if (!L.length) { toast('No hay series cargadas para ese alcance', { err: true }); return; }
  const I = tzInfo(), secs = [...new Set(L.map((t) => t.s))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  let h = prHead('Trazabilidad de paneles solares', `Al ${fechaCorta(today())} · ${o.a === 'all' ? 'todo el parque' : o.a === 't' ? 'TR ' + tzNum(TZUI.sel) : 'Sector ' + o.a.slice(1)}`);
  h += `<table class="tbl stk"><thead><tr><th>Sector</th><th class="n">Trackers</th><th class="n">Completos</th><th class="n">Módulos</th><th class="n">Registrados</th><th class="n">Avance</th></tr></thead><tbody>${secs.map((s) => { const q = I.sec.get(s); return `<tr><td><b>Sector ${s}</b></td><td class="n">${q.trk}</td><td class="n">${q.comp}</td><td class="n">${fmt(q.tot)}</td><td class="n">${fmt(q.reg)}</td><td class="n">${fmt(q.tot ? (q.reg / q.tot) * 100 : 0, 1)} %</td></tr>`; }).join('')}</tbody></table>
    ${I.dup.length ? `<p style="color:#b3261e;font-size:9pt"><b>Series duplicadas (${I.dup.length}):</b> ${I.dup.slice(0, 30).map(([sn, l]) => `${esc(sn)} (${l.map((x) => 'TR ' + tzNum(x.id) + '/' + x.pos).join(', ')})`).join(' · ')}</p>` : ''}`;
  L.forEach((t) => { const r = tzRec(t.id), F = tzFilas(t, o.v), mid = Math.ceil(F.length / 2), cel = (f) => (f ? `<td class="n"><b>${f.p}</b></td><td class="tzpsn">${esc(f.sn)}</td><td class="n">${f.wp}</td><td>${f.e === 'OK' ? 'OK' : `<b>${esc(f.e)}</b>`}${f.o ? ` <small>${esc(f.o)}</small>` : ''}</td>` : '<td></td><td></td><td></td><td></td>');
    h += `<div class="tzpb"><h3>TR ${tzNum(t.id)} <span class="muted" style="font-weight:400">· Sector ${t.s} · ${t.t} · ${tzCnt(r)}/${tzNP(t)} módulos${r && r.f ? ' · última carga ' + fechaCorta(r.f) + (r.u ? ' por ' + esc(r.u) : '') : ''}</span></h3>
      ${F.length ? `<table class="tbl tzpt" style="table-layout:fixed;width:100%"><colgroup><col style="width:6%"><col style="width:20%"><col style="width:6%"><col style="width:18%"><col style="width:6%"><col style="width:20%"><col style="width:6%"><col style="width:18%"></colgroup><thead><tr><th class="n">Pos.</th><th>N.º de serie</th><th class="n">Wp</th><th>Estado</th><th class="n">Pos.</th><th>N.º de serie</th><th class="n">Wp</th><th>Estado</th></tr></thead><tbody>${Array.from({ length: mid }, (_, i) => `<tr>${cel(F[i])}${cel(F[i + mid])}</tr>`).join('')}</tbody></table>` : '<p class="muted">Sin series cargadas.</p>'}</div>`; });
  printHTML(`<div class="stkdoc">${h}</div>`, `Trazabilidad de paneles ${o.a === 't' ? 'TR ' + tzNum(TZUI.sel) + ' ' : o.a !== 'all' ? 'Sector ' + o.a.slice(1) + ' ' : ''}${today()}.pdf`, false);
}
// ---------- importar planilla (mismo formato que la exportación) ----------
async function tzImport() {
  const f = await window.api.pickExcel(); if (!f) return;
  let wb; try { wb = XLSX.read(new Uint8Array(f.data), { type: 'array' }); } catch (e) { toast('No se pudo leer el archivo', { err: true }); return; }
  const nrm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), T = new Map(tzTrk().map((t) => [tzNum(t.id).replace(/^0+/, ''), t]));
  const filas = [], sinTrk = new Set();
  wb.SheetNames.forEach((nm) => { const rows = XLSX.utils.sheet_to_json(wb.Sheets[nm], { header: 1, defval: '' }); const hi = rows.findIndex((r) => r.some((c) => /tracker/.test(nrm(c))) && r.some((c) => /serie/.test(nrm(c)))); if (hi < 0) return;
    const H = rows[hi].map(nrm), col = (re) => H.findIndex((c) => re.test(c)), cT = col(/tracker/), cP = col(/posic/), cS = col(/serie/), cW = col(/potencia|wp/), cE = col(/estado/), cO = col(/observ/);
    rows.slice(hi + 1).forEach((r) => { const sn = tzNorm(r[cS]); if (!sn) return; const tn = String(r[cT]).replace(/\D/g, '').replace(/^0+/, ''), t = T.get(tn); if (!t) { if (tn) sinTrk.add(tn); return; }
      filas.push({ t, p: Number(r[cP]) || 0, sn, wp: parseInt(String(cW >= 0 ? r[cW] : ''), 10) || 0, e: cE >= 0 ? String(r[cE]).trim() : '', o: cO >= 0 ? String(r[cO]).trim() : '' }); }); });
  if (!filas.length) { toast('No se encontraron filas con Tracker y N.º de serie', { err: true }); return; }
  const malos = filas.filter((x) => !(x.p >= 1 && x.p <= tzNP(x.t))), ok = filas.filter((x) => !malos.includes(x)), ntrk = new Set(ok.map((x) => x.t.id)).size;
  const vistos = new Map(), dupA = ok.filter((x) => { const k = x.sn; if (vistos.has(k)) return true; vistos.set(k, 1); return false; });
  const r = await modal({ title: 'Importar trazabilidad', sub: f.name || 'Planilla', body: `<p><b>${ok.length}</b> series para <b>${ntrk}</b> trackers.${malos.length ? ` ${malos.length} filas con posición fuera de rango no se importan.` : ''}${sinTrk.size ? ` Trackers que no existen en el plano: ${[...sinTrk].slice(0, 12).join(', ')}.` : ''}${dupA.length ? ` <b style="color:var(--bad)">${dupA.length} series repetidas dentro del archivo</b> (se importa la primera).` : ''}</p><p class="muted">Las posiciones del archivo reemplazan a las cargadas. Las demás quedan como están.</p>`,
    buttons: [['Cancelar', 'btn', () => null], ['Importar', 'btn pri', () => true]] });
  if (!r) return;
  const Tz = tzS(), ix = tzIdx(); let n = 0, choc = 0;
  ok.filter((x) => !dupA.includes(x)).forEach((x) => { const otro = (ix.get(x.sn) || []).find((y) => !(y.id === x.t.id && y.pos === x.p)); if (otro) { choc++; return; }
    const rr = Object.assign({ s: [] }, Tz.t[x.t.id] || {}); rr.s = (rr.s || []).slice(); while (rr.s.length < tzNP(x.t)) rr.s.push(null); rr.s[x.p - 1] = x.sn; if (!rr.wp) rr.wp = x.wp || Tz.cfg.wp;
    if (x.wp && x.wp !== rr.wp) rr.wx = Object.assign({}, rr.wx, { [x.p]: x.wp }); const e = TZ_EST.find((k) => nrm(k) === nrm(x.e)); if (e && e !== 'OK') rr.e = Object.assign({}, rr.e, { [x.p]: e }); if (x.o) rr.o = Object.assign({}, rr.o, { [x.p]: x.o });
    rr.f = rr.f || today(); rr.u = rr.u || 'importado'; Tz.t[x.t.id] = rr; n++; });
  commit(`Trazabilidad de paneles: ${n} series importadas${choc ? ` · ${choc} ya estaban en otro tracker (no se importaron)` : ''}`);
}
// ---------- parte de la app de campo ----------
function tzParteHTML(p, pe) {
  const t = tzTrk().find((x) => x.id === p.trk), r = tzRec(p.trk), ix = tzIdx();
  if (!t) return '<div class="muted"><b style="color:var(--bad)">tracker inexistente</b></div>';
  const it = p.items || [], pisa = it.filter((x) => r && r.s && r.s[x.p - 1] && r.s[x.p - 1] !== x.sn), dup = it.filter((x) => (ix.get(tzNorm(x.sn)) || []).some((y) => !(y.id === p.trk && y.pos === x.p)));
  return `<div class="muted">Sector ${t.s} · ${t.t} · hoy tiene ${tzCnt(r)}/${tzNP(t)} series · este parte trae <b>${it.length}</b> (posiciones ${it.map((x) => x.p).sort((a, b) => a - b).join(', ')})</div>
    ${pisa.length ? `<div class="pt-row" style="color:#8a5a00">Reemplaza la serie cargada en ${pisa.length} posición${pisa.length > 1 ? 'es' : ''}: ${pisa.map((x) => x.p).join(', ')}</div>` : ''}
    ${dup.length ? `<div class="pt-row" style="color:var(--bad)"><b>${dup.length} serie${dup.length > 1 ? 's' : ''} ya cargada${dup.length > 1 ? 's' : ''} en otro lugar</b>: ${dup.slice(0, 6).map((x) => `${esc(x.sn)} (${(ix.get(tzNorm(x.sn)) || []).map((y) => 'TR ' + tzNum(y.id) + '/' + y.pos).join(', ')})`).join(' · ')}. Se omiten al aprobar.</div>` : ''}`;
}
function tzAplicarParte(p) {
  const t = tzTrk().find((x) => x.id === p.trk); if (!t) return 'el tracker no existe';
  const ix = tzIdx(), Tz = tzS(), r = Object.assign({ s: [] }, Tz.t[t.id] || {}); r.s = (r.s || []).slice(); while (r.s.length < tzNP(t)) r.s.push(null);
  let n = 0;
  (p.items || []).forEach((x) => { const sn = tzNorm(x.sn); if (!sn || !(x.p >= 1 && x.p <= tzNP(t))) return; if ((ix.get(sn) || []).some((y) => !(y.id === t.id && y.pos === x.p))) return;
    r.s[x.p - 1] = sn; if (!r.wp) r.wp = x.w || Tz.cfg.wp; if (x.w && x.w !== r.wp) r.wx = Object.assign({}, r.wx, { [x.p]: x.w }); else if (r.wx && r.wx[x.p]) { r.wx = Object.assign({}, r.wx); delete r.wx[x.p]; }
    if (x.e && x.e !== 'OK') r.e = Object.assign({}, r.e, { [x.p]: x.e }); else if (r.e && r.e[x.p]) { r.e = Object.assign({}, r.e); delete r.e[x.p]; }
    if (x.o) r.o = Object.assign({}, r.o, { [x.p]: x.o }); n++; });
  if (!n) return 'ninguna serie válida (todas ya estaban cargadas en otro lugar)';
  r.f = p.fecha || today(); r.u = p.autor || r.u; Tz.t[t.id] = r; return null;
}
