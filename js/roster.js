/* PSFV-OBE II · Régimen de rotación del personal (roster): 30×10, 21×7 o personalizado.
   Datos: S.roster [{id, _o, per, desde, reg, t, d, ini, obs, por}]  (sync 'ro:')
     cada registro es un tramo: desde esa fecha la persona sigue el régimen t días en obra × d días de descanso,
     arrancando en trabajo (ini 'T': `desde` es el día de subida) o en descanso (ini 'D': `desde` es el primer día de franco).
     Rige el último tramo con desde ≤ fecha; para reprogramar (bajada anticipada, extensión, cambio de régimen) se agrega otro tramo.
   Los días de viaje NO cuentan como descanso: el ciclo es t días en obra + vb de viaje de bajada + d días libres + vs de viaje de subida
   (vb y vs por defecto 1 cada uno). */
const ROS_REG = [['30x10', '30 × 10', 30, 10], ['21x7', '21 × 7', 21, 7], ['custom', 'Personalizado', 0, 0]];
const ROS_COL = { T: '#2e9e6a', D: '#c9d2dc', sub: '#1f6fd1', baj: '#e07b00' };
const rosL = () => (S.roster = S.roster || []);
const rosRegN = (r) => (r.reg === 'custom' ? `${r.t} × ${r.d}` : (ROS_REG.find((x) => x[0] === r.reg) || [0, `${r.t} × ${r.d}`])[1]);
const rosDias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
const rosAdd = (f, n) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
// tramos de una persona (orden por fecha)
const rosTramos = (per) => rosL().filter((r) => r.per === per).sort((a, b) => (a.desde || '').localeCompare(b.desde || '') || (a._o || 0) - (b._o || 0));
function rosTramo(per, f) { const T = rosTramos(per); let x = null; T.forEach((r) => { if (r.desde <= f) x = r; }); return x; }
const rosVb = (r) => (r.vb != null ? r.vb : 1), rosVs = (r) => (r.vs != null ? r.vs : 1);
// estado de una persona un día: { est: 'T' (en obra) | 'V' (viaje) | 'D' (libre) | null, n, de (día y largo del período),
//   sub (primer día en obra), baj (primer día fuera de obra: viaje de bajada o, sin viaje, primer día libre), vb / vs (viaje de bajada / de subida), r }
function rosEstado(per, f) {
  const p = typeof peDe === 'function' ? peDe(per) : null;
  if (p && !perActivo(p, f)) return { est: null };
  const r = rosTramo(per, f); if (!r || !(r.t > 0) || !(r.d >= 0)) return { est: null };
  const vb = rosVb(r), vs = rosVs(r), L = r.t + vb + r.d + vs, k = rosDias(r.desde, f), pos = ((k + (r.ini === 'D' ? r.t + vb : r.ini === 'V' ? r.t + vb + r.d : 0)) % L + L) % L;
  if (pos < r.t) return { est: 'T', n: pos + 1, de: r.t, sub: pos === 0, r };
  if (pos < r.t + vb) return { est: 'V', vb: true, n: pos - r.t + 1, de: vb, baj: pos === r.t, r };
  if (pos < r.t + vb + r.d) return { est: 'D', n: pos - r.t - vb + 1, de: r.d, baj: !vb && pos === r.t, r };
  return { est: 'V', vs: true, n: pos - r.t - vb - r.d + 1, de: vs, viajeSub: pos === r.t + vb + r.d, r };
}
// próxima bajada / subida a partir de una fecha (incluida)
function rosProx(per, f, est, lim = 120) { for (let i = 0; i < lim; i++) { const g = rosAdd(f, i), e = rosEstado(per, g); if (est === 'D' ? e.baj : e.sub) return g; } return ''; }
const rosPersonas = () => [...new Set(rosL().map((r) => r.per))].map((id) => peDe(id)).filter(Boolean);
const rosAutor = () => (typeof USR !== 'undefined' && USR ? USR.nombre : '');
// etiqueta corta para la lista de personal
function rosEtiqueta(per, f) {
  const e = rosEstado(per, f || today()); if (!e.est) return '';
  const tx = e.est === 'T' ? `obra ${e.n}/${e.de}` : e.est === 'V' ? (e.vb ? 'viaje ↓' : 'viaje ↑') : `libre ${e.n}/${e.de}`;
  return `<span class="rostag ${e.est === 'T' ? 'on' : ''}" title="${esc(rosRegN(e.r))} · ${tx}">${esc(rosRegN(e.r))} · ${tx}</span>`;
}

