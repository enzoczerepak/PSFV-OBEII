/* PSFV-OBE II · Equipos con mantenimiento por calendario (sin horómetro), ej. motocompactadores de 4 tiempos.
   El service no se programa por horas sino por períodos de meses: cambio de aceite y limpieza del filtro de aire.
   Datos: S.maqCal    [{id, interno, descripcion, marca, modelo, serie, motorMarca, motorModelo, aceite, aceiteCant, aceiteMeses, filtroMeses, fechaIngreso, activa, obs}]   (sync 'mc:')
          S.maqCalReg [{id, eq, tipo: 'aceite' | 'filtro' | 'otro', fecha, obs, por}]   (sync 'mr:') */
const MC_SERV = { aceite: ['Cambio de aceite', 'aceiteMeses', '#c98a00'], filtro: ['Limpieza de filtro de aire', 'filtroMeses', '#3d86d6'] };
const mcL = () => (S.maqCal = S.maqCal || []);
const mcR = () => (S.maqCalReg = S.maqCalReg || []);
const mcDe = (id) => mcL().find((m) => m.id === id);
const mcAvisoDias = 7; // se avisa una semana antes del vencimiento
// suma meses a una fecha AAAA-MM-DD (admite medio mes: 0,5 = 15 días)
function mcSumarMeses(f, n) {
  const ent = Math.floor(n), d = new Date(f + 'T12:00:00'), dia = d.getDate();
  d.setDate(1); d.setMonth(d.getMonth() + ent); d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  d.setDate(d.getDate() + Math.round((n - ent) * 30));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const mcDias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
// estado de un servicio: último hecho (o el ingreso a obra), próximo y días que faltan
function mcServ(m, tipo) {
  const meses = Number(m[MC_SERV[tipo][1]]) || 0, R = mcR().filter((r) => r.eq === m.id && r.tipo === tipo).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  const ult = R[0] ? R[0].fecha : '', base = ult || m.fechaIngreso || '';
  if (!meses) return { meses, ult, base, prox: '', falta: null, est: 'sin', n: R.length };
  if (!base) return { meses, ult, base, prox: '', falta: null, est: 'base', n: R.length };
  const prox = mcSumarMeses(base, meses), falta = mcDias(today(), prox);
  return { meses, ult, base, prox, falta, est: falta < 0 ? 'venc' : falta <= mcAvisoDias ? 'prox' : 'ok', n: R.length };
}
const MC_EST = { venc: ['Vencido', 'p-bad'], prox: ['Por vencer', 'p-warn'], ok: ['Al día', 'p-done'], sin: ['Sin período', ''], base: ['Falta fecha', 'p-warn'] };
function mcServHTML(m, tipo) {
  const s = mcServ(m, tipo), T = MC_SERV[tipo], ro = window.READONLY;
  const txt = s.est === 'sin' ? 'Cargá cada cuántos meses' : s.est === 'base' ? 'Cargá la fecha de ingreso o el último' : s.falta < 0 ? `venció hace ${-s.falta} día${s.falta === -1 ? '' : 's'}` : s.falta === 0 ? 'vence hoy' : `faltan ${s.falta} día${s.falta === 1 ? '' : 's'}`;
  return `<div class="mcsv mc-${s.est}"><div class="mcsvh"><b>${T[0]}</b><span class="pill ${MC_EST[s.est][1]}">${MC_EST[s.est][0]}</span></div>
    <div class="mcsvd"><span>Cada <b>${s.meses ? fmt(s.meses, s.meses % 1 ? 1 : 0) + (s.meses === 1 ? ' mes' : ' meses') : '–'}</b></span><span>Último: <b>${s.ult ? fechaCorta(s.ult) : s.base ? `— <small class="muted">(ingreso ${fechaCorta(s.base)})</small>` : '—'}</b></span><span>Próximo: <b>${s.prox ? fechaCorta(s.prox) : '—'}</b></span></div>
    <div class="mcsvf"><span class="muted">${txt}</span>${ro ? '' : `<button class="btn sm ${s.est === 'venc' || s.est === 'prox' ? 'pri' : ''}" data-mch="${m.id}|${tipo}">✓ Hecho</button>`}</div></div>`;
}

// ---------- pantalla ----------
function vMaqCal(el) {
  const ro = window.READONLY, est = ui.mcEst || 'act';
  actions([...(ro ? [] : [['+ Equipo', 'btn pri', () => mcEditar(null)]]), ['Exportar Excel', 'btn', mcExcel]]);
  const ms = mcL().filter((m) => est === 'all' || (est === 'act' ? m.activa !== false : m.activa === false)).sort(maqOrd);
  const act = mcL().filter((m) => m.activa !== false), S2 = act.flatMap((m) => Object.keys(MC_SERV).map((t) => mcServ(m, t)));
  const reg = mcR().slice().sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || (b._o || 0) - (a._o || 0));
  el.innerHTML = `<div class="kpis k4" style="margin-bottom:14px">${kpi('Equipos en obra', act.length, '', 0)}${kpi('Servicios vencidos', S2.filter((s) => s.est === 'venc').length, '', 0)}${kpi(`Vencen en ${mcAvisoDias} días`, S2.filter((s) => s.est === 'prox').length, '', 0)}${kpi('Servicios registrados', mcR().length, '', 0)}</div>
    <div class="tools"><div class="seg" id="fMC"><button data-v="act">En obra</button><button data-v="baja">De baja</button><button data-v="all">Todos</button></div><span class="muted">${ms.length} equipo${ms.length === 1 ? '' : 's'}</span></div>
    ${ms.length ? `<div class="mcgrid">${ms.map((m) => `<div class="card mccard${m.activa === false ? ' mcbaja' : ''}"><div class="phh"><div><h3 style="margin:0">${esc(m.interno)} · ${esc(m.descripcion)}</h3><span class="muted">${esc([m.marca, m.modelo].filter(Boolean).join(' ') || 'sin marca / modelo')}${m.serie ? ' · N° ' + esc(m.serie) : ''}${m.activa === false ? ' · de baja' : ''}</span></div>${ro ? '' : `<button class="btn sm ghost" data-mce="${m.id}" title="Editar equipo">✎</button>`}</div>
        <dl class="mcdl"><dt>Motor</dt><dd>${esc([m.motorMarca, m.motorModelo].filter(Boolean).join(' ') || '—')}</dd><dt>Aceite</dt><dd>${esc(m.aceite || '—')}${m.aceiteCant ? ` · ${esc(m.aceiteCant)}` : ''}</dd>${m.fechaIngreso ? `<dt>Ingreso</dt><dd>${fechaCorta(m.fechaIngreso)}</dd>` : ''}${m.obs ? `<dt>Obs.</dt><dd>${esc(m.obs)}</dd>` : ''}</dl>
        ${Object.keys(MC_SERV).map((t) => mcServHTML(m, t)).join('')}</div>`).join('')}</div>`
      : `<div class="card empty"><b>Sin equipos por calendario</b><p class="muted">Con <b>+ Equipo</b> cargás, por ejemplo, un motocompactador de 4 tiempos: marca, modelo, motor, tipo de aceite y cada cuántos meses se cambia el aceite y se limpia el filtro de aire.</p></div>`}
    <div class="card" style="margin-top:14px"><div class="phh"><h3>Historial de servicios</h3>${ro ? '' : '<button class="btn sm" id="mcOtro">+ Otro trabajo</button>'}</div>
    ${reg.length ? `<div class="tblwrap"><table class="tbl"><thead><tr><th>Fecha</th><th>Equipo</th><th>Trabajo</th><th>Observaciones</th><th>Cargó</th>${ro ? '' : '<th></th>'}</tr></thead><tbody>
      ${reg.map((r) => { const m = mcDe(r.eq); return `<tr><td>${fechaCorta(r.fecha)}</td><td>${m ? `<b>${esc(m.interno)}</b> · ${esc(m.descripcion)}` : '<span class="muted">equipo borrado</span>'}</td><td>${MC_SERV[r.tipo] ? MC_SERV[r.tipo][0] : 'Otro trabajo'}</td><td style="white-space:normal">${esc(r.obs || '')}</td><td>${esc(r.por || '')}</td>${ro ? '' : `<td style="white-space:nowrap"><button class="btn sm ghost" data-mre="${r.id}" title="Corregir">✎</button> <button class="btn sm ghost" data-mrd="${r.id}" title="Borrar">×</button></td>`}</tr>`; }).join('')}</tbody></table></div>`
      : '<p class="muted" style="margin:0">Todavía no hay servicios registrados. Con <b>✓ Hecho</b> en cada equipo se registra la fecha y se reinicia el período.</p>'}</div>
    <p class="hint">Para equipos sin horómetro: el próximo servicio se calcula desde el último registrado (o desde el ingreso a obra) sumando el período en meses. Se avisa ${mcAvisoDias} días antes en el Inicio.</p>`;
  segBind('#fMC', est, (v) => { ui.mcEst = v; render(false); });
  $$('[data-mce]', el).forEach((b) => { b.onclick = () => mcEditar(b.dataset.mce); });
  $$('[data-mch]', el).forEach((b) => { b.onclick = () => { const [id, t] = b.dataset.mch.split('|'); mcRegistrar(id, t); }; });
  $$('[data-mre]', el).forEach((b) => { b.onclick = () => { const r = mcR().find((x) => x.id === b.dataset.mre); if (r) mcRegistrar(r.eq, r.tipo, r.id); }; });
  $$('[data-mrd]', el).forEach((b) => { b.onclick = () => mcBorrarReg(b.dataset.mrd); });
  const ot = $('#mcOtro', el); if (ot) ot.onclick = () => mcRegistrar(null, 'otro');
}

