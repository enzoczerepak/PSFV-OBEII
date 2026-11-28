/* PSFV-OBE II · Fibra óptica · Conexionado de NCU (unidades de comunicación de los trackers) a su STS.
   Las NCU van con su propio monotubo PEAD: pueden compartir la zanja de MT pero no el tubo de la fibra entre STS.
   El recorrido todavía no está definido: se estima desde las NCU ubicadas en el plano de PAT (OBEII-EL-PL-400-r1, capas "-NCU …")
   hasta el STS más cercano, en recorrido ortogonal (como va una zanja) + adicional % + subidas en cada punta.
   Datos: S.fibra.ncuEd = { id: {n, sts, est, obs, term, baja} } (sync 'fn:'), S.fibra.ncuReg = [{id, ncu, f, metros, obs, por}] (sync 'fr:'). */
// posiciones del plano de PAT (coordenadas de obra E / N); a confirmar en obra
const FO_NCU_PLANO = [['ncu1', 'NCU 1', 7394008.77, 6960313.74, '-NCU 1'], ['ncu2', 'NCU 2', 7394500.96, 6960057.58, '-NCU 2'], ['ncu3', 'NCU 3', 7394491.90, 6959802.17, '-NCU 3'], ['ncu4', 'NCU 4', 7394531.00, 6959802.13, '-NCU 2'],
  ['ncu5', 'NCU 5', 7394546.75, 6959802.13, '-NCU 2'], ['ncu6', 'NCU 6', 7394479.30, 6959607.03, '-NCU 2'], ['ncu7', 'NCU 7', 7394520.79, 6959607.03, '-NCU 2'], ['ncu8', 'NCU 8', 7394536.54, 6959607.03, '-NCU 2']];
