// ---------- Hincado › Stock para hincar ----------
// Cruza las hincas recibidas en obra (Trackers › Recepción de materiales + Recepción de hincas)
// con las que piden los trackers que faltan hincar (plano de distribución), sector por sector.
// Asigna el stock tracker por tracker en el orden del programa de hincado: un tracker se puede hincar
// solo si están TODAS sus hincas. Motor y general con el mismo número se cuentan por separado.
const HSUI = { modo: 'orden', sec: '' };

function hsCalc(modo = HSUI.modo) {
  const I = hincInfo(), C = ramCalc(), P = ramP(), HA = (S.hincado || {}).avance || {};
  const rec = Object.assign({}, I ? I.rec : {});
  const ord = String(P.orden || '').split(/[,\s]+/).filter(Boolean), oi = (s) => { const k = ord.indexOf(String(s)); return k < 0 ? 99 : k; };
  const secs = [...new Set(C.L.map((r) => r.t.s))].sort((a, b) => oi(a) - oi(b) || a - b);
  const cod = (r) => r.H.map((h) => h.cod).filter(Boolean);
  // ya hincado: sale del stock
  const usado = {}; C.L.filter((r) => HA[r.t.id]).forEach((r) => cod(r).forEach((c) => (usado[c] = (usado[c] || 0) + 1)));
  const disp0 = {}; new Set([...Object.keys(rec), ...Object.keys(usado)]).forEach((c) => (disp0[c] = (rec[c] || 0) - (usado[c] || 0)));
  const orden = (L) => L.sort((a, b) => oi(a.t.s) - oi(b.t.s) || (P.sentido === 'EO' ? b.t.x - a.t.x : a.t.x - b.t.x) || a.t.y - b.t.y);
  const pend = orden(C.L.filter((r) => !HA[r.t.id]));
  const T = new Map(), S2 = new Map(), dem = {};
  secs.forEach((s) => S2.set(s, { s, nT: C.L.filter((r) => r.t.s === s).length, hech: C.L.filter((r) => r.t.s === s && HA[r.t.id]).length, pend: 0, ok: 0, hOk: 0, hPend: 0, falta: {}, dem: {} }));
  pend.forEach((r) => { const x = S2.get(r.t.s); x.pend++; cod(r).forEach((c) => { x.dem[c] = (x.dem[c] || 0) + 1; dem[c] = (dem[c] || 0) + 1; x.hPend++; }); });
  // asignación: en orden de programa (el stock se gasta en el sector que va primero) o cada sector por su cuenta
  let disp = Object.assign({}, disp0);
  secs.forEach((s) => {
    if (modo === 'sec') disp = Object.assign({}, disp0);
    const x = S2.get(s);
    pend.filter((r) => r.t.s === s).forEach((r) => {
      const need = {}; cod(r).forEach((c) => (need[c] = (need[c] || 0) + 1));
      const f = Object.entries(need).filter(([c, n]) => (disp[c] || 0) < n).map(([c, n]) => [c, n - Math.max(0, disp[c] || 0)]);
      if (!f.length && Object.keys(need).length) { Object.entries(need).forEach(([c, n]) => (disp[c] -= n)); x.ok++; x.hOk += cod(r).length; T.set(r.t.id, { r, ok: true, f: [] }); }
      else { f.forEach(([c, n]) => (x.falta[c] = (x.falta[c] || 0) + n)); T.set(r.t.id, { r, ok: false, f: Object.keys(need).length ? f : [['(sin códigos en el plano)', 0]] }); }
    });
  });
  // faltante real para cerrar cada sector (independiente del reparto tracker a tracker)
  let acum = Object.assign({}, disp0);
  secs.forEach((s) => { const x = S2.get(s), base = modo === 'sec' ? disp0 : acum; x.faltaSec = {};
    Object.entries(x.dem).forEach(([c, n]) => { const d = Math.max(0, base[c] || 0); if (d < n) x.faltaSec[c] = n - d; });
    if (modo !== 'sec') Object.entries(x.dem).forEach(([c, n]) => (acum[c] = (acum[c] || 0) - n));
    x.est = !x.pend ? 'hecho' : x.ok === x.pend ? 'ok' : x.ok ? 'par' : 'no'; });
  const cods = [...new Set([...Object.keys(dem), ...Object.keys(disp0)])].sort((a, b) => ramCodKey(a).localeCompare(ramCodKey(b)));
  return { secs, S: S2, T, cods, rec, usado, disp0, dem, pend, modo, nOk: [...S2.values()].reduce((a, x) => a + x.ok, 0) };
}
const HS_EST = { hecho: ['Hincado', 'p-done'], ok: ['Se puede hincar completo', 'p-done'], par: ['Parcial', 'p-warn'], no: ['No se puede', 'p-bad'] };
const hsLbl = (c) => {  return `${chipH(c, true)} <b>${esc(ramCodKey(c))}</b>`; };
const hsFalta = (o, max = 99) => { const e = Object.entries(o).sort((a, b) => b[1] - a[1]); return e.slice(0, max).map(([c, n]) => `${ramCodKey(c)} ×${fmt(n)}`).join(' · ') + (e.length > max ? ` · y ${e.length - max} más` : ''); };

