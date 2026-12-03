/* PSFV-OBE II · Trazabilidad de inversores: N.º de serie de cada inversor del plano (TXn-INVm, agrupados por STS).
   Se carga con el lector de códigos en la PC (modo teclado) o desde la app de campo (partes «inv» que se aprueban en la oficina).
   Datos: S.trzInv = { cfg: { mod, kw }, t: { [inversorId]: { sn, mod, kw, e, o, f, u } } } */
const TI_EST = ['OK', 'Observado', 'Dañado', 'Reemplazado'];
const TIUI = { sts: 'all', q: '', sel: null, msg: null };
const tiS = () => { const T = (S.trzInv = S.trzInv || {}); T.cfg = T.cfg || { mod: '', kw: '' }; T.t = T.t || {}; return T; };
const tiInv = () => (window.PLANO ? window.PLANO.inv : []).slice().sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true }));
const tiSts = (id) => { const m = /^TX(\d+)/i.exec(id); return m ? 'STS ' + m[1] : '–'; };
const tiRec = (id) => ((S.trzInv || {}).t || {})[id] || null;
function tiIdx() { const m = new Map(); Object.entries((S.trzInv || {}).t || {}).forEach(([id, r]) => { if (r && r.sn) { const k = tzNorm(r.sn); (m.get(k) || m.set(k, []).get(k)).push(id); } }); return m; }
function tiInfo() {
  const L = tiInv(), ix = tiIdx(), sts = new Map(); let reg = 0, obs = 0;
  L.forEach((v) => { const r = tiRec(v.id), q = sts.get(tiSts(v.id)) || sts.set(tiSts(v.id), { n: 0, reg: 0 }).get(tiSts(v.id)); q.n++; if (r && r.sn) { reg++; q.reg++; } if (r && r.e && r.e !== 'OK') obs++; });
  return { n: L.length, reg, obs, dup: [...ix.entries()].filter(([, l]) => l.length > 1), ix, sts };
}
function tiAsignar(id, sn) {
  sn = tzNorm(sn); if (!sn) return 'código vacío';
  if (sn.length < 6 || !/^[A-Z0-9\-_.\/]+$/.test(sn)) return `el código «${sn}» no parece un N.º de serie`;
  const ya = (tiIdx().get(sn) || []).find((x) => x !== id); if (ya) return `${sn} ya está cargado en ${ya}`;
  const T = tiS(), r = Object.assign({}, T.t[id] || {}); r.sn = sn; if (!r.mod && T.cfg.mod) r.mod = T.cfg.mod; if (!r.kw && T.cfg.kw) r.kw = T.cfg.kw;
  r.f = today(); r.u = (typeof USR !== 'undefined' && USR ? USR.nombre : '') || r.u || ''; T.t[id] = r; return null;
}
const tiProx = (desde) => { const L = tiInv().filter((v) => TIUI.sts === 'all' || tiSts(v.id) === TIUI.sts), i = L.findIndex((v) => v.id === desde); return (L.slice(i + 1).concat(L.slice(0, i + 1)).find((v) => !(tiRec(v.id) || {}).sn) || {}).id || null; };
function vTrzInv(el) {
  const ro = window.READONLY, I = tiInfo(), L0 = tiInv();
  actions([['Exportar Excel', 'btn', () => tiExcel()], ['Exportar PDF', 'btn', () => tiPdf()], ...(ro ? [] : [['Importar Excel', 'btn', tiImport], ['Modelo por defecto', 'btn', tiCfg]])]);
  if (!L0.length) { el.innerHTML = '<div class="card empty"><b>Sin inversores en el plano</b></div>'; return; }
  const q = tzNorm(TIUI.q); if (q.length >= 6 && I.ix.has(q)) TIUI.sel = I.ix.get(q)[0];
  const L = L0.filter((v) => (TIUI.sts === 'all' || tiSts(v.id) === TIUI.sts) && (!q || I.ix.has(q) || v.id.toUpperCase().includes(q) || ((tiRec(v.id) || {}).sn || '').includes(q)));
  if (!TIUI.sel || !L0.some((v) => v.id === TIUI.sel)) TIUI.sel = (L.find((v) => !(tiRec(v.id) || {}).sn) || L[0] || {}).id || null;
  const pc = I.n ? (I.reg / I.n) * 100 : 0, stsL = [...I.sts.keys()].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  el.innerHTML = `<div class="tz">
    <div class="tzk"><div><small>Inversores registrados</small><b>${I.reg}</b><span>de ${I.n} · ${fmt(pc, 1)} %</span><i class="tzbar"><i style="width:${pc.toFixed(1)}%"></i></i></div>
      <div><small>Por STS</small><b style="font-size:15px;line-height:1.6">${stsL.map((s) => `${s.replace('STS ', 'S')}: ${I.sts.get(s).reg}/${I.sts.get(s).n}`).join(' · ')}</b></div>
      <div class="${I.dup.length ? 'bad' : ''}"><small>Series duplicadas</small><b>${I.dup.length}</b><span>${I.dup.length ? I.dup.map(([sn, l]) => esc(sn) + ': ' + l.join(', ')).join(' · ') : 'ninguna'}</span></div>
      <div><small>Con observación</small><b>${I.obs}</b><span>observados, dañados o reemplazados</span></div></div>
    <div class="tzbar2"><div class="seg" id="tiS"><button data-v="all">Todos</button>${stsL.map((s) => `<button data-v="${s}">${s}</button>`).join('')}</div><input id="tiQ" class="tzq" placeholder="Buscar N.º de serie o inversor…" value="${esc(TIUI.q)}"></div>
    ${ro ? '' : `<div class="card tisc"><div class="tzsc"><div class="tzpos" style="min-width:110px"><small>Inversor</small><b style="font-size:16px">${esc(TIUI.sel || '—')}</b></div><input id="tiScan" autocomplete="off" spellcheck="false" placeholder="Escaneá el N.º de serie del inversor (o escribilo y Enter)"><span></span></div>
      <div class="tzmsg ${TIUI.msg ? TIUI.msg[0] : ''}">${TIUI.msg ? esc(TIUI.msg[1]) : 'Tocá una fila para elegir el inversor. Después de cada escaneo pasa al siguiente sin serie.'}</div></div>`}
    <div class="card tzpl" style="max-height:none"><table class="tbl"><thead><tr><th>Inversor</th><th>STS</th><th>N.º de serie</th><th>Modelo</th><th class="n">kW</th><th>Estado</th><th>Observaciones</th><th>Carga</th></tr></thead><tbody>
      ${L.map((v) => { const r = tiRec(v.id) || {}, sn = r.sn || '';
        return `<tr data-i="${v.id}" class="${v.id === TIUI.sel ? 'act' : ''} ${sn ? '' : 'vac'}"><td><b>${esc(v.id)}</b></td><td>${tiSts(v.id)}</td>
        <td>${ro ? esc(sn) : `<input class="tisn tzsn" value="${esc(sn)}" placeholder="—">`}</td><td>${ro || !sn ? esc(r.mod || '') : `<input class="timod" value="${esc(r.mod || '')}">`}</td><td class="n">${ro || !sn ? esc(r.kw || '') : `<input class="tikw" value="${esc(r.kw || '')}" style="width:60px;text-align:right">`}</td>
        <td>${ro || !sn ? esc(sn ? r.e || 'OK' : '') : `<select class="tie">${TI_EST.map((x) => `<option ${x === (r.e || 'OK') ? 'selected' : ''}>${x}</option>`).join('')}</select>`}</td><td>${ro || !sn ? esc(r.o || '') : `<input class="tio" value="${esc(r.o || '')}">`}</td>
        <td class="muted">${r.f ? fechaCorta(r.f).slice(0, 5) + (r.u ? ' · ' + esc(r.u) : '') : ''}</td></tr>`; }).join('')}</tbody></table></div></div>`;
  segBind('#tiS', TIUI.sts, (v) => { TIUI.sts = v; TIUI.sel = null; render(false); });
  searchBind('#tiQ', (v) => { TIUI.q = v; });
  const fa = $('tr.act', el); if (fa && !ro) fa.scrollIntoView({ block: 'nearest' });
  if (ro) return;
  const sc = $('#tiScan', el); sc.focus();
  sc.onkeydown = (e) => { if (e.key !== 'Enter' && e.key !== 'Tab') return; e.preventDefault(); const v = sc.value; if (!v.trim() || !TIUI.sel) return;
    const id = TIUI.sel, err = tiAsignar(id, v); if (err) { tzBeep(false); TIUI.msg = ['bad', err]; render(false); return; }
    tzBeep(true); TIUI.msg = ['ok', `✓ ${id}: ${tzNorm(v)}`]; TIUI.sel = tiProx(id) || id; commit(`Trazabilidad de inversores: ${id} ${tzNorm(v)}`); };
  $$('tr[data-i]', el).forEach((tr) => { tr.onclick = (e) => { if (e.target.closest('input,select')) return; TIUI.sel = tr.dataset.i; TIUI.msg = null; render(false); }; });
  const set = (id, k, v) => { const T = tiS(), r = Object.assign({}, T.t[id]); if (v) r[k] = v; else delete r[k]; T.t[id] = r; };
  $$('.tisn', el).forEach((i) => { i.onchange = () => { const id = i.closest('tr').dataset.i, v = tzNorm(i.value);
    if (!v) { delete tiS().t[id]; commit(`Trazabilidad de inversores: se borró la serie de ${id}`); return; }
    const err = tiAsignar(id, v); if (err) { tzBeep(false); TIUI.msg = ['bad', err]; render(false); return; } commit(`Trazabilidad de inversores: ${id} ${v}`); }; });
  [['.timod', 'mod'], ['.tikw', 'kw'], ['.tio', 'o'], ['.tie', 'e']].forEach(([c, k]) => $$(c, el).forEach((i) => { i.onchange = () => { const id = i.closest('tr').dataset.i, v = i.value.trim(); set(id, k, k === 'e' && v === 'OK' ? '' : v); commit(`Trazabilidad de inversores: ${id} actualizado`); }; }));
}
async function tiCfg() {
  const c = tiS().cfg;
  const r = await modal({ title: 'Modelo por defecto', sub: 'Se completa en cada inversor escaneado', body: `<div class="form"><label>Modelo<input name="mod" value="${esc(c.mod || '')}" placeholder="Marca y modelo"></label><label>Potencia (kW)<input name="kw" value="${esc(c.kw || '')}"></label></div>`,
    buttons: [['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (b) => ({ mod: $('[name=mod]', b).value.trim(), kw: $('[name=kw]', b).value.trim() })]] });
  if (!r) return; tiS().cfg = r; commit('Trazabilidad de inversores: modelo por defecto');
}
function tiFilas() { return tiInv().map((v) => { const r = tiRec(v.id) || {}; return { id: v.id, sts: tiSts(v.id), sn: r.sn || '', mod: r.mod || '', kw: r.kw || '', e: r.sn ? r.e || 'OK' : '', o: r.o || '', f: r.f || '', u: r.u || '' }; }); }
async function tiExcel() {
  const wb = XLSX.utils.book_new(), F = tiFilas(), a = [['STS', 'Inversor', 'N.º de Serie', 'Modelo', 'Potencia (kW)', 'Estado', 'Observaciones', 'Fecha de carga', 'Cargó']];
  F.forEach((f) => a.push([f.sts, f.id, f.sn, f.mod, f.kw, f.e, f.o, f.f, f.u]));
  const ws = XLSX.utils.aoa_to_sheet(a); ws['!cols'] = [8, 12, 22, 24, 13, 12, 30, 13, 16].map((w) => ({ wch: w })); XLSX.utils.book_append_sheet(wb, ws, 'Inversores');
  const I = tiInfo(); if (I.dup.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['N.º de Serie', 'Aparece en'], ...I.dup.map(([sn, l]) => [sn, l.join(', ')])]), 'Duplicados');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Trazabilidad de inversores ${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel guardado', { action: ['Abrir', () => window.api.openPath(p)] });
}
function tiPdf() {
  const F = tiFilas(), I = tiInfo(), sts = [...new Set(F.map((f) => f.sts))];
  let h = prHead('Trazabilidad de inversores', `Al ${fechaCorta(today())} · ${I.reg} de ${I.n} registrados`);
  sts.forEach((s) => { const L = F.filter((f) => f.sts === s);
    h += `<div class="tzpb"><h3>${s} <span class="muted" style="font-weight:400">· ${L.filter((f) => f.sn).length}/${L.length} inversores</span></h3><table class="tbl tzpt" style="table-layout:fixed;width:100%"><colgroup><col style="width:13%"><col style="width:22%"><col style="width:20%"><col style="width:7%"><col style="width:11%"><col style="width:17%"><col style="width:10%"></colgroup>
      <thead><tr><th>Inversor</th><th>N.º de serie</th><th>Modelo</th><th class="n">kW</th><th>Estado</th><th>Observaciones</th><th>Carga</th></tr></thead><tbody>${L.map((f) => `<tr><td><b>${esc(f.id)}</b></td><td class="tzpsn">${esc(f.sn) || '<span class="muted">—</span>'}</td><td>${esc(f.mod)}</td><td class="n">${esc(f.kw)}</td><td>${f.e && f.e !== 'OK' ? `<b>${esc(f.e)}</b>` : esc(f.e)}</td><td>${esc(f.o)}</td><td>${f.f ? fechaCorta(f.f) : ''}</td></tr>`).join('')}</tbody></table></div>`; });
  if (I.dup.length) h += `<p style="color:#b3261e"><b>Series duplicadas:</b> ${I.dup.map(([sn, l]) => esc(sn) + ' (' + l.join(', ') + ')').join(' · ')}</p>`;
  printHTML(`<div class="stkdoc">${h}</div>`, `Trazabilidad de inversores ${today()}.pdf`, false);
}
async function tiImport() {
  const f = await window.api.pickExcel(); if (!f) return;
  let wb; try { wb = XLSX.read(new Uint8Array(f.data), { type: 'array' }); } catch (e) { toast('No se pudo leer el archivo', { err: true }); return; }
  const nrm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), ids = new Map(tiInv().map((v) => [v.id.toUpperCase().replace(/\s+/g, ''), v.id])), filas = [];
  wb.SheetNames.forEach((nm) => { const rows = XLSX.utils.sheet_to_json(wb.Sheets[nm], { header: 1, defval: '' }), hi = rows.findIndex((r) => r.some((c) => /inversor/.test(nrm(c))) && r.some((c) => /serie/.test(nrm(c)))); if (hi < 0) return;
    const H = rows[hi].map(nrm), col = (re) => H.findIndex((c) => re.test(c)), cI = col(/inversor/), cS = col(/serie/), cM = col(/modelo/), cK = col(/potencia|kw/), cE = col(/estado/), cO = col(/observ/);
    rows.slice(hi + 1).forEach((r) => { const id = ids.get(String(r[cI]).toUpperCase().replace(/\s+/g, '')), sn = tzNorm(r[cS]); if (id && sn) filas.push({ id, sn, mod: cM >= 0 ? String(r[cM]).trim() : '', kw: cK >= 0 ? String(r[cK]).trim() : '', e: cE >= 0 ? String(r[cE]).trim() : '', o: cO >= 0 ? String(r[cO]).trim() : '' }); }); });
  if (!filas.length) { toast('No se encontraron filas con Inversor y N.º de serie', { err: true }); return; }
  const ok = await modal({ title: 'Importar trazabilidad de inversores', sub: f.name || '', body: `<p><b>${filas.length}</b> inversores con N.º de serie. Reemplazan a los cargados.</p>`, buttons: [['Cancelar', 'btn', () => null], ['Importar', 'btn pri', () => true]] });
  if (!ok) return; const T = tiS();
  filas.forEach((x) => { const e = TI_EST.find((k) => nrm(k) === nrm(x.e)); T.t[x.id] = Object.assign({}, T.t[x.id], { sn: x.sn, f: (T.t[x.id] || {}).f || today(), u: (T.t[x.id] || {}).u || 'importado' }, x.mod ? { mod: x.mod } : {}, x.kw ? { kw: x.kw } : {}, e && e !== 'OK' ? { e } : {}, x.o ? { o: x.o } : {}); });
  commit(`Trazabilidad de inversores: ${filas.length} series importadas`);
}
// ---------- parte de la app de campo ----------
function tiParteHTML(p) {
  const ix = tiIdx(), it = p.items || [];
  return `<div class="muted">${it.length} inversor${it.length > 1 ? 'es' : ''}: ${it.map((x) => { const r = tiRec(x.id), dup = (ix.get(tzNorm(x.sn)) || []).filter((y) => y !== x.id);
    return `<b>${esc(x.id)}</b> ${esc(x.sn)}${x.e && x.e !== 'OK' ? ' · ' + esc(x.e) : ''}${r && r.sn && r.sn !== tzNorm(x.sn) ? ` <span style="color:#8a5a00">(reemplaza ${esc(r.sn)})</span>` : ''}${dup.length ? ` <span style="color:var(--bad)">(ya está en ${dup.join(', ')}: se omite)</span>` : ''}`; }).join(' · ')}</div>`;
}
function tiAplicarParte(p) {
  const ix = tiIdx(), T = tiS(), ids = new Set(tiInv().map((v) => v.id)); let n = 0;
  (p.items || []).forEach((x) => { const sn = tzNorm(x.sn); if (!ids.has(x.id) || !sn || (ix.get(sn) || []).some((y) => y !== x.id)) return;
    const r = Object.assign({}, T.t[x.id] || {}); r.sn = sn; if (!r.mod && T.cfg.mod) r.mod = T.cfg.mod; if (!r.kw && T.cfg.kw) r.kw = T.cfg.kw; if (x.e && x.e !== 'OK') r.e = x.e; else delete r.e; if (x.o) r.o = x.o;
    r.f = p.fecha || today(); r.u = p.autor || r.u; T.t[x.id] = r; n++; });
  return n ? null : 'ninguna serie válida (ya estaban cargadas en otro inversor)';
}
