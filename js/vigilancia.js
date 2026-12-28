/* PSFV-OBE II · Vigilancia – Rotación de serenos.
   Puestos por día: Sector 1 día (06–18 h), Sector 1 noche (18–06 h), Sectores 2–6 noche A y B (18–06 h); el que sobra los días sin franco
   queda de refuerzo nocturno en los Sectores 2–6. 5 serenos (lugares 1 a 5), turnos de 12 h, nadie entra de día después de una noche,
   1 franco por semana (lun–dom) rotativo y un domingo libre cada 5 semanas: ciclo de 35 días tomado de la planilla «Rotación de serenos».
   Datos: S.vig = { inicio, serenos: [{ id, nombre, lugar, alta, baja, aus: [{ id, tipo, desde, hasta, obs }] }], cambios: { 'YYYY-MM-DD': { d, n, a, b, r, f } } }
   Sync: 'vg' (inicio), 'vs:<id>' (sereno), 'vc:<fecha>' (cambios a mano del día). */
const VG_PUESTOS = [['d', 'Sector 1 · Día', '06–18 h'], ['e', 'Sectores 2–6 · Día', '06–18 h'], ['y', 'Refuerzo día (S 2–6)', '06–18 h'], ['n', 'Sector 1 · Noche', '18–06 h'], ['a', 'Sectores 2–6 · Noche A', '18–06 h'], ['b', 'Sectores 2–6 · Noche B', '18–06 h'], ['r', 'Refuerzo noche (S 2–6)', '18–06 h'], ['f', 'Franco', '']];
const VG_NOCHE = ['n', 'a', 'b', 'r'], VG_TRAB = ['d', 'e', 'y', 'n', 'a', 'b', 'r'], VG_OBL = ['d', 'n', 'a', 'b'];
// ciclo de 5 semanas que arranca un lunes (lugar 1..5; 0 = nadie) para Sector 1 día, Sector 1 noche y franco.
// Francos de lunes, miércoles, viernes, sábado y domingo: cada sereno tiene 1 franco por semana y un domingo libre cada 5 semanas;
// martes y jueves no hay franco y el que sobra va de refuerzo. El de día siempre viene de su franco o de otro día (nunca de una noche)
// y el que sale de franco viene de una noche; nadie encadena dos francos seguidos. Día y noche del Sector 1 quedan parejos: 7 turnos de cada uno por sereno en el ciclo.
// (14 y 15/12/2026 quedaron fijos como se cumplieron; el ciclo rige desde el 16/12.)
const VG_DIA = [1, 5, 5, 4, 4, 1, 2, 3, 3, 3, 2, 2, 2, 4, 1, 5, 5, 3, 3, 1, 2, 4, 4, 4, 1, 1, 2, 2, 5, 3, 3, 5, 5, 4, 1];
const VG_S1N = [2, 1, 3, 5, 2, 4, 5, 1, 4, 5, 3, 1, 3, 2, 4, 3, 2, 5, 4, 3, 1, 2, 5, 3, 4, 5, 1, 4, 2, 1, 2, 4, 1, 3, 5];
const VG_FR = [5, 0, 4, 0, 1, 2, 3, 5, 0, 2, 0, 3, 4, 1, 5, 0, 3, 0, 1, 2, 4, 3, 0, 1, 0, 2, 4, 5, 3, 0, 5, 0, 4, 1, 2];
const VG_DS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const VGUI = { modo: 'sem', ref: null };
const vgS = () => { const V = (S.vig = S.vig || {}); V.serenos = V.serenos || []; V.cambios = V.cambios || {}; return V; };
const vgAdd = (f, n) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const vgDow = (f) => (new Date(f + 'T12:00:00').getDay() + 6) % 7;
const vgLunes = (f) => vgAdd(f, -vgDow(f));
const vgDias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const vgSer = (id) => vgS().serenos.find((x) => x.id === id) || null;
const vgNom = (id) => (id ? (vgSer(id) || {}).nombre || '¿?' : '');
const vgActivo = (s, f) => s && (!s.alta || s.alta <= f) && (!s.baja || f <= s.baja);
const vgEnLugar = (l, f) => vgS().serenos.find((s) => s.lugar === l && vgActivo(s, f)) || null;
// ausencias (enfermo, parte médico, licencia): ese sereno no toma turnos en esas fechas y su puesto lo cubre el refuerzo o queda «sin cubrir»
const VG_AUS = ['Enfermo', 'Parte médico', 'Licencia', 'Otro'];
// hasta vacío = sin fecha de alta médica (sigue ausente hasta que se cargue la fecha)
const vgAus = (s, f) => (s && (s.aus || []).find((a) => a.desde <= f && (!a.hasta || f <= a.hasta))) || null;
const vgAusDia = (f) => vgS().serenos.filter((s) => vgActivo(s, f)).map((s) => ({ s, a: vgAus(s, f) })).filter((x) => x.a);
// asignación automática de un día (sin cambios a mano); el refuerzo se reparte parejo entre los que sobran
let VGC = { k: '', m: new Map(), rc: {} };
function vgAuto(f) {
  const V = vgS(); if (!V.inicio || f < V.inicio) return null;
  const key = V.inicio + '|' + (V.fase || 0) + '|' + JSON.stringify(V.v6 || '') + '|' + V.serenos.map((s) => [s.id, s.lugar, s.alta, s.baja, (s.aus || []).map((a) => a.desde + '>' + a.hasta).join('/'), s.fijo ? s.fijo.p + s.fijo.desde + (s.fijo.fr || []).join('') : ''].join(',')).join(';') + '|' + JSON.stringify(V.cambios || {}); // los cambios a mano también: el resto de los días se reacomoda en el momento
  if (VGC.k !== key) VGC = { k: key, m: new Map(), rc: {}, c6: {}, ult: vgAdd(V.inicio, -1) };
  if (VGC.m.has(f)) return VGC.m.get(f);
  for (let d = vgAdd(VGC.ult, 1); d <= f; d = vgAdd(d, 1)) {
    if (V.v6 && d >= V.v6.desde) { const o6 = vgAuto6(d, V); VGC.m.set(d, o6); VGC.ult = d; continue; }
    const k = vgDias(V.inicio, d) + (V.fase || 0), c = k % 35, lug = { d: VG_DIA[c], n: VG_S1N[c], f: VG_FR[c] }, resto = [1, 2, 3, 4, 5].filter((x) => x !== lug.d && x !== lug.n && x !== lug.f);
    const id = (l) => { const s = l ? vgEnLugar(l, d) : null; return s && !vgAus(s, d) ? s.id : ''; };
    const o = { d: id(lug.d), n: id(lug.n), f: id(lug.f), a: '', b: '', r: '' };
    let R = resto.slice();
    if (R.length === 3) { // el refuerzo: el que menos refuerzos lleva (a igualdad, rota con el día)
      const cnt = (l) => VGC.rc[l] || 0; const rl = R.slice().sort((x, y) => cnt(x) - cnt(y) || ((x + k) % 5) - ((y + k) % 5))[0]; VGC.rc[rl] = cnt(rl) + 1; o.r = id(rl); R = R.filter((x) => x !== rl);
    }
    o.a = id(R[0]); o.b = id(R[1]);
    // un lugar sin sereno (vacante): el refuerzo cubre la noche que quedó vacía
    if (o.r) for (const p of ['a', 'b', 'n']) if (!o[p]) { o[p] = o.r; o.r = ''; break; }
    // regla firme: nadie entra de día después de haber hecho una noche (cuenta también los cambios a mano del día anterior).
    // Si el ciclo lo pide, el día lo toma quien ayer no hizo noche: primero el que ayer estuvo de día, si no el de franco
    // (y el que viene de la noche se queda con el franco) o el de otro puesto (y el que viene de la noche toma esa noche).
    const pd = vgAdd(d, -1), pv = VGC.m.get(pd), pe = pv ? (V.cambios[pd] ? Object.assign({}, pv, V.cambios[pd]) : pv) : null;
    if (pe && o.d && VG_NOCHE.some((p) => pe[p] === o.d)) {
      const libre = (x) => x && !VG_NOCHE.some((p) => pe[p] === x), P = ['f', 'n', 'a', 'b', 'r'].filter((p) => libre(o[p]));
      const q = P.find((p) => o[p] === pe.d) || (P.includes('f') ? 'f' : P[0]);
      if (q) { const x = o[q]; o[q] = o.d; o.d = x; }
    }
    // puesto fijo fuera del ciclo: Sectores 2–6 de día (06–18 h), del sereno que lo tiene asignado (s.fijo = { p: 'e', desde, fr: [días de franco, 0 = lunes] })
    o.e = ''; const fx = V.serenos.find((s) => s.fijo && s.fijo.p === 'e' && s.fijo.desde <= d && vgActivo(s, d) && !vgAus(s, d));
    o.g = ''; if (fx) { if ((fx.fijo.fr || []).includes(vgDow(d)) || (fx.fijo.hasta && d > fx.fijo.hasta)) o.g = fx.id; else o.e = fx.id; } // g: franco del puesto fijo (además del franco del ciclo)
    // el de franco que está ausente no figura de franco (está de parte médico)
    VGC.m.set(d, o); VGC.ult = d;
  }
  return VGC.m.get(f) || null;
}
const vgDia = (f) => { const a = vgAuto(f); if (!a) return null; const c = vgS().cambios[f]; return c ? Object.assign({}, a, c) : a; };
// el refuerzo de día solo se muestra en los períodos que lo tienen
const vgPuestosDe = (dias) => VG_PUESTOS.filter((p) => p[0] !== 'y' || dias.some((f) => (vgDia(f) || {}).y));
const vgPuestoDe = (o, id) => (o ? VG_PUESTOS.map((p) => p[0]).find((p) => o[p] === id) : null);
// controles de un día: puestos sin cubrir, repetidos, franco trabajando, noche → día, sereno de baja; y francos de la semana
function vgControl(f, D) {
  D = D || vgDia; const o = D(f); if (!o) return [];
  const E = [], vistos = {};
  VG_OBL.forEach((p) => { if (!o[p]) E.push(`${VG_PUESTOS.find((x) => x[0] === p)[1]} sin cubrir`); });
  VG_TRAB.concat('f', 'g').forEach((p) => { if (o[p]) { if (vistos[o[p]]) E.push(`${vgNom(o[p])} figura en dos puestos`); vistos[o[p]] = 1; } });
  VG_TRAB.forEach((p) => { if (o[p]) { const s = vgSer(o[p]), au = vgAus(s, f); if (!vgActivo(s, f)) E.push(`${vgNom(o[p])} no está de alta ese día`); else if (au) E.push(`${vgNom(o[p])} está ausente (${au.tipo.toLowerCase()})`); } });
  const ay = D(vgAdd(f, -1)); if (ay) ['d', 'e', 'y'].forEach((q) => { if (o[q] && VG_NOCHE.some((p) => ay[p] === o[q])) E.push(`${vgNom(o[q])} entra de día después de hacer la noche`); });
  return E;
}
function vgSemana(lun, D) {
  D = D || vgDia; const E = [], fr = {}, tr = {}, f1 = {};
  for (let i = 0; i < 7; i++) { const o = D(vgAdd(lun, i)); if (!o) return E; if (o.f) { fr[o.f] = (fr[o.f] || 0) + 1; f1[o.f] = (f1[o.f] || 0) + 1; } if (o.g) fr[o.g] = (fr[o.g] || 0) + 1; VG_TRAB.forEach((p) => { if (o[p]) tr[o[p]] = (tr[o[p]] || 0) + 1; }); }
  vgS().serenos.filter((s) => vgActivo(s, lun) && vgActivo(s, vgAdd(lun, 6)) && ![0, 1, 2, 3, 4, 5, 6].some((i) => vgAus(s, vgAdd(lun, i)))).forEach((s) => { if (!fr[s.id] && (tr[s.id] || 0) >= 7) E.push(`${s.nombre} no tiene franco esta semana`); else if ((f1[s.id] || 0) > 1 || (fr[s.id] || 0) > 2) E.push(`${s.nombre} tiene ${fr[s.id]} francos esta semana`); });
  return E;
}
function vgResumen(a, b) {
  const R = new Map(vgS().serenos.map((s) => [s.id, { s, t: 0, d: 0, n: 0, r: 0, f: 0, dom: 0, au: 0 }]));
  for (let f = a; f <= b; f = vgAdd(f, 1)) { const o = vgDia(f); if (!o) continue; vgAusDia(f).forEach(({ s }) => { const x = R.get(s.id); if (x) x.au++; });
    Object.entries(o).forEach(([p, id]) => { const x = R.get(id); if (!x) return; if (p === 'f' || p === 'g') { x.f++; if (vgDow(f) === 6) x.dom++; } else { x.t++; if (p === 'd' || p === 'e' || p === 'y') x.d++; else if (p === 'r') x.r++; else x.n++; } }); }
  return [...R.values()].filter((x) => x.t || x.f || x.au || vgActivo(x.s, a) || vgActivo(x.s, b)).sort((x, y) => x.s.lugar - y.s.lugar || x.s.nombre.localeCompare(y.s.nombre));
}
function vgRango() {
  const V = vgS(), ref = VGUI.ref || (V.inicio && V.inicio > today() ? V.inicio : today());
  if (VGUI.modo === 'sem') { const l = vgLunes(ref); return [l, vgAdd(l, 6), `Semana del ${fechaCorta(l)} al ${fechaCorta(vgAdd(l, 6))}`]; }
  const m = ref.slice(0, 7), fin = vgAdd(vgAdd(m + '-01', 32).slice(0, 7) + '-01', -1);
  return [m + '-01', fin, new Date(m + '-15T12:00:00').toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }).replace(/^./, (c) => c.toUpperCase())];
}
function vVigilancia(el) {
  const ro = window.READONLY, V = vgS();
  actions([['Imagen de la semana (celular)', 'btn', vgImagen], ['PDF de la semana', 'btn', () => vgPdf('sem')], ['PDF del mes', 'btn', () => vgPdf('mes')], ...(ro ? [] : [['Enfermo / parte médico', 'btn', () => vgAusencias()], ['Serenos', 'btn', vgSerenos], ['Fecha de inicio', 'btn', vgInicio], ['Arrancar desde un día', 'btn', vgArranque]])]);
  if (!V.inicio || !V.serenos.length) {
    el.innerHTML = `<div class="card empty"><b>Rotación de serenos sin configurar</b>${ro ? 'Todavía no se cargó la rotación.' : `Elegí la fecha de inicio (un lunes) y cargá los serenos; el calendario se arma solo.<div style="margin-top:12px"><button class="btn pri" id="vgCfg">Configurar rotación</button></div>`}</div>`;
    const b = $('#vgCfg', el); if (b) b.onclick = vgConfigurar; return;
  }
  const [a, b, tit] = vgRango(), dias = []; for (let f = a; f <= b; f = vgAdd(f, 1)) dias.push(f);
  const sem = [...new Set(dias.map(vgLunes))], semE = new Map(sem.map((l) => [l, vgSemana(l)])), hoy = today(), PU = vgPuestosDe(dias);
  const celda = (f, o, p) => { const id = o ? o[p] : '', mod = (V.cambios[f] || {})[p] !== undefined, vac = VG_OBL.includes(p) && o && !id;
    return `<td class="vgc ${p} ${mod ? 'vgmod' : ''} ${vac ? 'vac' : ''}" data-f="${f}" data-p="${p}" title="${mod ? 'Cambiado a mano' : ''}">${id ? esc(vgNom(id)) : vac ? 'Sin cubrir' : p === 'f' && o && o.g ? '' : '<span class="muted">—</span>'}${p === 'f' && o && o.g ? `${id ? '<br>' : ''}${esc(vgNom(o.g))}` : ''}</td>`; };
  let filas = '';
  dias.forEach((f, i) => { const o = vgDia(f), E = vgControl(f), lw = vgLunes(f), sw = i === dias.length - 1 || vgDow(f) === 6 ? semE.get(lw) : null;
    if (vgDow(f) === 0 && i > 0) filas += '<tr class="vgsep"><td colspan="10"></td></tr>';
    filas += `<tr class="${f === hoy ? 'vghoy' : ''} ${vgDow(f) === 6 ? 'vgdom' : ''}"><td><b>${fechaCorta(f).slice(0, 5)}</b></td><td>${VG_DS[vgDow(f)]}</td>${o ? PU.map((p) => celda(f, o, p[0])).join('') : `<td colspan="${PU.length}" class="muted">Antes del inicio de la rotación</td>`}
      <td class="vgok">${o ? vgAusDia(f).map(({ s, a }) => `<div class="vgaus" title="${esc(a.obs || '')}">🩺 ${esc(s.nombre)} · ${esc(a.tipo.toLowerCase())}</div>`).join('') : ''}${!o ? '' : E.length ? `<span class="vgbad" title="${esc(E.join(' · '))}">⚠ ${esc(E[0])}${E.length > 1 ? ` (+${E.length - 1})` : ''}</span>` : '<span class="vggood">OK</span>'}${sw && sw.length ? `<div class="vgbad">⚠ ${esc(sw.join(' · '))}</div>` : ''}</td></tr>`; });
  const Rz = vgResumen(a, b), RzT = vgResumen(V.inicio, b), nMod = dias.filter((f) => V.cambios[f]).length;
  el.innerHTML = `<div class="vg">
    <div class="card vgtop"><div class="seg" id="vgM"><button data-v="sem">Semana</button><button data-v="mes">Mes</button></div>
      <div class="vgnav"><button class="btn sm" id="vgP">◀</button><b>${esc(tit)}</b><button class="btn sm" id="vgN">▶</button><button class="btn sm ghost" id="vgH">Hoy</button></div>
      <span class="muted">Inicio de la rotación: ${fechaCorta(V.inicio)} · ciclo de 5 semanas${nMod ? ` · ${nMod} día${nMod > 1 ? 's' : ''} con cambios a mano` : ''}</span></div>
    <div class="card" style="padding:0;overflow:auto"><table class="tbl vgt"><thead><tr><th>Fecha</th><th>Día</th>${PU.map((p) => `<th>${p[1]}${p[2] ? `<small>${p[2]}</small>` : ''}</th>`).join('')}<th>Control</th></tr></thead><tbody>${filas}</tbody></table></div>
    ${ro ? '' : '<p class="hint" style="display:block">Tocá un casillero para cambiar el turno a mano (enfermedad, reemplazo). Si elegís a alguien que ya tiene otro puesto ese día, se intercambian. Los cambiados a mano quedan en amarillo.</p>'}
    <div class="grid g2"><div class="card"><h3>Resumen por sereno · ${esc(tit)}</h3>${vgTablaRes(Rz)}</div><div class="card"><h3>Desde el inicio (${fechaCorta(V.inicio)}) hasta el ${fechaCorta(b)}</h3>${vgTablaRes(RzT)}</div></div></div>`;
  segBind('#vgM', VGUI.modo, (v) => { VGUI.modo = v; render(false); });
  const mov = (n) => { const [x] = vgRango(); VGUI.ref = VGUI.modo === 'sem' ? vgAdd(x, 7 * n) : vgAdd(x, n > 0 ? 32 : -1).slice(0, 7) + '-01'; render(false); };
  $('#vgP', el).onclick = () => mov(-1); $('#vgN', el).onclick = () => mov(1); $('#vgH', el).onclick = () => { VGUI.ref = null; render(false); };
  if (!ro) $$('td.vgc', el).forEach((td) => { td.onclick = () => vgCambiar(td.dataset.f, td.dataset.p); });
}
const vgTablaRes = (Rz) => `<table class="tbl"><thead><tr><th>Sereno</th><th class="n">Turnos</th><th class="n">Día</th><th class="n">Noche</th><th class="n">Refuerzo</th><th class="n">Francos</th><th class="n">Domingos libres</th><th class="n">Ausente</th></tr></thead><tbody>
  ${Rz.map((x) => `<tr><td><b>${esc(x.s.nombre)}</b>${x.s.baja ? ` <small class="muted">baja ${fechaCorta(x.s.baja)}</small>` : ''}</td><td class="n"><b>${x.t}</b></td><td class="n">${x.d}</td><td class="n">${x.n}</td><td class="n">${x.r}</td><td class="n">${x.f}</td><td class="n">${x.dom}</td><td class="n">${x.au ? `<span class="vgaus">${x.au} d</span>` : '0'}</td></tr>`).join('')}</tbody></table>`;
