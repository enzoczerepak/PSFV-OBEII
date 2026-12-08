/* PSFV-OBE II · Hincado de inversores: hincas de soporte de cada inversor en campo, por STS.
   Datos: S.hincInv = { cfg: { n }, t: { [inversor]: { h: [fecha | null por hinca], n?, o, u } } } · sync 'hvc' (cfg) y 'hv:<inversor>'.
   Se registra tocando las hincas de cada inversor (o el inversor entero) con la fecha elegida; desde la app de campo llega como parte «hinv». */
const HVUI = { fecha: null, sts: 'all' };
const hvS = () => { const T = (S.hincInv = S.hincInv || {}); T.cfg = T.cfg || { n: 2 }; T.t = T.t || {}; return T; };
const hvInv = () => (window.PLANO ? window.PLANO.inv : []).slice().sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true }));
const hvSts = (id) => 'STS ' + ((/^TX(\d+)/i.exec(id) || [])[1] || '?');
const hvRec = (id) => ((S.hincInv || {}).t || {})[id] || null;
const hvN = (id) => { const r = hvRec(id); return (r && r.n) || ((S.hincInv || {}).cfg || {}).n || 2; };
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
  actions([['Exportar Excel', 'btn', hvExcel], ['Exportar PDF', 'btn', hvPdf], ...(ro ? [] : [['Hincas por inversor', 'btn', hvCfg]])]);
  if (!I.n) { el.innerHTML = '<div class="card empty"><b>Sin inversores en el plano</b></div>'; return; }
  const pc = (a, b) => (b ? (a / b) * 100 : 0), stsL = [...I.sts.keys()].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  el.innerHTML = `<div class="tz">
    <div class="tzk"><div><small>Inversores con hincas completas</small><b>${I.inv}</b><span>de ${I.n} · ${fmt(pc(I.inv, I.n), 1)} %</span><i class="tzbar"><i style="width:${pc(I.inv, I.n).toFixed(1)}%"></i></i></div>
      <div><small>Hincas hincadas</small><b>${I.h}</b><span>de ${I.tot} (${(S.hincInv || {}).cfg ? hvS().cfg.n : 2} por inversor)</span></div>
      <div><small>Hoy</small><b>${I.hoy}</b><span>hincas registradas el ${fechaCorta(today())}</span></div>
      <div><small>Por STS</small><b style="font-size:14px;line-height:1.7">${stsL.map((s) => `${s.replace('STS ', 'S')}: ${I.sts.get(s).comp}/${I.sts.get(s).n}`).join(' · ')}</b></div></div>
    ${ro ? '' : `<div class="card hvbar"><label>Fecha de hincado <input type="date" id="hvF" value="${HVUI.fecha}"></label><span class="muted">Tocá un cuadradito para marcar esa hinca, o el nombre del inversor para marcar todas sus hincas. Tocá de nuevo para desmarcar.</span></div>`}
    <div class="seg" id="hvS" style="margin-bottom:12px"><button data-v="all">Todos</button>${stsL.map((s) => `<button data-v="${s}">${s}</button>`).join('')}</div>
    ${stsL.filter((s) => HVUI.sts === 'all' || HVUI.sts === s).map((s) => { const q = I.sts.get(s);
      return `<div class="card hvsts"><div class="hvh"><b>${s}</b><span class="muted">${q.comp}/${q.n} inversores · ${q.h}/${q.tot} hincas</span><i class="tzbar" style="flex:1;max-width:240px"><i class="${q.comp >= q.n ? 'comp' : 'par'}" style="width:${pc(q.h, q.tot).toFixed(1)}%"></i></i></div>
        <div class="hvgrid">${I.L.filter((v) => hvSts(v.id) === s).map((v) => { const r = hvRec(v.id) || {}, n = hvN(v.id), c = hvHechas(v.id), ult = (r.h || []).filter(Boolean).sort().pop();
          return `<div class="hvt ${c >= n ? 'ok' : c ? 'par' : ''}" data-i="${v.id}"><button class="hvn" title="Marcar o desmarcar todas las hincas">${esc(v.id.replace(/^TX\d+-/, ''))}</button>
            <div class="hvp">${Array.from({ length: n }, (_, i) => `<button class="hvq ${r.h && r.h[i] ? 'on' : ''}" data-p="${i}" title="Hinca ${i + 1}${r.h && r.h[i] ? ' · ' + fechaCorta(r.h[i]) : ''}">${i + 1}</button>`).join('')}</div>
            <small>${c}/${n}${ult ? ' · ' + fechaCorta(ult).slice(0, 5) : ''}${r.o ? ' · 📝' : ''}</small>${ro ? '' : '<button class="hvm" title="Observación y cantidad de hincas">⋯</button>'}</div>`; }).join('')}</div></div>`; }).join('')}</div>`;
  segBind('#hvS', HVUI.sts, (v) => { HVUI.sts = v; render(false); });
  if (ro) return;
  const f = $('#hvF', el); f.onchange = () => { HVUI.fecha = f.value || today(); };
  $$('.hvt', el).forEach((t) => { const id = t.dataset.i;
    $('.hvn', t).onclick = () => { const todo = hvHechas(id) >= hvN(id); hvMarcar(id, null, HVUI.fecha, !todo); commit(`Hincado de inversores: ${id} ${todo ? 'desmarcado' : 'hincas completas'}`); };
    $$('.hvq', t).forEach((b) => { b.onclick = () => { const p = Number(b.dataset.p), on = b.classList.contains('on'); hvMarcar(id, p, HVUI.fecha, !on); commit(`Hincado de inversores: ${id} hinca ${p + 1} ${on ? 'desmarcada' : 'hincada'}`); }; });
    $('.hvm', t).onclick = () => hvEditar(id); });
}
async function hvEditar(id) {
  const r = hvRec(id) || {}, n = hvN(id);
  const res = await modal({ title: id, sub: hvSts(id) + ' · hincas de soporte del inversor', body: `<div class="form"><label>Cantidad de hincas de este inversor<input type="number" name="n" min="1" max="8" value="${n}"></label>
      ${Array.from({ length: n }, (_, i) => `<label>Hinca ${i + 1} · fecha<input type="date" name="h${i}" value="${(r.h && r.h[i]) || ''}"></label>`).join('')}
      <label class="full">Observación<textarea name="o" placeholder="Ej.: rechazo a 1,2 m, se reubicó…">${esc(r.o || '')}</textarea></label></div>`,
    buttons: [['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (b) => ({ n: Math.max(1, Math.min(8, Number($('[name=n]', b).value) || n)), h: Array.from({ length: n }, (_, i) => $(`[name=h${i}]`, b).value || null), o: $('[name=o]', b).value.trim() })]] });
  if (!res) return;
  const T = hvS(), x = Object.assign({}, T.t[id] || {}); x.h = res.h.slice(0, res.n); while (x.h.length < res.n) x.h.push(null);
  if (res.n !== T.cfg.n) x.n = res.n; else delete x.n; if (res.o) x.o = res.o; else delete x.o;
  if (!x.h.some(Boolean) && !x.o && !x.n) delete T.t[id]; else T.t[id] = x;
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
  const F = hvFilas(), mx = Math.max(...F.map((f) => f.n)), wb = XLSX.utils.book_new();
  const a = [['STS', 'Inversor', 'Hincas', 'Hincadas', 'Estado', ...Array.from({ length: mx }, (_, i) => `Hinca ${i + 1}`), 'Observaciones', 'Cargó']];
  F.forEach((f) => a.push([f.sts, f.id, f.n, f.c, f.c >= f.n ? 'Completo' : f.c ? 'En curso' : 'Pendiente', ...Array.from({ length: mx }, (_, i) => (i < f.n ? f.h[i] || '' : '—')), f.o, f.u]));
  const ws = XLSX.utils.aoa_to_sheet(a); ws['!cols'] = [7, 12, 8, 9, 11, ...Array(mx).fill(11), 30, 14].map((w) => ({ wch: w })); XLSX.utils.book_append_sheet(wb, ws, 'Hincado de inversores');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Hincado de inversores ${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel guardado', { action: ['Abrir', () => window.api.openPath(p)] });
}
function hvPdf() {
  const F = hvFilas(), I = hvInfo(), mx = Math.max(...F.map((f) => f.n));
  let h = prHead('Hincado de inversores', `Al ${fechaCorta(today())} · ${I.inv} de ${I.n} inversores completos · ${I.h} de ${I.tot} hincas`);
  [...new Set(F.map((f) => f.sts))].forEach((s) => { const L = F.filter((f) => f.sts === s);
    h += `<div class="tzpb"><h3>${s} <span class="muted" style="font-weight:400">· ${L.filter((f) => f.c >= f.n).length}/${L.length} inversores</span></h3><table class="tbl tzpt" style="width:100%"><thead><tr><th>Inversor</th>${Array.from({ length: mx }, (_, i) => `<th>Hinca ${i + 1}</th>`).join('')}<th>Estado</th><th>Observaciones</th></tr></thead><tbody>
      ${L.map((f) => `<tr><td><b>${esc(f.id)}</b></td>${Array.from({ length: mx }, (_, i) => `<td>${i >= f.n ? '—' : f.h[i] ? '✓ ' + fechaCorta(f.h[i]) : '☐'}</td>`).join('')}<td>${f.c >= f.n ? '<b>Completo</b>' : f.c ? 'En curso' : 'Pendiente'}</td><td>${esc(f.o)}</td></tr>`).join('')}</tbody></table></div>`; });
  printHTML(`<div class="stkdoc">${h}</div>`, `Hincado de inversores ${today()}.pdf`, false);
}
// ---------- parte de la app de campo ----------
function hvParteHTML(p) {
  const it = p.items || [];
  return `<div class="muted">${it.length} inversor${it.length > 1 ? 'es' : ''}: ${it.map((x) => `<b>${esc(x.id)}</b> ${x.todas ? 'todas las hincas' : 'hinca' + (x.p.length > 1 ? 's ' : ' ') + x.p.map((q) => q + 1).join(', ')}`).join(' · ')}</div>`;
}
function hvAplicarParte(p) {
  const ids = new Set(hvInv().map((v) => v.id)); let n = 0;
  (p.items || []).forEach((x) => { if (!ids.has(x.id)) return; if (x.todas) hvMarcar(x.id, null, p.fecha || today(), true); else (x.p || []).forEach((q) => hvMarcar(x.id, q, p.fecha || today(), true));
    if (p.obs) { const r = hvS().t[x.id]; if (r) r.o = p.obs; } if (p.autor && hvS().t[x.id]) hvS().t[x.id].u = p.autor; n++; });
  return n ? null : 'ningún inversor válido';
}
