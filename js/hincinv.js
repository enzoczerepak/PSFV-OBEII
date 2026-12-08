/* PSFV-OBE II · Hincado de inversores: hincas de soporte de cada inversor en campo, por STS.
   Datos: S.hincInv = { cfg: { n }, t: { [inversor]: { h: [fecha | null por hinca], n?, o, u } } } · sync 'hvc' (cfg) y 'hv:<inversor>'.
   Se registra tocando las hincas de cada inversor (o el inversor entero) con la fecha elegida; desde la app de campo llega como parte «hinv». */
const HVUI = { fecha: null, sts: 'all' };
const hvS = () => { const T = (S.hincInv = S.hincInv || {}); T.cfg = T.cfg || { n: 2 }; T.t = T.t || {}; return T; };
const hvInv = () => (window.PLANO ? window.PLANO.inv : []).slice().sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true }));
const hvSts = (id) => 'STS ' + ((/^TX(\d+)/i.exec(id) || [])[1] || '?');
const hvRec = (id) => ((S.hincInv || {}).t || {})[id] || null;
const hvN = (id) => { const r = hvRec(id); return (r && r.n) || ((S.hincInv || {}).cfg || {}).n || 2; };
const hvFecha = (id) => { const r = hvRec(id); return r && r.h && hvHechas(id) >= hvN(id) ? r.h.filter(Boolean).sort().pop() : null; };
const hvHechas = (id) => { const r = hvRec(id), n = hvN(id); return r && r.h ? r.h.slice(0, n).filter(Boolean).length : 0; };
function hvInfo() {
  const L = hvInv(), sts = new Map(); let inv = 0, h = 0, tot = 0, hoy = 0; const d = today();
  L.forEach((v) => { const n = hvN(v.id), c = hvHechas(v.id), q = sts.get(hvSts(v.id)) || sts.set(hvSts(v.id), { n: 0, comp: 0, h: 0, tot: 0 }).get(hvSts(v.id));
    tot += n; h += c; q.n++; q.tot += n; q.h += c; if (c >= n) { inv++; q.comp++; } const r = hvRec(v.id); if (r && r.h) hoy += r.h.filter((x) => x === d).length; });
  return { L, sts, inv, h, tot, hoy, n: L.length };
}
// pone o saca la fecha en una hinca (pos 0..n-1) o en todas (pos = null)
function hvMarcar(id, pos, fecha, poner) {
  const T = hvS(), n = hvN(id), r = Object.assign({}, T.t[id] || {}); r.h = (r.h || []).slice(); while (r.h.length < n) r.h.push(null);
  for (let i = 0; i < n; i++) if (pos == null || i === pos) r.h[i] = poner ? r.h[i] || fecha : null;
  r.u = (typeof USR !== 'undefined' && USR ? USR.nombre : '') || r.u || '';
  if (!r.h.some(Boolean) && !r.o && !r.n) delete T.t[id]; else T.t[id] = r;
}
function vHincInv(el) {
  const ro = window.READONLY, I = hvInfo(); if (!HVUI.fecha) HVUI.fecha = today();
  actions([['Exportar Excel', 'btn', hvExcel], ['Exportar PDF', 'btn', hvPdf]]);
  if (!I.n) { el.innerHTML = '<div class="card empty"><b>Sin inversores en el plano</b></div>'; return; }
  const pc = (a, b) => (b ? (a / b) * 100 : 0), stsL = [...I.sts.keys()].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  el.innerHTML = `<div class="tz">
    <div class="tzk"><div><small>Inversores con hincas completas</small><b>${I.inv}</b><span>de ${I.n} · ${fmt(pc(I.inv, I.n), 1)} %</span><i class="tzbar"><i style="width:${pc(I.inv, I.n).toFixed(1)}%"></i></i></div>
      <div><small>Pendientes</small><b>${I.n - I.inv}</b><span>inversores sin hincar</span></div>
      <div><small>Hoy</small><b>${I.L.filter((v) => hvFecha(v.id) === today()).length}</b><span>inversores hincados el ${fechaCorta(today())}</span></div>
      <div><small>Por STS</small><b style="font-size:14px;line-height:1.7">${stsL.map((s) => `${s.replace('STS ', 'S')}: ${I.sts.get(s).comp}/${I.sts.get(s).n}`).join(' · ')}</b></div></div>
    ${ro ? '' : `<div class="card hvbar"><label>Fecha de hincado <input type="date" id="hvF" value="${HVUI.fecha}"></label><span class="muted">Tocá el inversor para registrarlo como hincado (sus dos hincas) con esta fecha. Tocá de nuevo para desmarcarlo.</span></div>`}
    <div class="seg" id="hvS" style="margin-bottom:12px"><button data-v="all">Todos</button>${stsL.map((s) => `<button data-v="${s}">${s}</button>`).join('')}</div>
    ${stsL.filter((s) => HVUI.sts === 'all' || HVUI.sts === s).map((s) => { const q = I.sts.get(s);
      return `<div class="card hvsts"><div class="hvh"><b>${s}</b><span class="muted">${q.comp}/${q.n} inversores hincados</span><i class="tzbar" style="flex:1;max-width:240px"><i class="${q.comp >= q.n ? 'comp' : 'par'}" style="width:${pc(q.comp, q.n).toFixed(1)}%"></i></i></div>
        <div class="hvgrid">${I.L.filter((v) => hvSts(v.id) === s).map((v) => { const r = hvRec(v.id) || {}, f = hvFecha(v.id);
          return `<div class="hvt hv1 ${f ? 'ok' : ''}" data-i="${v.id}"><button class="hvn hvb" title="${f ? 'Hincado el ' + fechaCorta(f) + ' · tocá para desmarcar' : 'Marcar como hincado'}"><b>${esc(v.id.replace(/^TX\d+-/, ''))}</b><span>${f ? '✓ ' + fechaCorta(f).slice(0, 5) : 'pendiente'}</span></button>${r.o ? '<small>📝 ' + esc(r.o) + '</small>' : ''}${ro ? '' : '<button class="hvm" title="Fecha y observación">⋯</button>'}</div>`; }).join('')}</div></div>`; }).join('')}</div>`;
  segBind('#hvS', HVUI.sts, (v) => { HVUI.sts = v; render(false); });
  if (ro) return;
  const f = $('#hvF', el); f.onchange = () => { HVUI.fecha = f.value || today(); };
  $$('.hvt', el).forEach((t) => { const id = t.dataset.i;
    $('.hvn', t).onclick = () => { const ya = !!hvFecha(id); hvMarcar(id, null, HVUI.fecha, !ya); commit(`Hincado de inversores: ${id} ${ya ? 'desmarcado' : 'hincado el ' + fechaCorta(HVUI.fecha)}`); };
    $('.hvm', t).onclick = () => hvEditar(id); });
}
async function hvEditar(id) {
  const r = hvRec(id) || {}, f = hvFecha(id);
  const res = await modal({ title: id, sub: hvSts(id) + ' · hincado del inversor (sus dos hincas)', body: `<div class="form"><label>Fecha de hincado<input type="date" name="f" value="${f || ''}"></label><label class="full">Observación<textarea name="o" placeholder="Ej.: rechazo a 1,2 m, se reubicó…">${esc(r.o || '')}</textarea></label></div><p class="hint">Dejá la fecha vacía para marcarlo como pendiente.</p>`,
    buttons: [['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (b) => ({ f: $('[name=f]', b).value || null, o: $('[name=o]', b).value.trim() })]] });
  if (!res) return;
  const T = hvS(), n = hvN(id), x = Object.assign({}, T.t[id] || {}); x.h = Array.from({ length: n }, () => res.f);
  if (res.o) x.o = res.o; else delete x.o;
  if (!res.f && !x.o && !x.n) delete T.t[id]; else T.t[id] = x;
  commit(`Hincado de inversores: ${id} actualizado`);
}
async function hvCfg() {
  const c = hvS().cfg;
  const r = await modal({ title: 'Hincas por inversor', sub: 'Cantidad de hincas de soporte de cada inversor (se puede cambiar en un inversor puntual con ⋯)', body: `<div class="form"><label>Hincas por inversor<input type="number" name="n" min="1" max="8" value="${c.n}"></label></div>`,
    buttons: [['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (b) => Number($('[name=n]', b).value)]] });
  if (!(r >= 1 && r <= 8)) return; hvS().cfg = Object.assign({}, c, { n: r }); commit(`Hincado de inversores: ${r} hincas por inversor`);
}
function hvFilas() { return hvInv().map((v) => { const r = hvRec(v.id) || {}, n = hvN(v.id), c = hvHechas(v.id); return { id: v.id, sts: hvSts(v.id), n, c, h: (r.h || []).slice(0, n), o: r.o || '', u: r.u || '' }; }); }
async function hvExcel() {
  const F = hvFilas(), wb = XLSX.utils.book_new();
  const a = [['STS', 'Inversor', 'Estado', 'Fecha de hincado', 'Observaciones', 'Cargó']];
  F.forEach((f) => { const d = hvFecha(f.id); a.push([f.sts, f.id, d ? 'Hincado' : 'Pendiente', d || '', f.o, f.u]); });
  const ws = XLSX.utils.aoa_to_sheet(a); ws['!cols'] = [7, 12, 11, 15, 34, 14].map((w) => ({ wch: w })); XLSX.utils.book_append_sheet(wb, ws, 'Hincado de inversores');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Hincado de inversores ${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel guardado', { action: ['Abrir', () => window.api.openPath(p)] });
}
function hvPdf() {
  const F = hvFilas(), I = hvInfo();
  let h = prHead('Hincado de inversores', `Al ${fechaCorta(today())} · ${I.inv} de ${I.n} inversores hincados`);
  [...new Set(F.map((f) => f.sts))].forEach((s) => { const L = F.filter((f) => f.sts === s);
    h += `<div class="tzpb"><h3>${s} <span class="muted" style="font-weight:400">· ${L.filter((f) => hvFecha(f.id)).length}/${L.length} inversores hincados</span></h3><table class="tbl tzpt" style="width:100%"><thead><tr><th>Inversor</th><th>Estado</th><th>Fecha de hincado</th><th>Observaciones</th></tr></thead><tbody>
      ${L.map((f) => { const d = hvFecha(f.id); return `<tr><td><b>${esc(f.id)}</b></td><td>${d ? '<b>✓ Hincado</b>' : '☐ Pendiente'}</td><td>${d ? fechaCorta(d) : ''}</td><td>${esc(f.o)}</td></tr>`; }).join('')}</tbody></table></div>`; });
  printHTML(`<div class="stkdoc">${h}</div>`, `Hincado de inversores ${today()}.pdf`, false);
}
// ---------- parte de la app de campo ----------
function hvParteHTML(p) {
  const it = p.items || [];
  return `<div class="muted">${it.length} inversor${it.length > 1 ? 'es' : ''} hincado${it.length > 1 ? 's' : ''}: ${it.map((x) => `<b>${esc(x.id)}</b>${hvFecha(x.id) ? ' <span style="color:#8a5a00">(ya figuraba hincado)</span>' : ''}`).join(' · ')}</div>`;
}
function hvAplicarParte(p) {
  const ids = new Set(hvInv().map((v) => v.id)); let n = 0;
  (p.items || []).forEach((x) => { if (!ids.has(x.id)) return; if (x.todas) hvMarcar(x.id, null, p.fecha || today(), true); else (x.p || []).forEach((q) => hvMarcar(x.id, q, p.fecha || today(), true));
    if (p.obs) { const r = hvS().t[x.id]; if (r) r.o = p.obs; } if (p.autor && hvS().t[x.id]) hvS().t[x.id].u = p.autor; n++; });
  return n ? null : 'ningún inversor válido';
}
// ---------- carga del hincado de la semana del 30/11 (pedido del 08/12/2026) ----------
// STS 2: miércoles 02/12 y jueves 03/12 · STS 3: jueves 03/12 y viernes 04/12. Los inversores de cada STS se reparten entre sus dos días
// en proporción a las horas de hincadora registradas (el jueves se divide entre los dos STS). Solo toca inversores sin registro.
function hvCargaSemana() {
  if (window.VISOR || window.READONLY) return null;
  S.migr = S.migr || {}; if (S.migr.hv1202) return null;
  const D = ['2026-12-02', '2026-12-03', '2026-12-04'];
  let eq = [], H = [0, 0, 0];
  try { eq = maqL().filter((m) => /hinc/i.test(`${m.descripcion || ''} ${m.tipo || ''} ${m.marca || ''} ${m.modelo || ''}`)); H = D.map((d) => eq.reduce((a, m) => a + (Number(horasDia(m.id, d)) || 0), 0)); } catch (_) { H = [0, 0, 0]; }
  const L2 = hvInv().filter((v) => hvSts(v.id) === 'STS 2'), L3 = hvInv().filter((v) => hvSts(v.id) === 'STS 3');
  let w2, f3, base;
  if (H[0] > 0 && H[1] > 0 && H[2] > 0) {
    // horas del jueves para STS 2 (x) tales que el ritmo inversores/hora sea parejo en los dos STS
    const n2 = L2.length, n3 = L3.length, x = Math.max(0, Math.min(H[1], (n2 * (H[1] + H[2]) - n3 * H[0]) / (n2 + n3)));
    w2 = Math.round((n2 * H[0]) / (H[0] + x || 1)); f3 = Math.round((n3 * H[2]) / (H[1] - x + H[2] || 1)); base = 'horas de hincadora';
  } else { w2 = Math.ceil(L2.length / 2); f3 = Math.floor(L3.length / 2); base = 'mitad y mitad (no se encontraron horas de hincadora en los tres días)'; }
  const asig = []; L2.forEach((v, i) => asig.push([v.id, i < w2 ? D[0] : D[1]])); L3.forEach((v, i) => asig.push([v.id, i < L3.length - f3 ? D[1] : D[2]]));
  let n = 0; const T = hvS();
  asig.forEach(([id, f]) => { if (hvHechas(id)) return; const k = hvN(id); T.t[id] = Object.assign({}, T.t[id] || {}, { h: Array.from({ length: k }, () => f), u: 'carga 08/12 (horas de hincadora)' }); n++; });
  S.migr.hv1202 = true;
  const res = { n, H, base, eq: eq.map((m) => m.interno || m.descripcion), w2, t2: L2.length - w2, t3: L3.length - f3, f3 };
  if (n) commit(`Hincado de inversores cargado: STS 2 → ${w2} el mié 02/12 y ${res.t2} el jue 03/12 · STS 3 → ${res.t3} el jue 03/12 y ${f3} el vie 04/12 (reparto según ${base}${H.some((x) => x) ? `: hincadora ${fmt(H[0], 1)} h / ${fmt(H[1], 1)} h / ${fmt(H[2], 1)} h` : ''})`);
  return res;
}