const ncuCfg = () => { const c = foS().cfg; return { adic: c.ncuAdic != null && c.ncuAdic !== '' ? Number(c.ncuAdic) : 10, sub: c.ncuSub != null && c.ncuSub !== '' ? Number(c.ncuSub) : 3 }; };
const ncuEd = () => (foS().ncuEd = foS().ncuEd || {});
const ncuReg = () => (foS().ncuReg = foS().ncuReg || []);
// sector del parque donde cae un punto (x, y locales)
function ncuSector(x, y) { const P = window.PLANO; if (!P) return ''; const s = (P.sect || []).find((s) => { let d = false; const p = s.p; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) d = !d; return d; }); return s ? s.n : ''; }
function ncuLista() {
  const P = window.PLANO || {}, [OX, OY] = P.origen || [0, 0], sts = P.sts || [], E = ncuEd(), C = ncuCfg();
  const base = FO_NCU_PLANO.map(([id, n, e, nn, capa]) => ({ id, n, x: e - OX, y: OY - nn, capa, plano: true }));
  Object.entries(E).forEach(([id, o]) => { if (o.extra && !base.some((b) => b.id === id)) base.push({ id, n: o.n || id, x: null, y: null, extra: true }); });
  return base.map((b) => {
    const o = E[b.id] || {}, cand = b.x == null ? [] : sts.map((s) => ({ s, orto: Math.abs(s.x - b.x) + Math.abs(s.y - b.y), recta: Math.hypot(s.x - b.x, s.y - b.y) })).sort((a, c) => a.orto - c.orto);
    const st = o.sts ? cand.find((c) => c.s.id === o.sts) || null : cand[0] || null, stsId = o.sts || (st ? st.s.id : '');
    const calc = st ? Math.round(st.orto * (1 + C.adic / 100) + 2 * C.sub) : null, est = o.est != null && o.est !== '' ? Number(o.est) : calc;
    const R = ncuReg().filter((r) => r.ncu === b.id), tend = R.reduce((a, r) => a + (Number(r.metros) || 0), 0);
    return Object.assign({}, b, { defN: b.n, n: o.n || b.n, sts: stsId, recta: st ? st.recta : null, orto: st ? st.orto : null, calc, est, estMan: o.est != null && o.est !== '', obs: o.obs || '', term: !!o.term, baja: !!o.baja, tend, nReg: R.length, ult: R.map((r) => r.f).sort().pop() || '', sec: b.x == null ? '' : ncuSector(b.x, b.y) });
  });
}
// previsto y colocado para el total de fibra (una NCU terminada cuenta lo tendido; si no, lo que sea mayor entre estimado y tendido)
function ncuTotales() {
  const L = ncuLista().filter((n) => !n.baja), t = { n: L.length, prev: 0, col: 0, term: 0 };
  L.forEach((n) => { t.col += n.tend; t.prev += n.term ? n.tend : Math.max(n.est || 0, n.tend); if (n.term) t.term++; });
  return t;
}
function ncuGuardar(id, cambios, msg) {
  const E = ncuEd(), o = Object.assign({}, E[id] || {}, cambios);
  Object.keys(o).forEach((k) => { if (o[k] === '' || o[k] == null || o[k] === false) delete o[k]; });
  if (Object.keys(o).length) E[id] = o; else delete E[id];
  commit(msg);
}
function ncuSVG(L) {
  const P = window.PLANO; if (!P) return '';
  const xs = [], ys = []; (P.sect || []).forEach((s) => s.p.forEach(([x, y]) => { xs.push(x); ys.push(y); }));
  const x0 = Math.min(...xs) - 20, y0 = Math.min(...ys) - 20, w = Math.max(...xs) + 20 - x0, h = Math.max(...ys) + 20 - y0;
  let s = `<svg viewBox="${x0} ${y0} ${w} ${h}" class="ncusvg" style="width:100%;max-height:520px">`;
  (P.sect || []).forEach((q) => { s += `<polygon points="${q.p.map((p) => p.join(',')).join(' ')}" fill="#eef3f8" stroke="#b8c4d2" stroke-width="1.5"/><text x="${q.lx}" y="${q.ly}" font-size="22" fill="#9aa8b8" text-anchor="middle">S${q.n}</text>`; });
  (P.mt || []).forEach((m) => { s += `<polyline points="${m.p.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#d9573f" stroke-width="2.5" opacity=".55"/>`; });
  L.filter((n) => n.x != null).forEach((n) => { const st = (P.sts || []).find((q) => q.id === n.sts); if (!st) return; const col = n.term ? '#2f9e5b' : n.tend ? '#f0a23b' : '#2f6fc2';
    s += `<polyline points="${n.x},${n.y} ${st.x},${n.y} ${st.x},${st.y}" fill="none" stroke="${col}" stroke-width="3" stroke-dasharray="${n.term ? '0' : '8 5'}"/>`; });
  (P.sts || []).forEach((q) => { s += `<rect x="${q.x - 9}" y="${q.y - 9}" width="18" height="18" fill="#142033"/><text x="${q.x + 14}" y="${q.y - 12}" font-size="20" font-weight="700" fill="#142033">${esc(q.id)}</text>`; });
  L.filter((n) => n.x != null).forEach((n, i) => { const col = n.baja ? '#b8c1cc' : n.term ? '#2f9e5b' : n.tend ? '#f0a23b' : '#2f6fc2';
    s += `<g><title>${esc(n.n)} → ${esc(n.sts)} · ≈ ${fmt(n.est)} m</title><circle cx="${n.x}" cy="${n.y}" r="8" fill="${col}" stroke="#fff" stroke-width="2"/><text x="${n.x}" y="${n.y + (i % 2 ? 28 : -14)}" font-size="16" font-weight="700" fill="${col}" text-anchor="middle">${esc(n.n.replace('NCU ', 'N'))}</text></g>`; });
  return s + '</svg>';
}
function vNcu(el) {
  const ro = window.READONLY, L = ncuLista(), T = ncuTotales(), C = ncuCfg();
  actions([['Exportar Excel', 'btn', ncuExcel], ...(ro ? [] : [['+ NCU', 'btn', ncuNueva], ['+ Registrar tendido', 'btn pri', () => ncuRegistrar(null)]])]);
  const reg = ncuReg().slice().sort((a, b) => (b.f || '').localeCompare(a.f || '') || (b._o || 0) - (a._o || 0)), nom = (id) => (L.find((n) => n.id === id) || {}).n || id;
  el.innerHTML = `<div class="kpis k4" style="margin-bottom:14px">${kpi('NCU', T.n, '', 0)}${kpi('PEAD estimado', T.prev, 'm', 0)}${kpi('PEAD tendido', T.col, 'm', 0)}${kpi('Conexiones terminadas', T.term, `/ ${T.n}`, 0)}</div>
    <div class="alert info" style="margin-bottom:14px"><div><b>Recorrido a definir.</b> Las NCU salen del plano de PAT (OBEII-EL-PL-400-r1) y todavía no son posiciones firmes. Cada una se estima hasta el STS más cercano en recorrido ortogonal + ${fmt(C.adic)} % + ${fmt(C.sub)} m de subida en cada punta. Pueden compartir la zanja de MT, pero van en <b>monotubo propio</b>, aparte del de la fibra entre STS. El estimado suma al tubo previsto de fibra óptica hasta que marques la conexión como terminada.</div></div>
    <div class="grid g2" style="align-items:start;margin-bottom:14px"><div class="card"><h3>Ubicación en el plano de PAT</h3>${ncuSVG(L)}
      <div class="legend"><span><i style="background:#2f6fc2"></i>Estimado (a definir)</span><span><i style="background:#f0a23b"></i>Con tendido cargado</span><span><i style="background:#2f9e5b"></i>Terminada</span><span><i style="background:#d9573f;opacity:.55"></i>Zanja de MT</span></div></div>
    <div class="card"><h3>Criterio de estimación</h3><div class="form" style="grid-template-columns:1fr 1fr"><label>Adicional (%)<input type="number" id="ncuA" min="0" step="1" value="${C.adic}" ${ro ? 'disabled' : ''}></label><label>Subida en cada punta (m)<input type="number" id="ncuS" min="0" step="0.5" value="${C.sub}" ${ro ? 'disabled' : ''}></label></div>
      <p class="hint" style="margin:8px 0 0">Estimado = (distancia ortogonal NCU → STS) × (1 + adicional) + 2 × subida. Si ya sabés el recorrido, cargá los metros a mano en la NCU (✎): pisan al calculado. Si una NCU cambia de STS, elegilo en ✎.</p></div></div>
    <div class="card"><h3>NCU y su conexión al STS</h3><div class="tblwrap"><table class="tbl"><thead><tr><th>NCU</th><th>STS</th><th class="n">Recta (m)</th><th class="n">Ortogonal (m)</th><th class="n">PEAD estimado (m)</th><th class="n">Tendido (m)</th><th>Estado</th><th>Obs.</th>${ro ? '' : '<th></th>'}</tr></thead><tbody>
      ${L.map((n) => `<tr${n.baja ? ' style="opacity:.5"' : ''}><td><b>${esc(n.n)}</b>${n.capa ? `<small class="muted" style="display:block">capa ${esc(n.capa)}</small>` : ''}</td><td>${esc(n.sts || '–')}</td><td class="n">${n.recta != null ? fmt(n.recta, 0) : '–'}</td><td class="n">${n.orto != null ? fmt(n.orto, 0) : '–'}</td>
        <td class="n"><b>${n.est != null ? fmt(n.est, 0) : '–'}</b>${n.estMan ? ' <small class="muted">(manual)</small>' : ''}</td><td class="n">${n.tend ? `<b>${fmt(n.tend, 1)}</b>` : '–'}</td>
        <td>${n.baja ? '<span class="pill">no va</span>' : n.term ? '<span class="pill p-done">terminada</span>' : n.tend ? '<span class="pill p-warn">en curso</span>' : '<span class="pill">a definir</span>'}</td><td style="white-space:normal">${esc(n.obs)}</td>
        ${ro ? '' : `<td style="white-space:nowrap"><button class="btn sm" data-nr="${n.id}">+ Tendido</button> <button class="btn sm ghost" data-ne="${n.id}" title="Editar">✎</button></td>`}</tr>`).join('')}
      <tr class="ttot"><td colspan="4"><b>Total</b></td><td class="n"><b>${fmt(T.prev, 0)}</b></td><td class="n"><b>${fmt(T.col, 1)}</b></td><td colspan="${ro ? 2 : 3}"></td></tr></tbody></table></div></div>
    <div class="card" style="margin-top:14px"><h3>Registros de tendido</h3>${reg.length ? `<div class="tblwrap"><table class="tbl"><thead><tr><th>Fecha</th><th>NCU</th><th class="n">Metros</th><th>Observaciones</th><th>Cargó</th>${ro ? '' : '<th></th>'}</tr></thead><tbody>
      ${reg.map((r) => `<tr><td>${fechaCorta(r.f)}</td><td><b>${esc(nom(r.ncu))}</b></td><td class="n">${fmt(r.metros, 1)}</td><td style="white-space:normal">${esc(r.obs || '')}</td><td>${esc(r.por || '')}</td>${ro ? '' : `<td style="white-space:nowrap"><button class="btn sm ghost" data-rre="${r.id}">✎</button> <button class="btn sm ghost" data-rrd="${r.id}">×</button></td>`}</tr>`).join('')}</tbody></table></div>` : '<p class="muted" style="margin:0">Sin tendidos cargados todavía.</p>'}</div>`;
  const setCfg = (k, inp) => { inp.onchange = () => { foS().cfg[k] = inp.value === '' ? '' : Number(inp.value); commit(`Conexionado de NCU: ${k === 'ncuAdic' ? 'adicional' : 'subida'} ${inp.value}`); }; };
  if (!ro) { setCfg('ncuAdic', $('#ncuA', el)); setCfg('ncuSub', $('#ncuS', el)); }
  $$('[data-nr]', el).forEach((b) => { b.onclick = () => ncuRegistrar(b.dataset.nr); });
  $$('[data-ne]', el).forEach((b) => { b.onclick = () => ncuEditar(b.dataset.ne); });
  $$('[data-rre]', el).forEach((b) => { b.onclick = () => { const r = ncuReg().find((x) => x.id === b.dataset.rre); if (r) ncuRegistrar(r.ncu, r.id); }; });
  $$('[data-rrd]', el).forEach((b) => { b.onclick = async () => { const r = ncuReg().find((x) => x.id === b.dataset.rrd); if (!r) return;
    if (await confirmar('Borrar tendido', `Se borra el tendido de ${fmt(r.metros, 1)} m del ${fechaCorta(r.f)} (${esc(nom(r.ncu))}).`, 'Borrar', 'btn danger')) { foS().ncuReg = ncuReg().filter((x) => x !== r); commit(`Conexionado de NCU: borrado el tendido del ${fechaCorta(r.f)}`); } }; });
}
async function ncuEditar(id) {
  const n = ncuLista().find((x) => x.id === id); if (!n) return; const sts = ((window.PLANO || {}).sts || []).map((s) => s.id).sort();
  const r = await modal({ title: `Editar ${n.n}`, sub: n.capa ? `Plano de PAT · capa ${n.capa}` : 'NCU agregada a mano',
    body: `<div class="form"><label>Nombre<input type="text" id="neN" value="${esc(n.n)}"></label><label>STS al que se conecta<select id="neS"><option value="">${n.plano ? 'El más cercano' : '—'}</option>${sts.map((s) => `<option ${(ncuEd()[id] || {}).sts === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label>PEAD estimado (m)<input type="number" id="neE" min="0" step="1" value="${n.estMan ? n.est : ''}" placeholder="${n.calc != null ? 'calculado ' + fmt(n.calc, 0) + ' m' : 'cargalo a mano'}"></label>
      <label class="chk"><input type="checkbox" id="neT" ${n.term ? 'checked' : ''}> Conexión terminada (cuenta lo tendido)</label><label class="chk"><input type="checkbox" id="neB" ${n.baja ? 'checked' : ''}> Esta NCU no va (no suma)</label>
      <label class="full">Observaciones<input type="text" id="neO" value="${esc(n.obs)}" placeholder="recorrido definido, zanja compartida con MT…"></label></div>`,
    buttons: [...(n.extra ? [['Eliminar', 'btn danger', () => 'del']] : []), ['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (b) => ({ n: $('#neN', b).value.trim(), sts: $('#neS', b).value, est: $('#neE', b).value === '' ? '' : Number($('#neE', b).value), term: $('#neT', b).checked, baja: $('#neB', b).checked, obs: $('#neO', b).value.trim() })]] });
  if (!r) return;
  if (r === 'del') { if (n.nReg) { toast('Tiene tendidos cargados: marcala como "no va"', { err: true }); return; } delete ncuEd()[id]; commit(`Conexionado de NCU: ${n.n} eliminada`); return; }
  ncuGuardar(id, Object.assign(n.extra ? { extra: true } : {}, r, { n: n.extra || r.n !== n.defN ? r.n : '' }), `Conexionado de NCU: ${r.n || n.n} actualizada`);
}
async function ncuNueva() {
  const sts = ((window.PLANO || {}).sts || []).map((s) => s.id).sort();
  const r = await modal({ title: 'Agregar NCU', body: `<div class="form"><label>Nombre<input type="text" id="nnN" value="NCU ${ncuLista().length + 1}"></label><label>STS<select id="nnS">${sts.map((s) => `<option>${s}</option>`).join('')}</select></label><label>PEAD estimado (m)<input type="number" id="nnE" min="0" step="1"></label></div>`,
    buttons: [['Cancelar', 'btn', () => null], ['Agregar', 'btn pri', (b) => { if (!$('#nnN', b).value.trim()) return false; return { n: $('#nnN', b).value.trim(), sts: $('#nnS', b).value, est: $('#nnE', b).value === '' ? '' : Number($('#nnE', b).value) }; }]] });
  if (r) ncuGuardar(uid('ncu'), Object.assign({ extra: true }, r), `Conexionado de NCU: agregada ${r.n}`);
}
async function ncuRegistrar(id, rid) {
  const L = ncuLista().filter((n) => !n.baja || n.id === id), r0 = rid ? ncuReg().find((x) => x.id === rid) : null;
  const r = await modal({ title: r0 ? 'Corregir tendido' : 'Tendido de PEAD para NCU', sub: 'Monotubo propio de la NCU al STS (no el de la fibra entre STS)',
    body: `<div class="form"><label>NCU<select id="nrN">${L.map((n) => `<option value="${n.id}" ${n.id === id ? 'selected' : ''}>${esc(n.n)} → ${esc(n.sts || '?')} · ≈ ${n.est != null ? fmt(n.est, 0) : '?'} m</option>`).join('')}</select></label>
      <label>Fecha<input type="date" id="nrF" value="${(r0 && r0.f) || today()}"></label><label>Metros de PEAD<input type="number" id="nrM" min="0" step="0.1" value="${r0 ? r0.metros : ''}"></label>
      <label class="full">Observaciones<input type="text" id="nrO" value="${esc((r0 && r0.obs) || '')}"></label>${r0 ? '' : '<label class="chk full"><input type="checkbox" id="nrT"> Con este tramo la conexión queda terminada</label>'}</div>`,
    buttons: [['Cancelar', 'btn', () => null], [r0 ? 'Guardar' : 'Registrar', 'btn pri', (b) => { const m = Number($('#nrM', b).value); if (!(m > 0)) { $('#nrM', b).classList.add('bad'); return false; }
      return { ncu: $('#nrN', b).value, f: $('#nrF', b).value || today(), metros: Math.round(m * 10) / 10, obs: $('#nrO', b).value.trim(), term: !r0 && $('#nrT', b).checked }; }]] });
  if (!r) return;
  const term = r.term; delete r.term; if (!r.obs) delete r.obs;
  if (r0) { delete r0.obs; Object.assign(r0, r); } else ncuReg().push(Object.assign({ id: uid('fr'), _o: Date.now(), por: typeof USR !== 'undefined' && USR ? USR.nombre : '' }, r));
  const n = ncuLista().find((x) => x.id === r.ncu);
  if (term) { const E = ncuEd(); E[r.ncu] = Object.assign({}, E[r.ncu] || {}, { term: true }); }
  commit(`Conexionado de NCU: ${n ? n.n : ''} ${fmt(r.metros, 1)} m de PEAD ${fechaCorta(r.f)}${term ? ' · terminada' : ''}`);
}
async function ncuExcel() {
  const wb = XLSX.utils.book_new(), hoja = (aoa, w) => { const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = w.map((c) => ({ wch: c })); return ws; }, L = ncuLista(), C = ncuCfg();
  const a = [['NCU', 'Capa del plano de PAT', 'STS', 'Distancia recta (m)', 'Distancia ortogonal (m)', 'PEAD estimado (m)', 'Estimado manual', 'Tendido (m)', 'Estado', 'Observaciones']];
  L.forEach((n) => a.push([n.n, n.capa || '', n.sts, n.recta != null ? Math.round(n.recta) : '', n.orto != null ? Math.round(n.orto) : '', n.est != null ? n.est : '', n.estMan ? 'Sí' : '', n.tend, n.baja ? 'No va' : n.term ? 'Terminada' : n.tend ? 'En curso' : 'A definir', n.obs]));
  a.push([]); a.push([`Estimado = ortogonal × (1 + ${C.adic} %) + 2 × ${C.sub} m de subida · posiciones del plano OBEII-EL-PL-400-r1, a confirmar`]);
  XLSX.utils.book_append_sheet(wb, hoja(a, [10, 20, 8, 14, 16, 16, 12, 12, 12, 40]), 'NCU');
  const b = [['Fecha', 'NCU', 'Metros', 'Observaciones', 'Cargó']]; ncuReg().slice().sort((x, y) => (x.f || '').localeCompare(y.f || '')).forEach((r) => b.push([r.f, (L.find((n) => n.id === r.ncu) || {}).n || r.ncu, r.metros, r.obs || '', r.por || '']));
  XLSX.utils.book_append_sheet(wb, hoja(b, [12, 10, 10, 40, 16]), 'Tendidos');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Conexionado NCU ${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel guardado', { action: ['Abrir', () => window.api.openPath(p)] });
}