// cambio a mano de un puesto: intercambia si el elegido ya tenía otro puesto ese día y avisa si rompe alguna regla
async function vgCambiar(f, p) {
  const V = vgS(), o = vgDia(f), act = V.serenos.filter((s) => vgActivo(s, f)).sort((x, y) => x.lugar - y.lugar), auto = vgAuto(f), cam = V.cambios[f] || {}, nomP = VG_PUESTOS.find((x) => x[0] === p)[1];
  const r = await modal({ title: `${VG_DS[vgDow(f)]} ${fechaCorta(f)} · ${nomP}`, sub: `Ahora: ${o[p] ? vgNom(o[p]) : 'nadie'}${cam[p] !== undefined ? ` · automático: ${auto[p] ? vgNom(auto[p]) : 'nadie'}` : ''}`,
    body: `<div class="vgopc">${act.map((s) => { const q = vgPuestoDe(o, s.id); return `<label class="ccchk"><input type="radio" name="vs" value="${s.id}" ${o[p] === s.id ? 'checked' : ''}> <b>${esc(s.nombre)}</b> <small class="muted">${q ? (q === p ? 'en este puesto' : VG_PUESTOS.find((x) => x[0] === q)[1]) : vgAus(s, f) ? `<span class="vgaus">ausente · ${esc(vgAus(s, f).tipo.toLowerCase())}</span>` : 'libre'}</small></label>`; }).join('')}
      <label class="ccchk"><input type="radio" name="vs" value="" ${!o[p] ? 'checked' : ''}> <i>Nadie / sin cubrir</i></label></div><div id="vgW" class="vgw"></div>`,
    buttons: [['Cancelar', 'btn', () => null], ...(o[p] ? [[`${vgNom(o[p]).split(' ')[0]} enfermo / parte médico`, 'btn', () => 'aus']] : []), ...(Object.keys(cam).length ? [['Volver al automático (todo el día)', 'btn', () => 'auto']] : []), ['Guardar', 'btn pri', (b) => { const x = $('[name=vs]:checked', b); return x ? { id: x.value } : null; }]],
    onOpen: null });
  if (!r) return;
  if (r === 'aus') { vgAusencias(o[p], f); return; }
  if (r === 'auto') { delete V.cambios[f]; commit(`Vigilancia: ${fechaCorta(f)} vuelve a la rotación automática`); return; }
  const nuevo = Object.assign({}, o), viejo = o[p], q = r.id ? vgPuestoDe(o, r.id) : null;
  nuevo[p] = r.id; if (q && q !== p) nuevo[q] = viejo || '';
  const D = (d) => (d === f ? nuevo : vgDia(d)), E = vgControl(f, D).concat(vgControl(vgAdd(f, 1), D)).concat(vgSemana(vgLunes(f), D)), E0 = new Set(vgControl(f).concat(vgControl(vgAdd(f, 1))).concat(vgSemana(vgLunes(f))));
  const nuevos = E.filter((x) => !E0.has(x));
  // descanso: salir de una noche (06 h) y entrar de día (06 h) no se permite, ni siquiera a mano
  const desc = nuevos.filter((x) => /después de hacer la noche/.test(x));
  if (desc.length) { await modal({ title: 'No se puede: el sereno no descansa', sub: `${VG_DS[vgDow(f)]} ${fechaCorta(f)}`, body: `<ul class="vgul">${desc.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="muted">Quien sale de una noche a las 06 h no puede tomar el turno de día. Elegí a alguien que no haya hecho noche el día anterior.</p>`, buttons: [['Entendido', 'btn pri', () => true]] }); return; }
  if (nuevos.length) { const ok = await modal({ title: 'El cambio rompe una regla', sub: `${VG_DS[vgDow(f)]} ${fechaCorta(f)}`, body: `<ul class="vgul">${nuevos.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="muted">Podés guardarlo igual (queda marcado en Control) o cancelar y elegir a otro.</p>`, buttons: [['Cancelar', 'btn', () => null], ['Guardar igual', 'btn danger', () => true]] }); if (!ok) return; }
  const c = {}; VG_PUESTOS.forEach(([k]) => { if ((nuevo[k] || '') !== (auto[k] || '')) c[k] = nuevo[k] || ''; });
  if (Object.keys(c).length) V.cambios[f] = c; else delete V.cambios[f];
  commit(`Vigilancia: ${fechaCorta(f)} ${nomP} → ${r.id ? vgNom(r.id) : 'sin cubrir'}${q && q !== p && viejo ? ` (intercambio con ${vgNom(viejo)})` : ''}`);
}
// configuración inicial: fecha de inicio y los 5 serenos (toma los de Personal con categoría Sereno, si hay)
// desplegable de serenos: los cargados en Personal (categoría sereno) + vacío + «Otro…» para escribir un nombre
function vgOpts(sel, quitar = [], vacio = '— Vacío (a incorporar) —') {
  const P = (S.personal || []).filter((p) => p.cat === 'se' && !p.baja).map((p) => p.nombre).filter((n) => n && !quitar.includes(n));
  const L = [...new Set(P)]; if (sel && !L.includes(sel)) L.push(sel);
  return `<option value="">${vacio}</option>${L.map((n) => `<option ${n === sel ? 'selected' : ''}>${esc(n)}</option>`).join('')}<option value="__otro">Otro… (escribir el nombre)</option>`;
}
const vgSelHtml = (cls, sel, quitar, vacio) => `<span class="vgsel"><select class="${cls}">${vgOpts(sel, quitar, vacio)}</select><input class="vgotro hidden" placeholder="Nombre y apellido"></span>`;
const vgSelVal = (w) => { const s = $('select', w); return s.value === '__otro' ? $('.vgotro', w).value.trim() : s.value; };
document.addEventListener('change', (e) => { const s = e.target.closest && e.target.closest('.vgsel select'); if (!s) return; const i = $('.vgotro', s.parentNode); i.classList.toggle('hidden', s.value !== '__otro'); if (s.value === '__otro') i.focus(); });
async function vgConfigurar() {
  const P = (S.personal || []).filter((p) => p.cat === 'se' && !p.baja).map((p) => p.nombre);
  const sug = P.slice(0, 5); while (sug.length < 5) sug.push('');
  const lun = vgLunes(vgAdd(today(), 7 - vgDow(today()) === 7 ? 0 : 7 - vgDow(today())));
  const r = await modal({ title: 'Configurar rotación de serenos', sub: 'Ciclo de 5 semanas: 1 franco por semana y un domingo libre cada 5 semanas para cada uno',
    body: `<div class="form"><label class="full">Fecha de inicio (lunes)<input type="date" name="ini" value="${lun}"></label>${sug.map((n, i) => `<label class="full vgl" data-i="${i}">Lugar ${i + 1}${vgSelHtml('vgls', n)}</label>`).join('')}</div>
      <p class="hint">${P.length ? 'La lista sale de Personal de obra (categoría sereno).' : 'No hay serenos cargados en Personal de obra: elegí «Otro…» y escribí el nombre, o cargalos primero en Personal.'} Si un lugar todavía no tiene sereno, dejalo en «Vacío»: esos días el refuerzo cubre la noche y el control avisa lo que quede sin cubrir.</p>`,
    buttons: [['Cancelar', 'btn', () => null], ['Armar calendario', 'btn pri', (b) => {
      const n = $$('.vgl', b).map((w) => vgSelVal(w));
      const rep = n.filter((x, i) => x && n.indexOf(x) !== i);
      if (rep.length) { toast(`${rep[0]} está elegido en dos lugares`, { err: true }); return false; }
      if (n.some((x, i) => $('select', $$('.vgl', b)[i]).value === '__otro' && !x)) { toast('Escribí el nombre del sereno en «Otro…»', { err: true }); return false; }
      return { ini: $('[name=ini]', b).value, n };
    }]] });
  if (!r || !r.ini) return;
  const V = vgS(); V.inicio = vgLunes(r.ini); V.fase = 0; V.serenos = r.n.map((n, i) => (n ? { id: uid('vs'), nombre: n, lugar: i + 1, alta: V.inicio, baja: '' } : null)).filter(Boolean); V.cambios = {};
  commit(`Vigilancia: rotación de serenos desde el ${fechaCorta(V.inicio)} con ${V.serenos.length} serenos`);
}
async function vgInicio() {
  const V = vgS();
  const r = await modal({ title: 'Fecha de inicio de la rotación', sub: 'Se toma el lunes de esa semana; el calendario se vuelve a armar desde ahí', body: `<div class="form"><label>Fecha de inicio<input type="date" name="ini" value="${V.inicio || ''}"></label></div>${Object.keys(V.cambios).length ? '<p class="hint">Los cambios a mano ya cargados se mantienen en sus fechas.</p>' : ''}`,
    buttons: [['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (b) => $('[name=ini]', b).value]] });
  if (!r) return; V.inicio = vgLunes(r); V.fase = 0; VGUI.ref = null; commit(`Vigilancia: inicio de la rotación el ${fechaCorta(V.inicio)}`);
}
// serenos: alta, baja y cambio de nombre (5 lugares en la rotación)
async function vgSerenos() {
  const V = vgS(), hoy = today(), L = V.serenos.slice().sort((a, b) => a.lugar - b.lugar || (a.alta || '').localeCompare(b.alta || ''));
  const libres = [1, 2, 3, 4, 5].filter((l) => !V.serenos.some((s) => s.lugar === l && (!s.baja || s.baja >= hoy)));
  const r = await modal({ title: 'Serenos', sub: '5 lugares en la rotación · el que entra en un lugar toma los turnos de ese lugar', wide: true,
    body: `<table class="tbl"><thead><tr><th>Lugar</th><th>Nombre</th><th>Alta</th><th>Baja</th><th title="Solo para el puesto fijo de día en los Sectores 2 a 6">Franco semanal</th><th></th></tr></thead><tbody>${L.map((s) => `<tr data-s="${s.id}"><td><select class="vglu">${[0, 1, 2, 3, 4, 5].map((l) => `<option value="${l}" ${l === s.lugar ? 'selected' : ''}>${l || '—'}</option>`).join('')}</select></td><td><input class="vgnm" value="${esc(s.nombre)}"></td><td><input type="date" class="vgal" value="${s.alta || ''}"></td><td><input type="date" class="vgba" value="${s.baja || ''}"></td><td>${s.fijo ? `<select class="vgfx">${VG_DS.map((d, i) => `<option value="${i}" ${(s.fijo.fr || []).includes(i) ? 'selected' : ''}>${d}</option>`).join('')}</select>` : '<span class="muted">rota</span>'}</td><td><button type="button" class="btn sm ghost vgbx" title="Dar de baja hoy">Baja hoy</button></td></tr>`).join('')}</tbody></table>
      <h3 style="margin-top:12px">Alta de un sereno</h3><div class="form"><label id="vgNw">Nombre${vgSelHtml('vgns', '', V.serenos.filter((s) => !s.baja || s.baja >= hoy).map((s) => s.nombre), '— Elegir —')}</label><label>Lugar<select id="vgNl">${[1, 2, 3, 4, 5].map((l) => `<option ${libres.includes(l) ? '' : 'disabled'}>${l}</option>`).join('')}</select></label><label>Desde<input type="date" id="vgNd" value="${hoy}"></label></div>
      <p class="hint">${libres.length ? `Lugares libres: ${libres.join(', ')}.` : 'Los 5 lugares están ocupados: para dar de alta a alguien, primero cargá la baja del que se va.'} Un reemplazo entra en el lugar del que se fue y sigue su rotación.</p>`,
    buttons: [['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (b) => ({ ed: $$('tr[data-s]', b).map((tr) => ({ id: tr.dataset.s, nombre: $('.vgnm', tr).value.trim(), alta: $('.vgal', tr).value, baja: $('.vgba', tr).value, lugar: Number($('.vglu', tr).value), fr: $('.vgfx', tr) ? Number($('.vgfx', tr).value) : null })), nn: vgSelVal($('#vgNw', b)), nl: Number($('#vgNl', b).value), nd: $('#vgNd', b).value || hoy })]],
    onOpen: null });
  if (!r) return;
  const msg = [];
  r.ed.forEach((e) => { const s = vgSer(e.id); if (!s) return; if (e.nombre && e.nombre !== s.nombre) { msg.push(`${s.nombre} → ${e.nombre}`); s.nombre = e.nombre; } if (e.alta !== (s.alta || '')) s.alta = e.alta; if (e.lugar !== s.lugar) { msg.push(`${s.nombre} pasa al lugar ${e.lugar || '—'}`); s.lugar = e.lugar; } if (e.baja !== (s.baja || '')) { if (e.baja) msg.push(`baja de ${s.nombre} el ${fechaCorta(e.baja)}`); s.baja = e.baja; }
    if (s.fijo && e.fr != null && !((s.fijo.fr || []).length === 1 && s.fijo.fr[0] === e.fr)) { s.fijo.fr = [e.fr]; msg.push(`franco de ${s.nombre}: ${VG_DS[e.fr].toLowerCase()}`); VGC.k = ''; } });
  if (r.nn && !r.nl) toast('No hay un lugar libre para el alta: primero cargá la baja del que se va', { err: true });
  else if (r.nn) { const ocup = V.serenos.find((s) => s.lugar === r.nl && vgActivo(s, r.nd)); if (ocup) { toast(`El lugar ${r.nl} está ocupado por ${ocup.nombre} el ${fechaCorta(r.nd)}: cargale la baja primero`, { err: true }); } else { V.serenos.push({ id: uid('vs'), nombre: r.nn, lugar: r.nl, alta: r.nd, baja: '' }); msg.push(`alta de ${r.nn} en el lugar ${r.nl} desde el ${fechaCorta(r.nd)}`); } }
  commit(msg.length ? `Vigilancia: ${msg.join(' · ')}` : 'Vigilancia: serenos actualizados');
}
// botón «Baja hoy» dentro del modal de serenos
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('.vgbx'); if (!b) return; const tr = b.closest('tr'); $('.vgba', tr).value = today(); });
// enfermo / parte médico / licencia: alta de la ausencia y lista para borrar
async function vgAusencias(sid, f0) {
  const V = vgS(), hoy = today(), L = [];
  V.serenos.forEach((s) => (s.aus || []).forEach((a) => L.push({ s, a })));
  L.sort((x, y) => y.a.desde.localeCompare(x.a.desde));
  // todos los que no están dados de baja (aunque su alta sea a futuro, p. ej. si la rotación todavía no arrancó)
  const act = V.serenos.filter((s) => !s.baja || s.baja >= (f0 || hoy) || s.id === sid).sort((x, y) => x.lugar - y.lugar);
  if (!act.length) { toast(V.serenos.length ? 'Todos los serenos están dados de baja' : 'Primero configurá la rotación y cargá los serenos', { err: true }); return; }
  const r = await modal({ title: 'Enfermo / parte médico', sub: 'Mientras dure, el sereno no toma turnos: el refuerzo cubre su noche si puede y lo que falte queda «Sin cubrir» para asignarlo a mano', wide: true,
    body: `<div class="form"><label>Sereno<select id="vaS">${act.map((s) => `<option value="${s.id}" ${s.id === sid ? 'selected' : ''}>${esc(s.nombre)}</option>`).join('')}</select></label>
      <label>Motivo<select id="vaT">${VG_AUS.map((t) => `<option ${t === 'Parte médico' ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Desde<input type="date" id="vaD" value="${f0 || hoy}"></label><label>Hasta (inclusive)<input type="date" id="vaH" value=""><small class="muted">Vacío = sin fecha de alta todavía</small></label>
      <label class="full">Observaciones<input id="vaO" placeholder="Ej.: certificado por 3 días, reposo"></label></div>
      ${L.length ? `<h3 style="margin-top:14px">Cargadas</h3><table class="tbl"><thead><tr><th>Sereno</th><th>Motivo</th><th>Desde</th><th>Hasta</th><th class="n">Días</th><th>Obs.</th><th>Alta médica · borrar</th></tr></thead><tbody>${L.map(({ s, a }) => `<tr><td><b>${esc(s.nombre)}</b></td><td>${esc(a.tipo)}</td><td>${fechaCorta(a.desde)}</td><td>${a.hasta ? fechaCorta(a.hasta) : '<i>sin fecha de alta</i>'}</td><td class="n">${a.hasta ? vgDias(a.desde, a.hasta) + 1 : `${Math.max(0, vgDias(a.desde, hoy) + 1)} a hoy`}</td><td>${esc(a.obs || '')}</td><td>${a.hasta ? '' : `<input type="date" class="vaF" data-s="${s.id}" data-a="${a.id}" title="Cargar la fecha de alta médica">`}<label class="ccchk"><input type="checkbox" class="vaX" data-s="${s.id}" data-a="${a.id}"> Borrar</label></td></tr>`).join('')}</tbody></table>` : ''}`,
    buttons: [['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (b) => {
      const x = { sid: $('#vaS', b).value, tipo: $('#vaT', b).value, desde: $('#vaD', b).value, hasta: $('#vaH', b).value, obs: $('#vaO', b).value.trim(), del: $$('.vaX:checked', b).map((c) => [c.dataset.s, c.dataset.a]), fin: $$('.vaF', b).filter((c) => c.value).map((c) => [c.dataset.s, c.dataset.a, c.value]) };
      if (x.desde && x.hasta && x.hasta < x.desde) { toast('La fecha «hasta» es anterior a «desde»', { err: true }); return false; }
      return x; }]] });
  if (!r) return;
  const msg = [];
  r.del.forEach(([si, ai]) => { const s = vgSer(si); if (!s) return; const a = (s.aus || []).find((z) => z.id === ai); s.aus = (s.aus || []).filter((z) => z.id !== ai); if (a) msg.push(`se borra ${a.tipo.toLowerCase()} de ${s.nombre} (${fechaCorta(a.desde)})`); });
  r.fin.forEach(([si, ai, h]) => { const s = vgSer(si), a = s && (s.aus || []).find((z) => z.id === ai); if (a) { a.hasta = h; msg.push(`${s.nombre}: alta médica el ${fechaCorta(h)}`); } });
  const s = vgSer(r.sid);
  // nueva ausencia (si se tocó la fecha o no hay nada para borrar)
  if (s && r.desde && ((!r.del.length && !r.fin.length) || r.obs || r.hasta || r.desde !== (f0 || hoy) || sid)) {
    s.aus = (s.aus || []).concat({ id: uid('va'), tipo: r.tipo, desde: r.desde, hasta: r.hasta, obs: r.obs }).sort((x, y) => x.desde.localeCompare(y.desde));
    msg.push(`${s.nombre}: ${r.tipo.toLowerCase()} desde el ${fechaCorta(r.desde)}${r.hasta ? ` hasta el ${fechaCorta(r.hasta)}` : ' (sin fecha de alta)'}`);
  }
  if (!msg.length) return;
  commit(`Vigilancia: ${msg.join(' · ')}`);
}
// PDF para la garita: semana (apaisado) o mes
function vgPdf(modo) {
  const V = vgS(); if (!V.inicio) { toast('Configurá primero la rotación', { err: true }); return; }
  const m0 = VGUI.modo; VGUI.modo = modo; const [a, b, tit] = vgRango(); VGUI.modo = m0;
  const dias = []; for (let f = a < V.inicio ? V.inicio : a; f <= b; f = vgAdd(f, 1)) dias.push(f);
  const sem = modo === 'sem', PU = vgPuestosDe(dias), cw = sem ? (PU.length > 7 ? 8 : 9) : (PU.length > 7 ? 9.5 : 11);
  let h = prHead('Vigilancia · Rotación de serenos', `${tit} · PSFV Oberá II`);
  h += `<table class="tbl vgpt ${sem ? 'vgps' : 'vgpm'}"><colgroup><col style="width:7%"><col style="width:9%">${PU.map(() => `<col style="width:${cw}%">`).join('')}<col style="width:9%">${sem ? '<col style="width:12%">' : ''}</colgroup><thead><tr><th>Fecha</th><th>Día</th>${PU.map((p) => `<th>${p[1]}${p[2] ? `<br><small>${p[2]}</small>` : ''}</th>`).join('')}<th>Ausentes</th>${sem ? '<th>Control / firma</th>' : ''}</tr></thead><tbody>
    ${dias.map((f) => { const o = vgDia(f); return `<tr class="${vgDow(f) === 6 ? 'vgdom' : ''} ${vgDow(f) === 0 ? 'vglun' : ''}"><td><b>${fechaCorta(f).slice(0, 5)}</b></td><td>${VG_DS[vgDow(f)]}</td>${o ? PU.map((p) => `<td class="${p[0] === 'f' ? 'vgfr' : ''}">${[o[p[0]], p[0] === 'f' ? o.g : ''].filter(Boolean).map((x) => esc(vgNom(x))).join('<br>') || (VG_OBL.includes(p[0]) ? '<b>SIN CUBRIR</b>' : '—')}</td>`).join('') : '<td colspan="7">—</td>'}<td class="vgpa">${o ? vgAusDia(f).map(({ s, a }) => `${esc(s.nombre)}<br><small>${esc(a.tipo.toLowerCase())}</small>`).join('<br>') : ''}</td>${sem ? '<td></td>' : ''}</tr>`; }).join('')}</tbody></table>`;
  h += `<div class="vgpr"><div><h3>Resumen del período</h3>${vgTablaRes(vgResumen(a, b))}</div><div class="vgreg"><h3>Reglas</h3><ul><li>Turnos de 12 h: día 06–18 h, noche 18–06 h.</li><li>Nadie hace dos turnos seguidos: después de una noche no entra de día.</li><li>1 franco por semana (lunes a domingo), rotativo; un domingo libre cada 5 semanas.</li><li>Martes y jueves no hay franco: el que sobra queda de refuerzo nocturno en los Sectores 2–6.</li><li>Enfermo / parte médico: avisar antes del turno y presentar el certificado; su puesto se cubre con el refuerzo o un reemplazo.</li><li>Cambios de turno: avisar a la jefatura de obra antes del turno.</li></ul></div></div>`;
  printHTML(`<div class="stkdoc vgdoc">${h}</div>`, `Rotación de serenos ${sem ? 'semana ' + a : a.slice(0, 7)}.pdf`, true);
}

// corrección pedida: Roberto se había dado de baja sin querer; es un sereno que va a entrar (apellido a confirmar)
function vgFixRoberto() {
  if (window.VISOR) return; S.migr = S.migr || {}; if (S.migr.vgrob1) return;
  const V = S.vig; const s = V && (V.serenos || []).find((x) => x.id === 'vsy08ig3h' || (/^roberto$/i.test((x.nombre || '').trim()) && x.baja));
  S.migr.vgrob1 = true;
  if (!s) { commit(null); return; }
  s.baja = ''; s.nombre = 'Roberto (apellido a confirmar)';
  const ro = window.READONLY; window.READONLY = false; try { commit('Vigilancia: se anula la baja de Roberto (sereno que va a entrar, apellido a confirmar)'); } finally { window.READONLY = ro; }
}

// David Vallejos: de parte médico sin fecha de alta, fuera de la rotación (Roberto ocupa el lugar 5)
function vgFixDavid() {
  if (window.VISOR) return; S.migr = S.migr || {}; if (S.migr.vgdav1) return;
  const V = S.vig; S.migr.vgdav1 = true;
  const d = V && (V.serenos || []).find((x) => x.id === 'vsihpfm3k' || /vallejos/i.test(x.nombre || ''));
  if (!d || (d.aus || []).some((a) => !a.hasta)) { commit(null); return; }
  d.aus = (d.aus || []).concat({ id: uid('va'), tipo: 'Parte médico', desde: '2026-12-08', hasta: '', obs: 'Sin fecha de alta médica todavía' }); d.lugar = 0;
  const r = (V.serenos || []).find((x) => /^roberto/i.test(x.nombre || '') && !x.baja); if (r) r.lugar = 5;
  const ro = window.READONLY; window.READONLY = false; try { commit('Vigilancia: Vallejos David de parte médico sin fecha de alta (fuera de la rotación); Roberto en el lugar 5'); } finally { window.READONLY = ro; }
}

// arranque de la rotación en un día cualquiera con los puestos que se informan (quién está de día, de noche y de franco):
// busca el punto del ciclo de 35 días que da ese día y reubica a los serenos en los lugares del ciclo; desde ahí sigue solo.
// as = { d, n, a, b, f, r } con ids de sereno (f y r pueden ir vacíos)
function vgArrancar(V, f, as) {
  const ok = (c) => { const p = (c + 34) % 35; return VG_DIA[c] === VG_DIA[p] || VG_DIA[c] === VG_FR[p]; }; // el de día no viene de una noche
  const okF = (c) => { const p = (c + 34) % 35; return VG_FR[c] !== VG_DIA[p] && VG_FR[c] !== VG_FR[p]; }; // el de franco sale de una noche
  const dw = vgDow(f), cs = []; for (let c = 0; c < 35; c++) if (c % 7 === dw && !!VG_FR[c] === !!as.f) cs.push(c); // mismo día de la semana del ciclo
  if (!cs.length) for (let c = 0; c < 35; c++) if (c % 7 === dw) cs.push(c);
  const c = cs.find((x) => ok(x) && (!as.f || okF(x))) ?? cs.find(ok) ?? cs[0];
  const lug = {}; lug[VG_DIA[c]] = as.d; lug[VG_S1N[c]] = as.n; if (as.f) lug[VG_FR[c]] = as.f;
  const resto = [1, 2, 3, 4, 5].filter((x) => !lug[x]), otros = [as.a, as.b, as.r].filter(Boolean);
  resto.forEach((l, i) => { lug[l] = otros[i] || ''; });
  V.serenos.forEach((s) => { const l = Object.keys(lug).find((k) => lug[k] === s.id); s.lugar = l ? Number(l) : 0; });
  V.inicio = f; V.fase = c; VGC.k = '';
  // si el primer día no sale igual del ciclo (p. ej. con refuerzo), queda como cambio a mano de ese día
  const o = vgAuto(f), dif = o && ['d', 'n', 'a', 'b', 'f', 'r'].some((k) => (o[k] || '') !== (as[k] || '')) && !(o.a === as.b && o.b === as.a && o.d === as.d && o.n === as.n && (o.f || '') === (as.f || ''));
  if (dif) V.cambios[f] = Object.assign({ d: '', n: '', a: '', b: '', r: '', f: '' }, as); else delete V.cambios[f];
  return c;
}
async function vgArranque() {
  const V = vgS(), f0 = today(), act = V.serenos.filter((s) => vgActivo(s, f0) && !vgAus(s, f0));
  const sel = (k, opc) => `<select name="${k}">${opc ? '<option value="">— nadie —</option>' : '<option value="">elegí…</option>'}${act.map((s) => `<option value="${s.id}">${esc(s.nombre)}</option>`).join('')}</select>`;
  const r = await modal({ title: 'Arrancar la rotación desde un día', sub: 'Indicá quién está en cada puesto ese día: el calendario sigue solo desde ahí con el ciclo de 5 semanas',
    body: `<div class="form"><label class="full">Día de arranque<input type="date" name="f" value="${f0}"></label>
      <label>Sector 1 · Día (06–18 h)${sel('d')}</label><label>Sector 1 · Noche (18–06 h)${sel('n')}</label>
      <label>Sectores 2–6 · Noche A${sel('a')}</label><label>Sectores 2–6 · Noche B${sel('b')}</label>
      <label>Franco${sel('f', true)}</label><label>Refuerzo noche (S 2–6)${sel('r', true)}</label></div>`,
    buttons: [['Cancelar', 'btn', () => null], ['Arrancar', 'btn pri', (b) => { const o = { fecha: $('input[name=f]', b).value || today() }; ['d', 'n', 'a', 'b', 'r'].forEach((k) => { o[k] = $(`select[name=${k}]`, b).value; }); o.f = $('select[name=f]', b).value;
      const vals = ['d', 'n', 'a', 'b'].map((k) => o[k]);
      if (vals.some((x) => !x)) { toast('Faltan puestos por cubrir', { err: true }); return false; }
      const all = ['d', 'n', 'a', 'b', 'f', 'r'].map((k) => o[k]).filter(Boolean); if (new Set(all).size !== all.length) { toast('Hay un sereno en dos puestos', { err: true }); return false; }
      return o; }]] });
  if (!r) return;
  const fecha = r.fecha; delete r.fecha; vgArrancar(V, fecha, r); VGUI.ref = null;
  commit(`Vigilancia: rotación arrancada el ${fechaCorta(V.inicio)} (día ${vgNom(r.d)}, noche S1 ${vgNom(r.n)}, noche S2–6 ${vgNom(r.a)} y ${vgNom(r.b)}${r.f ? `, franco ${vgNom(r.f)}` : ''})`);
}
// 14/12/2026: Lopez Roberto se incorpora el 07/12 y la rotación arranca hoy con los puestos informados
function vgMigr1214(st) {
  st.migr = st.migr || {}; if (st.migr.vig1214) return; st.migr.vig1214 = true;
  const V = st.vig; if (!V || !(V.serenos || []).length) return;
  const by = (re) => V.serenos.find((s) => re.test(s.nombre || ''));
  const lo = by(/l[oó]pez/i); if (lo) { lo.nombre = 'Lopez Roberto'; lo.alta = '2026-12-07'; }
  const P = (st.personal = st.personal || []);
  if (!P.some((p) => /l[oó]pez/i.test(p.nombre || ''))) {
    P.push({ id: 'pe-lopez-roberto', _o: 1797262000000, nombre: 'Lopez Roberto', cat: 'se', fun: 'Operario', obra: 'OBE-II', cuad: 'cu-obrador', ingreso: '2026-12-07', baja: '', obs: '' });
    (st.perMov = st.perMov || []).push({ id: 'pm-lopez-roberto-ing', _o: 1797262000000, per: 'pe-lopez-roberto', f: '2026-12-07', tipo: 'ingreso', det: 'Sereno · En obrador', por: 'Enzo' });
  }
  const di = by(/dylan/i), ar = by(/aranda/i), em = by(/emanuel|meira/i), av = by(/avalos/i);
  if (V.inicio === '2026-12-14' && !V.fase && di && ar && em && av && lo && !Object.keys(V.cambios || {}).length) {
    V.cambios = V.cambios || {}; const sv = S; S = st; try { vgArrancar(V, '2026-12-14', { d: di.id, n: ar.id, a: lo.id, b: em.id, f: av.id, r: '' }); } finally { S = sv; }
  }
}

// imagen vertical de la semana para mandar por WhatsApp (1080 px de ancho, una tarjeta por día)
function vgImagenCanvas(a) {
  const W = 1080, M = 40, F = '"Segoe UI", Arial, sans-serif', hoy = today(), dias = [];
  for (let i = 0; i < 7; i++) dias.push(vgAdd(a, i));
  // ausentes los 7 días: van una sola vez arriba
  const todaSem = vgS().serenos.filter((x) => dias.every((f) => vgActivo(x, f) && vgAus(x, f))).map((x) => x.id);
  const ausTxt = todaSem.map((id) => { const x = vgSer(id); return `${x.nombre} (${vgAus(x, dias[0]).tipo.toLowerCase()})`; }).join(' · ');
  const P = { d: ['DÍA · Sector 1', '06 a 18 h', '#b86e00', '#fff1db'], e: ['DÍA · Sectores 2 a 6', '06 a 18 h', '#b86e00', '#fff1db'], y: ['DÍA · Refuerzo', 'Sectores 2 a 6', '#b86e00', '#fff1db'], n: ['NOCHE · Sector 1', '18 a 06 h', '#3949ab', '#e8eaff'], ab: ['NOCHE · Sectores 2 a 6', '18 a 06 h', '#3949ab', '#e8eaff'],
    r: ['REFUERZO noche', 'Sectores 2 a 6', '#7b3fb5', '#f2e8ff'], f: ['FRANCO', '', '#1f7a45', '#e1f5e9'], x: ['AUSENTE', '', '#b3261e', '#fde7e5'] };
  const filas = (f) => { const o = vgDia(f) || {}, L = [];
    L.push(['d', [vgNom(o.d) || 'sin cubrir']]); if (o.e) L.push(['e', [vgNom(o.e)]]); if (o.y) L.push(['y', [vgNom(o.y)]]); L.push(['n', [vgNom(o.n) || 'sin cubrir']]); L.push(['ab', [vgNom(o.a) || 'sin cubrir', vgNom(o.b) || 'sin cubrir']]);
    if (o.r) L.push(['r', [vgNom(o.r)]]); if (o.f || o.g) L.push(['f', [o.f, o.g].filter(Boolean).map(vgNom)]);
    vgAusDia(f).filter(({ s }) => !todaSem.includes(s.id)).forEach(({ s, a: au }) => L.push(['x', [`${s.nombre} (${au.tipo.toLowerCase()})`]])); return L; };
  const RH = (r) => (r[0] === 'ab' || (r[1] && r[1].length > 1) ? 108 : 64), HD = 74, alto = (f) => HD + filas(f).reduce((x, r) => x + RH(r), 0) + 22;
  const top = ausTxt ? 300 : 230, H = top + dias.reduce((x, f) => x + alto(f) + 24, 0) + 90;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const txt = (t, x, y, size, color, weight, max) => { c.font = `${weight || 400} ${size}px ${F}`; c.fillStyle = color; let s = size; while (max && c.measureText(t).width > max && s > 16) { s -= 1; c.font = `${weight || 400} ${s}px ${F}`; } c.fillText(t, x, y); };
  c.fillStyle = '#eef2f6'; c.fillRect(0, 0, W, H);
  // encabezado
  const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#142033'); g.addColorStop(1, '#25406b'); c.fillStyle = g; c.fillRect(0, 0, W, 200);
  txt('Rotación de serenos', M, 78, 52, '#fff', 800);
  txt(`Semana del ${fechaCorta(a)} al ${fechaCorta(vgAdd(a, 6))}`, M, 128, 34, '#cfe0ff', 600);
  txt(`${(S.nombre || 'Obra').replace(/ – Cables$/, '')} · turnos de 12 h`, M, 172, 26, '#9fb3d1', 400, W - 2 * M);
  if (ausTxt) { rr(M, 222, W - 2 * M, 56, 16); c.fillStyle = '#fde7e5'; c.fill(); txt('Ausente toda la semana: ' + ausTxt, M + 22, 260, 26, '#b3261e', 700, W - 2 * M - 44); }
  let y = top;
  dias.forEach((f) => {
    const L = filas(f), h = alto(f), dow = vgDow(f), esHoy = f === hoy;
    c.save(); c.shadowColor = 'rgba(20,32,51,.12)'; c.shadowBlur = 14; c.shadowOffsetY = 3; rr(M, y, W - 2 * M, h, 22); c.fillStyle = '#fff'; c.fill(); c.restore();
    if (esHoy) { rr(M, y, W - 2 * M, h, 22); c.strokeStyle = '#f28e2b'; c.lineWidth = 5; c.stroke(); }
    // cabecera del día
    c.save(); rr(M, y, W - 2 * M, HD, 22); c.clip(); c.fillStyle = dow === 6 ? '#fbe9e7' : '#f3f6fa'; c.fillRect(M, y, W - 2 * M, HD); c.restore();
    txt(VG_DS[dow].toUpperCase(), M + 30, y + 49, 34, dow === 6 ? '#b3261e' : '#142033', 800);
    c.font = `800 34px ${F}`; const wd = c.measureText(VG_DS[dow].toUpperCase()).width;
    txt(fechaCorta(f).slice(0, 5), M + 30 + wd + 18, y + 49, 32, '#556070', 600);
    if (esHoy) { c.font = `800 24px ${F}`; const tw = c.measureText('HOY').width + 32; rr(W - M - 30 - tw, y + 20, tw, 36, 18); c.fillStyle = '#f28e2b'; c.fill(); txt('HOY', W - M - 30 - tw + 16, y + 47, 24, '#fff', 800); }
    let yy = y + HD + 8;
    L.forEach(([k, ns]) => { const [lab, hor, col, bg] = P[k], rh = RH([k, ns]);
      rr(M + 24, yy + 6, 330, rh - 12, 14); c.fillStyle = bg; c.fill();
      txt(lab, M + 42, yy + (hor ? 31 : rh / 2 + 9), 23, col, 800, 300); if (hor) txt(hor, M + 42, yy + 54, 20, col, 600);
      ns.forEach((n, i) => txt(n, M + 380, yy + (ns.length > 1 ? 42 + i * 46 : rh / 2 + 12), 33, k === 'x' ? '#b3261e' : '#142033', 700, W - 2 * M - 400));
      yy += rh; });
    y += h + 24;
  });
  txt(`Generado el ${fechaCorta(hoy)} · PSFV-OBE II`, M, H - 40, 22, '#8a96a6', 400);
  return cv;
}
async function vgImagen() {
  const V = vgS(); if (!V.inicio) { toast('Configurá primero la rotación', { err: true }); return; }
  const ref = VGUI.ref || (V.inicio > today() ? V.inicio : today()), a = vgLunes(ref) < V.inicio ? V.inicio : vgLunes(ref);
  const cv = vgImagenCanvas(a), blob = await new Promise((r) => cv.toBlob(r, 'image/png')), buf = new Uint8Array(await blob.arrayBuffer());
  const p = await window.api.saveBinary(buf, `Serenos semana ${fechaCorta(a).replace(/\//g, '-')}.png`, 'png', 'Imagen PNG');
  if (p) toast('Imagen de la semana guardada', { action: ['Abrir', () => window.api.openPath(p)] });
}
// 14/12/2026 (noche): ciclo nuevo con refuerzo jueves y sábado y domingo libre rotativo; se vuelve a arrancar el 14/12 con los mismos puestos
function vgMigr1214b(st) {
  st.migr = st.migr || {}; if (st.migr.vig1214b) return; st.migr.vig1214b = true;
  const V = st.vig; if (!V || V.inicio !== '2026-12-14' || !(V.serenos || []).length) return;
  const by = (re) => V.serenos.find((s) => re.test(s.nombre || ''));
  const di = by(/dylan/i), ar = by(/aranda/i), em = by(/emanuel|meira/i), av = by(/avalos/i), lo = by(/l[oó]pez/i);
  if (!(di && ar && em && av && lo)) return;
  V.cambios = V.cambios || {}; const sv = S; S = st; try { vgArrancar(V, '2026-12-14', { d: di.id, n: ar.id, a: lo.id, b: em.id, f: av.id, r: '' }); } finally { S = sv; }
}
// 15/12/2026: refuerzo pasa a martes y jueves (francos también los sábados) desde el lunes 21/12; la semana del 14 al 20/12 queda como se publicó
function vgMigr1215(st) {
  st.migr = st.migr || {}; if (st.migr.vig1215) return; st.migr.vig1215 = true;
  const V = st.vig; if (!V || V.inicio !== '2026-12-14' || !(V.serenos || []).length) return;
  const by = (re) => (V.serenos.find((s) => re.test(s.nombre || '')) || {}).id;
  const L = by(/l[oó]pez/i), E = by(/emanuel|meira/i), Av = by(/avalos/i), Ar = by(/aranda/i), Dy = by(/dylan/i);
  if (!(L && E && Av && Ar && Dy)) return;
  V.cambios = V.cambios || {};
  const sem = { '2026-12-14': [Dy, Ar, L, E, '', Av], '2026-12-15': [Av, Dy, L, E, '', Ar], '2026-12-16': [Ar, Av, L, E, '', Dy], '2026-12-17': [Ar, L, Dy, E, Av, ''],
    '2026-12-18': [Ar, E, Av, Dy, '', L], '2026-12-19': [L, Dy, Ar, Av, E, ''], '2026-12-20': [L, Av, Ar, Dy, '', E] };
  Object.entries(sem).forEach(([f, [d, n, a, b, r, fr]]) => { if (!V.cambios[f]) V.cambios[f] = { d, n, a, b, r, f: fr }; });
  const lug = { [L]: 1, [E]: 2, [Av]: 3, [Ar]: 4, [Dy]: 5 };
  V.serenos.forEach((s) => { s.lugar = lug[s.id] || 0; });
  V.fase = 28; VGC.k = '';
}
// 15/12/2026 (2): el ciclo nuevo arranca ya el miércoles 16/12; 14 y 15/12 quedan como se cumplieron y Aranda,
// que tuvo franco el martes 15, el viernes 18 hace refuerzo en lugar de un segundo franco en la semana
function vgMigr1215b(st) {
  st.migr = st.migr || {}; if (st.migr.vig1215b) return; st.migr.vig1215b = true;
  const V = st.vig; if (!V || V.inicio !== '2026-12-14' || !(V.serenos || []).length) return;
  const by = (re) => (V.serenos.find((s) => re.test(s.nombre || '')) || {}).id;
  const L = by(/l[oó]pez/i), E = by(/emanuel|meira/i), Av = by(/avalos/i), Ar = by(/aranda/i), Dy = by(/dylan/i);
  if (!(L && E && Av && Ar && Dy)) return;
  V.cambios = V.cambios || {};
  ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'].forEach((f) => { delete V.cambios[f]; });
  V.cambios['2026-12-14'] = { d: Dy, n: Ar, a: L, b: E, r: '', f: Av };
  V.cambios['2026-12-15'] = { d: Av, n: Dy, a: L, b: E, r: '', f: Ar };
  const lug = { [L]: 1, [E]: 2, [Ar]: 3, [Dy]: 4, [Av]: 5 };
  V.serenos.forEach((s) => { s.lugar = lug[s.id] || 0; });
  V.fase = 7; VGC.k = '';
  const sv = S; S = st; try { const o = vgAuto('2026-12-18'); if (o && o.f === Ar) V.cambios['2026-12-18'] = Object.assign({}, o, { f: '', r: Ar }); } finally { S = sv; VGC.k = ''; }
}
// 15/12/2026 (3): el martes 15 se cumplió con el cronograma que se había pasado (Lopez de franco); el ciclo sigue desde el 16/12
// y Lopez hace la noche de refuerzo el viernes 18 en lugar de un segundo franco en la semana
function vgMigr1215c(st) {
  st.migr = st.migr || {}; if (st.migr.vig1215c) return; st.migr.vig1215c = true;
  const V = st.vig; if (!V || V.inicio !== '2026-12-14' || !(V.serenos || []).length) return;
  const by = (re) => (V.serenos.find((s) => re.test(s.nombre || '')) || {}).id;
  const L = by(/l[oó]pez/i), E = by(/emanuel|meira/i), Av = by(/avalos/i), Ar = by(/aranda/i), Dy = by(/dylan/i);
  if (!(L && E && Av && Ar && Dy)) return;
  V.cambios = V.cambios || {};
  ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'].forEach((f) => { delete V.cambios[f]; });
  V.cambios['2026-12-14'] = { d: Dy, n: Ar, a: L, b: E, r: '', f: Av };
  V.cambios['2026-12-15'] = { d: Av, n: E, a: Ar, b: Dy, r: '', f: L };
  const lug = { [E]: 1, [Dy]: 2, [L]: 3, [Ar]: 4, [Av]: 5 };
  V.serenos.forEach((s) => { s.lugar = lug[s.id] || 0; });
  V.fase = 7; VGC.k = '';
  const sv = S; S = st; try { const o = vgAuto('2026-12-18'); if (o && o.f === L) V.cambios['2026-12-18'] = Object.assign({}, o, { f: '', r: L }); } finally { S = sv; VGC.k = ''; }
}
// 19/12/2026: la posición del ciclo (fase 7, la de la rotación publicada el 15/12) se perdió al sincronizar y el programa
// mostraba la rotación corrida un tramo. Se restaura: vale lo publicado (sábado 19 Rodriguez de día, De Meira en Noche A).
function vgMigr1219(st) {
  st.migr = st.migr || {}; if (st.migr.vig1219) return; st.migr.vig1219 = true;
  const V = st.vig; if (!V || V.inicio !== '2026-12-14' || !st.migr.vig1215c) return;
  if (!V.fase) { V.fase = 7; VGC.k = ''; }
}
// 24/12/2026: Vallejos David vuelve de su parte médico y desde hoy hace el día en los Sectores 2 a 6 (puesto fijo, fuera del ciclo)
function vgMigr1224(st) {
  st.migr = st.migr || {}; if (st.migr.vig1224) return; st.migr.vig1224 = true;
  const V = st.vig; if (!V || !V.serenos) return; const s = V.serenos.find((x) => /vallejos/i.test(x.nombre || '')); if (!s) return;
  (s.aus || []).forEach((a) => { if (a.desde <= '2026-12-23' && (!a.hasta || a.hasta > '2026-12-23')) a.hasta = '2026-12-23'; });
  s.fijo = { p: 'e', desde: '2026-12-24', fr: [] }; VGC.k = '';
}
// 24/12/2026: el puesto fijo de Vallejos tiene que tener franco: 1 por semana, los miércoles (trabaja del jueves 24 al martes 29 y el 30 es su primer franco)
function vgMigr1224b(st) {
  st.migr = st.migr || {}; if (st.migr.vig1224b) return; st.migr.vig1224b = true;
  const s = ((st.vig || {}).serenos || []).find((x) => x.fijo && x.fijo.p === 'e'); if (s && !(s.fijo.fr || []).length) { s.fijo.fr = [2]; VGC.k = ''; }
}

// ---------- rotación de 6 serenos (desde S.vig.v6.desde) ----------
// Puestos: Sector 1 día, Sector 1 noche, Sectores 2–6 noche A y B; Sectores 2–6 día solo los días de S.vig.v6.e (obra parada).
// Cada sereno: 1 franco por semana (lunes a domingo), nunca dos francos seguidos; un día por semana (rota) no hay franco y sobra uno más.
// Reglas firmes: nadie entra de día después de una noche. Parejo: día, noche del Sector 1 y refuerzos se reparten por cantidad.
// El que sobra va de refuerzo de noche; el día de la semana sin franco del plan sobran dos: uno de refuerzo y otro con un franco extra (rota).
const vgEf = (f) => { const a = VGC.m.get(f); if (!a) return null; const c = vgS().cambios[f]; return c ? Object.assign({}, a, c) : a; };
const vgE6 = (V, d) => (V.v6.e || []).some(([a, b]) => a <= d && d <= b);
function vgAuto6(d, V) {
  const C = VGC.c6; ['d', 'n', 'ab', 'r', 'e', 'dom'].forEach((k) => { C[k] = C[k] || {}; });
  const pe = vgEf(vgAdd(d, -1)) || {}, lun = vgLunes(d), dow = vgDow(d), wk = Math.floor(vgDias('2026-12-28', lun) / 7);
  const P = V.serenos.filter((s) => vgActivo(s, d) && !vgAus(s, d)).map((s) => s.id);
  const nocheAy = (id) => VG_NOCHE.some((p) => pe[p] === id), cnt = (k, id) => C[k][id] || 0;
  const rot = (id) => (P.indexOf(id) + wk + dow) % Math.max(P.length, 1);
  // francos ya tomados en la semana (días anteriores, con los cambios a mano)
  const ya = new Set(); for (let f = lun; f < d; f = vgAdd(f, 1)) { const o = vgEf(f); if (o) { if (o.f) ya.add(o.f); if (o.g) ya.add(o.g); } }
  const cand = P.filter((id) => !ya.has(id) && pe.f !== id && pe.g !== id), quedan = 7 - dow, salto = (wk * 3 + 6) % 7;
  const o = { d: '', e: '', n: '', a: '', b: '', r: '', f: '', g: '' }, libres = new Set(P);
  // semanas completas dentro de la rotación de 6: los francos se planifican el lunes (domingo libre parejo, el día sin franco rota)
  if (lun >= V.v6.desde && !C['p' + lun]) {
    const ant = vgEf(vgAdd(lun, -1)) || {}, Q = P.slice().sort((x, y) => cnt('dom', x) - cnt('dom', y) || rot(x) - rot(y)), pl = {};
    const dom = Q.find((id) => true); if (dom) { pl[6] = dom; C.dom[dom] = cnt('dom', dom) + 1; }
    const dias = [0, 1, 2, 3, 4, 5].filter((i) => i !== salto), resto = P.filter((id) => id !== dom).sort((x, y) => ((P.indexOf(x) - wk) % 6 + 6) % 6 - ((P.indexOf(y) - wk) % 6 + 6) % 6);
    dias.forEach((i, j) => { if (resto[j]) pl[i] = resto[j]; });
    if (pl[0] && (pl[0] === ant.f || pl[0] === ant.g)) { const j = dias.find((i) => i > 0 && pl[i]); if (j != null) [pl[0], pl[j]] = [pl[j], pl[0]]; }
    C['p' + lun] = pl;
  }
  const PL = C['p' + lun];
  if (PL) { const id = PL[dow]; if (id && P.includes(id)) { o.f = id; libres.delete(id); } }
  else if (cand.length && (cand.length >= quedan || dow !== salto)) {
    const fr = cand.slice().sort((x, y) => (dow === 6 ? cnt('dom', x) - cnt('dom', y) : 0) || (nocheAy(y) ? 1 : 0) - (nocheAy(x) ? 1 : 0) || rot(x) - rot(y))[0]; o.f = fr; libres.delete(fr); if (dow === 6) C.dom[fr] = cnt('dom', fr) + 1;
  }
  const elegir = (L, k) => L.slice().sort((x, y) => cnt(k, x) - cnt(k, y) || (pe.d === y || pe.e === y ? 1 : 0) - (pe.d === x || pe.e === x ? 1 : 0) || rot(x) - rot(y))[0];
  const dia = () => [...libres].filter((id) => !nocheAy(id));
  const sumD = (id) => cnt('d', id) + cnt('e', id);
  let L = dia(); if (L.length) { o.d = L.slice().sort((x, y) => sumD(x) - sumD(y) || (pe.d === y ? 1 : 0) - (pe.d === x ? 1 : 0) || rot(x) - rot(y))[0]; libres.delete(o.d); }
  const sobran = libres.size - 3;
  if (vgE6(V, d)) { L = dia(); if (L.length) { o.e = L.slice().sort((x, y) => sumD(x) - sumD(y) || rot(x) - rot(y))[0]; libres.delete(o.e); } }
  else if (sobran >= 2) { // el día de la semana sin franco sobran dos: uno de refuerzo y el otro se lleva un franco extra (rota parejo)
    C.x = C.x || {}; const man = PL && dow < 6 ? PL[dow + 1] : null; L = [...libres].filter((id) => pe.f !== id && pe.g !== id && id !== man);
    if (L.length) { o.g = L.sort((x, y) => (C.x[x] || 0) - (C.x[y] || 0) || (nocheAy(y) ? 1 : 0) - (nocheAy(x) ? 1 : 0) || rot(x) - rot(y))[0]; libres.delete(o.g); C.x[o.g] = (C.x[o.g] || 0) + 1; }
  }
  if (libres.size > 3) { o.r = elegir([...libres], 'r'); libres.delete(o.r); }
  L = [...libres]; if (L.length) { o.n = elegir(L, 'n'); libres.delete(o.n); }
  L = [...libres].sort((x, y) => rot(x) - rot(y)); o.a = L[0] || ''; o.b = L[1] || '';
  // el reparto parejo cuenta lo que se hizo de verdad: si el día tiene cambios a mano, se cuentan esos turnos
  const h = V.cambios[d] ? Object.assign({}, o, V.cambios[d]) : o;
  if (h.d) C.d[h.d] = cnt('d', h.d) + 1; if (h.e) C.e[h.e] = cnt('e', h.e) + 1; if (h.y) C.e[h.y] = cnt('e', h.y) + 1; if (h.n) C.n[h.n] = cnt('n', h.n) + 1; if (h.r) C.r[h.r] = cnt('r', h.r) + 1;
  return o;
}
// 24/12/2026: Vallejos hace el día en S2–6 del 24 al 27/12 y desde el lunes 28/12 rotan los 6 (un franco por semana cada uno). El día en los Sectores 2–6 se cubre solo del 31/12 al 03/01; desde el 04/01 se trabaja normal.
function vgMigr1224c(st) {
  st.migr = st.migr || {}; if (st.migr.vig1224c) return; st.migr.vig1224c = true;
  const V = st.vig; if (!V || !V.serenos) return; const s = V.serenos.find((x) => x.fijo && x.fijo.p === 'e');
  if (s) { s.fijo.hasta = '2026-12-27'; s.fijo.fr = []; }
  V.v6 = { desde: '2026-12-28', e: [['2026-12-31', '2027-01-03']] }; VGC.k = '';
}
// 28/12/2026: el 31/12 vienen todos, como en Nochebuena (nadie de franco). Lopez, que tenía franco, va de refuerzo de noche
// en los Sectores 2–6 y su franco de la semana pasa al sábado 02/01 (ese día no había franco); el refuerzo de ese día (Rodriguez) cubre la noche A.
function vgMigr1228(st) {
  st.migr = st.migr || {}; if (st.migr.vig1228) return; st.migr.vig1228 = true;
  const V = st.vig; if (!V || !V.serenos) return; V.cambios = V.cambios || {};
  const id = (re) => (V.serenos.find((s) => re.test(s.nombre)) || {}).id, L = id(/lopez/i), R = id(/rodriguez/i);
  if (!L || !R) return;
  if (!V.cambios['2026-12-31']) V.cambios['2026-12-31'] = { r: L, f: '' };
  if (!V.cambios['2027-01-02']) V.cambios['2027-01-02'] = { f: L, a: R, r: '' };
  VGC.k = '';
}
// 28/12/2026 (b): Año Nuevo. Los cuatro que hicieron la noche de Nochebuena (Avalos, De Meira, Rodriguez y Aranda, que fue de refuerzo)
// pasan el 31/12 a la noche con su familia: De Meira, Avalos y Rodriguez van de día; de noche, Lopez y Vallejos (de día el 24) y Aranda (fue solo de refuerzo).
// Para que ninguno de los de día venga de una noche, el 30/12 no hay refuerzo: Avalos se toma un franco extra. Lopez trabaja el 31 y su franco va al sábado 02/01.
function vgMigr1228b(st) {
  st.migr = st.migr || {}; if (st.migr.vig1228b) return; st.migr.vig1228b = true;
  const V = st.vig; if (!V || !V.serenos) return; V.cambios = V.cambios || {};
  const id = (re) => (V.serenos.find((s) => re.test(s.nombre)) || {}).id;
  const Av = id(/avalos/i), Dm = id(/meira/i), Ro = id(/rodriguez/i), Ar = id(/aranda/i), Lo = id(/lopez/i), Va = id(/vallejos/i);
  if (![Av, Dm, Ro, Ar, Lo, Va].every(Boolean)) return;
  V.cambios['2026-12-30'] = { d: Ro, e: '', y: '', n: Lo, a: Va, b: Ar, r: '', f: Dm, g: Av };
  V.cambios['2026-12-31'] = { d: Dm, e: Av, y: Ro, n: Ar, a: Lo, b: Va, r: '', f: '', g: '' };
  delete V.cambios['2027-01-02'];
  const sv = S; S = st; VGC.k = '';
  try { // sábado 02/01: franco de Lopez; si estaba en un puesto, lo cubre el refuerzo
    const o = vgAuto('2027-01-02'); if (o) { const p = vgPuestoDe(o, Lo), c = { f: Lo };
      if (o.f && o.f !== Lo) c.r = o.f; // quien tenía franco ese día lo conserva solo si no había: el sábado no tiene
      if (p && p !== 'f') { c[p] = o.r && o.r !== Lo ? o.r : ''; if (o.r && o.r !== Lo) c.r = ''; }
      V.cambios['2027-01-02'] = c; }
  } finally { S = sv; VGC.k = ''; }
}
// 28/12/2026 (c): Aranda repite la noche del 31/12 y se lo compensa con franco el 01/01 (Año Nuevo con su familia).
// Vallejos toma su noche del 01/01 y su franco de la semana pasa al domingo 03/01; del 01 al 03/01 queda armado a mano.
function vgMigr1228c(st) {
  st.migr = st.migr || {}; if (st.migr.vig1228c) return; st.migr.vig1228c = true;
  const V = st.vig; if (!V || !V.serenos) return; V.cambios = V.cambios || {};
  const id = (re) => (V.serenos.find((s) => re.test(s.nombre)) || {}).id;
  const Av = id(/avalos/i), Dm = id(/meira/i), Ro = id(/rodriguez/i), Ar = id(/aranda/i), Lo = id(/lopez/i), Va = id(/vallejos/i);
  if (![Av, Dm, Ro, Ar, Lo, Va].every(Boolean)) return;
  V.cambios['2027-01-01'] = { d: Dm, e: Ro, y: '', n: Av, a: Lo, b: Va, r: '', f: Ar, g: '' };
  V.cambios['2027-01-02'] = { d: Dm, e: Ar, y: '', n: Av, a: Va, b: Ro, r: '', f: Lo, g: '' };
  V.cambios['2027-01-03'] = { d: Lo, e: Ar, y: '', n: Dm, a: Av, b: Ro, r: '', f: Va, g: '' };
  VGC.k = '';
}