function vHStock(el) {
  if (!window.PLANO || !window.COTAS_HINCAS) { el.innerHTML = '<div class="card empty"><b>Falta el plano de hincas</b><p class="muted">Cargá el plano y la matriz de códigos en Distribución por tracker.</p></div>'; return; }
  const R = hsCalc();
  actions([['PDF · reporte de stock para hincar', 'btn acc', () => hsPdf()], ['Exportar Excel', 'btn', () => hsExcel()]]);
  if (!R.S.has(HSUI.sec)) HSUI.sec = R.secs.find((s) => R.S.get(s).pend) || R.secs[0];
  const X = R.S.get(HSUI.sec);
  const sinStock = R.cods.filter((c) => R.dem[c] && (R.disp0[c] || 0) <= 0);
  el.innerHTML = `<div class="card"><div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;justify-content:space-between"><div><h3 style="margin:0">¿Qué puedo hincar con el stock que hay en obra?</h3>
      <p class="muted" style="margin:4px 0 0">Stock = hincas recibidas (Trackers › Recepción de materiales y Recepción de hincas) menos las de trackers ya hincados. Un tracker se puede hincar solo si están <b>todas</b> sus hincas. Orden del programa: sectores ${esc(ramP().orden || '')}, ${ramP().sentido === 'EO' ? 'de este a oeste' : 'de oeste a este'}.</p></div>
      <div class="seg" id="hsM"><button data-v="orden">En orden de programa</button><button data-v="sec">Cada sector por su cuenta</button></div></div>
      <p class="hint" style="margin:8px 0 0">${R.modo === 'orden' ? 'El stock se va gastando en el sector que va primero en el programa; lo que sobra pasa al siguiente.' : 'Cada sector se evalúa con todo el stock disponible, como si fuera el único que se hinca.'}</p></div>
    ${sinStock.length ? `<div class="alert error" style="margin:12px 0"><b>Sin stock en obra de ${sinStock.length} código${sinStock.length > 1 ? 's' : ''} que piden los planos:</b> ${sinStock.map((c) => esc(ramCodKey(c))).join(', ')}.</div>` : ''}
    <div class="card"><h3>Por sector</h3><div class="tblwrap"><table class="tbl"><thead><tr><th>Sector</th><th class="n">Trackers</th><th class="n">Ya hincados</th><th class="n">Pendientes</th><th class="n">Se pueden hincar</th><th class="n">Hincas</th><th>Estado</th><th>Falta para terminar el sector</th></tr></thead><tbody>
      ${R.secs.map((s) => { const x = R.S.get(s), e = HS_EST[x.est]; return `<tr data-s="${s}" style="cursor:pointer" class="${s === X.s ? 'sel' : ''}"><td><b>Sector ${s}</b></td><td class="n">${x.nT}</td><td class="n">${x.hech}</td><td class="n">${x.pend}</td><td class="n"><b>${x.ok}</b>${x.pend ? ` de ${x.pend}` : ''}</td><td class="n">${fmt(x.hOk)} de ${fmt(x.hPend)}</td><td><span class="pill ${e[1]}">${e[0]}</span></td><td style="font-size:12px">${Object.keys(x.faltaSec).length ? esc(hsFalta(x.faltaSec, 6)) : x.pend ? '<span class="tpos">nada: alcanza</span>' : ''}</td></tr>`; }).join('')}
    </tbody></table></div></div>
    <div class="card"><h3>Sector ${X.s}: trackers pendientes</h3>
      ${X.pend ? `<p class="muted" style="margin-top:0">${X.ok ? `Con el stock actual se pueden hincar <b>${X.ok} de ${X.pend}</b> trackers (${fmt(X.hOk)} hincas).` : '<b>Con el stock actual no se puede hincar ningún tracker completo.</b>'}${Object.keys(X.faltaSec).length ? ` Para terminar el sector faltan: <b>${esc(hsFalta(X.faltaSec))}</b>.` : ' Alcanza para el sector completo.'}</p>` : '<p class="muted">El sector está hincado.</p>'}
      <div class="tblwrap" style="max-height:420px"><table class="tbl"><thead><tr><th>Tracker</th><th>Tipo</th><th class="n">Hincas</th><th>¿Se puede?</th><th>Falta</th></tr></thead><tbody>
      ${R.pend.filter((r) => r.t.s === X.s).map((r) => { const q = R.T.get(r.t.id); return `<tr><td><b>${r.t.id}</b></td><td>${esc(r.t.t || '')}</td><td class="n">${r.H.length}</td><td>${q.ok ? '<span class="pill p-done">✓ sí</span>' : '<span class="pill p-bad">no</span>'}</td><td style="font-size:12px">${q.ok ? '' : esc(q.f.map(([c, n]) => `${ramCodKey(c)}${n ? ' ×' + n : ''}`).join(' · '))}</td></tr>`; }).join('')}
      </tbody></table></div></div>
    <div class="card"><h3>Por código</h3><div class="tblwrap"><table class="tbl"><thead><tr><th>Código</th><th class="n">Recibidas</th><th class="n">Ya hincadas</th><th class="n">Disponibles</th>${R.secs.map((s) => `<th class="n">Pide S${s}</th>`).join('')}<th class="n">Pide total</th><th class="n">Saldo</th><th>Alcanza hasta</th></tr></thead><tbody>
      ${R.cods.map((c) => { const d = R.disp0[c] || 0, sal = d - (R.dem[c] || 0); let a = d, hasta = ''; for (const s of R.secs) { const n = R.S.get(s).dem[c] || 0; if (!n) continue; if (a >= n) { a -= n; hasta = `S${s} completo`; } else { hasta = a > 0 ? `S${s} parcial (${fmt(a)} de ${fmt(n)})` : hasta ? `${hasta} · no llega a S${s}` : `no llega a S${s}`; break; } }
        return `<tr><td>${hsLbl(c)}</td><td class="n">${fmt(R.rec[c] || 0)}</td><td class="n">${fmt(R.usado[c] || 0)}</td><td class="n"><b>${fmt(d)}</b></td>${R.secs.map((s) => `<td class="n">${R.S.get(s).dem[c] ? fmt(R.S.get(s).dem[c]) : ''}</td>`).join('')}<td class="n">${fmt(R.dem[c] || 0)}</td><td class="n ${sal < 0 ? 'tneg' : 'tpos'}">${sal > 0 ? '+' : ''}${fmt(sal)}</td><td style="font-size:12px">${R.dem[c] ? (sal >= 0 ? '<span class="tpos">todo</span>' : esc(hasta)) : '<span class="muted">no se usa en lo pendiente</span>'}</td></tr>`; }).join('')}
    </tbody></table></div><p class="hint">El orden para "alcanza hasta" es el del programa de hincado. Motor y general con el mismo número se cuentan por separado (ver ⚠ en el plano de distribución).</p></div>`;
  segBind('#hsM', R.modo, (v) => { HSUI.modo = v; render(false); });
  $$('tr[data-s]', el).forEach((tr) => (tr.onclick = () => { HSUI.sec = tr.dataset.s; render(false); }));
}