// ---------- alta / edición de un equipo ----------
async function mcEditar(id) {
  if (window.READONLY) return;
  const nuevo = !id, m = nuevo ? { id: uid('mc'), interno: '', descripcion: 'Motocompactador 4 tiempos', marca: '', modelo: '', serie: '', motorMarca: '', motorModelo: '', aceite: '', aceiteCant: '', aceiteMeses: '', filtroMeses: '', fechaIngreso: '', activa: true, obs: '' } : mcDe(id);
  const res = await modal({ title: nuevo ? 'Nuevo equipo por calendario' : `Editar ${m.interno}`, sub: 'Equipo sin horómetro: los servicios se programan por meses',
    body: `<div class="form"><label>N° de interno<input type="text" name="interno" value="${esc(m.interno)}" placeholder="ej. MC-01"></label>
      <label>Descripción<input type="text" name="descripcion" list="mcDesc" value="${esc(m.descripcion)}"><datalist id="mcDesc">${['Motocompactador 4 tiempos', 'Placa vibratoria', 'Generador', 'Hormigonera', 'Bomba de agua', 'Motosoldadora', 'Cortadora de pavimento'].map((x) => `<option value="${x}">`).join('')}</datalist></label>
      <label>Marca<input type="text" name="marca" value="${esc(m.marca || '')}"></label><label>Modelo<input type="text" name="modelo" value="${esc(m.modelo || '')}"></label>
      <label>Marca del motor<input type="text" name="motorMarca" value="${esc(m.motorMarca || '')}" placeholder="ej. Honda"></label><label>Modelo del motor<input type="text" name="motorModelo" value="${esc(m.motorModelo || '')}" placeholder="ej. GX100"></label>
      <label>Tipo de aceite<input type="text" name="aceite" value="${esc(m.aceite || '')}" placeholder="ej. SAE 10W-30 4T"></label><label>Cantidad de aceite<input type="text" name="aceiteCant" value="${esc(m.aceiteCant || '')}" placeholder="ej. 0,6 l (opcional)"></label>
      <label>Cambio de aceite cada (meses)<input type="number" name="aceiteMeses" step="0.5" min="0" value="${numIn(m.aceiteMeses)}" placeholder="ej. 3"></label><label>Limpieza de filtro de aire cada (meses)<input type="number" name="filtroMeses" step="0.5" min="0" value="${numIn(m.filtroMeses)}" placeholder="ej. 1"></label>
      <label>N° de serie<input type="text" name="serie" value="${esc(m.serie || '')}"></label><label>Fecha de ingreso a obra<input type="date" name="fechaIngreso" value="${esc(m.fechaIngreso || '')}"></label>
      <label class="chk"><input type="checkbox" name="activa" ${m.activa !== false ? 'checked' : ''}> En obra (sacalo cuando el equipo se retira)</label>
      <label class="full">Observaciones<input type="text" name="obs" value="${esc(m.obs || '')}"></label></div>
      <p class="hint">Si no cargás un servicio, el primero se cuenta desde la fecha de ingreso a obra. El medio mes (0,5) son 15 días.</p>`,
    buttons: [...(nuevo ? [] : [['Eliminar', 'btn danger', () => 'del']]), ['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (box) => {
      const g = (n) => $(`[name=${n}]`, box).value.trim(), num = (n) => (g(n) === '' ? '' : Number(g(n)));
      if (!g('interno') || !g('descripcion')) { toast('Completá el N° de interno y la descripción', { err: true }); return false; }
      if (mcL().some((x) => x !== m && String(x.interno).toLowerCase() === g('interno').toLowerCase()) || maqL().some((x) => String(x.interno).toLowerCase() === g('interno').toLowerCase())) { toast(`Ya existe un equipo con el interno ${g('interno')}`, { err: true }); return false; }
      Object.assign(m, { interno: g('interno'), descripcion: g('descripcion'), marca: g('marca'), modelo: g('modelo'), serie: g('serie'), motorMarca: g('motorMarca'), motorModelo: g('motorModelo'), aceite: g('aceite'), aceiteCant: g('aceiteCant'),
        aceiteMeses: num('aceiteMeses'), filtroMeses: num('filtroMeses'), fechaIngreso: g('fechaIngreso'), activa: $('[name=activa]', box).checked, obs: g('obs') });
      return 'ok'; }]] });
  if (res === 'del') {
    if (mcR().some((r) => r.eq === m.id)) { toast('El equipo tiene servicios registrados: marcalo como "de baja" en lugar de eliminarlo', { err: true }); return; }
    if (await confirmar('Eliminar equipo', `¿Eliminar el equipo ${esc(m.interno)}?`, 'Eliminar', 'btn danger')) { S.maqCal = mcL().filter((x) => x !== m); commit(`Equipo ${m.interno} eliminado`); }
  } else if (res === 'ok') { if (nuevo) { m._o = Date.now(); mcL().push(m); } commit(`Equipo ${m.interno} guardado`); }
}

