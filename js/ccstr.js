/* PSFV-OBE II · Cable solar por string: largo real del conductor rojo (+) y negro (−) de cada string hasta su inversor, medido en campo.
   Strings y estimados: window.STRINGS (strings.js). Datos: S.ccStr = { [string]: { r, n, f, u, o } } (sync 'sl:<string>').
   El estimado sale del plano (no hay unifilares): conductor corto = desde el extremo del string más cercano al inversor; largo = desde el extremo opuesto. */
const CSUI = { sts: 'STS 1', inv: null, q: '' };
const csL = () => (window.STRINGS || []).map((r) => ({ id: r[0], inv: r[1], trk: r[2], k: r[3], n: r[4], ec: r[5], el: r[6] }));
const csSts = (inv) => 'STS ' + ((/^TX(\d+)/.exec(inv) || [])[1] || '?');
const csRec = (id) => ((S.ccStr || {})[id]) || null;
const csM = (x) => (x && (x.r > 0 || x.n > 0));
function csInfo() {
  const L = csL(), inv = new Map(); let med = 0, mr = 0, mn = 0, ec = 0, el = 0, eMed = 0;
  L.forEach((s) => { const r = csRec(s.id), q = inv.get(s.inv) || inv.set(s.inv, { inv: s.inv, n: 0, med: 0, m: 0, e: 0, eMed: 0 }).get(s.inv); q.n++; q.e += s.ec + s.el; ec += s.ec; el += s.el;
    if (csM(r)) { med++; q.med++; mr += r.r || 0; mn += r.n || 0; q.m += (r.r || 0) + (r.n || 0); q.eMed += s.ec + s.el; eMed += s.ec + s.el; } });
  return { L, inv, med, mr, mn, ec, el, eMed, n: L.length };
}
function vCCStr(el) {
  const ro = window.READONLY, I = csInfo(), stsL = [...new Set(I.L.map((s) => csSts(s.inv)))].sort();
  actions([['Exportar Excel', 'btn', csExcel], ['Exportar PDF', 'btn', csPdf]]);
  if (!I.n) { el.innerHTML = '<div class="card empty"><b>Sin strings</b></div>'; return; }
  const invs = [...I.inv.values()].filter((q) => csSts(q.inv) === CSUI.sts).sort((a, b) => a.inv.localeCompare(b.inv, 'es', { numeric: true }));
  if (!CSUI.inv || csSts(CSUI.inv) !== CSUI.sts) CSUI.inv = (invs[0] || {}).inv;
  const pc = (a, b) => (b ? (a / b) * 100 : 0), dv = I.eMed ? ((I.mr + I.mn) / I.eMed - 1) * 100 : null, q = String(CSUI.q || '').trim().toUpperCase();
  const S0 = I.L.filter((s) => (q ? s.id.includes(q) || s.trk.includes(q) : s.inv === CSUI.inv)).sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true }));
  el.innerHTML = `<div class="tz">
    <div class="tzk"><div><small>Strings medidos</small><b>${I.med}</b><span>de ${fmt(I.n)} · ${fmt(pc(I.med, I.n), 1)} %</span><i class="tzbar"><i style="width:${pc(I.med, I.n).toFixed(1)}%"></i></i></div>
      <div><small>Cable medido</small><b>${fmt(I.mr + I.mn)} m</b><span>rojo ${fmt(I.mr)} · negro ${fmt(I.mn)}</span></div>
      <div><small>Estimado del plano</small><b>${fmt((I.ec + I.el) / 1000, 1)} km</b><span>${fmt(I.ec / 1000, 1)} km corto + ${fmt(I.el / 1000, 1)} km largo</span></div>
      <div><small>Medido vs estimado</small><b>${dv == null ? '–' : (dv >= 0 ? '+' : '') + fmt(dv, 1) + ' %'}</b><span>${dv == null ? 'sin mediciones' : 'en los strings ya medidos'}</span></div></div>
    <div class="card" style="padding:10px 14px;margin-bottom:12px"><p class="hint" style="display:block;margin:0">El estimado sale del plano porque todavía no hay unifilares: recorrido en L (a lo largo del tracker y después hasta el inversor) desde cada extremo del string, más 3 m de bajadas y 3 % de holgura. <b>Corto</b> = desde el extremo más cercano al inversor; <b>largo</b> = desde el extremo opuesto (unos 30 m más en un 1P52). Si el conexionado es en «leapfrog» (las dos puntas salen del mismo lado), los dos conductores quedan cerca del valor corto.</p></div>
    <div class="tzbar2"><div class="seg" id="csS">${stsL.map((s) => `<button data-v="${s}">${s}</button>`).join('')}</div><input id="csQ" class="tzq" placeholder="Buscar string o tracker (ej. TX2-INV5-07, TRK-310)…" value="${esc(CSUI.q)}"></div>
    <div class="tzg"><div class="card tzl"><table class="tbl"><thead><tr><th>Inversor</th><th class="n">Strings</th><th>Medidos</th><th class="n">Medido</th><th class="n">Estimado</th></tr></thead><tbody>
      ${invs.map((v) => `<tr data-iv="${v.inv}" class="${v.inv === CSUI.inv && !q ? 'on' : ''}"><td><b>${esc(v.inv)}</b></td><td class="n">${v.n}</td><td><i class="tzbar"><i class="${v.med >= v.n ? 'comp' : 'par'}" style="width:${pc(v.med, v.n).toFixed(1)}%"></i></i><small class="muted">${v.med}/${v.n}</small></td><td class="n">${v.m ? fmt(v.m) : '–'}</td><td class="n muted">${fmt(v.e)}</td></tr>`).join('')}</tbody></table></div>
    <div class="card tzd"><div class="tzdh"><div><b>${q ? 'Búsqueda: ' + esc(q) : esc(CSUI.inv || '')}</b><span class="muted"> · ${S0.length} strings</span></div></div>
      <div class="tzpl" style="max-height:calc(100vh - 470px)"><table class="tbl"><thead><tr><th>String</th><th>Tracker</th><th class="n">Est. corto</th><th class="n">Est. largo</th><th class="n">Rojo (+) m</th><th class="n">Negro (−) m</th><th class="n">Desvío</th><th>Carga</th><th>Obs.</th></tr></thead><tbody>
      ${S0.map((s) => { const r = csRec(s.id) || {}, med = (r.r || 0) + (r.n || 0), d = med && r.r > 0 && r.n > 0 ? (med / (s.ec + s.el) - 1) * 100 : null, raro = s.ec > 200;
        return `<tr data-s="${s.id}" class="${csM(r) ? '' : 'vac'}"><td><b>${esc(s.id)}</b>${raro ? ' <span title="Muy lejos de su inversor según el plano: revisar la numeración" style="color:#b7791f">⚠</span>' : ''}</td><td>${esc(s.trk)}<small class="muted">${s.n > 1 ? (s.k === 0 ? ' · norte' : ' · sur') : ''}</small></td><td class="n muted">${fmt(s.ec, 0)}</td><td class="n muted">${fmt(s.el, 0)}</td>
          <td class="n">${ro ? (r.r ? fmt(r.r, 1) : '') : `<input class="csr" inputmode="decimal" value="${r.r || ''}" style="width:72px;text-align:right">`}</td><td class="n">${ro ? (r.n ? fmt(r.n, 1) : '') : `<input class="csn" inputmode="decimal" value="${r.n || ''}" style="width:72px;text-align:right">`}</td>
          <td class="n" style="${d != null && Math.abs(d) > 25 ? 'color:#b3261e;font-weight:700' : ''}">${d == null ? '' : (d >= 0 ? '+' : '') + fmt(d, 0) + ' %'}</td><td class="muted">${r.f ? fechaCorta(r.f).slice(0, 5) + (r.u ? ' · ' + esc(r.u) : '') : ''}</td><td>${ro ? esc(r.o || '') : `<input class="cso" value="${esc(r.o || '')}">`}</td></tr>`; }).join('')}</tbody></table></div></div></div></div>`;
  segBind('#csS', CSUI.sts, (v) => { CSUI.sts = v; CSUI.inv = null; render(false); });
  searchBind('#csQ', (v) => { CSUI.q = v; });
  $$('tr[data-iv]', el).forEach((tr) => { tr.onclick = () => { CSUI.inv = tr.dataset.iv; CSUI.q = ''; render(false); }; });
  if (ro) return;
  const set = (id, k, v) => { S.ccStr = S.ccStr || {}; const r = Object.assign({}, S.ccStr[id] || {}); if (v === '' || v == null) delete r[k]; else r[k] = v; r.f = r.f || today(); r.u = (typeof USR !== 'undefined' && USR ? USR.nombre : '') || r.u || '';
    if (!(r.r > 0) && !(r.n > 0) && !r.o) delete S.ccStr[id]; else S.ccStr[id] = r; };
  const num = (i) => { const v = Number(String(i.value).replace(',', '.')); return v > 0 ? Math.round(v * 10) / 10 : ''; };
  $$('.csr', el).forEach((i) => { i.onchange = () => { const id = i.closest('tr').dataset.s; set(id, 'r', num(i)); commit(`Cable solar: ${id} rojo ${i.value || '—'} m`); }; });
  $$('.csn', el).forEach((i) => { i.onchange = () => { const id = i.closest('tr').dataset.s; set(id, 'n', num(i)); commit(`Cable solar: ${id} negro ${i.value || '—'} m`); }; });
  $$('.cso', el).forEach((i) => { i.onchange = () => { const id = i.closest('tr').dataset.s; set(id, 'o', i.value.trim()); commit(`Cable solar: ${id} observación`); }; });
}
async function csExcel() {
  const I = csInfo(), wb = XLSX.utils.book_new(), hoja = (a, w) => { const ws = XLSX.utils.aoa_to_sheet(a); ws['!cols'] = w.map((c) => ({ wch: c })); return ws; };
  const a = [['STS', 'Inversor', 'String', 'Tracker', 'Posición en el tracker', 'Estimado corto (m)', 'Estimado largo (m)', 'Rojo + medido (m)', 'Negro − medido (m)', 'Total medido (m)', 'Desvío vs estimado', 'Fecha', 'Cargó', 'Observaciones']];
  I.L.slice().sort((x, y) => x.id.localeCompare(y.id, 'es', { numeric: true })).forEach((s) => { const r = csRec(s.id) || {}, m = (r.r || 0) + (r.n || 0);
    a.push([csSts(s.inv), s.inv, s.id, s.trk, s.n > 1 ? (s.k === 0 ? 'norte' : 'sur') : 'único', s.ec, s.el, r.r || '', r.n || '', m || '', r.r > 0 && r.n > 0 ? Math.round((m / (s.ec + s.el) - 1) * 1000) / 10 + ' %' : '', r.f || '', r.u || '', r.o || '']); });
  XLSX.utils.book_append_sheet(wb, hoja(a, [7, 11, 14, 10, 10, 12, 12, 12, 12, 12, 12, 11, 14, 24]), 'Strings');
  const b = [['STS', 'Inversor', 'Strings', 'Medidos', 'Medido rojo + negro (m)', 'Estimado (m)', 'Estimado de los medidos (m)', 'Desvío']];
  [...I.inv.values()].sort((x, y) => x.inv.localeCompare(y.inv, 'es', { numeric: true })).forEach((q) => b.push([csSts(q.inv), q.inv, q.n, q.med, Math.round(q.m), Math.round(q.e), Math.round(q.eMed), q.eMed ? Math.round((q.m / q.eMed - 1) * 1000) / 10 + ' %' : '']));
  b.push([], ['Total', '', I.n, I.med, Math.round(I.mr + I.mn), Math.round(I.ec + I.el), Math.round(I.eMed), I.eMed ? Math.round(((I.mr + I.mn) / I.eMed - 1) * 1000) / 10 + ' %' : '']);
  b.push([], ['Estimado desde el plano: recorrido en L desde cada extremo del string hasta su inversor + 3 m de bajadas + 3 % de holgura. Corto = extremo más cercano; largo = extremo opuesto.']);
  XLSX.utils.book_append_sheet(wb, hoja(b, [7, 11, 9, 9, 18, 13, 20, 10]), 'Por inversor');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Cable solar por string ${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel guardado', { action: ['Abrir', () => window.api.openPath(p)] });
}
function csPdf() {
  const I = csInfo(), invs = [...I.inv.values()].sort((x, y) => x.inv.localeCompare(y.inv, 'es', { numeric: true })), sts = [...new Set(invs.map((q) => csSts(q.inv)))];
  let h = prHead('Cable solar por string', `Al ${fechaCorta(today())} · ${I.med} de ${I.n} strings medidos · estimado del plano ${fmt((I.ec + I.el) / 1000, 1)} km (rojo + negro)`);
  sts.forEach((st) => { const L = invs.filter((q) => csSts(q.inv) === st);
    h += `<div class="tzpb"><h3>${st}</h3><table class="tbl tzpt" style="width:100%"><thead><tr><th>Inversor</th><th class="n">Strings</th><th class="n">Medidos</th><th class="n">Medido (m)</th><th class="n">Estimado (m)</th><th class="n">Desvío de los medidos</th></tr></thead><tbody>${L.map((q) => `<tr><td><b>${esc(q.inv)}</b></td><td class="n">${q.n}</td><td class="n">${q.med}</td><td class="n">${q.m ? fmt(q.m) : '–'}</td><td class="n">${fmt(q.e)}</td><td class="n">${q.eMed ? fmt((q.m / q.eMed - 1) * 100, 1) + ' %' : ''}</td></tr>`).join('')}</tbody></table></div>`; });
  h += '<p class="muted" style="font-size:8.5pt">Estimado desde el plano (sin unifilares): recorrido en L desde cada extremo del string hasta su inversor, + 3 m de bajadas, + 3 % de holgura.</p>';
  printHTML(`<div class="stkdoc">${h}</div>`, `Cable solar por string ${today()}.pdf`, false);
}
// ---------- parte de la app de campo ----------
function csParteHTML(p) {
  const it = p.items || [], E = new Map(csL().map((s) => [s.id, s]));
  return `<div class="muted">${esc(p.inv || '')} · ${it.length} string${it.length > 1 ? 's' : ''}: ${it.map((x) => { const s = E.get(x.id), r = csRec(x.id), m = (x.r || 0) + (x.n || 0), d = s && x.r > 0 && x.n > 0 ? (m / (s.ec + s.el) - 1) * 100 : null;
    return `<b>${esc(x.id)}</b> rojo ${x.r ? fmt(x.r, 1) : '–'} / negro ${x.n ? fmt(x.n, 1) : '–'} m${d != null ? ` <span style="${Math.abs(d) > 25 ? 'color:var(--bad);font-weight:700' : ''}">(${d >= 0 ? '+' : ''}${fmt(d, 0)} %)</span>` : ''}${csM(r) ? ' <span style="color:#8a5a00">(reemplaza la medición cargada)</span>' : ''}`; }).join(' · ')}</div>`;
}
function csAplicarParte(p) {
  const ids = new Set(csL().map((s) => s.id)); let n = 0; S.ccStr = S.ccStr || {};
  (p.items || []).forEach((x) => { if (!ids.has(x.id) || !(x.r > 0 || x.n > 0)) return; const r = Object.assign({}, S.ccStr[x.id] || {});
    if (x.r > 0) r.r = Math.round(x.r * 10) / 10; if (x.n > 0) r.n = Math.round(x.n * 10) / 10; if (p.obs) r.o = p.obs; r.f = p.fecha || today(); r.u = p.autor || r.u; S.ccStr[x.id] = r; n++; });
  return n ? null : 'ningún string con metros válidos';
}