function hsPdf() {
  const R = hsCalc(), P = ramP();
  const res = `<table class="hsp"><thead><tr><th>Sector</th><th>Trackers</th><th>Hincados</th><th>Pendientes</th><th>Se pueden hincar</th><th>Hincas</th><th>Estado</th><th>Falta para terminar el sector</th></tr></thead><tbody>
    ${R.secs.map((s) => { const x = R.S.get(s); return `<tr><td><b>S${s}</b></td><td class="n">${x.nT}</td><td class="n">${x.hech}</td><td class="n">${x.pend}</td><td class="n"><b>${x.ok}</b> de ${x.pend}</td><td class="n">${fmt(x.hOk)} de ${fmt(x.hPend)}</td><td>${HS_EST[x.est][0]}</td><td>${esc(hsFalta(x.faltaSec)) || (x.pend ? 'alcanza' : '')}</td></tr>`; }).join('')}</tbody></table>`;
  const cod = `<table class="hsp"><thead><tr><th>Código</th><th>Recib.</th><th>Hincadas</th><th>Disp.</th>${R.secs.map((s) => `<th>S${s}</th>`).join('')}<th>Pide</th><th>Saldo</th></tr></thead><tbody>
    ${R.cods.map((c) => { const d = R.disp0[c] || 0, sal = d - (R.dem[c] || 0), k = hcat(c) || {}; return `<tr><td><b>${esc(ramCodKey(c))}</b> <small>${esc(hColSup(k) || 'sin color')}/${esc(k.color || '')}</small></td><td class="n">${fmt(R.rec[c] || 0)}</td><td class="n">${fmt(R.usado[c] || 0)}</td><td class="n"><b>${fmt(d)}</b></td>${R.secs.map((s) => `<td class="n">${R.S.get(s).dem[c] ? fmt(R.S.get(s).dem[c]) : ''}</td>`).join('')}<td class="n">${fmt(R.dem[c] || 0)}</td><td class="n" style="color:${sal < 0 ? '#c0392b' : '#1e8449'};font-weight:700">${sal > 0 ? '+' : ''}${fmt(sal)}</td></tr>`; }).join('')}</tbody></table>`;
  const det = R.secs.filter((s) => R.S.get(s).pend).map((s) => { const x = R.S.get(s), L = R.pend.filter((r) => r.t.s === s);
    const ok = L.filter((r) => R.T.get(r.t.id).ok), no = L.filter((r) => !R.T.get(r.t.id).ok);
    return `<h3>Sector ${s} · se pueden hincar ${x.ok} de ${x.pend} trackers</h3>
      ${ok.length ? `<p><b>Se pueden hincar (${ok.length}):</b> ${ok.map((r) => r.t.id).join(', ')}</p>` : ''}
      ${no.length ? `<p><b>No se pueden hincar (${no.length}):</b></p><table class="hsp"><thead><tr><th>Tracker</th><th>Falta</th></tr></thead><tbody>${no.map((r) => `<tr><td><b>${r.t.id}</b></td><td>${esc(R.T.get(r.t.id).f.map(([c, n]) => `${ramCodKey(c)}${n ? ' ×' + n : ''}`).join(' · '))}</td></tr>`).join('')}</tbody></table>` : ''}`; }).join('');
  printHTML(`<div class="stkdoc hsdoc"><h1>Stock de hincas para hincar</h1><div class="sub">PSFV Oberá II · ${fechaCorta(today())} · ${R.modo === 'orden' ? `stock asignado en orden de programa (sectores ${esc(P.orden || '')})` : 'cada sector evaluado con todo el stock'} · un tracker se cuenta solo si están todas sus hincas</div>
    <h2>Resumen por sector</h2>${res}<h2>Stock por código</h2>${cod}
    <p class="nota">Recibidas: Trackers › Recepción de materiales y Recepción de hincas verificadas. Disponibles = recibidas − hincas de trackers ya hincados. Motor (MS5/MS7) y general con el mismo número se cuentan por separado; en la pieza puede figurar solo el número: verificar colores.</p>
    <h2>Detalle por sector</h2>${det}</div>`, `Stock para hincar ${today()}.pdf`, true);
}