// ---------- registro de un servicio hecho ----------
async function mcRegistrar(eq, tipo, rid) {
  if (window.READONLY) return;
  const r0 = rid ? mcR().find((x) => x.id === rid) : null, eqs = mcL().filter((m) => m.activa !== false || m.id === eq).sort(maqOrd);
  if (!eqs.length) { toast('Primero cargá un equipo', { err: true }); return; }
  const tipos = Object.entries(MC_SERV).map(([k, v]) => [k, v[0]]).concat([['otro', 'Otro trabajo']]);
  const res = await modal({ title: r0 ? 'Corregir servicio' : tipo === 'otro' ? 'Otro trabajo' : MC_SERV[tipo][0],
    body: `<div class="form"><label class="full">Equipo<select id="mrE">${eqs.map((m) => `<option value="${m.id}" ${m.id === eq ? 'selected' : ''}>${esc(m.interno)} · ${esc(m.descripcion)}</option>`).join('')}</select></label>
      <label>Trabajo<select id="mrT">${tipos.map(([k, n]) => `<option value="${k}" ${k === tipo ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Fecha<input type="date" id="mrF" value="${(r0 && r0.fecha) || today()}"></label>
      <label class="full">Observaciones<input type="text" id="mrO" value="${esc((r0 && r0.obs) || '')}" placeholder="ej. aceite SAE 10W-30, filtro cambiado, bujía…"></label></div>`,
    buttons: [['Cancelar', 'btn', () => null], [r0 ? 'Guardar' : 'Registrar', 'btn pri', (b) => ({ eq: $('#mrE', b).value, tipo: $('#mrT', b).value, fecha: $('#mrF', b).value || today(), obs: $('#mrO', b).value.trim() })]] });
  if (!res) return;
  if (!res.obs) delete res.obs;
  if (r0) { delete r0.obs; Object.assign(r0, res); } else mcR().push(Object.assign({ id: uid('mr'), _o: Date.now(), por: typeof USR !== 'undefined' && USR ? USR.nombre : '' }, res));
  const m = mcDe(res.eq), n = MC_SERV[res.tipo] ? MC_SERV[res.tipo][0] : 'Otro trabajo';
  commit(`${m ? m.interno : 'Equipo'}: ${n.toLowerCase()} ${fechaCorta(res.fecha)}${MC_SERV[res.tipo] && m ? ` · próximo ${fechaCorta(mcServ(m, res.tipo).prox)}` : ''}`);
}
async function mcBorrarReg(id) {
  const r = mcR().find((x) => x.id === id); if (!r) return; const m = mcDe(r.eq);
  if (!(await confirmar('Borrar servicio', `Se borra ${esc(MC_SERV[r.tipo] ? MC_SERV[r.tipo][0].toLowerCase() : 'el trabajo')} del ${fechaCorta(r.fecha)}${m ? ' de ' + esc(m.interno) : ''}.`, 'Borrar', 'btn danger'))) return;
  S.maqCalReg = mcR().filter((x) => x.id !== id); commit(`Servicio del ${fechaCorta(r.fecha)} borrado`);
}
// avisos para el Inicio
function mcPendientes() { return mcL().filter((m) => m.activa !== false).flatMap((m) => Object.keys(MC_SERV).map((t) => ({ m, t, s: mcServ(m, t) }))).filter((x) => x.s.est === 'venc' || x.s.est === 'prox'); }

// ---------- Excel ----------
async function mcExcel() {
  const wb = XLSX.utils.book_new(), hoja = (aoa, w) => { const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = w.map((c) => ({ wch: c })); return ws; };
  const a = [['Interno', 'Descripción', 'Marca', 'Modelo', 'N° de serie', 'Marca motor', 'Modelo motor', 'Tipo de aceite', 'Cantidad de aceite', 'Ingreso a obra', 'En obra',
    'Aceite cada (meses)', 'Último cambio de aceite', 'Próximo cambio de aceite', 'Estado aceite', 'Filtro cada (meses)', 'Última limpieza de filtro', 'Próxima limpieza de filtro', 'Estado filtro', 'Observaciones']];
  mcL().slice().sort(maqOrd).forEach((m) => { const A = mcServ(m, 'aceite'), F = mcServ(m, 'filtro');
    a.push([m.interno, m.descripcion, m.marca, m.modelo, m.serie, m.motorMarca, m.motorModelo, m.aceite, m.aceiteCant, m.fechaIngreso, m.activa !== false ? 'Sí' : 'No', A.meses || '', A.ult, A.prox, MC_EST[A.est][0], F.meses || '', F.ult, F.prox, MC_EST[F.est][0], m.obs || '']); });
  XLSX.utils.book_append_sheet(wb, hoja(a, [10, 26, 14, 14, 14, 14, 14, 18, 12, 12, 8, 10, 14, 14, 12, 10, 14, 14, 12, 30]), 'Equipos');
  const b = [['Fecha', 'Interno', 'Equipo', 'Trabajo', 'Observaciones', 'Cargó']];
  mcR().slice().sort((x, y) => (x.fecha || '').localeCompare(y.fecha || '')).forEach((r) => { const m = mcDe(r.eq) || {}; b.push([r.fecha, m.interno || '', m.descripcion || '', MC_SERV[r.tipo] ? MC_SERV[r.tipo][0] : 'Otro trabajo', r.obs || '', r.por || '']); });
  XLSX.utils.book_append_sheet(wb, hoja(b, [12, 10, 26, 26, 40, 16]), 'Servicios');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Equipos por calendario ${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel guardado', { action: ['Abrir', () => window.api.openPath(p)] });
}