// ---------- pantalla ----------
const rosUi = () => (ui.ros = ui.ros || { mes: today().slice(0, 7), grp: 'cuad', q: '', ver: 'act' });
function vRoster(el) {
  const ro = window.READONLY, U = rosUi(), hoy = today();
  actions(ro ? [['Exportar Excel', 'btn', rosExcel]] : [['Exportar Excel', 'btn', rosExcel], ['+ Asignar régimen', 'btn pri', () => rosAsignar()]]);
  const conR = rosPersonas().filter((p) => U.ver === 'all' || perActivo(p, hoy) || rosTramos(p.id).some((r) => r.desde > hoy));
  const sinR = perL().filter((p) => perActivo(p, hoy) && perAqui(p) && !rosTramos(p.id).length);
  if (!rosL().length) {
    el.innerHTML = `<div class="card empty" style="max-width:780px"><b>Todavía no hay personal con régimen de rotación</b>
      <p class="muted">Acá se arma el <b>roster</b> del personal que viene de afuera: <b>30 × 10</b> (30 días en obra y 10 de descanso), <b>21 × 7</b> o un régimen personalizado. Cargás el primer día en obra de cada uno y el programa calcula solo quién está en obra cada día, las próximas bajadas y subidas (para coordinar pasajes y traslados) y la dotación diaria prevista para el cronograma y los histogramas de personal.</p>
      <p class="muted">La persona tiene que estar dada de alta en <b>Personal</b>. Los días de viaje (bajada y subida) van aparte: no cuentan como días libres. Si alguien baja antes o se queda más días, con <b>Reprogramar</b> se corre su ciclo desde esa fecha.</p>
      ${ro ? '' : `<button class="btn pri" id="rosIni">+ Asignar régimen</button>`}${sinR.length ? `<p class="muted" style="margin-top:10px">${sinR.length} persona${sinR.length > 1 ? 's' : ''} activa${sinR.length > 1 ? 's' : ''} en OBE-II sin régimen (personal local o todavía sin cargar).</p>` : ''}</div>`;
    const b = $('#rosIni', el); if (b) b.onclick = () => rosAsignar();
    return;
  }
  // mes visible
  const [yy, mm] = U.mes.split('-').map(Number), d0 = `${U.mes}-01`, nd = new Date(yy, mm, 0).getDate(), dias = Array.from({ length: nd }, (_, i) => rosAdd(d0, i));
  const enObra = (f) => conR.filter((p) => rosEstado(p.id, f).est === 'T');
  const hoyT = enObra(hoy), hoyD = conR.filter((p) => rosEstado(p.id, hoy).est === 'D'), hoyV = conR.filter((p) => rosEstado(p.id, hoy).est === 'V');
  // movimientos de los próximos 14 días
  const mov = []; for (let i = 0; i < 14; i++) { const f = rosAdd(hoy, i), su = [], ba = []; conR.forEach((p) => { const e = rosEstado(p.id, f); if (e.viajeSub || (e.sub && !rosVs(e.r))) su.push(p); if (e.baj) ba.push(p); }); if (su.length || ba.length) mov.push({ f, su, ba }); }
  const n7 = (k) => mov.filter((m) => rosDias(hoy, m.f) < 7).reduce((a, m) => a + m[k].length, 0);
  // filas agrupadas
  let L = conR.slice(); if (U.q) { const q = U.q.toLowerCase(); L = L.filter((p) => `${p.nombre} ${p.fun} ${(cuDe(p.cuad) || {}).nombre || ''}`.toLowerCase().includes(q)); }
  const gk = (p) => (U.grp === 'reg' ? rosRegN(rosTramo(p.id, hoy) || rosTramos(p.id)[0]) : U.grp === 'cat' ? perCatN(p.cat) : (cuDe(p.cuad) || {}).nombre || 'Sin cuadrilla');
  const G = new Map(); L.sort((a, b) => gk(a).localeCompare(gk(b), 'es') || String(a.nombre).localeCompare(String(b.nombre), 'es')).forEach((p) => { const k = gk(p); if (!G.has(k)) G.set(k, []); G.get(k).push(p); });
  const dow = (f) => new Date(f + 'T12:00:00').getDay(), DL = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
  const celda = (p, f) => { const e = rosEstado(p.id, f); if (!e.est) return `<td class="rc rc-x${f === hoy ? ' hoy' : ''}"></td>`;
    const t = `${p.nombre} · ${fechaCorta(f)} · ${e.est === 'T' ? `en obra, día ${e.n} de ${e.de}${e.sub ? ' (primer día)' : ''}` : e.est === 'V' ? (e.vb ? 'viaje de bajada' : 'viaje de subida') : `libre, día ${e.n} de ${e.de}`}`;
    return `<td class="rc rc-${e.est}${e.vb ? ' vb' : ''}${e.vs ? ' vs' : ''}${e.sub ? ' sub' : ''}${f === hoy ? ' hoy' : ''}" title="${esc(t)}">${e.vb ? '↓' : e.vs ? '↑' : ''}</td>`; };
  const dot = dias.map((f) => enObra(f).length), maxD = Math.max(1, ...dot);
  el.innerHTML = `<div class="kpis k5" style="margin-bottom:14px">${kpi('Con régimen', conR.length, '', 0)}${kpi('En obra hoy', hoyT.length, '', 0)}${kpi('Libres / de viaje hoy', hoyD.length + hoyV.length, hoyV.length ? ` · ${hoyV.length} viajando` : '', 0)}${kpi('Bajan en 7 días', n7('ba'), '', 0)}${kpi('Suben en 7 días', n7('su'), '', 0)}</div>
    <div class="grid g2" style="margin-bottom:14px;align-items:start">
      <div class="card"><h3>Próximos movimientos <span class="muted" style="font-weight:400">· 14 días, para coordinar pasajes y traslados</span></h3>
        ${mov.length ? `<div class="rosmov">${mov.map((m) => `<div class="rmv"><b>${VG_DS ? VG_DS[(dow(m.f) + 6) % 7] : ''} ${fechaCorta(m.f).slice(0, 5)}${m.f === hoy ? ' · hoy' : ''}</b>
          ${m.ba.length ? `<div><span class="rmb baj">↓ bajan</span>${m.ba.map((p) => esc(p.nombre)).join(', ')}</div>` : ''}${m.su.length ? `<div><span class="rmb sub">↑ suben</span>${m.su.map((p) => esc(p.nombre)).join(', ')}</div>` : ''}</div>`).join('')}</div>` : '<p class="muted">Sin subidas ni bajadas en los próximos 14 días.</p>'}
        <p class="hint" style="display:block;margin:8px 0 0">«Bajan» = día de viaje de salida (terminaron su último día en obra). «Suben» = día de viaje de vuelta (entran a obra al día siguiente). Los días de viaje no cuentan como días libres.</p></div>
      <div class="card"><h3>Dotación prevista en obra · ${esc(new Date(yy, mm - 1, 15).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }))}</h3>
        <svg viewBox="0 0 ${nd * 20 + 30} 150" width="100%" style="display:block">${dias.map((f, i) => { const h = (dot[i] / maxD) * 110; return `<rect x="${24 + i * 20}" y="${122 - h}" width="15" height="${Math.max(0.5, h)}" rx="2" fill="${f === hoy ? '#f28e2b' : ROS_COL.T}"><title>${fechaCorta(f)}: ${dot[i]} en obra</title></rect>${dot[i] ? `<text x="${31.5 + i * 20}" y="${118 - h}" font-size="8.5" text-anchor="middle" fill="#334">${dot[i]}</text>` : ''}<text x="${31.5 + i * 20}" y="135" font-size="8" text-anchor="middle" fill="${dow(f) === 0 ? '#b3261e' : '#667'}">${i + 1}</text>`; }).join('')}
          <text x="4" y="12" font-size="9" fill="#667">personas</text></svg>
        <p class="hint" style="display:block;margin:4px 0 0">Solo el personal con régimen cargado. Sirve de base para el histograma de personal del cronograma.</p></div></div>
    <div class="card"><div class="tools" style="margin-bottom:8px"><button class="btn sm" id="rmA">‹</button><b style="min-width:150px;text-align:center">${esc((() => { const t = new Date(yy, mm - 1, 15).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1); })())}</b><button class="btn sm" id="rmS">›</button><button class="btn sm ghost" id="rmH">Hoy</button>
        <div class="seg" id="rgG"><button data-v="cuad">Por cuadrilla</button><button data-v="reg">Por régimen</button><button data-v="cat">Por categoría</button></div>
        <div class="seg" id="rgV"><button data-v="act">Activos</button><button data-v="all">Todos</button></div>
        <input type="search" id="rgQ" placeholder="Buscar…" value="${esc(U.q)}" style="max-width:200px"></div>
      <div class="tblwrap rostbl"><table class="tbl"><thead><tr><th class="rn">Persona</th><th>Régimen</th><th>Hoy</th>${dias.map((f) => `<th class="rd${f === hoy ? ' hoy' : ''}${dow(f) === 0 ? ' dom' : ''}">${DL[dow(f)]}<br>${Number(f.slice(8))}</th>`).join('')}</tr></thead><tbody>
        ${[...G.entries()].map(([g, ps]) => `<tr class="rgh"><td colspan="${dias.length + 3}">${esc(g)} <span class="muted">· ${ps.length}</span></td></tr>${ps.map((p) => { const e = rosEstado(p.id, hoy), r = rosTramo(p.id, hoy) || rosTramos(p.id)[0];
          return `<tr><td class="rn"><a href="#" data-rp="${p.id}">${esc(p.nombre)}</a></td><td style="white-space:nowrap">${esc(rosRegN(r))}</td><td style="white-space:nowrap">${e.est === 'T' ? `<span class="pill p-done">obra ${e.n}/${e.de}</span>` : e.est === 'V' ? `<span class="pill p-warn">${e.vb ? 'viaje ↓' : 'viaje ↑'}</span>` : e.est === 'D' ? `<span class="pill">libre ${e.n}/${e.de}</span>` : `<span class="muted">${r && r.desde > hoy ? 'sube ' + fechaCorta(r.desde).slice(0, 5) : '—'}</span>`}</td>${dias.map((f) => celda(p, f)).join('')}</tr>`; }).join('')}`).join('')}
        <tr class="rgt"><td class="rn"><b>En obra</b></td><td></td><td><b>${hoyT.length}</b></td>${dot.map((n, i) => `<td class="rd${dias[i] === hoy ? ' hoy' : ''}"><b>${n || ''}</b></td>`).join('')}</tr></tbody></table></div>
      <div class="legend" style="margin-top:8px"><span><i style="background:${ROS_COL.T}"></i>En obra</span><span><i style="background:#f4c27a"></i>↓ Viaje de bajada</span><span><i style="background:${ROS_COL.D}"></i>Días libres</span><span><i style="background:#8fb8ef"></i>↑ Viaje de subida</span><span>borde azul = primer día en obra</span></div>
      <p class="hint" style="display:block;margin:6px 0 0">Tocá un nombre para ver sus ciclos, reprogramarlo (bajada anticipada, extensión, cambio de régimen) o quitarle el régimen.</p></div>
    ${sinR.length && !ro ? `<div class="card" style="margin-top:14px"><h3>Activos en OBE-II sin régimen · ${sinR.length}</h3><p class="muted" style="margin:0 0 8px">Personal local o todavía sin cargar.</p><div class="rossin">${sinR.sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es')).map((p) => `<button class="btn sm" data-ra="${p.id}">${esc(p.nombre)}</button>`).join('')}</div></div>` : ''}`;
  const mes = (n) => { const d = new Date(yy, mm - 1 + n, 1); U.mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; render(false); };
  $('#rmA', el).onclick = () => mes(-1); $('#rmS', el).onclick = () => mes(1); $('#rmH', el).onclick = () => { U.mes = hoy.slice(0, 7); render(false); };
  segBind('#rgG', U.grp, (v) => { U.grp = v; render(false); }); segBind('#rgV', U.ver, (v) => { U.ver = v; render(false); });
  const q = $('#rgQ', el); q.oninput = () => { U.q = q.value; clearTimeout(q._t); q._t = setTimeout(() => { render(false); const n = $('#rgQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 300); };
  $$('[data-rp]', el).forEach((a) => { a.onclick = (e) => { e.preventDefault(); rosPersona(a.dataset.rp); }; });
  $$('[data-ra]', el).forEach((b) => { b.onclick = () => rosAsignar([b.dataset.ra]); });
  const w = $('.rostbl', el), th = w && $('th.rd.hoy', w); if (w && th) w.scrollLeft = Math.max(0, th.offsetLeft - 360);
}

// ---------- asignar régimen (una o varias personas) ----------
function rosRegForm(r = {}) {
  const reg = r.reg || '30x10';
  return `<label>Régimen<select name="reg">${ROS_REG.map(([k, n, t, d]) => `<option value="${k}" ${reg === k ? 'selected' : ''}>${n}${t ? ` (${t} días en obra, ${d} libres)` : ''}</option>`).join('')}</select></label>
    <label class="rcus" style="${reg === 'custom' ? '' : 'display:none'}">Días en obra<input type="number" name="t" min="1" max="120" value="${r.t || 14}"></label>
    <label class="rcus" style="${reg === 'custom' ? '' : 'display:none'}">Días libres<input type="number" name="d" min="0" max="60" value="${r.d != null ? r.d : 7}"></label>
    <label>Días de viaje de bajada<input type="number" name="vb" min="0" max="5" value="${r.vb != null ? r.vb : 1}"></label>
    <label>Días de viaje de subida<input type="number" name="vs" min="0" max="5" value="${r.vs != null ? r.vs : 1}"></label>`;
}
function rosRegLeer(b) { const reg = $('select[name=reg]', b).value, x = ROS_REG.find((q) => q[0] === reg), vb = Math.max(0, Math.round(+$('input[name=vb]', b).value || 0)), vs = Math.max(0, Math.round(+$('input[name=vs]', b).value || 0));
  return Object.assign(reg === 'custom' ? { reg, t: Math.round(+$('input[name=t]', b).value), d: Math.round(+$('input[name=d]', b).value) } : { reg, t: x[2], d: x[3] }, { vb, vs }); }
const rosRegBind = (b) => { const s = $('select[name=reg]', b); s.onchange = () => $$('.rcus', b).forEach((x) => { x.style.display = s.value === 'custom' ? '' : 'none'; }); };
async function rosAsignar(pre) {
  if (window.READONLY) return;
  const hoy = today(), act = perL().filter((p) => perActivo(p, hoy) || (p.ingreso && p.ingreso > hoy)).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
  if (!act.length) { toast('Primero dá de alta al personal en Personal', { err: true }); return; }
  const sel = new Set(pre || []);
  const r = await modal({ title: 'Asignar régimen de rotación', sub: 'Elegí las personas, el régimen y el día de subida (primer día en obra)', wide: true,
    body: `<div class="form">${rosRegForm()}
      <label>Primer día en obra (subida)<input type="date" name="f" value="${hoy}"></label>
      <label>Arranca<select name="ini"><option value="T">en obra (la fecha es el primer día en obra)</option><option value="V">viajando a obra (la fecha es el viaje de subida)</option><option value="D">en días libres (la fecha es el primer día libre)</option></select></label>
      <label class="full">Observación<input type="text" name="obs" placeholder="Opcional: de dónde viaja, empresa, etc."></label>
      <div class="full"><div class="tools" style="margin:0 0 6px"><b>Personas</b><input type="search" id="raQ" placeholder="Buscar…" style="max-width:200px"><button type="button" class="btn sm ghost" id="raT">Todas las visibles</button><span class="muted" id="raN"></span></div>
        <div class="rosper">${act.map((p) => { const ya = rosTramos(p.id).length; return `<label class="rmchk" data-n="${esc((p.nombre + ' ' + ((cuDe(p.cuad) || {}).nombre || '')).toLowerCase())}"><input type="checkbox" value="${p.id}" ${sel.has(p.id) ? 'checked' : ''}> ${esc(p.nombre)} <small class="muted">${esc((cuDe(p.cuad) || {}).nombre || perCatN(p.cat))}${ya ? ' · ya tiene régimen' : ''}</small></label>`; }).join('')}</div></div></div>`,
    onOpen: (b) => { rosRegBind(b); const upd = () => { $('#raN', b).textContent = `${$$('.rosper input:checked', b).length} elegida(s)`; };
      $$('.rosper input', b).forEach((x) => { x.onchange = upd; }); upd();
      $('#raQ', b).oninput = (e) => { const q = e.target.value.toLowerCase(); $$('.rosper label', b).forEach((l) => { l.style.display = !q || l.dataset.n.includes(q) ? '' : 'none'; }); };
      $('#raT', b).onclick = () => { $$('.rosper label', b).forEach((l) => { if (l.style.display !== 'none') $('input', l).checked = true; }); upd(); }; },
    buttons: [['Cancelar', 'btn', () => null], ['Asignar', 'btn pri', (b) => { const ids = $$('.rosper input:checked', b).map((x) => x.value), g = rosRegLeer(b);
      if (!ids.length) { toast('Elegí al menos una persona', { err: true }); return false; }
      if (!(g.t > 0) || !(g.d >= 0)) { toast('Revisá los días del régimen', { err: true }); return false; }
      return Object.assign(g, { ids, desde: $('input[name=f]', b).value || hoy, ini: $('select[name=ini]', b).value, obs: $('input[name=obs]', b).value.trim() }); }]] });
  if (!r) return;
  r.ids.forEach((per, i) => rosL().push({ id: uid('ro'), _o: Date.now() + i, per, desde: r.desde, reg: r.reg, t: r.t, d: r.d, vb: r.vb, vs: r.vs, ini: r.ini, obs: r.obs, por: rosAutor() }));
  commit(`Roster: ${r.ids.length} persona${r.ids.length > 1 ? 's' : ''} con régimen ${r.reg === 'custom' ? `${r.t}×${r.d}` : r.reg.replace('x', '×')} desde ${fechaCorta(r.desde)}`);
}
// ficha de una persona: tramos, próximos movimientos, reprogramar y quitar
async function rosPersona(per) {
  const p = peDe(per); if (!p) return; const ro = window.READONLY, hoy = today(), T = rosTramos(per), e = rosEstado(per, hoy);
  const pb = rosProx(per, hoy, 'D'), ps = rosProx(per, hoy, 'T');
  const r = await modal({ title: p.nombre, sub: `${perCatN(p.cat)} · ${(cuDe(p.cuad) || {}).nombre || 'sin cuadrilla'}`, wide: true,
    body: `<p>${e.est === 'T' ? `<b>En obra</b>, día ${e.n} de ${e.de}` : e.est === 'V' ? `<b>${e.vb ? 'Viaje de bajada' : 'Viaje de subida'}</b>` : e.est === 'D' ? `<b>Días libres</b>, día ${e.n} de ${e.de}` : 'Sin régimen vigente hoy'}${pb ? ` · próxima bajada <b>${fechaCorta(pb)}</b>` : ''}${ps ? ` · próxima subida <b>${fechaCorta(ps)}</b>` : ''}</p>
      <div class="tblwrap"><table class="tbl"><thead><tr><th>Desde</th><th>Régimen</th><th>Viajes</th><th>Arranca</th><th>Observación</th><th>Cargó</th>${ro ? '' : '<th></th>'}</tr></thead><tbody>
      ${T.map((x) => `<tr><td>${fechaCorta(x.desde)}</td><td>${esc(rosRegN(x))}</td><td>${rosVb(x)} + ${rosVs(x)} días</td><td>${x.ini === 'D' ? 'días libres' : x.ini === 'V' ? 'viaje de subida' : 'en obra'}</td><td style="white-space:normal">${esc(x.obs || '')}</td><td>${esc(x.por || '')}</td>${ro ? '' : `<td><button class="btn sm ghost" data-rx="${x.id}" title="Borrar este tramo">✕</button></td>`}</tr>`).join('')}</tbody></table></div>
      ${ro ? '' : `<h4 style="margin:14px 0 6px">Reprogramar desde una fecha</h4><p class="muted" style="margin:0 0 8px">Para una bajada anticipada, una extensión o un cambio de régimen: desde esa fecha el ciclo vuelve a contar.</p>
      <div class="form">${rosRegForm(e.r || T[T.length - 1])}<label>Desde<input type="date" name="f" value="${hoy}"></label>
        <label>Ese día<select name="ini"><option value="T">está en obra (día 1 del período en obra)</option><option value="V">viaja a obra (viaje de subida)</option><option value="D">empieza sus días libres</option></select></label>
        <label class="full">Motivo<input type="text" name="obs" placeholder="Bajada anticipada, extensión, cambio de régimen…"></label></div>`}`,
    onOpen: (b) => { if (!ro) rosRegBind(b); $$('[data-rx]', b).forEach((x) => { x.onclick = async () => { const t = rosL().find((q) => q.id === x.dataset.rx); if (!t) return;
      const mx = $('.mx', b) || $('#modal .mx'); if (mx) mx.click(); S.roster = rosL().filter((q) => q.id !== t.id); commit(`Roster: borrado el tramo de ${p.nombre} desde ${fechaCorta(t.desde)}`); }; }); },
    buttons: ro ? [['Cerrar', 'btn', () => null]] : [['Cerrar', 'btn', () => null], ['Reprogramar', 'btn pri', (b) => { const g = rosRegLeer(b);
      if (!(g.t > 0) || !(g.d >= 0)) { toast('Revisá los días del régimen', { err: true }); return false; }
      return Object.assign(g, { desde: $('input[name=f]', b).value || hoy, ini: $('select[name=ini]', b).value, obs: $('input[name=obs]', b).value.trim() }); }]] });
  if (!r) return;
  rosL().push({ id: uid('ro'), _o: Date.now(), per, desde: r.desde, reg: r.reg, t: r.t, d: r.d, vb: r.vb, vs: r.vs, ini: r.ini, obs: r.obs, por: rosAutor() });
  commit(`Roster: ${p.nombre} reprogramado desde ${fechaCorta(r.desde)} (${r.ini === 'D' ? 'días libres' : r.ini === 'V' ? 'viaje de subida' : 'en obra'}, ${r.t}×${r.d} + viajes ${r.vb}+${r.vs})`);
}

// ---------- Excel: planilla del mes y dotación por día ----------
async function rosExcel() {
  const U = rosUi(), [yy, mm] = U.mes.split('-').map(Number), d0 = `${U.mes}-01`, nd = new Date(yy, mm, 0).getDate(), dias = Array.from({ length: nd }, (_, i) => rosAdd(d0, i));
  const P = rosPersonas().sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
  const a = [['Persona', 'Categoría', 'Cuadrilla', 'Régimen'].concat(dias.map((f) => Number(f.slice(8))), ['Días en obra'])];
  P.forEach((p) => { const r = rosTramo(p.id, dias[nd - 1]) || rosTramos(p.id)[0], row = dias.map((f) => { const e = rosEstado(p.id, f); return e.est === 'T' ? (e.sub ? 'S' : 'T') : e.est === 'V' ? (e.vb ? 'VB' : 'VS') : e.est === 'D' ? 'L' : ''; });
    a.push([p.nombre, perCatN(p.cat), (cuDe(p.cuad) || {}).nombre || '', rosRegN(r)].concat(row, [row.filter((x) => x === 'T' || x === 'S').length])); });
  a.push(['En obra', '', '', ''].concat(dias.map((f) => P.filter((p) => rosEstado(p.id, f).est === 'T').length), ['']));
  a.push([]); a.push(['Referencias: T = en obra · S = primer día en obra · VB = viaje de bajada · L = día libre · VS = viaje de subida']);
  const t = [['Persona', 'Desde', 'Régimen', 'Días en obra', 'Días libres', 'Viaje de bajada (días)', 'Viaje de subida (días)', 'Arranca', 'Observación', 'Cargó']].concat(rosL().slice().sort((x, y) => (x.desde || '').localeCompare(y.desde || '')).map((r) => [(peDe(r.per) || {}).nombre || r.per, r.desde, rosRegN(r), r.t, r.d, rosVb(r), rosVs(r), r.ini === 'D' ? 'días libres' : r.ini === 'V' ? 'viaje de subida' : 'en obra', r.obs || '', r.por || '']));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(a), 'Roster ' + U.mes); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(t), 'Tramos');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Roster ${U.mes}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel exportado', { action: ['Abrir', () => window.api.openPath(p)] });
}