async function hsExcel() {
  const R = hsCalc(), wb = XLSX.utils.book_new(), hoja = (a, w) => { const ws = XLSX.utils.aoa_to_sheet(a); ws['!cols'] = w.map((c) => ({ wch: c })); return ws; };
  const a = [['Sector', 'Trackers', 'Ya hincados', 'Pendientes', 'Se pueden hincar', 'Hincas que se pueden hincar', 'Hincas pendientes', 'Estado', 'Falta para terminar el sector']];
  R.secs.forEach((s) => { const x = R.S.get(s); a.push([`S${s}`, x.nT, x.hech, x.pend, x.ok, x.hOk, x.hPend, HS_EST[x.est][0], hsFalta(x.faltaSec)]); });
  XLSX.utils.book_append_sheet(wb, hoja(a, [8, 9, 11, 11, 15, 16, 15, 22, 70]), 'Por sector');
  const b = [['Código', 'Tipo', 'Color cabeza', 'Color punta', 'Recibidas', 'Ya hincadas', 'Disponibles', ...R.secs.map((s) => `Pide S${s}`), 'Pide total', 'Saldo']];
  R.cods.forEach((c) => { const k = hcat(c) || {}, d = R.disp0[c] || 0; b.push([ramCodKey(c), k.tipo || '', hColSup(k) || 'sin color', k.color || '', R.rec[c] || 0, R.usado[c] || 0, d, ...R.secs.map((s) => R.S.get(s).dem[c] || 0), R.dem[c] || 0, d - (R.dem[c] || 0)]); });
  XLSX.utils.book_append_sheet(wb, hoja(b, [20, 16, 12, 12, 10, 11, 11, ...R.secs.map(() => 8), 10, 8]), 'Por código');
  const c = [['Sector', 'Tracker', 'Tipo', 'Hincas', '¿Se puede hincar?', 'Falta']];
  R.pend.forEach((r) => { const q = R.T.get(r.t.id); c.push([`S${r.t.s}`, r.t.id, r.t.t || '', r.H.length, q.ok ? 'Sí' : 'No', q.f.map(([x, n]) => `${ramCodKey(x)}${n ? ' x' + n : ''}`).join(' · ')]); });
  XLSX.utils.book_append_sheet(wb, hoja(c, [8, 10, 14, 8, 16, 70]), 'Trackers pendientes');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Stock para hincar ${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel guardado');
}
