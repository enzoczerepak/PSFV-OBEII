/* PSFV-OBE II · Hincado: catálogo Trina, discretización, distribución, recepciones y avance. */
// ======================= HINCADO =======================
// Catálogo de hincas (Trina CIV-DW-26050-2402-0B "Post details"): código, tipo, suelo, perfil, largos y color de punta.
// La distribución por tracker sale de la discretización (Border / Outer / Inner, suelo normal / blando) y de la
// matriz de hincas por configuración (qué código va en cada posición), que se carga del documento de Trina.
const HCOL = { Rojo: '#e53935', Azul: '#1f5fd6', Verde: '#2db34a', Violeta: '#4a1a7a', Magenta: '#e03fc6', Negro: '#1f2328', Gris: '#9aa0a6', Blanco: '#ffffff', 'Sin marca': 'transparent' };
const HCAT_SEED = [
  ['26050-MS7-PW614-1A', 'Drive', 'N', '152×152', 3430, 1230, 2200, 2000, 'Rojo'], ['26050-MS5-PW608-1A', 'Drive', 'N', '148×100', 3460, 1260, 2200, 2000, 'Azul'],
  ['26050-MS5-PW608-2A', 'Drive', 'N', '148×100', 3260, 1260, 2000, 1800, 'Verde'], ['26050-MS7-PW610-1A', 'Drive', 'N', '151×100', 3730, 1230, 2500, 2300, 'Violeta'],
  ['26050-MS5-PW609-1A', 'Drive', 'N', '150×100', 3260, 1260, 2000, 1800, 'Blanco'],
  ['26050-PW610-1A', 'Standard/Damper', 'N', '151×100', 3515, 1315, 2200, 2000, 'Rojo'], ['26050-PW610-2A', 'Standard/Damper', 'N', '151×100', 3815, 1315, 2500, 2300, 'Azul'],
  ['26050-PW606-1A', 'Standard/Damper', 'N', '146×95', 3515, 1315, 2200, 2000, 'Verde'], ['26050-PW608-1A', 'Standard/Damper', 'N', '148×100', 3615, 1315, 2300, 2100, 'Violeta'],
  ['26050-PW606-2A', 'Standard/Damper', 'N', '146×95', 3315, 1315, 2000, 1800, 'Blanco'], ['26050-PW611-1A', 'Standard/Damper', 'N', '152×102', 3815, 1315, 2500, 2300, 'Negro'],
  ['26050-PW609-1A', 'Standard/Damper', 'N', '150×100', 3615, 1315, 2300, 2100, 'Magenta'],
  ['26050-MS7-PW614-1B', 'Drive', 'B', '152×152', 3730, 1230, 2500, 2300, 'Sin marca'], ['26050-MS5-PW608-1B', 'Drive', 'B', '148×100', 3660, 1260, 2400, 2200, 'Negro'],
  ['26050-MS7-PW610-1B', 'Drive', 'B', '151×100', 4330, 1230, 3100, 2900, 'Magenta'], ['26050-MS5-PW609-1B', 'Drive', 'B', '150×100', 3660, 1260, 2400, 2200, 'Gris'],
  ['26050-PW610-1B', 'Standard/Damper', 'B', '151×100', 4115, 1315, 2800, 2600, 'Gris'], ['26050-PW610-2B', 'Standard/Damper', 'B', '151×100', 4515, 1315, 3200, 3000, 'Verde'],
  ['26050-PW606-1B', 'Standard/Damper', 'B', '146×95', 3615, 1315, 2300, 2100, 'Violeta'], ['26050-PW608-1B', 'Standard/Damper', 'B', '148×100', 4215, 1315, 2900, 2700, 'Blanco'],
  ['26050-PW606-2B', 'Standard/Damper', 'B', '146×95', 4115, 1315, 2800, 2600, 'Negro'], ['26050-PW611-1B', 'Standard/Damper', 'B', '152×102', 4515, 1315, 3200, 3000, 'Magenta'],
  ['26050-PW609-1B', 'Standard/Damper', 'B', '150×100', 4315, 1315, 3000, 2800, 'Gris'],
].map(([codigo, tipo, suelo, perfil, largo, sobre, nrl, mrl, color]) => ({ codigo, tipo, suelo, perfil, largo, sobre, nrl, mrl, color }));
const HZ = { Border: 'Borde', Outer: 'Exterior', Inner: 'Interior' }, HSL = { N: 'suelo normal', B: 'suelo blando' };
const HCFGS = [['1P52', 'Border'], ['1P52', 'Outer'], ['1P52', 'Inner'], ['1P26', 'Border'], ['1P26', 'Outer']].flatMap(([t, z]) => ['N', 'B'].map((sl) => `${t}|${z}|${sl}`));
const cfgDe = (t) => `${t.t}|${t.z || 'Outer'}|${t.sl || 'N'}`;
const cfgTxt = (k) => { const [t, z, sl] = k.split('|'); return `${t} ${HZ[z] || z} · ${HSL[sl]}`; };
// colores de la discretización de Trina (plano TT-OPP-094140 opción 3, capas VG1P): Outer amarillo, Border azul, Inner cian;
// en suelo blando, Outer naranja, Border magenta, Inner verde (colores AutoCAD 2, 5, 4 / 40, 6, 100)
const TRINA_COL = { 'Outer|N': '#ffff00', 'Outer|B': '#ffbf00', 'Border|N': '#0000ff', 'Border|B': '#ff00ff', 'Inner|N': '#00ffff', 'Inner|B': '#00ff3f' };
const colTrk = (t) => TRINA_COL[`${t.z || 'Outer'}|${t.sl || 'N'}`] || '#999';
const colCfg = (k) => { const [, z, sl] = k.split('|'); return TRINA_COL[`${z || 'Outer'}|${sl || 'N'}`] || '#999'; };
const CFGCOL = { '1P52|Border': TRINA_COL['Border|N'], '1P52|Outer': TRINA_COL['Outer|N'], '1P52|Inner': TRINA_COL['Inner|N'], '1P26|Border': TRINA_COL['Border|N'], '1P26|Outer': TRINA_COL['Outer|N'] };
// Distribución de hincas por posición (de norte a sur) según Trina MEC-DW-26050-3401-0A "Tracker General Description" (11/06/2026)
const TRINA_DIST = {"1P52|Outer|N":["PW610-1A","PW610-2A","PW610-1A","PW610-1A","PW610-1A","PW610-1A","MS7-PW614-1A","PW610-1A","PW610-1A","PW610-1A","PW610-1A","PW610-2A","PW610-1A"],"1P52|Border|N":["PW606-1A","PW608-1A","PW606-1A","PW606-1A","PW606-1A","PW606-1A","MS5-PW608-1A","PW606-1A","PW606-1A","PW606-1A","PW606-1A","PW608-1A","PW606-1A"],"1P52|Inner|N":["PW606-2A","PW606-2A","PW606-2A","PW606-2A","PW606-2A","PW606-2A","MS5-PW608-2A","PW606-2A","PW606-2A","PW606-2A","PW606-2A","PW606-2A","PW606-2A"],"1P26|Outer|N":["PW611-1A","PW611-1A","PW611-1A","MS7-PW610-1A","PW611-1A","PW611-1A","PW611-1A"],"1P26|Border|N":["PW609-1A","PW609-1A","PW609-1A","MS5-PW609-1A","PW609-1A","PW609-1A","PW609-1A"],"1P52|Outer|B":["PW610-1B","PW610-2B","PW610-1B","PW610-1B","PW610-1B","PW610-1B","MS7-PW614-1B","PW610-1B","PW610-1B","PW610-1B","PW610-1B","PW610-2B","PW610-1B"],"1P52|Border|B":["PW606-2B","PW608-1B","PW606-1B","PW606-1B","PW606-1B","PW606-1B","MS5-PW608-1B","PW606-1B","PW606-1B","PW606-1B","PW606-1B","PW608-1B","PW606-2B"],"1P52|Inner|B":["PW606-2A","PW606-2A","PW606-2A","PW606-2A","PW606-2A","PW606-2A","MS5-PW608-2A","PW606-2A","PW606-2A","PW606-2A","PW606-2A","PW606-2A","PW606-2A"],"1P26|Outer|B":["PW611-1B","PW611-1B","PW611-1B","MS7-PW610-1B","PW611-1B","PW611-1B","PW611-1B"],"1P26|Border|B":["PW609-1B","PW609-1B","PW609-1B","MS5-PW609-1B","PW609-1B","PW609-1B","PW609-1B"]};
const TRINA_DIST_DOC = 'MEC-DW-26050-3401-0A';
function normalizarHincado(st) {
  const H = (st.hincado = st.hincado || {});
  H.catalogo = H.catalogo && H.catalogo.length ? H.catalogo : HCAT_SEED.map((x) => Object.assign({}, x));
  H.matriz = H.matriz || {};
  // 13 hincas por 1P52 y 7 por 1P26 (lista de replanteo r3); las matrices vacías que quedaron con el 12/10 provisorio se corrigen
  HCFGS.forEach((k) => { const n = k.startsWith('1P52') ? 13 : 7, m = H.matriz[k];
    if (!m) H.matriz[k] = { n, pos: [], conf: false };
    else if (!m.conf && !(m.pos || []).some(Boolean) && (m.n === 12 || m.n === 10)) m.n = n; });
  // distribución de Trina: completa las configuraciones que todavía no tienen códigos (no pisa una carga a mano)
  HCFGS.forEach((k) => { const m = H.matriz[k], d = TRINA_DIST[k]; if (!d || !m || (m.pos || []).some(Boolean)) return;
    H.matriz[k] = Object.assign({}, m, { n: d.length, pos: d.map((c) => '26050-' + c), conf: true, doc: TRINA_DIST_DOC }); });
  H.avance = H.avance || {}; H.recep = H.recep || [];
}
const hcat = (c) => (S.hincado.catalogo || []).find((x) => x.codigo === c);
// color de la cabeza (arriba) según Trina CIV-DW-26050-2402-0B: hinca general rojo en suelo normal y azul en blando;
// la hinca motor no lleva color arriba. El color del catálogo es el de la punta (abajo) e identifica el código.
const hColSup = (k) => (!k ? '' : /drive/i.test(k.tipo || '') ? '' : k.suelo === 'B' ? 'Azul' : 'Rojo');
const hColTxt = (k) => (!k ? '' : `arriba ${hColSup(k) || 'sin color'} · abajo ${k.color}`);
const chipH = (c, small) => { const k = hcat(c); const col = k ? k.color : ''; return `<span class="hchip${small ? ' sm' : ''}" title="${esc(c)}${k ? ' · ' + k.tipo + ' · ' + k.perfil + ' · ' + fmt(k.largo) + ' mm · ' + hColTxt(k) : ''}"><i class="hc2"><i style="background:${HCOL[hColSup(k)] || '#fff'}"></i><i style="background:${HCOL[col] || '#ccc'}"></i></i>${esc(String(c || '–').replace(/^26050-/, ''))}</span>`; };
const colorChip = (col) => `<span class="hcol"><i class="hc" style="--hc:${HCOL[col] || '#ccc'}" data-c="${esc(col)}"></i>${esc(col)}</span>`;
// posiciones de un tracker según la matriz de su configuración
const posDe = (t) => { const m = S.hincado.matriz[cfgDe(t)] || {}; return Array.from({ length: m.n || 0 }, (_, i) => (m.pos || [])[i] || ''); };
// replanteo de hincas (OBEII-CI-LI-211 r3): frame de la lista, cantidad y coordenadas de cada hinca
const repDe = (id) => (window.REPLANTEO && window.REPLANTEO.trk[id]) || null;
const nHincas = (t) => { const r = repDe(t.id); return r ? r.n : (S.hincado.matriz[cfgDe(t)] || {}).n || 0; };
const matrizOk = (k) => { const m = S.hincado.matriz[k]; return m && m.n > 0 && Array.from({ length: m.n }, (_, i) => (m.pos || [])[i]).every(Boolean); };
// ---------- hincado hinca por hinca (tracker a medio hincar) ----------
// S.hincado.parc[tracker] = { h: [fecha | null por hinca, 1 = norte], u } · sync 'hp:'. Al completar todas pasa a avance[tracker] = { f: última fecha, hd: fechas por hinca }.
const hpRec = (id) => ((S.hincado || {}).parc || {})[id] || null;
const hpHechas = (id) => { const r = hpRec(id); return r && r.h ? r.h.filter(Boolean).length : 0; };
// marca hincas de un tracker con una fecha (pos = null: todas las que faltan); devuelve true si el tracker quedó completo
function htMarcar(id, pos, fecha, o, u) {
  const H = S.hincado, t = (window.PLANO ? window.PLANO.trk : []).find((x) => x.id === id); if (!t) return false;
  H.parc = H.parc || {}; if (H.avance[id]) return true;
  const n = nHincas(t) || (t.t === '1P26' ? 7 : 13), r = Object.assign({}, H.parc[id] || {}); r.h = (r.h || []).slice(); while (r.h.length < n) r.h.push(null);
  (pos == null ? r.h.map((_, i) => i) : pos).forEach((i) => { if (i >= 0 && i < n && !r.h[i]) r.h[i] = fecha; });
  if (u) r.u = u; if (o) r.o = o;
  if (r.h.every(Boolean)) { const ds = r.h.slice().sort(), uni = new Set(r.h).size > 1; H.avance[id] = Object.assign({ f: ds[ds.length - 1] }, uni ? { hd: r.h } : {}, r.o ? { o: r.o } : {}, r.u ? { u: r.u } : {}); delete H.parc[id]; return true; }
  H.parc[id] = r; return false;
}
// hincas hincadas en una fecha (trackers completos y sueltas) y trackers completados ese día
function hincDia(f) {
  const H = S.hincado || {}, av = H.avance || {}, pc = H.parc || {}; let hincas = 0, trk = 0;
  Object.entries(av).forEach(([id, v]) => { if (!v) return; if (v.f === f) trk++; if (v.hd) hincas += v.hd.filter((x) => x === f).length; else if (v.f === f) { const r = repDe(id); hincas += r ? r.n || 0 : 0; } });
  let suelt = 0, trkP = 0; Object.values(pc).forEach((v) => { const k = (v.h || []).filter((x) => x === f).length; if (k) { suelt += k; trkP++; } });
  return { trk, hincas: hincas + suelt, suelt, trkP };
}
function htAplicarParte(p) {
  if (!S.hincado) return 'no hay datos de hincado';
  const T = window.PLANO ? window.PLANO.trk : [], f = p.fecha || today(); let n = 0, comp = 0;
  (p.items || []).forEach((x) => { if (!T.some((t) => t.id === x.id)) return; if (htMarcar(x.id, x.todas ? null : x.p || [], f, p.obs, p.autor)) comp++; n++; });
  hDistAuto();
  return n ? null : 'ningún tracker válido';
}
// parte de campo «hdist»: hincas y/o tubos de torque dejados junto a cada tracker ({ fecha, h, t, items:[{id}] })
function hdAplicarParte(p) {
  if (!S.hincado) return 'no hay datos de hincado';
  const T = window.PLANO ? window.PLANO.trk : [], f = p.fecha || today(), H = S.hincado; H.dist = H.dist || {}; let n = 0;
  (p.items || []).forEach((x) => { if (!T.some((t) => t.id === x.id)) return; const d = Object.assign({}, H.dist[x.id] || {}), xh = (x.h != null || x.t != null ? x.h : p.h), xt = (x.h != null || x.t != null ? x.t : p.t); if (xh && !d.h) d.h = f; if (xt && !d.t) d.t = f; H.dist[x.id] = d; n++; });
  return n ? null : 'ningún tracker válido';
}
function hdParteHTML(p) {
  const D = (S.hincado || {}).dist || {}, its = p.items || [], ya = its.filter((x) => (!((x.h != null || x.t != null ? x.h : p.h)) || (D[x.id] || {}).h) && (!((x.h != null || x.t != null ? x.t : p.t)) || (D[x.id] || {}).t)).length;
  const porS = {}; its.forEach((x) => { const t = (window.PLANO ? window.PLANO.trk : []).find((y) => y.id === x.id); const s = t ? t.s : '?'; const xh = (x.h != null || x.t != null ? x.h : p.h), xt = (x.h != null || x.t != null ? x.t : p.t); (porS[s] = porS[s] || []).push(x.id.replace('TRK-', '') + (p.h && p.t && !(xh && xt) ? (xh ? ' (hincas)' : ' (tubos)') : '')); });
  return `<div class="pt-row">${p.h && p.t ? 'Hincas y tubos de torque' : p.h ? 'Hincas' : 'Tubos de torque'} distribuidos el <b>${fechaCorta(p.fecha)}</b> · ${its.length} tracker${its.length > 1 ? 's' : ''}${ya ? ` · <span class="muted">${ya} ya registrado${ya > 1 ? 's' : ''}</span>` : ''}</div>
    ${Object.keys(porS).sort().map((s) => `<div class="muted" style="font-size:12px">Sector ${esc(s)}: ${porS[s].map(esc).join(', ')}</div>`).join('')}${p.obs ? `<div class="muted">Obs.: ${esc(p.obs)}</div>` : ''}`;
}
function htParteHTML(p) {
  const T = window.PLANO ? window.PLANO.trk : [], av = (S.hincado || {}).avance || {};
  return `<div class="pt-row">Hincado el <b>${fechaCorta(p.fecha)}</b> · ${(p.items || []).length} tracker${(p.items || []).length > 1 ? 's' : ''}</div>
    <div class="htpl">${(p.items || []).map((x) => { const t = T.find((y) => y.id === x.id), n = t ? nHincas(t) || (t.t === '1P26' ? 7 : 13) : 0, ya = av[x.id], pc = hpHechas(x.id);
      return `<span class="pill ${ya ? 'p-warn' : x.todas ? 'p-done' : 'p-info'}" title="${ya ? 'ya figura hincado el ' + fechaCorta(ya.f) : ''}">${esc(x.id)} · ${x.todas ? `completo (${n})` : `hincas ${x.p.map((i) => i + 1).join(', ')} de ${n}`}${pc && !ya ? ` · ya tenía ${pc}` : ''}${ya ? ' · ya registrado' : ''}</span>`; }).join(' ')}</div>`;
}
function hincInfo() {
  const P = window.PLANO; if (!P) return null;
  const H = S.hincado, trk = P.trk;
  const cfgN = {}; trk.forEach((t) => { const k = cfgDe(t); cfgN[k] = (cfgN[k] || 0) + 1; });
  const usadas = Object.keys(cfgN), completa = usadas.every(matrizOk);
  const req = {}, hecho = {}, porSec = {};
  trk.forEach((t) => {
    const ps = posDe(t), av = H.avance[t.id];
    const s = (porSec[t.s] = porSec[t.s] || { n: 0, h: 0, pil: 0, pilH: 0 });
    s.n++; if (av) s.h++;
    ps.forEach((c) => { if (!c) return; req[c] = (req[c] || 0) + 1; s.pil++; if (av) { hecho[c] = (hecho[c] || 0) + 1; s.pilH++; } });
  });
  const rec = {}, recDud = {};
  H.recep.forEach((r) => { const v = verificar(r); (v.ok ? rec : recDud)[r.codigo] = ((v.ok ? rec : recDud)[r.codigo] || 0) + (Number(r.cant) || 0); });
  // hincas recibidas desde Trackers → Recepción de materiales (código del BOM → plano de la hinca)
  if (typeof trkS === 'function') { const T = trkS(), bi = new Map(((T.bom || {}).items || []).filter((i) => String(i.cat).toUpperCase() === 'POST').map((i) => [i.k, (i.dib || [])[0]]));
    const EQ = typeof trkEquiv === 'function' ? trkEquiv() : new Map();
    T.ent.forEach((e) => (e.lin || []).forEach((l) => { const k0 = trkKey(l.mat), c = bi.get(k0) || bi.get(EQ.get(k0)); if (c) rec[c] = (rec[c] || 0) + (Number(l.rec) || 0); })); }
  const nH = Object.keys(H.avance).filter((id) => trk.some((t) => t.id === id)).length;
  // cantidad de hincas: del replanteo (aunque falte el código de cada posición)
  const RP = window.REPLANTEO, nRep = RP ? trk.reduce((a, t) => a + nHincas(t), 0) : 0, nRepH = RP ? trk.filter((t) => H.avance[t.id]).reduce((a, t) => a + nHincas(t), 0) : 0;
  trk.forEach((t) => { const s = porSec[t.s]; s.rep = (s.rep || 0) + nHincas(t); if (H.avance[t.id]) s.repH = (s.repH || 0) + nHincas(t); else if (hpHechas(t.id)) { s.repH = (s.repH || 0) + hpHechas(t.id); s.par = (s.par || 0) + 1; } });
  const nSuel = trk.reduce((a, t) => a + (H.avance[t.id] ? 0 : hpHechas(t.id)), 0), nPar = trk.filter((t) => !H.avance[t.id] && hpHechas(t.id)).length;
  const repObs = RP ? { mix: trk.filter((t) => (repDe(t.id) || {}).mix), dif: trk.filter((t) => (repDe(t.id) || {}).dif), extra: RP.extra || [] } : null;
  if (repObs) repObs.n = trk.filter((t) => { const r = repDe(t.id) || {}; return r.mix || r.dif; }).length;
  return { P, trk, cfgN, usadas, completa, req, hecho, rec, recDud, porSec, nH, nPil: completa ? Object.values(req).reduce((a, b) => a + b, 0) : nRep, nPilH: (completa ? Object.values(hecho).reduce((a, b) => a + b, 0) : nRepH) + nSuel, nRep, nRepH: nRepH + nSuel, nSuel, nPar, RP, repObs };
}
// verificación de una recepción contra el manual: color, largo y perfil
function verificar(r) {
  const k = hcat(r.codigo), out = { ok: true, msgs: [], sug: [] };
  if (!k) { out.ok = false; out.msgs.push('Código que no está en el manual'); return out; }
  const supK = hColSup(k) || 'Sin color';
  if (r.colorA && r.colorA !== supK) { out.ok = false; out.msgs.push(`Color de la cabeza ${r.colorA}: el manual indica ${supK} para ${k.codigo.replace(/^26050-/, '')}`); }
  if (r.color && r.color !== k.color) { out.ok = false; out.msgs.push(`Color de la punta ${r.color}: el manual indica ${k.color} para ${k.codigo.replace(/^26050-/, '')}`); }
  if (r.largo && Math.abs(Number(r.largo) - k.largo) > 25) { out.ok = false; out.msgs.push(`Largo ${fmt(r.largo)} mm: el manual indica ${fmt(k.largo)} mm`); }
  if (r.perfil && String(r.perfil).replace(/\s|x|X|×/g, '') !== k.perfil.replace(/×/g, '')) { out.ok = false; out.msgs.push(`Perfil ${esc(r.perfil)}: el manual indica ${k.perfil}`); }
  if (!out.ok) {
    // qué código coincide con lo que se recibió
    out.sug = S.hincado.catalogo.filter((x) => x.codigo !== k.codigo && (!r.colorA || (hColSup(x) || 'Sin color') === r.colorA) && (!r.color || x.color === r.color) && (!r.largo || Math.abs(x.largo - Number(r.largo)) <= 25) && (!r.perfil || String(r.perfil).replace(/\s|x|X|×/g, '') === x.perfil.replace(/×/g, ''))).map((x) => x.codigo);
  }
  return out;
}
// ---- vistas
// Aviso de precarga: qué datos ya están y qué documentos faltan para determinar la distribución
function hincPrecargaHTML(I) {
  if (!I || I.completa) return '';
  const inc = HCFGS.filter((k) => I.cfgN[k] && !matrizOk(k)).length, rev = I.trk.filter((t) => t.rev).map((t) => t.id);
  return `<div class="card hpre"><div class="hpreh"><span class="pill p-warn">PRECARGA</span><b>Hincado en condición de precarga</b><span class="muted">· la distribución de hincas por tracker todavía no está determinada</span></div>
    <div class="hprec"><div><h4>Datos cargados</h4><ul>
      <li>✓ Catálogo de hincas: Trina <b>CIV-DW-26050-2402-0B</b> "Post details" (rev. 0B, 25/08/2026) · ${S.hincado.catalogo.length} códigos con perfil, largos y color de punta.</li>
      ${I.RP ? `<li>✓ Replanteo de hincas: <b>${esc(I.RP.fuente.split(' · ')[0])}</b>, con la numeración de mesas OBEII-GR-PL-003 r1 · ${fmt(I.RP.nHincas)} hincas en ${fmt(I.RP.nFrames)} frames, con coordenadas: 13 por tracker 1P52 y 7 por 1P26.${I.repObs.mix.length || I.repObs.dif.length || I.repObs.extra.length ? ` <a href="#" data-go="htrk">${I.repObs.n} trackers a revisar</a>` : ''}</li>` : ''}
      <li>✓ Discretización: Trina <b>TT-OPP-094140_5</b> "General Layout Discretization" (opción 3, rev. 02) · ${fmt(I.trk.length)} trackers en ${I.usadas.length} configuraciones (zona y suelo).</li></ul></div>
    <div><h4>Documentos que faltan para determinar</h4><ol>
      <li><b>Distribución de hincas por tracker</b> (Trina, probablemente CIV-DW-26050-2401 · "Post layout" / "Pile distribution" / "Ramming plan"): cantidad de hincas y código en cada posición para las ${I.usadas.length} configuraciones. <span class="muted">Faltan ${inc} de ${I.usadas.length}.</span></li>
      ${I.RP ? '' : '<li><b>Replanteo de estructuras · hincado de perfiles</b> (OBEII-CI-PL-211-rA): posición de cada hinca en obra.</li>'}
      <li><b>Confirmación de la discretización</b> (zona borde/interior/exterior y suelo)${rev.length ? `: ${rev.length} trackers se movieron en el replanteo r4 y conservan la de su número anterior (${rev[0]} … ${rev[rev.length - 1]})` : ''}.</li>
      <li><b>Packing list / remitos de Trina</b> por código: para controlar cantidades en la recepción.</li></ol></div></div>
    <p class="hint" style="margin:6px 0 0">Hasta tener el punto 1 se registra el avance por tracker (con la cantidad de hincas del replanteo) y las recepciones verificadas contra el catálogo, pero no se calculan las hincas requeridas por código, el stock ni la secuencia de colores. La distribución se carga en <a href="#" data-go="hcat">Catálogo y distribución</a>.</p></div>`;
}
// cartel al entrar al menú Hincado mientras la distribución no esté completa
let hincAvisoVisto = false;
async function hincAvisoEntrada() {
  const I = hincInfo(); if (!I || I.completa || $('#modal:not(.hidden)')) return;
  const inc = HCFGS.filter((k) => I.cfgN[k] && !matrizOk(k)).length;
  await modal({ title: 'Hincado · fase de precarga', wide: true,
    sub: 'La distribución de hincas por tracker todavía no está determinada: los conteos por código, el stock y la secuencia de colores se completan cuando lleguen los documentos que faltan.',
    body: `<div class="hpremod">${ICO.hinca}<div>
      <p><b>Ya se puede usar:</b> registrar el avance de hincado tracker por tracker, ver el plano por discretización y verificar las recepciones de hincas contra el manual de Trina (código, color, largo y perfil).</p>
      <p><b>Faltan para determinar:</b></p><ol>
        <li>Distribución de hincas por tracker de Trina (probablemente CIV-DW-26050-2401): ${inc} de ${I.usadas.length} configuraciones sin cargar.</li>
        ${I.RP ? '' : '<li>Replanteo de estructuras · hincado de perfiles (OBEII-CI-PL-211-rA).</li>'}
        <li>Confirmación de la discretización de los ${I.trk.filter((t) => t.rev).length} trackers que se movieron en el replanteo r4.</li>
        <li>Packing list / remitos de Trina por código.</li></ol></div></div>`,
    buttons: [['Ver detalle', 'btn', () => 'det'], ['Entendido', 'btn pri', () => null]] }).then((r) => { if (r === 'det') go('hincado'); });
  hincAvisoVisto = true;
}
function vHincado(el) {
  actions([['Exportar Excel', 'btn', exportHinc], ['🖨 Planilla de control de recepción (PDF)', 'btn', printHincRecepControl], ['Control de hincado en campo (PDF)', 'btn acc', () => ramImprimir('rep')], ['Sincronizar distribución', 'btn', sincDistHinc], ['Distribución por tracker', 'btn pri', () => go('htrk')]]);
  const I = hincInfo(); if (!I) { el.innerHTML = '<div class="card empty"><b>Sin plano cargado</b></div>'; return; }
  const pct = (a, b) => (b ? (a / b) * 100 : 0);
  const secs = Object.keys(I.porSec).sort();
  const H = S.hincado;
  // avance por fecha
  const porF = {}; Object.entries(H.avance).forEach(([, v]) => { if (v && v.f) porF[v.f] = (porF[v.f] || 0) + 1; });
  const fs = Object.keys(porF).sort();
  let ac = 0; const curva = fs.map((f) => [f, (ac += porF[f])]);
  const R = hmRitmo();
  const cods = Object.keys(I.req).sort((a, b) => (hcat(a) || {}).suelo?.localeCompare((hcat(b) || {}).suelo) || a.localeCompare(b));
  el.innerHTML = `${hincPrecargaHTML(I)}
    <div class="grid g4 stagger" style="margin-bottom:16px">
      <div class="card kpi"><div class="kl">Hincas hincadas</div><div class="kv">${I.nPil ? `${fmt(I.nPilH)}<small> / ${fmt(I.nPil)}</small>` : '–'}</div><div class="sbt"><div style="width:${pct(I.nPilH, I.nPil).toFixed(1)}%;background:#00939a"></div></div><div class="muted">${I.nPil ? fmt(pct(I.nPilH, I.nPil), 1) + ' %' + (I.completa ? '' : ' · cantidades del replanteo') : 'falta la distribución'}</div></div>
      <div class="card kpi"><div class="kl">Trackers hincados</div><div class="kv">${fmt(I.nH)}<small> / ${fmt(I.trk.length)}</small></div><div class="sbt"><div style="width:${pct(I.nH, I.trk.length).toFixed(1)}%;background:#00939a"></div></div><div class="muted">${fmt(pct(I.nH, I.trk.length), 1)} %${I.nPar ? ` · ${I.nPar} a medio hincar` : ''}</div></div>
      <div class="card kpi"><div class="kl">Hincas recibidas (verificadas)</div><div class="kv">${fmt(Object.values(I.rec).reduce((a, b) => a + b, 0))}</div><div class="muted">${Object.values(I.recDud).reduce((a, b) => a + b, 0) ? `<b class="tneg">${fmt(Object.values(I.recDud).reduce((a, b) => a + b, 0))} a revisar</b> (no coinciden con el manual)` : 'todo coincide con el manual'}</div></div>
      ${hmRitmoKpi(R)}
    </div>
    ${hmCard('hinc')}
    <div class="card" style="margin-bottom:16px"><h3>Hincas por día <span class="muted" style="font-weight:400">· la métrica del frente: acumulado arriba, hincas de cada día abajo</span></h3>${hmDiaSVG(R.by, { color: HM_COL.ok, unit: 'hincas', total: I.nPil, vacio: 'Todavía no hay hincado con fecha.' })}
      ${R.dias ? `<div class="muted">${R.dias} días con hincado · promedio general ${fmt(R.prom)} hincas/día · últimos ${Math.min(7, R.dias)} días ${fmt(R.prom7)} hincas/día · mejor día ${fmt(R.max)}</div>` : ''}</div>
    <div class="card" style="margin-bottom:16px"><h3>Trackers por configuración y sector</h3><div class="tblwrap"><table class="tbl"><thead><tr><th>Configuración</th>${secs.map((s) => `<th class="n">Sector ${s}</th>`).join('')}<th class="n">Total</th><th class="n">Hincados</th><th>Distribución</th></tr></thead><tbody>
      ${HCFGS.filter((k) => I.cfgN[k]).map((k) => `<tr><td><i class="cdot" style="background:${colCfg(k)}"></i>${cfgTxt(k)}</td>${secs.map((s) => `<td class="n">${I.trk.filter((t) => t.s === s && cfgDe(t) === k).length || ''}</td>`).join('')}<td class="n"><b>${I.cfgN[k]}</b></td><td class="n">${I.trk.filter((t) => cfgDe(t) === k && H.avance[t.id]).length}</td><td>${matrizOk(k) ? `<span class="pill p-done">${H.matriz[k].n} hincas</span>` : '<span class="pill p-warn">a cargar</span>'}</td></tr>`).join('')}
      </tbody></table></div></div>
    <div class="card"><h3>Hincas por código</h3>${cods.length ? `<div class="tblwrap"><table class="tbl"><thead><tr><th>Código</th><th>Tipo</th><th>Perfil · largo</th><th class="n">Requeridas</th><th class="n">Recibidas OK</th><th class="n">A revisar</th><th class="n">Hincadas</th><th class="n">Stock en obra</th><th class="n">Faltan recibir</th></tr></thead><tbody>
      ${cods.map((c) => { const k = hcat(c) || {}, rq = I.req[c] || 0, rc = I.rec[c] || 0, hh = I.hecho[c] || 0; return `<tr><td>${chipH(c)}</td><td>${esc(k.tipo || '')}</td><td>${esc(k.perfil || '')} · ${fmt(k.largo)} mm</td><td class="n">${fmt(rq)}</td><td class="n">${fmt(rc)}</td><td class="n ${I.recDud[c] ? 'neg' : ''}">${I.recDud[c] ? fmt(I.recDud[c]) : ''}</td><td class="n">${fmt(hh)}</td><td class="n">${fmt(rc - hh)}</td><td class="n ${rq - rc > 0 ? 'neg' : ''}">${rq - rc > 0 ? fmt(rq - rc) : '✓'}</td></tr>`; }).join('')}</tbody></table></div>`
      : '<p class="muted">Se calcula cuando esté cargada la distribución de hincas por configuración.</p>'}</div>`;
  $$('[data-go]', el).forEach((b) => { b.onclick = (e) => { e.preventDefault(); go(b.dataset.go); }; });
  hmBind(el);
}
function vHTrk(el) {
  const I = hincInfo(); if (!I) { el.innerHTML = '<div class="card empty"><b>Sin plano cargado</b></div>'; return; }
  const H = S.hincado;
  ui.hf = ui.hf || { s: 'all', c: 'all', e: 'all', q: '' };
  const f = ui.hf;
  const n = ui.sel.size ? ` (${ui.sel.size})` : '', dis = ui.sel.size ? '' : ' dis';
  const D = H.dist || {};
  actions([['Exportar Excel', 'btn', exportHinc], ['PDF para campo', 'btn', printHinc], ['🖨 Planilla de control por tracker (PDF)', 'btn', printHincControl], [`Quitar hincas${n}`, 'btn' + dis, () => marcarDist([...ui.sel], null, 'h')], [`Registrar hincas distribuidas${n}`, 'btn acc' + dis, () => marcarDist([...ui.sel], true, 'h')]]);
  let list = I.trk.slice();
  if (f.s !== 'all') list = list.filter((t) => t.s === f.s);
  if (f.c !== 'all') list = list.filter((t) => cfgDe(t) === f.c);
  if (f.e === 'h' || f.e === 'p') list = list.filter((t) => (f.e === 'h' ? !!H.avance[t.id] : !H.avance[t.id]));
  if (f.e === 'dh') list = list.filter((t) => !(D[t.id] || {}).h);
  if (f.e === 'dok') list = list.filter((t) => (D[t.id] || {}).h);
  if (f.q) { const q = f.q.toUpperCase().replace(/^F(RAME)?\s*/, ''); list = list.filter((t) => t.id.includes(q) || ((repDe(t.id) || {}).fr || '') === q); }
  if (f.e === 'r') list = list.filter((t) => { const r = repDe(t.id) || {}; return r.mix || r.dif; });
  const secs = Object.keys(I.porSec).sort();
  const DD = hmDistDia();
  el.innerHTML = `${hincPrecargaHTML(I)}${distKpiHTML(I, f.s, 'h')}${hmCard('disth')}
    <div class="card" style="margin-bottom:16px"><h3>Hincas distribuidas por día <span class="muted" style="font-weight:400">· acumulado arriba, hincas de cada día abajo</span></h3>${hmDiaSVG(distDiaU('h'), { color: HM_COL.dH, unit: 'hincas', total: I.trk.reduce((a, t) => a + nHincas(t), 0), vacio: 'Todavía no hay distribución de hincas con fecha.' })}</div>
    <div class="tools"><div class="seg" id="hS"><button data-v="all">Todos los sectores</button>${secs.map((s) => `<button data-v="${s}">S${s}</button>`).join('')}</div>
      <select id="hC" class="sel"><option value="all">Todas las configuraciones</option>${HCFGS.filter((k) => I.cfgN[k]).map((k) => `<option value="${k}" ${f.c === k ? 'selected' : ''}>${cfgTxt(k)} (${I.cfgN[k]})</option>`).join('')}</select>
      <div class="seg" id="hE"><button data-v="all">Todos</button><button data-v="dh">Sin distribuir</button><button data-v="dok">Distribuidas</button><button data-v="p">Sin hincar</button>${I.repObs && I.repObs.n ? `<button data-v="r">Replanteo a revisar (${I.repObs.n})</button>` : ''}</div>
      <span class="sp"></span><span class="muted">${list.length} trackers</span><input type="search" id="hQ" placeholder="TRK-123 o frame…" value="${esc(f.q)}" style="width:170px"></div>
    <div class="tblwrap" style="max-height:calc(100vh - 250px)"><table class="tbl htbl"><thead><tr><th><input type="checkbox" id="selAll"></th><th>Tracker</th><th title="N° de frame en la lista de replanteo OBEII-CI-LI-211 r3">Frame</th><th>Sector</th><th>Configuración</th><th class="n">Hincas</th><th>Hincas en orden (norte → sur)</th><th title="Distribución en campo: hincas dejadas junto al tracker">Hincas distribuidas</th><th>Hincado</th></tr></thead><tbody>
    ${list.map((t) => { const ps = posDe(t), av = H.avance[t.id], k = cfgDe(t);
      const r = repDe(t.id) || {}, rTit = r.mix ? `En la lista de replanteo las hincas de este tracker figuran repartidas entre los frames ${r.mix.join(', ')}: la numeración de frames de la lista está corrida en este sector` : r.dif ? `El replanteo tiene ${r.n} hincas en la posición de este tracker y el layout espera ${r.dif}` : '';
      return `<tr data-id="${t.id}" class="${ui.sel.has(t.id) ? 'sel' : ''}"><td><input type="checkbox" class="sel" ${ui.sel.has(t.id) ? 'checked' : ''}></td><td><b>${t.id}</b>${t.rev ? ' <span class="pill p-warn" title="Se movió en el replanteo r4 (numeración r1): verificar su zona (borde/interior/exterior) y suelo">verificar</span>' : ''}</td><td>${r.fr ? esc(r.fr) : '–'}${rTit ? ` <span class="pill p-warn" title="${esc(rTit)}">revisar</span>` : ''}</td><td>${t.s}</td>
        <td><i class="cdot" style="background:${colCfg(k)}"></i>${cfgTxt(k)}</td>
        <td class="n">${r.n != null ? r.n : ''}</td><td class="hseq">${ps.some(Boolean) ? ps.map((c, i) => `<span class="hp" title="Posición ${i + 1}: ${esc(c || 'sin definir')}${c && hcat(c) ? ' · ' + hcat(c).color : ''}"><i class="hc" style="--hc:${HCOL[(hcat(c) || {}).color] || '#ddd'}" data-c="${esc((hcat(c) || {}).color || '')}"></i></span>`).join('') : '<span class="muted">distribución a cargar</span>'}</td>
        <td style="white-space:nowrap">${distCelda(t, D[t.id], 'h')}</td>
        <td>${av ? `<span class="pill p-done">✓ ${fechaCorta(av.f)}</span>` : hpHechas(t.id) ? `<span class="pill p-info" title="Hincas hechas (1 = norte): ${(hpRec(t.id).h || []).map((x, i) => (x ? i + 1 : null)).filter(Boolean).join(', ')}">a medio hincar ${hpHechas(t.id)}/${nHincas(t)}</span>` : '<span class="muted">pendiente</span>'}</td></tr>`; }).join('')}
    </tbody></table></div>
    <p class="hint">Tildá los trackers donde ya se dejaron las hincas y tocá <b>Registrar hincas distribuidas</b> (elegís la fecha). Los tubos de torque se registran en <b>Distribución de tubos de torque</b>. El hincado se registra en <b>Avance de hincado</b> (o desde la app de campo); acá se muestra solo como referencia. <b>PDF para campo</b> saca la lista del sector filtrado con los colores, para distribuir las hincas.</p>`;
  $$('[data-go]', el).forEach((b) => { b.onclick = (e) => { e.preventDefault(); go(b.dataset.go); }; });
  hmBind(el, (id) => { if (window.READONLY) return; if (ui.sel.has(id)) ui.sel.delete(id); else ui.sel.add(id); render(false); });
  segBind('#hS', f.s, (v) => { f.s = v; render(false); });
  segBind('#hE', f.e, (v) => { f.e = v; render(false); });
  $('#hC', el).onchange = (e) => { f.c = e.target.value; render(false); };
  const q = $('#hQ', el); q.oninput = () => { f.q = q.value.trim(); clearTimeout(q._t); q._t = setTimeout(() => render(false), 300); };
  bindSel(el, list);
  $$('tbody tr', el).forEach((tr) => { tr.ondblclick = () => { ui.pl = ui.pl || { capas: new Set(PL_CAPAS.map((c) => c[0])), color: 'disc', zcol: 'estado', vb: null, sel: null }; ui.pl.color = 'disc'; ui.pl.sel = 't|' + tr.dataset.id; const t = I.trk.find((x) => x.id === tr.dataset.id); ui.pl.vb = [t.x - 60, t.y - 45, 120, 90]; go('plano'); }; });
}
// ---- Distribución de tubos de torque: misma metodología que la de hincas (por tracker, con fecha), medida en tubos
function vHTub(el) {
  const I = hincInfo(); if (!I) { el.innerHTML = '<div class="card empty"><b>Sin plano cargado</b></div>'; return; }
  const H = S.hincado, D = H.dist || {};
  ui.tf = ui.tf || { s: 'all', c: 'all', e: 'all', q: '' };
  const f = ui.tf, n = ui.sel.size ? ` (${ui.sel.size})` : '', dis = ui.sel.size ? '' : ' dis';
  actions([['Exportar Excel', 'btn', tubExcel], [`Quitar tubos${n}`, 'btn' + dis, () => marcarDist([...ui.sel], null, 't')], [`Registrar tubos distribuidos${n}`, 'btn acc' + dis, () => marcarDist([...ui.sel], true, 't')]]);
  let list = I.trk.slice();
  if (f.s !== 'all') list = list.filter((t) => t.s === f.s);
  if (f.c !== 'all') list = list.filter((t) => cfgDe(t) === f.c);
  if (f.e === 'dt') list = list.filter((t) => !(D[t.id] || {}).t);
  if (f.e === 'ok') list = list.filter((t) => (D[t.id] || {}).t);
  if (f.e === 'hs') list = list.filter((t) => H.avance[t.id] && !(D[t.id] || {}).t);
  if (f.q) { const q = f.q.toUpperCase(); list = list.filter((t) => t.id.includes(q)); }
  const secs = Object.keys(I.porSec).sort(), nt = I.trk.reduce((a, t) => a + nTubosT(t), 0);
  const tubTxt = (t) => { const c = tubosDe(t), m = {}; c.forEach((x) => { m[x] = (m[x] || 0) + 1; }); return Object.entries(m).map(([k, v]) => `${v} × ${esc(k)}`).join(' · '); };
  el.innerHTML = `${hincPrecargaHTML(I)}${distKpiHTML(I, f.s, 't')}${hmCard('distt')}
    <div class="card" style="margin-bottom:16px"><h3>Tubos de torque distribuidos por día <span class="muted" style="font-weight:400">· acumulado arriba, tubos de cada día abajo</span></h3>${hmDiaSVG(distDiaU('t'), { color: HM_COL.dT, unit: 'tubos', total: nt, vacio: 'Todavía no hay distribución de tubos de torque con fecha.' })}</div>
    <div class="tools"><div class="seg" id="tS"><button data-v="all">Todos los sectores</button>${secs.map((s) => `<button data-v="${s}">S${s}</button>`).join('')}</div>
      <select id="tC" class="sel"><option value="all">Todas las configuraciones</option>${HCFGS.filter((k) => I.cfgN[k]).map((k) => `<option value="${k}" ${f.c === k ? 'selected' : ''}>${cfgTxt(k)} (${I.cfgN[k]})</option>`).join('')}</select>
      <div class="seg" id="tE"><button data-v="all">Todos</button><button data-v="dt">Sin distribuir</button><button data-v="ok">Distribuidos</button><button data-v="hs">Hincados sin tubos</button></div>
      <span class="sp"></span><span class="muted">${list.length} trackers</span><input type="search" id="tQ" placeholder="TRK-123…" value="${esc(f.q)}" style="width:150px"></div>
    <div class="tblwrap" style="max-height:calc(100vh - 250px)"><table class="tbl htbl"><thead><tr><th><input type="checkbox" id="selAll"></th><th>Tracker</th><th>Sector</th><th>Configuración</th><th class="n">Tubos</th><th>Tubos de torque del tracker</th><th>Tubos distribuidos</th><th>Hincado</th></tr></thead><tbody>
    ${list.map((t) => { const av = H.avance[t.id], k = cfgDe(t);
      return `<tr data-id="${t.id}" class="${ui.sel.has(t.id) ? 'sel' : ''}"><td><input type="checkbox" class="sel" ${ui.sel.has(t.id) ? 'checked' : ''}></td><td><b>${t.id}</b></td><td>${t.s}</td><td><i class="cdot" style="background:${colCfg(k)}"></i>${cfgTxt(k)}</td>
        <td class="n">${nTubosT(t) || ''}</td><td><small>${tubTxt(t) || '<span class="muted">–</span>'}</small></td><td style="white-space:nowrap">${distCelda(t, D[t.id], 't')}</td>
        <td>${av ? `<span class="pill p-done">✓ ${fechaCorta(av.f)}</span>` : hpHechas(t.id) ? `<span class="pill p-info">a medio hincar ${hpHechas(t.id)}/${nHincas(t)}</span>` : '<span class="muted">pendiente</span>'}</td></tr>`; }).join('')}
    </tbody></table></div>
    <p class="hint">Tildá los trackers donde ya quedaron los tubos de torque y tocá <b>Registrar tubos distribuidos</b> (elegís la fecha); también podés tocarlos en el plano. Los tubos van después del hincado: <b>Hincados sin tubos</b> muestra los trackers que ya los pueden recibir. Las hincas se registran en <b>Distribución de hincas</b>.</p>`;
  hmBind(el, (id) => { if (window.READONLY) return; if (ui.sel.has(id)) ui.sel.delete(id); else ui.sel.add(id); render(false); });
  segBind('#tS', f.s, (v) => { f.s = v; render(false); });
  segBind('#tE', f.e, (v) => { f.e = v; render(false); });
  $('#tC', el).onchange = (e) => { f.c = e.target.value; render(false); };
  const q = $('#tQ', el); q.oninput = () => { f.q = q.value.trim(); clearTimeout(q._t); q._t = setTimeout(() => render(false), 300); };
  bindSel(el, list);
}
async function tubExcel() {
  const I = hincInfo(), D = S.hincado.dist || {}, H = S.hincado;
  const a = [['Tracker', 'Sector', 'Configuración', 'Tubos', 'Detalle de tubos', 'Tubos distribuidos (fecha)', 'Hincado (fecha)']].concat(I.trk.map((t) => { const m = {}; tubosDe(t).forEach((x) => { m[x] = (m[x] || 0) + 1; });
    return [t.id, t.s, cfgTxt(cfgDe(t)), nTubosT(t), Object.entries(m).map(([k, v]) => `${v} x ${k}`).join(' · '), (D[t.id] || {}).t || '', (H.avance[t.id] || {}).f || '']; }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(a), 'Tubos de torque');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Distribución de tubos de torque ${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel exportado', { action: ['Abrir', () => window.api.openPath(p)] });
}
// ---- distribución en campo: hincas y tubos de torque dejados junto a cada tracker (H.dist[id] = { h: fecha, t: fecha })
const nTubosT = (t) => (typeof tubosDe === 'function' ? tubosDe(t).length : 0);
function distInfo(I, sec) {
  const D = S.hincado.dist || {}, L = I.trk.filter((t) => !sec || sec === 'all' || t.s === sec);
  const r = { n: L.length, th: 0, tt: 0, ok: 0, nh: 0, hh: 0, nt: 0, ht: 0 };
  L.forEach((t) => { const d = D[t.id] || {}, a = nHincas(t), b = nTubosT(t); r.nh += a; r.nt += b; if (d.h) { r.th++; r.hh += a; } if (d.t) { r.tt++; r.ht += b; } if (d.h && d.t) r.ok++; });
  return r;
}
// hincas o tubos distribuidos por día (en unidades: hincas o tubos de cada tracker registrado ese día)
function distDiaU(mat) {
  const D = ((S.hincado || {}).dist) || {}, m = new Map(), TM = new Map((window.PLANO ? window.PLANO.trk : []).map((t) => [t.id, t]));
  Object.entries(D).forEach(([id, v]) => { const f = v[mat], t = TM.get(id); if (!f || !t) return; m.set(f, (m.get(f) || 0) + (mat === 't' ? nTubosT(t) : nHincas(t))); });
  return m;
}
function distKpiHTML(I, sec, mat) {
  const r = distInfo(I, sec), pc = (a, b) => (b ? (a / b) * 100 : 0), lbl = sec && sec !== 'all' ? ` · sector ${sec}` : '';
  const k = (tit, a, b, c, sub) => `<div class="card kpi"><div class="kl">${tit}</div><div class="kv">${fmt(pc(a, b), 1)}<small> %</small></div><div class="sbt"><div style="width:${pc(a, b).toFixed(1)}%;background:${c}"></div></div><div class="muted">${sub}</div></div>`;
  let h = 0, n = 0, tk = 0, hsd = 0, tsd = 0, nts = 0; const D = S.hincado.dist || {};
  I.trk.forEach((t) => { if (sec && sec !== 'all' && t.s !== sec) return; const e = hmEst(t), nh = nHincas(t), d = D[t.id] || {}; n += nh; if (e.st === 'ok') { h += nh; tk++; if (!d.t) { tsd++; nts += nTubosT(t); } } else if (e.st === 'par') h += e.n; if (e.st && !d.h) hsd++; });
  const hinc = k('Hincado' + lbl, h, n, '#3fb27f', `${fmt(h)} de ${fmt(n)} hincas · ${tk} trackers completos (se registra en Avance de hincado)`);
  const D7 = (by) => { const ds = [...by.keys()].sort(), u = ds.slice(-7), x = u.reduce((a, f) => a + by.get(f), 0); return { ult: ds[ds.length - 1], prom: u.length ? x / u.length : 0, dias: u.length }; };
  if (mat === 't') { const R = D7(distDiaU('t'));
    return `<div class="grid g4" style="margin-bottom:12px">
      ${k('Tubos de torque distribuidos' + lbl, r.ht, r.nt, HM_COL.dT, `${fmt(r.ht)} de ${fmt(r.nt)} tubos · <span style="font-weight:700">${r.tt}</span> de ${r.n} trackers`)}
      <div class="card kpi"><div class="kl">Ritmo de distribución${lbl}</div><div class="kv">${R.dias ? fmt(R.prom) : '–'}<small> tubos/día</small></div><div class="muted">${R.dias ? `promedio de los últimos ${R.dias} días con registro · último ${fechaCorta(R.ult)}` : 'todavía no hay distribución de tubos registrada'}</div></div>
      <div class="card kpi"><div class="kl">Hincados sin tubos${lbl}</div><div class="kv">${fmt(tsd)}<small> trackers</small></div><div class="muted">${tsd ? `${fmt(nts)} tubos para llevar a trackers ya hincados` : 'todos los trackers hincados tienen los tubos'}</div></div>
      ${hinc}</div>`; }
  const R = D7(distDiaU('h'));
  return `<div class="grid g4" style="margin-bottom:12px">
    ${k('Hincas distribuidas' + lbl, r.hh, r.nh, HM_COL.dH, `${fmt(r.hh)} de ${fmt(r.nh)} hincas · <span style="font-weight:700">${r.th}</span> de ${r.n} trackers`)}
    <div class="card kpi"><div class="kl">Ritmo de distribución${lbl}</div><div class="kv">${R.dias ? fmt(R.prom) : '–'}<small> hincas/día</small></div><div class="muted">${R.dias ? `promedio de los últimos ${R.dias} días con registro · último ${fechaCorta(R.ult)}` : 'todavía no hay distribución de hincas registrada'}</div></div>
    <div class="card kpi"><div class="kl">Hincados sin distribución${lbl}</div><div class="kv">${fmt(hsd)}<small> trackers</small></div><div class="muted">${hsd ? 'hincados pero sin la distribución registrada: usá <b>Sincronizar distribución</b> en Avance de hincado' : 'al día con el hincado'}</div></div>
    ${hinc}</div>`;
}
function distCelda(t, d, mat) {
  d = d || {};
  const p = (x, tx, tit) => x ? `<span class="pill p-done" title="${tit} distribuidos el ${fechaCorta(x)}">${tx} ✓ ${fechaCorta(x)}</span>` : `<span class="pill" style="opacity:.55" title="${tit} sin distribuir">${tx} –</span>`;
  return mat === 't' ? p(d.t, 'Tubos', 'Tubos de torque') : mat === 'h' ? p(d.h, 'Hincas', 'Hincas') : p(d.h, 'Hincas', 'Hincas') + ' ' + p(d.t, 'Tubos', 'Tubos de torque');
}
// si un tracker está hincado (completo o a medio hincar), sus hincas se distribuyeron: completa la distribución que no se registró.
// Fecha: la del hincado (la primera hinca, si está a medio hincar). Los tubos de torque no se tocan (van después del hincado).
function distFaltante(st) {
  const H = (st || S).hincado, D = H.dist || {}, out = [];
  (window.PLANO ? window.PLANO.trk : []).forEach((t) => { if ((D[t.id] || {}).h) return;
    const av = (H.avance || {})[t.id], pc = ((H.parc || {})[t.id] || {}).h || [], fs = pc.filter(Boolean).sort();
    const f = av ? (av.hd && av.hd.length ? av.hd.slice().sort()[0] : av.f) : fs[0];
    if (f) out.push({ id: t.id, s: t.s, f, par: !av }); });
  return out;
}
async function sincDistHinc() {
  if (window.READONLY) return;
  const L = distFaltante();
  if (!L.length) { toast('La distribución ya está al día: todos los trackers hincados tienen las hincas distribuidas'); return; }
  const porS = {}; L.forEach((x) => { porS[x.s] = (porS[x.s] || 0) + 1; });
  const ok = await confirmar('Sincronizar distribución', `${L.length} tracker${L.length > 1 ? 's' : ''} figura${L.length > 1 ? 'n' : ''} hincado${L.length > 1 ? 's' : ''} (${L.filter((x) => x.par).length} a medio hincar) sin la distribución de hincas registrada: ${Object.keys(porS).sort().map((s) => `sector ${s}: ${porS[s]}`).join(' · ')}. Se registran las hincas como distribuidas con la fecha del hincado. Los tubos de torque no se modifican.`);
  if (!ok) return;
  const H = S.hincado; H.dist = H.dist || {};
  L.forEach((x) => { H.dist[x.id] = Object.assign({}, H.dist[x.id] || {}, { h: x.f }); });
  commit(`Distribución sincronizada con el hincado: hincas distribuidas en ${L.length} tracker${L.length > 1 ? 's' : ''}`);
}
async function marcarDist(ids, si, mat) {
  if (window.READONLY || !ids.length) return;
  const H = S.hincado, k = mat === 't' ? 't' : 'h', que = k === 't' ? 'Tubos de torque' : 'Hincas'; H.dist = H.dist || {};
  const sub = ids.slice(0, 12).join(', ') + (ids.length > 12 ? '…' : '');
  if (!si) {
    const con = ids.filter((id) => (H.dist[id] || {})[k]); if (!con.length) { toast(`Ninguno de los trackers elegidos tiene ${que.toLowerCase()} registrados`); return; }
    if (!(await confirmar(`Quitar ${que.toLowerCase()} · ${con.length} tracker${con.length > 1 ? 's' : ''}`, `Se quita el registro de ${que.toLowerCase()} distribuidos en ${sub}.`, 'Quitar'))) return;
    con.forEach((id) => { const d = Object.assign({}, H.dist[id] || {}); delete d[k]; if (d.h || d.t) H.dist[id] = d; else delete H.dist[id]; });
    ui.sel.clear(); commit(`${que} sin distribución en ${con.length} tracker${con.length > 1 ? 's' : ''}`); return;
  }
  const r = await modal({ title: `${que} distribuidos · ${ids.length} tracker${ids.length > 1 ? 's' : ''}`, sub,
    body: `<div class="form"><label>Fecha en que quedaron ${k === 't' ? 'los tubos' : 'las hincas'} junto al tracker<input type="date" id="dF" value="${today()}"></label></div>`,
    buttons: [['Cancelar', 'btn', () => null], ['Registrar', 'btn pri', (b) => ({ f: $('#dF', b).value || today() })]] });
  if (!r) return;
  ids.forEach((id) => { const d = Object.assign({}, H.dist[id] || {}); d[k] = r.f; H.dist[id] = d; });
  ui.flash = ids.slice(); ui.sel.clear();
  commit(`${k === 't' ? 'Tubos de torque distribuidos' : 'Hincas distribuidas'} en ${ids.length} tracker${ids.length > 1 ? 's' : ''} · ${fechaCorta(r.f)}`);
}
async function marcarHincado(ids, si) {
  if (window.READONLY || !ids.length) return;
  const H = S.hincado;
  if (!si) { if (!(await confirmar('Desmarcar hincado', `Se quita el registro de hincado de ${ids.length} tracker${ids.length > 1 ? 's' : ''}.`))) return; ids.forEach((id) => { delete H.avance[id]; if (H.parc) delete H.parc[id]; }); ui.sel.clear(); commit(`${ids.length} tracker${ids.length > 1 ? 's' : ''} sin registro de hincado`); return; }
  const r = await modal({ title: `Hincado completo · ${ids.length} tracker${ids.length > 1 ? 's' : ''}`, sub: ids.slice(0, 12).join(', ') + (ids.length > 12 ? '…' : ''),
    body: `<div class="form"><label>Fecha<input type="date" id="hF" value="${today()}"></label><label>Observación (opcional)<input type="text" id="hO" placeholder="Ej.: rechazo en hinca 4, se usó MRL"></label></div>`,
    buttons: [['Cancelar', 'btn', () => null], ['Registrar', 'btn pri', (b) => ({ f: $('#hF', b).value || today(), o: $('#hO', b).value.trim() })]] });
  if (!r) return;
  ids.forEach((id) => { H.avance[id] = Object.assign({ f: r.f }, r.o ? { o: r.o } : {}); if (H.parc) delete H.parc[id]; }); hDistAuto();
  ui.flash = ids.slice(); ui.sel.clear();
  commit(`${ids.length} tracker${ids.length > 1 ? 's' : ''} hincado${ids.length > 1 ? 's' : ''} · ${fechaCorta(r.f)}`);
}
function vHRec(el) {
  const H = S.hincado;
  actions([['Exportar Excel', 'btn', exportHinc], ['PDF · conformidad de colores y códigos', 'btn', hcfPdf], ['🖨 Planilla de control de recepción (PDF)', 'btn acc', printHincRecepControl], ['+ Recepción', 'btn pri', () => editRecep(null)]]);
  const rs = H.recep.slice().sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || (b._o || 0) - (a._o || 0));
  const malos = rs.filter((r) => !verificar(r).ok);
  el.innerHTML = `${hincPrecargaHTML(hincInfo())}${hcfHTML()}${malos.length ? `<div class="alert error" style="margin-bottom:14px"><b>${malos.length} recepción${malos.length > 1 ? 'es' : ''} no coincide${malos.length > 1 ? 'n' : ''} con el manual de Trina.</b>&nbsp;Revisá el color, el largo y el perfil antes de distribuir esas hincas.</div>` : ''}
    <div class="tblwrap"><table class="tbl"><thead><tr><th>Fecha</th><th>Remito</th><th>Código (etiqueta)</th><th>Color cabeza</th><th>Color punta</th><th class="n">Largo medido</th><th>Perfil</th><th class="n">Cantidad</th><th>Verificación</th><th></th></tr></thead><tbody>
    ${rs.map((r) => { const v = verificar(r), k = hcat(r.codigo) || {};
      return `<tr data-id="${r.id}"><td>${fechaCorta(r.fecha)}</td><td>${esc(r.remito || '')}</td><td>${chipH(r.codigo)}</td><td>${r.colorA ? (r.colorA === 'Sin color' ? '<span class="muted">sin color</span>' : colorChip(r.colorA)) : '<span class="muted">–</span>'}</td><td>${r.color ? colorChip(r.color) : '<span class="muted">–</span>'}${r.color && r.color !== k.color ? ` <small class="muted">(manual: ${esc(k.color || '?')})</small>` : ''}</td>
        <td class="n">${r.largo ? fmt(r.largo) + ' mm' : '–'}</td><td>${esc(r.perfil || '–')}</td><td class="n">${r.cant ? fmt(r.cant) : "<span class=\"muted\">solo verif.</span>"}</td>
        <td>${v.ok ? '<span class="pill p-done">✓ coincide</span>' : `<span class="pill p-bad">no coincide</span><div class="hmsg">${v.msgs.join('<br>')}${v.sug.length ? `<br>Coincide con: ${v.sug.map((c) => chipH(c, true)).join(' ')}` : ''}</div>`}</td>
        <td style="white-space:nowrap">${window.READONLY ? '' : '<button class="btn sm ghost" data-a="e">✎</button>'}</td></tr>`; }).join('') || '<tr><td colspan="10" class="muted" style="padding:20px">Todavía no se registraron recepciones de hincas.</td></tr>'}
    </tbody></table></div>
    <div class="card" style="margin-top:16px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h3 style="margin:0">Cómo verificar una entrega</h3><button class="btn acc" data-hkctl>🖨 Planilla de control de recepción (PDF)</button></div><ol class="hlist"><li>Leé el código de la etiqueta del paquete (por ejemplo 26050-PW610-1A).</li><li>Mirá los dos colores pintados: el de la cabeza (rojo = general de suelo normal, azul = general de suelo blando, sin color = motor) y el de la punta (identifica el código), y, en una muestra, medí el largo total y el perfil.</li><li>Cargalo con <b>+ Recepción</b>: el programa lo compara con el manual de Trina (CIV-DW-26050-2402) y avisa si no coincide y con qué código sí coincide.</li></ol>
      <p class="hint">Ojo: el color de la punta se repite entre algunos códigos (por ejemplo Gris en MS5-PW609-1B, PW610-1B y PW609-1B). Con el color de la cabeza se separan suelo normal, suelo blando y motor; si aun así queda la duda, el largo y el perfil confirman el código.</p></div>`;
  $$('[data-hkctl]', el).forEach((b) => { b.onclick = printHincRecepControl; });
  hcfBind(el);
  $$('[data-a=e]', el).forEach((b) => { b.onclick = () => editRecep(b.closest('tr').dataset.id); });
  $$('[data-go]', el).forEach((b) => { b.onclick = (e) => { e.preventDefault(); go(b.dataset.go); }; });
}
async function editRecep(id) {
  if (window.READONLY) return;
  const H = S.hincado, r0 = id ? H.recep.find((x) => x.id === id) : null;
  const cols = Object.keys(HCOL);
  const box0 = { codigo: r0 ? r0.codigo : '', color: r0 ? r0.color : '', colorA: r0 ? r0.colorA || '' : '' };
  const res = await modal({ title: r0 ? 'Editar recepción de hincas' : 'Recepción de hincas', wide: true,
    body: `<div class="form"><label>Fecha<input type="date" id="rF" value="${r0 ? r0.fecha : today()}"></label><label>Remito<input type="text" id="rR" value="${esc(r0 ? r0.remito || '' : '')}"></label>
      <label class="full">Código de la etiqueta<select id="rC"><option value="">Elegí el código…</option>${['N', 'B'].map((sl) => `<optgroup label="${sl === 'N' ? 'Suelo normal (…A)' : 'Suelo blando (…B)'}">${H.catalogo.filter((k) => k.suelo === sl).map((k) => `<option value="${esc(k.codigo)}" ${box0.codigo === k.codigo ? 'selected' : ''}>${esc(k.codigo)} · ${k.tipo === 'Drive' ? 'Drive' : 'Estándar'} · ${k.perfil} · ${fmt(k.largo)} mm</option>`).join('')}</optgroup>`).join('')}</select></label>
      <div class="full"><div class="lbl">Color pintado en la cabeza (arriba)</div><div class="hcolsel" id="rColA">${['Rojo', 'Azul', 'Sin color'].map((c) => `<button type="button" data-col="${c}" class="${box0.colorA === c ? 'on' : ''}"><i class="hc" style="--hc:${HCOL[c] || '#fff'}" data-c="${c === 'Sin color' ? 'Blanco' : c}"></i>${c}</button>`).join('')}</div></div>
      <div class="full"><div class="lbl">Color pintado en la punta (abajo)</div><div class="hcolsel" id="rCol">${cols.map((c) => `<button type="button" data-col="${c}" class="${box0.color === c ? 'on' : ''}"><i class="hc" style="--hc:${HCOL[c]}" data-c="${c}"></i>${c}</button>`).join('')}</div></div>
      <label>Largo total medido (mm, opcional)<input type="number" id="rL" step="1" min="0" value="${r0 && r0.largo ? r0.largo : ''}"></label><label>Perfil medido (opcional, ej. 151x100)<input type="text" id="rP" value="${esc(r0 ? r0.perfil || '' : '')}"></label>
      <label>Cantidad de hincas (opcional)<input type="number" id="rN" step="1" min="0" value="${r0 && r0.cant ? r0.cant : ''}" placeholder="vacío = solo verificación de colores"></label><label>Observación<input type="text" id="rO" value="${esc(r0 ? r0.obs || '' : '')}"></label></div>
      <div id="rVer" class="hver"></div>
      <label class="ccchk" style="margin-top:8px"><input type="checkbox" id="rAdop"> Si el color de la punta no coincide con el manual, <b>actualizar el catálogo</b> con el color observado (las hincas de este código vienen así)</label>`,
    buttons: (r0 ? [['Eliminar', 'btn danger', () => 'del']] : []).concat([['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (b) => {
      const o = { fecha: $('#rF', b).value || today(), remito: $('#rR', b).value.trim(), codigo: $('#rC', b).value, color: ($('#rCol .on', b) || {}).dataset ? $('#rCol .on', b).dataset.col : '', colorA: ($('#rColA .on', b) || {}).dataset ? $('#rColA .on', b).dataset.col : '', largo: Number($('#rL', b).value) || null, perfil: $('#rP', b).value.trim(), cant: Number($('#rN', b).value) || 0, obs: $('#rO', b).value.trim() };
      if (!o.codigo) { $('#rC', b).focus(); return false; } o.cant = o.cant || 0; o.adop = $('#rAdop', b).checked;
      return o;
    }]]) });
  if (res === 'del') { if (await confirmar('Eliminar recepción', 'Se borra este registro de recepción.')) { H.recep = H.recep.filter((x) => x.id !== id); commit('Recepción de hincas eliminada'); } return; }
  if (!res) return;
  const adop = res.adop; delete res.adop;
  const k = H.catalogo.find((x) => x.codigo === res.codigo), cambia = adop && k && res.color && res.color !== k.color;
  const v = verificar(res);
  if (r0) Object.assign(r0, res); else H.recep.push(Object.assign({ id: uid('hr'), _o: Date.now() }, res));
  // corrección del catálogo con lo que se ve en campo (queda anotado el color del manual)
  if (cambia) { if (!k.colorManual) k.colorManual = k.color; k.color = res.color; k.colorF = res.fecha; }
  const cod = res.codigo.replace(/^26050-/, '');
  commit(cambia ? `Catálogo de hincas: ${cod} punta ${res.color} (manual: ${k.colorManual}), verificado en campo${res.cant ? ' · recepción × ' + res.cant : ''}`
    : `${res.cant ? 'Recepción ' + cod + ' × ' + res.cant : 'Verificación de colores ' + cod}${v.ok ? ' · coincide con el manual' : ' · NO coincide con el manual'}`);
  if (cambia) { toast(`Catálogo actualizado: ${cod} ahora tiene punta ${res.color}`, { ms: 6000 }); return; }
  if (!v.ok) toast('⚠ La recepción no coincide con el manual de Trina: ' + v.msgs.join(' · '), { err: true, ms: 10000 });
}
// verificación en vivo dentro del formulario de recepción
document.addEventListener('click', (e) => { const b = e.target.closest('#rCol button, #rColA button'); if (!b) return; const g = b.closest('#rCol, #rColA'); $$('button', g).forEach((x) => x.classList.toggle('on', x === b)); verRecepVivo(); });
document.addEventListener('input', (e) => { if (e.target.closest('#rL, #rP, #rC')) verRecepVivo(); });
document.addEventListener('change', (e) => { if (e.target.id === 'rC') verRecepVivo(); });
function verRecepVivo() {
  const box = $('#rVer'); if (!box) return;
  const r = { codigo: $('#rC').value, color: ($('#rCol .on') || { dataset: {} }).dataset.col || '', colorA: ($('#rColA .on') || { dataset: {} }).dataset.col || '', largo: Number($('#rL').value) || null, perfil: $('#rP').value.trim() };
  if (!r.codigo) { box.innerHTML = ''; return; }
  const k = hcat(r.codigo), v = verificar(r);
  box.innerHTML = `<div class="hverk">Según el manual: ${chipH(r.codigo)} · ${esc(k.tipo)} · perfil ${k.perfil} · largo ${fmt(k.largo)} mm (sobre terreno ${fmt(k.sobre)} · NRL ${fmt(k.nrl)} · MRL ${fmt(k.mrl)}) · cabeza ${hColSup(k) ? colorChip(hColSup(k)) : 'sin color'} · punta ${colorChip(k.color)}</div>
    ${!r.color && !r.colorA && !r.largo && !r.perfil ? '<div class="muted">Elegí los colores que se ven (cabeza y punta) para verificar.</div>' : v.ok ? '<div class="alert ok">✓ Coincide con el manual de Trina</div>' : `<div class="alert error"><div><b>No coincide con el manual.</b><br>${v.msgs.join('<br>')}${v.sug.length ? `<br>Lo recibido coincide con: ${v.sug.map((c) => chipH(c, true)).join(' ')}` : '<br>No hay ningún código del manual con esas características.'}</div></div>`}`;
}
function vHCat(el) {
  const H = S.hincado, I = hincInfo();
  actions([['Exportar Excel', 'btn', exportHinc]]);
  const opts = (sl, sel) => `<option value="">—</option>${H.catalogo.filter((k) => k.suelo === sl).map((k) => `<option value="${esc(k.codigo)}" ${sel === k.codigo ? 'selected' : ''}>${esc(k.codigo.replace(/^26050-/, ''))} · ${k.color}</option>`).join('')}`;
  el.innerHTML = `${hincPrecargaHTML(I)}<div class="card" style="margin-bottom:16px"><h3>Distribución de hincas por configuración</h3>
      <p class="hint" style="margin-top:0">Para cada configuración de la discretización de Trina, la cantidad de hincas del tracker y el código en cada posición (1 = extremo norte). Se completa con el documento de distribución de hincas de Trina. Los conteos, la lista por tracker y el plano salen de acá.</p>
      <div class="tblwrap"><table class="tbl hmat"><thead><tr><th>Configuración</th><th class="n">Trackers</th><th class="n">Hincas</th><th>Código por posición (norte → sur)</th><th></th></tr></thead><tbody>
      ${HCFGS.filter((k) => I && I.cfgN[k]).map((k) => { const m = H.matriz[k], sl = k.split('|')[2];
        return `<tr data-k="${k}"><td><i class="cdot" style="background:${colCfg(k)}"></i><b>${cfgTxt(k)}</b>${matrizOk(k) ? '' : ' <span class="pill p-warn">incompleta</span>'}</td><td class="n">${I.cfgN[k]}</td>
          <td class="n"><input type="number" class="mN" min="0" max="30" value="${m.n}" ${window.READONLY ? 'disabled' : ''}></td>
          <td><div class="mpos">${Array.from({ length: m.n }, (_, i) => { const c = (m.pos || [])[i] || ''; return `<label class="mp"><span>${i + 1}</span><i class="hc" style="--hc:${HCOL[(hcat(c) || {}).color] || '#eee'}" data-c="${esc((hcat(c) || {}).color || '')}"></i><select data-i="${i}" ${window.READONLY ? 'disabled' : ''}>${opts(sl, c)}</select></label>`; }).join('')}</div></td>
          <td style="white-space:nowrap">${window.READONLY ? '' : `<button class="btn sm ghost" data-a="all" title="Poner el mismo código en todas las posiciones vacías">Rellenar</button> <button class="btn sm ghost" data-a="copy" title="Copiar desde otra configuración">Copiar…</button>`}</td></tr>`; }).join('')}
      </tbody></table></div></div>
    <div class="card"><h3>Catálogo de hincas · Trina CIV-DW-26050-2402-0B</h3><div class="tblwrap"><table class="tbl"><thead><tr><th>Código</th><th>Tipo</th><th>Suelo</th><th>Perfil</th><th class="n">Largo total</th><th class="n">Sobre terreno</th><th class="n">NRL</th><th class="n">MRL</th><th>Color arriba (cabeza)</th><th>Color abajo (punta)</th><th class="n">Requeridas</th></tr></thead><tbody>
      ${H.catalogo.map((k) => `<tr data-c="${esc(k.codigo)}"><td><b>${esc(k.codigo)}</b></td><td>${esc(k.tipo)}</td><td>${k.suelo === 'B' ? 'Blando' : 'Normal'}</td><td>${esc(k.perfil)}</td><td class="n">${fmt(k.largo)}</td><td class="n">${fmt(k.sobre)}</td><td class="n">${fmt(k.nrl)}</td><td class="n">${fmt(k.mrl)}</td>
        <td>${hColSup(k) ? colorChip(hColSup(k)) : '<span class="muted">sin color</span>'}</td><td>${window.READONLY ? colorChip(k.color) : `<select class="kc">${Object.keys(HCOL).map((c) => `<option ${c === k.color ? 'selected' : ''}>${c}</option>`).join('')}</select>`}${k.colorManual ? `<div class="muted" style="font-size:11px">verificado en campo · manual: ${esc(k.colorManual)}</div>` : ''}</td><td class="n">${I && I.req[k.codigo] ? fmt(I.req[k.codigo]) : ''}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="hint">Medidas en mm. NRL: largo nominal de hincado · MRL: mínimo. Regulación en obra −200 / +100 mm respecto del largo nominal de hincado (manual Trina ARI-GR-MN-4301-0A §3.4.3). Colores leídos del plano de Trina; si el fabricante cambia un color, corregilo acá y la verificación de recepciones se actualiza.</p></div>`;
  $$('tr[data-k]', el).forEach((tr) => {
    const k = tr.dataset.k, m = H.matriz[k];
    const n = $('.mN', tr); if (n) n.onchange = () => { m.n = Math.max(0, Math.min(30, Number(n.value) || 0)); m.pos = (m.pos || []).slice(0, m.n); commit(`${cfgTxt(k)}: ${m.n} hincas por tracker`); };
    $$('select[data-i]', tr).forEach((s) => { s.onchange = () => { m.pos = m.pos || []; m.pos[Number(s.dataset.i)] = s.value; m.conf = matrizOk(k); commit(`${cfgTxt(k)} · posición ${Number(s.dataset.i) + 1}: ${s.value.replace(/^26050-/, '') || 'sin definir'}`); }; });
    const ba = $('[data-a=all]', tr); if (ba) ba.onclick = async () => {
      const sl = k.split('|')[2];
      const r = await modal({ title: `Rellenar · ${cfgTxt(k)}`, body: `<div class="form"><label class="full">Código para las posiciones vacías<select id="fa">${opts(sl, '')}</select></label></div>`, buttons: [['Cancelar', 'btn', () => null], ['Rellenar', 'btn pri', (b) => $('#fa', b).value || false]] });
      if (!r) return; m.pos = Array.from({ length: m.n }, (_, i) => (m.pos || [])[i] || r); commit(`${cfgTxt(k)}: posiciones vacías con ${r.replace(/^26050-/, '')}`);
    };
    const bc = $('[data-a=copy]', tr); if (bc) bc.onclick = async () => {
      const r = await modal({ title: `Copiar a ${cfgTxt(k)}`, body: `<div class="form"><label class="full">Desde<select id="fc">${HCFGS.filter((x) => x !== k).map((x) => `<option value="${x}">${cfgTxt(x)}</option>`).join('')}</select></label></div><p class="hint">Si los suelos son distintos, se cambia el sufijo del código (…A ↔ …B) cuando existe en el catálogo.</p>`, buttons: [['Cancelar', 'btn', () => null], ['Copiar', 'btn pri', (b) => $('#fc', b).value]] });
      if (!r) return; const src = H.matriz[r], sl = k.split('|')[2];
      m.n = src.n; m.pos = (src.pos || []).map((c) => { if (!c) return ''; const alt = c.replace(/-(\d)[AB]$/, (x, d) => `-${d}${sl === 'B' ? 'B' : 'A'}`); return hcat(alt) ? alt : c; });
      commit(`${cfgTxt(k)}: copiada de ${cfgTxt(r)}`);
    };
  });
  $$('tr[data-c] .kc', el).forEach((s) => { s.onchange = () => { const k = hcat(s.closest('tr').dataset.c); if (!k.colorManual) k.colorManual = k.color; k.color = s.value; if (k.colorManual === k.color) delete k.colorManual; k.colorF = today(); commit(`Color de punta de ${k.codigo.replace(/^26050-/, '')}: ${s.value}${k.colorManual ? ' (manual: ' + k.colorManual + ')' : ''}`); }; });
}
async function exportHinc() {
  const I = hincInfo(); if (!I) return;
  const p = await window.api.saveBinary(IO.exportHincado(S, I, { posDe, cfgDe, cfgTxt, hcat, verificar }), `Hincado ${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel exportado', { action: ['Abrir', () => window.api.openPath(p)] });
}
function printHinc() {
  const I = hincInfo(); if (!I) return;
  const f = ui.hf || { s: 'all', c: 'all' };
  let list = I.trk.slice(); if (f.s !== 'all') list = list.filter((t) => t.s === f.s); if (f.c !== 'all') list = list.filter((t) => cfgDe(t) === f.c);
  list.sort((a, b) => a.s.localeCompare(b.s) || a.id.localeCompare(b.id));
  const cods = {}; list.forEach((t) => posDe(t).forEach((c) => { if (c) cods[c] = (cods[c] || 0) + 1; }));
  const ley = Object.keys(cods).sort().map((c) => `<span style="margin-right:12px;white-space:nowrap">${chipH(c)} × ${cods[c]}</span>`).join('');
  const rows = list.map((t) => `<tr><td><b>${t.id}</b>${(repDe(t.id) || {}).fr ? `<br><small>frame ${repDe(t.id).fr}</small>` : ''}</td><td>${t.s}</td><td>${cfgTxt(cfgDe(t))}</td><td>${posDe(t).map((c, i) => `<span class="hpp"><small>${i + 1}</small><i class="hc" style="--hc:${HCOL[(hcat(c) || {}).color] || '#ddd'}" data-c="${esc((hcat(c) || {}).color || '')}"></i><small>${esc(String(c).replace(/^26050-/, ''))}</small></span>`).join('')}</td><td>${S.hincado.avance[t.id] ? '✓' : ''}</td></tr>`).join('');
  printHTML(prHead(`Distribución de hincas${f.s !== 'all' ? ' · Sector ' + f.s : ''}`) + `<div class="card prday"><div style="margin-bottom:8px">${ley}</div><table class="tbl dtbl hprint"><thead><tr><th>Tracker</th><th>Sector</th><th>Configuración</th><th>Hincas (posición 1 = norte)</th><th>Hincado</th></tr></thead><tbody>${rows}</tbody></table></div>`, `Distribucion de hincas ${f.s !== 'all' ? 'S' + f.s + ' ' : ''}${today()}.pdf`, true);
}
// planilla para campo: por tracker y posición, el código y los dos colores pintados (cabeza arriba, punta abajo) con casillero para tildar
// planilla general para controlar lo que llega al parque: todos los códigos con sus colores esperados (no depende de tracker ni sector)
function printHincRecepControl() {
  const I = hincInfo(), cat = (S.hincado.catalogo || []).slice(), req = {}, rec = {};
  if (I) I.trk.forEach((t) => posDe(t).forEach((c) => { if (c) req[c] = (req[c] || 0) + 1; }));
  (S.hincado.recep || []).forEach((r) => { if (r.codigo) rec[r.codigo] = (rec[r.codigo] || 0) + (Number(r.cant) || 0); });
  const cel = (col) => { const sin = !col || col === 'Sin color' || col === 'Sin marca'; return `<span class="hk ln"><i style="${sin ? '' : `background:${HCOL[col] || '#ccc'}`}" class="${sin ? 'sin' : col === 'Blanco' ? 'bla' : ''}"></i><span>${sin ? 'sin color' : esc(col)}</span></span>`; };
  const orden = (a, b) => (a.suelo === 'B') - (b.suelo === 'B') || /drive/i.test(b.tipo) - /drive/i.test(a.tipo) || a.codigo.localeCompare(b.codigo);
  cat.sort(orden);
  // combinaciones de colores que se repiten: ahí hay que mirar también el largo y la etiqueta
  const comb = {}; cat.forEach((k) => { const c = (hColSup(k) || 'sin color') + ' / ' + k.color; (comb[c] = comb[c] || []).push(k); });
  const rep = Object.entries(comb).filter(([, l]) => l.length > 1);
  const fila = (k) => { const c = (hColSup(k) || 'sin color') + ' / ' + k.color, dup = comb[c].length > 1;
    return `<tr class="${req[k.codigo] ? '' : 'nouso'}"><td><b>${esc(k.codigo.replace(/^26050-/, ''))}</b>${dup ? ' <b title="Misma combinación de colores que otro código">⚠</b>' : ''}</td><td>${/drive/i.test(k.tipo) ? 'Motor' : 'General'}</td><td>${k.suelo === 'B' ? 'Blando' : 'Normal'}</td><td>${esc(k.perfil)}</td><td class="n">${fmt(k.largo)}</td>
      <td>${cel(hColSup(k))}</td><td>${cel(k.color)}</td><td class="n">${req[k.codigo] ? fmt(req[k.codigo]) : '<span class="muted">no se usa</span>'}</td><td class="n">${rec[k.codigo] ? fmt(rec[k.codigo]) : '–'}</td>
      <td class="hkw"></td><td class="hkb">☐ Sí ☐ No</td><td class="hkb">☐ Sí ☐ No</td><td class="hkw"></td><td class="hkw2"></td></tr>`; };
  let h = prHead('Planilla de control de recepción de hincas', 'Todos los códigos del proyecto con los colores que deben traer pintados · cabeza = extremo de arriba · punta = extremo de abajo');
  h += `<div class="hkcab"><span>Fecha: ____________</span><span>Remito / PL: ____________________</span><span>Transporte / patente: ________________</span><span>Controló: ____________________</span><span>Firma: ____________</span></div>
    <table class="tbl hkg"><thead><tr><th>Código (etiqueta)</th><th>Tipo</th><th>Suelo</th><th>Perfil</th><th class="n">Largo (mm)</th><th>Cabeza esperada</th><th>Punta esperada</th><th class="n">Necesarias en el parque</th><th class="n">Recibidas hasta hoy</th><th>Cantidad que llegó</th><th>¿Cabeza coincide?</th><th>¿Punta coincide?</th><th>Largo medido</th><th>Observaciones</th></tr></thead>
    <tbody>${cat.map(fila).join('')}${Array.from({ length: 2 }, () => '<tr class="hkx"><td colspan="5"><small class="muted">Código que no figura arriba:</small></td><td></td><td></td><td></td><td></td><td class="hkw"></td><td class="hkb">☐ Sí ☐ No</td><td class="hkb">☐ Sí ☐ No</td><td class="hkw"></td><td class="hkw2"></td></tr>').join('')}</tbody></table>
    <div class="hknot"><p><b>Cómo se lee:</b> la cabeza de la hinca general va <b>roja en suelo normal</b> y <b>azul en suelo blando</b>; la hinca motor no lleva color arriba y su código lleva el prefijo <b>MS5-</b> o <b>MS7-</b> (ej. MS7-PW610-1A ≠ PW610-1A). El color de la punta identifica el código (Trina CIV-DW-26050-2402-0B). Las hincas se usan en todos los sectores, en distintas combinaciones según el tracker: esta planilla controla lo que entra al parque, sin importar a dónde va.</p>
    ${rep.length ? `<p><b>⚠ Combinaciones de colores repetidas</b> (con los colores solos no alcanza: confirmar con la etiqueta y midiendo el largo): ${rep.map(([c, l]) => `<b>${esc(c)}</b> → ${l.map((k) => `${esc(k.codigo.replace(/^26050-/, ''))} (${fmt(k.largo)} mm)`).join(', ')}`).join(' · ')}.</p>` : ''}
    <p>Si la etiqueta, los colores o el largo no coinciden con esta tabla: <b>separar el paquete, no hincarlo</b>, sacar foto de la etiqueta y de los dos extremos, y avisar a oficina técnica para el reclamo.</p></div>`;
  printHTML(`<div class="stkdoc hkdoc">${h}</div>`, `Control de recepción de hincas ${today()}.pdf`, true);
}
async function printHincControl() {
  const I = hincInfo(); if (!I) return;
  const f = ui.hf || { s: 'all', c: 'all' }, secs = [...new Set(I.trk.map((t) => t.s))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  const o = await modal({ title: 'Planilla de control de hincas', sub: 'Para verificar en campo el color de la cabeza y de la punta de cada hinca',
    body: `<div class="form"><label>Sector<select id="hcS"><option value="all">Todos</option>${secs.map((x) => `<option value="${x}" ${f.s === x ? 'selected' : ''}>Sector ${x}</option>`).join('')}</select></label>
      <label>Trackers<select id="hcE"><option value="pend">Solo los sin hincar</option><option value="all">Todos</option><option value="hinc">Solo los hincados</option></select></label>
      <label>Desde tracker (n°)<input id="hcD" inputmode="numeric" placeholder="ej. 120"></label><label>Hasta tracker (n°)<input id="hcH" inputmode="numeric" placeholder="ej. 180"></label>
      <label class="chk full"><input type="checkbox" id="hcL" checked> Incluir la hoja de referencia de códigos y colores</label></div>
      <p class="hint">Cada hinca muestra arriba el color de la cabeza y abajo el de la punta, con el nombre escrito (se lee aunque se imprima en blanco y negro). Posición 1 = extremo norte.</p>`,
    buttons: [['Cancelar', 'btn', () => null], ['Generar PDF', 'btn pri', (b) => ({ s: $('#hcS', b).value, e: $('#hcE', b).value, d: parseInt($('#hcD', b).value, 10) || 0, h: parseInt($('#hcH', b).value, 10) || 0, l: $('#hcL', b).checked })]] });
  if (!o) return;
  const num = (t) => parseInt(String(t.id).replace(/\D/g, ''), 10) || 0;
  let L = I.trk.filter((t) => (o.s === 'all' || t.s === o.s) && (o.e === 'all' || (o.e === 'hinc') === !!S.hincado.avance[t.id]) && (!o.d || num(t) >= o.d) && (!o.h || num(t) <= o.h));
  L.sort((a, b) => num(a) - num(b));
  if (!L.length) { toast('No hay trackers para ese filtro', { err: true }); return; }
  const cel = (col, lado) => { const sin = !col || col === 'Sin color' || col === 'Sin marca'; return `<div class="hk ${lado}"><i style="${sin ? '' : `background:${HCOL[col] || '#ccc'}`}" class="${sin ? 'sin' : col === 'Blanco' ? 'bla' : ''}"></i><span>${sin ? 'sin color' : esc(col)}</span></div>`; };
  const pos = (c, i) => { const k = hcat(c); return `<td class="hkc"><div class="hkn">${i + 1}</div><div class="hkcod">${esc(String(c || '¿?').replace(/^26050-/, ''))}</div>${cel(k ? hColSup(k) : '', 'up')}${cel(k ? k.color : '', 'dn')}<div class="hkok">☐</div></td>`; };
  const cods = {}; L.forEach((t) => posDe(t).forEach((c) => { if (c) cods[c] = (cods[c] || 0) + 1; }));
  let h = prHead(`Planilla de control de hincas${o.s !== 'all' ? ' · Sector ' + o.s : ''}`, `${L.length} trackers · verificar color de cabeza (arriba) y de punta (abajo) en cada posición · posición 1 = norte`);
  h += `<div class="hkcab"><span>Fecha: ____________</span><span>Cuadrilla: ______________________</span><span>Controló: ______________________</span><span>Firma: ______________</span></div>`;
  h += L.map((t) => { const P = posDe(t), r = repDe(t.id);
    return `<table class="hkt"><tr><th class="hkid"><b>${t.id}</b><small>Sector ${t.s}${r && r.fr ? ' · frame ' + esc(String(r.fr)) : ''}</small><small>${esc(cfgTxt(cfgDe(t)))}</small>${S.hincado.avance[t.id] ? '<small>✓ hincado</small>' : ''}</th>${P.map(pos).join('')}${P.length < 13 ? '<td class="hkvac" colspan="' + (13 - P.length) + '"></td>' : ''}<td class="hkobs"><small>Obs.</small></td></tr></table>`; }).join('');
  if (o.l) h += `<div class="hkref"><h3>Referencia de códigos (${Object.keys(cods).length})</h3><table class="tbl hkrt"><thead><tr><th>Código</th><th>Tipo</th><th>Suelo</th><th>Perfil</th><th class="n">Largo</th><th>Cabeza (arriba)</th><th>Punta (abajo)</th><th class="n">En esta planilla</th></tr></thead><tbody>${Object.keys(cods).sort().map((c) => { const k = hcat(c) || {};
    return `<tr><td><b>${esc(c.replace(/^26050-/, ''))}</b></td><td>${esc(k.tipo || '')}</td><td>${k.suelo === 'B' ? 'blando' : 'normal'}</td><td>${esc(k.perfil || '')}</td><td class="n">${k.largo ? fmt(k.largo) + ' mm' : ''}</td><td>${cel(hColSup(k), 'ln')}</td><td>${cel(k.color, 'ln')}</td><td class="n">${cods[c]}</td></tr>`; }).join('')}</tbody></table>
    <p style="font-size:8pt">Cabeza: hinca general roja en suelo normal y azul en suelo blando; la hinca motor (Drive) no lleva color arriba y su código lleva el prefijo MS5- o MS7- (ej. MS7-PW610-1A ≠ PW610-1A). La punta identifica el código (Trina CIV-DW-26050-2402-0B). Si los colores no coinciden, no hincar y avisar a oficina técnica.</p></div>`;
  printHTML(`<div class="stkdoc hkdoc">${h}</div>`, `Control de hincas ${o.s !== 'all' ? 'S' + o.s + ' ' : ''}${today()}.pdf`, true);
}
function hincModHTML() {
  const I = hincInfo(); if (!I) return '';
  const PS = hmPorSector(), T = PS.tot, R = hmRitmo(), p = T.hin ? T.hinH / T.hin : 0;
  const ks = Object.keys(PS.sec).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  return `<div class="card mcard" data-go="hincado" title="Ver avance de hincado"><div class="mh"><div>${Charts.ring(p, HM_COL.ok, 'hincas')}</div><div><h3>Hincado${I.completa ? '' : ' <span class="pill p-warn" style="font-size:10.5px">precarga</span>'}</h3><div class="muted">${fmt(T.hinH)} de ${fmt(T.hin)} hincas · ${T.trkH}/${T.n} trackers${T.par ? ` · ${T.par} a medio` : ''}${R.dias ? `<br>Ritmo: <b>${fmt(R.prom7)} hincas/día</b>` : ''}</div></div></div>
    ${ks.map((s) => { const x = PS.sec[s]; return `<div class="mrow"><span>Sector ${s}</span><div class="sbt"><div style="width:${hmPc(x.hinH, x.hin).toFixed(1)}%;background:${SECT_COL[s]}"></div></div><b>${fmt(hmPc(x.hinH, x.hin))}%</b></div>`; }).join('')}
    ${Object.values(I.recDud).reduce((a, b) => a + b, 0) ? `<div class="muted" style="margin-top:6px"><b class="tneg">⚠ hay recepciones que no coinciden con el manual</b></div>` : ''}</div>`;
}
// tarjetas del inicio: distribución de hincas (en hincas) y de tubos de torque (en tubos), por sector
function distModHTML() {
  if (!window.PLANO || !S.hincado) return '';
  const PS = hmPorSector(), T = PS.tot, ks = Object.keys(PS.sec).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  const card = (go, tit, col, lbl, a, b, u, tk, ga) => `<div class="card mcard" data-go="${go}" title="Ver ${tit.toLowerCase()}"><div class="mh"><div>${Charts.ring(b ? a / b : 0, col, lbl)}</div><div><h3>${tit}</h3><div class="muted">${fmt(a)} / ${fmt(b)} ${u} · ${tk}</div></div></div>
    ${ks.map((s) => { const x = PS.sec[s], [p, q] = ga(x); return `<div class="mrow"><span>Sector ${s}</span><div class="sbt"><div style="width:${hmPc(p, q).toFixed(1)}%;background:${col}"></div></div><b>${fmt(hmPc(p, q))}%</b></div>`; }).join('')}</div>`;
  return card('htrk', 'Distribución de hincas', HM_COL.dH, 'hincas', T.dhH, T.hin, 'hincas', `${T.dh}/${T.n} trackers`, (x) => [x.dhH, x.hin])
    + card('htub', 'Distribución de tubos de torque', HM_COL.dT, 'tubos', T.dtT, T.nt, 'tubos', `${T.dt}/${T.n} trackers`, (x) => [x.dtT, x.nt]);
}

// ---------- Conformidad de colores y códigos por código recibido ----------
// Para cada código que llegó a obra: tres tildes (etiqueta/código, color de cabeza, color de punta) contra el manual de Trina.
// Se guarda en S.hincado.conf[código] = { et, cab, pun, nc, obs, f } y viaja con la sincronización ('hk:').
const HCF = { todos: false };
function hcfCods() {
  const H = S.hincado, I = hincInfo() || { rec: {} }, rec = Object.assign({}, I.rec || {});
  (H.recep || []).forEach((r) => { if (r.codigo && !rec[r.codigo]) rec[r.codigo] = 0; });
  const cods = (HCF.todos ? H.catalogo.map((k) => k.codigo) : Object.keys(rec).filter((c) => rec[c] > 0 || (H.conf || {})[c]));
  const base = (c) => c.replace(/^26050-/, '').replace(/^MS\d-/, '');
  return { rec, cods: [...new Set(cods)].filter((c) => hcat(c)).sort((a, b) => base(a).localeCompare(base(b)) || (/MS\d-/.test(a) ? 1 : 0) - (/MS\d-/.test(b) ? 1 : 0)) };
}
const hcfEst = (x) => (!x ? 'pend' : x.nc ? 'nc' : x.et && x.cab && x.pun ? 'ok' : x.et || x.cab || x.pun ? 'par' : 'pend');
const HCF_EST = { ok: ['Conforme', 'p-done'], par: ['En revisión', 'p-warn'], nc: ['No conforme', 'p-bad'], pend: ['Sin revisar', ''] };
function hcfHTML() {
  const H = S.hincado, C = H.conf || {}, { rec, cods } = hcfCods(), ro = window.READONLY;
  const n = (e) => cods.filter((c) => hcfEst(C[c]) === e).length;
  const cel = (c, f, x) => `<td style="text-align:center"><label class="hcfchk"><input type="checkbox" data-c="${esc(c)}" data-f="${f}" ${x && x[f] ? 'checked' : ''} ${ro || (x && x.nc) ? 'disabled' : ''}></label></td>`;
  return `<div class="card hcf" style="margin-bottom:16px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
      <div><h3 style="margin:0">Conformidad de colores y códigos</h3><p class="muted" style="margin:3px 0 0">Para cada código recibido, tildá lo que verificaste contra el manual de Trina: la etiqueta, el color de la cabeza y el de la punta.</p></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><span class="pill p-done">${n('ok')} conformes</span>${n('par') ? `<span class="pill p-warn">${n('par')} en revisión</span>` : ''}${n('nc') ? `<span class="pill p-bad">${n('nc')} no conformes</span>` : ''}<span class="pill">${n('pend')} sin revisar</span>
      <label class="ccchk" style="margin-left:6px"><input type="checkbox" id="hcfTodos" ${HCF.todos ? 'checked' : ''}> Ver todo el catálogo</label></div></div>
    ${cods.length ? `<div class="tblwrap" style="margin-top:10px"><table class="tbl hcft"><thead><tr><th>Código</th><th>Tipo</th><th>Cabeza (arriba)</th><th>Punta (abajo)</th><th class="n">Largo</th><th class="n">Recibidas</th><th style="text-align:center">Etiqueta / código OK</th><th style="text-align:center">Cabeza OK</th><th style="text-align:center">Punta OK</th><th>Estado</th><th></th></tr></thead><tbody>
      ${cods.map((c) => { const k = hcat(c) || {}, x = C[c], e = HCF_EST[hcfEst(x)], sup = hColSup(k);
        return `<tr class="${hcfEst(x) === 'ok' ? 'hcfok' : hcfEst(x) === 'nc' ? 'hcfnc' : ''}"><td><b>${chipH(c)}</b></td><td>${esc(k.tipo || '')}${/drive/i.test(k.tipo || '') ? ' <b>(motor)</b>' : ''}</td>
          <td>${sup ? colorChip(sup) : '<span class="muted">sin color</span>'}</td><td>${k.color ? colorChip(k.color) : '–'}</td><td class="n">${k.largo ? fmt(k.largo) + ' mm' : '–'}</td><td class="n">${rec[c] ? fmt(rec[c]) : '<span class="muted">0</span>'}</td>
          ${cel(c, 'et', x)}${cel(c, 'cab', x)}${cel(c, 'pun', x)}
          <td><span class="pill ${e[1]}">${e[0]}</span>${x && x.f ? `<div class="muted" style="font-size:11px">${fechaCorta(x.f)}</div>` : ''}${x && x.obs ? `<div class="hmsg">${esc(x.obs)}</div>` : ''}</td>
          <td style="white-space:nowrap">${ro ? '' : `<button class="btn sm" data-ok="${esc(c)}" title="Las tres verificaciones OK">✓ Todo OK</button> <button class="btn sm ghost" data-nc="${esc(c)}" title="Marcar no conforme con una observación">No conforme…</button>`}</td></tr>`; }).join('')}
    </tbody></table></div>` : '<p class="muted" style="margin:10px 0 0">Todavía no hay hincas recibidas en obra: aparecen acá cuando se cargan las entregas (Trackers › Recepción de materiales) o una recepción de hincas.</p>'}</div>`;
}
function hcfSet(c, ch, msg) {
  const H = S.hincado; H.conf = H.conf || {}; const x = Object.assign({ et: false, cab: false, pun: false, nc: false, obs: '' }, H.conf[c] || {}, ch, { f: today() });
  if (!x.et && !x.cab && !x.pun && !x.nc && !x.obs) delete H.conf[c]; else H.conf[c] = x;
  commit(msg);
}
function hcfBind(el) {
  const t = $('#hcfTodos', el); if (t) t.onchange = () => { HCF.todos = t.checked; render(false); };
  const lbl = { et: 'etiqueta / código', cab: 'color de cabeza', pun: 'color de punta' };
  $$('.hcft input[data-f]', el).forEach((i) => { i.onchange = () => hcfSet(i.dataset.c, { [i.dataset.f]: i.checked }, `Conformidad ${i.dataset.c.replace(/^26050-/, '')}: ${lbl[i.dataset.f]} ${i.checked ? 'OK' : 'sin verificar'}`); });
  $$('[data-ok]', el).forEach((b) => { b.onclick = () => hcfSet(b.dataset.ok, { et: true, cab: true, pun: true, nc: false, obs: '' }, `Conformidad ${b.dataset.ok.replace(/^26050-/, '')}: colores y código conformes`); });
  $$('[data-nc]', el).forEach((b) => { b.onclick = async () => { const c = b.dataset.nc, x = (S.hincado.conf || {})[c] || {}, k = hcat(c) || {};
    const r = await modal({ title: `No conforme · ${c.replace(/^26050-/, '')}`, sub: `Esperado: cabeza ${hColSup(k) || 'sin color'} · punta ${k.color || '–'} · ${k.largo ? fmt(k.largo) + ' mm' : ''}`,
      body: `<div class="form"><label class="full">¿Qué no coincide?<input id="hcO" value="${esc(x.obs || '')}" placeholder="Ej.: punta pintada gris en vez de violeta, etiqueta sin MS7"></label></div>`,
      buttons: [...(x.nc ? [['Quitar no conforme', 'btn', () => 'quitar']] : []), ['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (m) => { const o = $('#hcO', m).value.trim(); if (!o) { $('#hcO', m).focus(); return false; } return o; }]] });
    if (r === 'quitar') hcfSet(c, { nc: false, obs: '' }, `Conformidad ${c.replace(/^26050-/, '')}: se quita el no conforme`);
    else if (r) hcfSet(c, { nc: true, et: false, cab: false, pun: false, obs: r }, `Conformidad ${c.replace(/^26050-/, '')}: NO CONFORME (${r})`); }; });
}
function hcfPdf() {
  const C = S.hincado.conf || {}, { rec, cods } = hcfCods();
  if (!cods.length) { toast('No hay códigos recibidos para listar', { err: true }); return; }
  const ck = (v) => (v ? '<b>√</b>' : '<span style="display:inline-block;width:9px;height:9px;border:1px solid #333"></span>');
  const h = prHead('Conformidad de colores y códigos de hincas', `${cods.length} códigos · ${cods.filter((c) => hcfEst(C[c]) === 'ok').length} conformes · ${cods.filter((c) => hcfEst(C[c]) === 'nc').length} no conformes`)
    + `<table class="tbl stkpdf"><thead><tr><th>Código</th><th>Tipo</th><th>Cabeza esperada</th><th>Punta esperada</th><th class="n">Largo</th><th class="n">Recibidas</th><th>Etiqueta</th><th>Cabeza</th><th>Punta</th><th>Estado</th><th>Fecha</th><th>Observación</th></tr></thead><tbody>
      ${cods.map((c) => { const k = hcat(c) || {}, x = C[c]; return `<tr><td><b>${esc(c.replace(/^26050-/, ''))}</b></td><td>${esc(k.tipo || '')}</td><td>${esc(hColSup(k) || 'sin color')}</td><td>${esc(k.color || '–')}</td><td class="n">${k.largo ? fmt(k.largo) : '–'}</td><td class="n">${fmt(rec[c] || 0)}</td>
        <td style="text-align:center">${ck(x && x.et)}</td><td style="text-align:center">${ck(x && x.cab)}</td><td style="text-align:center">${ck(x && x.pun)}</td><td><b>${HCF_EST[hcfEst(x)][0]}</b></td><td>${x && x.f ? fechaCorta(x.f) : ''}</td><td>${esc((x && x.obs) || '')}</td></tr>`; }).join('')}</tbody></table>
      <p class="hint" style="margin-top:8px">Cabeza: rojo = general suelo normal · azul = general suelo blando · sin color = hinca motor (código con prefijo MS5- / MS7-). La punta identifica el código.</p>
      <div style="display:flex;gap:40px;margin-top:28px;font-size:10px"><div style="flex:1;border-top:1px solid #333;padding-top:3px">Verificó (nombre y firma)</div><div style="flex:1;border-top:1px solid #333;padding-top:3px">Calidad / Jefatura de obra</div><div style="width:120px;border-top:1px solid #333;padding-top:3px">Fecha</div></div>`;
  printHTML(`<div class="stkdoc">${h}</div>`, `Conformidad de colores de hincas ${today()}.pdf`, true);
}

// PW606-1B: en campo la punta es violeta muy oscuro (no negra): se deja el color del manual. Deshace la corrección anterior.
function hCorrigePW606_1B() {
  if (window.VISOR) return; S.migr = S.migr || {}; S.migr.c606b = true; if (S.migr.c606bRev) return; S.migr.c606bRev = true;
  const k = (S.hincado.catalogo || []).find((x) => x.codigo === '26050-PW606-1B');
  if (!k || !(k.color === 'Negro' && k.colorManual === 'Violeta')) { commit(null); return; }
  k.color = 'Violeta'; delete k.colorManual; delete k.colorF;
  const ro = window.READONLY; window.READONLY = false;
  try { commit('Catálogo de hincas: PW606-1B vuelve a punta Violeta (es violeta muy oscuro, no negra)'); } finally { window.READONLY = ro; }
}
// cambia la fecha de un parte de hincado o distribución ya aplicado: corrige lo registrado con la fecha vieja
function hReFechar(p, nf, st) {
  const of = p.fecha, H = (st || S).hincado; if (!of || !nf || of === nf || !H) return 0; let n = 0;
  if (p.tipo === 'htrk') (p.items || []).forEach((x) => {
    const a = (H.avance || {})[x.id];
    if (a) { if (a.hd) { a.hd = a.hd.map((d) => (d === of ? (n++, nf) : d)); const ds = a.hd.slice().sort(); a.f = ds[ds.length - 1]; if (new Set(a.hd).size === 1) delete a.hd; } else if (a.f === of) { a.f = nf; n++; } }
    const r = (H.parc || {})[x.id]; if (r && r.h) r.h = r.h.map((d) => (d === of ? (n++, nf) : d));
  });
  if (p.tipo === 'hdist') (p.items || []).forEach((x) => { const d = (H.dist || {})[x.id]; if (!d) return; if (d.h === of) { d.h = nf; n++; } if (d.t === of) { d.t = nf; n++; } });
  p.fecha = nf; return n;
}
// 23/12/2026: los partes de Emmanuel del hincado y la distribución del domingo 21/12 se cargaron con la fecha del 23/12
function hMigr1223(st) {
  st.migr = st.migr || {}; if (st.migr.hFecha1223) return; st.migr.hFecha1223 = true;
  (st.partes || []).filter((p) => ['pmy02b1m0sgoo', 'pmy02gq3djjym'].includes(p.id) && p.fecha === '2026-12-23').forEach((p) => hReFechar(p, '2026-12-21', st));
}
// en cada carga: la distribución de hincas acompaña al hincado en todos los sectores (como quedó el sector 2)
function hMigrDist(st) { if (st.hincado && window.PLANO) hDistAuto(st); }
// regla: lo que está hincado tuvo sus hincas distribuidas. Todo tracker hincado (completo o a medio) sin la distribución
// registrada queda con las hincas distribuidas en la fecha de su primera hinca, así la distribución nunca queda debajo del hincado
function hDistAuto(st) {
  const H = (st || S).hincado; if (!H || !window.PLANO) return 0; H.dist = H.dist || {};
  const L = distFaltante(st); L.forEach((x) => { H.dist[x.id] = Object.assign({}, H.dist[x.id] || {}, { h: x.f }); }); return L.length;
}
// ---------- correcciones desde el campo («hcorr»): cambiar la fecha o quitar un hincado / una distribución ya registrados ----------
const hcQue = (m) => (m === 'hin' ? 'hincado' : m === 't' ? 'distribución de tubos de torque' : 'distribución de hincas');
const hcItems = (p) => p.items || (p.trk ? [{ trk: p.trk, fAnt: p.fAnt }] : []);
const hcYa = (mat, id) => { const H = S.hincado || {}; return mat === 'hin' ? !!((H.avance || {})[id] || (((H.parc || {})[id] || {}).h || []).some(Boolean)) : !!(((H.dist || {})[id] || {})[mat]); };
function hcParteHTML(p) {
  const L = hcItems(p), no = L.filter((x) => !hcYa(p.mat, x.trk)), bloq = p.mat === 'h' && p.acc === 'quitar' ? L.filter((x) => hcYa('hin', x.trk)) : [];
  return `<div class="pt-row">${hcQue(p.mat)} → ${p.acc === 'quitar' ? '<b style="color:var(--bad)">quitar el registro</b>' : `<b>pasar al ${fechaCorta(p.fNueva)}</b>`} · ${L.length} tracker${L.length > 1 ? 's' : ''}</div>
    <div class="pt-row muted">${L.map((x) => `${esc(x.trk.replace('TRK-', ''))}${x.fAnt ? ` (${fechaCorta(x.fAnt)})` : ''}`).join(' · ')}</div>
    ${no.length ? `<div class="pt-row" style="color:var(--bad)">Ya no figuran registrados: ${no.map((x) => esc(x.trk)).join(', ')}</div>` : ''}${bloq.length ? `<div class="pt-row" style="color:var(--bad)">Están hincados, no se les quita la distribución: ${bloq.map((x) => esc(x.trk)).join(', ')}</div>` : ''}`;
}
function hcAplicarParte(p) {
  const H = S.hincado; H.dist = H.dist || {}; H.avance = H.avance || {}; let n = 0;
  hcItems(p).forEach(({ trk }) => {
    if (p.mat === 'hin') {
      const a = H.avance[trk], r = (H.parc || {})[trk]; if (!a && !(r && r.h)) return;
      if (p.acc === 'quitar') { delete H.avance[trk]; if (H.parc) delete H.parc[trk]; } else { if (a) { a.f = p.fNueva; delete a.hd; } if (r && r.h) r.h = r.h.map((d) => (d ? p.fNueva : d)); } n++;
    } else {
      const d = H.dist[trk]; if (!d || !d[p.mat]) return; if (p.mat === 'h' && p.acc === 'quitar' && hcYa('hin', trk)) return;
      if (p.acc === 'quitar') { delete d[p.mat]; if (!d.h && !d.t) delete H.dist[trk]; } else d[p.mat] = p.fNueva; n++;
    }
  });
  hDistAuto(); return n ? null : 'ninguno de los trackers figura registrado como para corregirlo';
}
// 23/12/2026: en el sector 3 está hincado todo lo distribuido; TRK-120 a 130 tenían las hincas distribuidas (11/12) pero no el hincado.
// Se cargan con la fecha de los trackers de al lado (119 y 131, hincados el 12/12); se puede corregir desde el campo o la oficina.
function hMigr1223b(st) {
  st.migr = st.migr || {}; if (st.migr.hS3_1223) return; st.migr.hS3_1223 = true; const H = st.hincado; if (!H) return; H.avance = H.avance || {};
  for (let i = 120; i <= 130; i++) { const id = 'TRK-' + i; if (H.avance[id] || ((H.parc || {})[id] || {}).h || !((H.dist || {})[id] || {}).h) continue;
    H.avance[id] = { f: '2026-12-12', o: 'Cargado para coincidir con la distribución del sector 3' }; }
}
// 23/12/2026 (corrige la anterior): en el sector 3 se ajusta la distribución al hincado. TRK-120 a 130 no están hincados:
// se les quita la distribución de hincas (y el hincado si la versión 2.65.0 lo había cargado para coincidir)
function hMigr1223c(st) {
  st.migr = st.migr || {}; if (st.migr.hS3_1223c) return; st.migr.hS3_1223c = true; const H = st.hincado; if (!H) return;
  for (let i = 120; i <= 130; i++) { const id = 'TRK-' + i, a = (H.avance || {})[id];
    if (a && /coincidir con la distribución/.test(a.o || '')) delete H.avance[id];
    if (H.avance && H.avance[id] || ((H.parc || {})[id] || {}).h) continue;
    const d = (H.dist || {})[id]; if (d && d.h) { delete d.h; if (!d.t) delete H.dist[id]; } }
}
// 28/12/2026: en el parte de hincado de Emmanuel del 28/12 solo se hincó del TRK-232 al TRK-250 (la distribución del mismo día está bien).
// Se quitan los trackers cargados de más (251 a 254, 307 a 309, 318 a 320, 394 a 396, 404 y 405) y se cargan 232 a 243, que faltaban.
function hMigr1228(st) {
  st.migr = st.migr || {}; if (st.migr.hEmm1228) return; st.migr.hEmm1228 = true; const H = st.hincado; if (!H) return; H.avance = H.avance || {};
  const F = '2026-12-28', ok = []; for (let i = 232; i <= 250; i++) ok.push('TRK-' + i);
  const p = (st.partes || []).find((x) => x.tipo === 'htrk' && x.fecha === F && x.autor === 'emmanuel'); if (!p) return;
  (p.items || []).forEach((x) => { if (ok.includes(x.id)) return; const a = H.avance[x.id];
    if (a && a.f === F && !a.hd) delete H.avance[x.id];
    const r = (H.parc || {})[x.id]; if (r && r.h) { r.h = r.h.map((d) => (d === F ? null : d)); if (!r.h.some(Boolean)) delete H.parc[x.id]; } });
  ok.forEach((id) => { if (!H.avance[id] && !((H.parc || {})[id] || {}).h) H.avance[id] = { f: F, u: 'emmanuel' }; });
  p.items = ok.map((id) => ({ id, todas: true })); p.obs = [p.obs, 'Corregido en oficina 28/12: solo se hincó del 232 al 250'].filter(Boolean).join(' · ');
}
