/* PSFV-OBE II · Personal de obra y cuadrillas.
   Datos: S.personal   [{id, nombre, cat, fun, obra, cuad, ingreso, baja, motivo, obs}] (sin DNI ni teléfono)   (sync 'pe:')
          S.cuadrillas [{id, nombre, resp, zonas: [frentes de obra], acts: [actividades], maqs: [{per, maq}], obra, activa, obs}] (sync 'cu:')
          (c.frentes de versiones anteriores = actividades)
          S.perMov     [{id, per, f, tipo: 'ingreso'|'baja'|'reingreso'|'cuadrilla'|'categoria'|'obra', det, por}]  (sync 'pm:')
   obra: 'OBE-II' (esta obra) u otra locación (por ejemplo 'ADV' = Aristóbulo del Valle, obra anexa). */
const PER_CAT = [['cg', 'Capataz general'], ['oe', 'Oficial especializado'], ['of', 'Oficial'], ['ay', 'Ayudante'], ['se', 'Sereno'], ['', 'Sin categoría']];
const PER_FUN = ['Operario', 'Maquinista', 'Pañolero', 'Sereno', 'Capataz', 'Chofer', 'Seguridad e higiene', 'Administrativo'];
const PER_OBRAS_DEF = [['OBE-II', 'Oberá II (esta obra)'], ['ADV', 'Aristóbulo del Valle (obra anexa)']];
const PER_PERT = ['Oberá', 'San Vicente']; // a qué base pertenece el personal que está en otra locación (ADV)
const PER_ACTS = ['Civil', 'Eléctrico', 'Tendido BT', 'Tendido MT', 'Zanjeo', 'Puntas de cable', 'PAT', 'Fibra óptica', 'Cable solar', 'Predrilling', 'Hincado', 'Hincas con fundaciones', 'Montaje trackers', 'Fundaciones STS', 'Sala O&M', 'Movimiento de suelos', 'Cerco perimetral', 'Recepción de materiales', 'Pañol y depósito', 'Vigilancia', 'Limpieza y orden'];
const cuActs = (c) => c.acts || c.frentes || [];
const cuCfg = () => { S.cuCfg = S.cuCfg || {}; S.cuCfg.zonas = S.cuCfg.zonas || []; S.cuCfg.acts = S.cuCfg.acts || []; S.cuCfg.mtar = S.cuCfg.mtar || []; return S.cuCfg; };
const MQ_TAREAS = ['Distribución', 'Zanjeo', 'Tendido', 'Tapado de zanja'];
// maquinaria de uso eventual: lo que una cuadrilla pide cuando la tarea lo necesita (no tiene maquinista fijo)
const MQ_TIPOS = ['Retroexcavadora', 'Excavadora', 'Minicargadora', 'Manipulador telescópico', 'Motoniveladora', 'Rodillo / motocompactador', 'Camión volcador', 'Hidrogrúa', 'Hincadora', 'Perforadora (predrilling)', 'Zanjadora'];
const CU_ACT_MAQ = { Civil: ['Retroexcavadora'], Zanjeo: ['Retroexcavadora'], 'Tendido BT': ['Manipulador telescópico'], 'Tendido MT': ['Manipulador telescópico'], 'Fundaciones STS': ['Retroexcavadora', 'Hidrogrúa'], 'Sala O&M': ['Retroexcavadora'], 'Movimiento de suelos': ['Motoniveladora', 'Rodillo / motocompactador'], 'Recepción de materiales': ['Manipulador telescópico'], PAT: ['Retroexcavadora'], 'Cerco perimetral': ['Minicargadora'] };
const CU_SOLO_MAQ = ['Zanjeo'];
const actMaq = (a) => { const K = cuCfg(); return (K.actMaq && K.actMaq[a]) || CU_ACT_MAQ[a] || []; };
const esSoloMaq = (a) => (cuCfg().soloMaq || CU_SOLO_MAQ).includes(a);
const cuSoloMaq = (c) => cuActs(c).length > 0 && cuActs(c).every(esSoloMaq);
const mqTipos = () => [...new Set(MQ_TIPOS.concat(cuCfg().mtipos || [], Object.values(cuCfg().actMaq || {}).flat(), cuL().flatMap((c) => (c.mqEv || []).map((x) => x.tipo))))].filter(Boolean);
const mqTareas = () => [...new Set(MQ_TAREAS.concat(cuCfg().mtar, cuL().flatMap((c) => (c.maqs || []).flatMap((x) => x.tareas || []))))]; // frentes y actividades agregados a mano
// frentes de obra (lugar): sectores y STS del plano, más los fijos y los que se hayan cargado
function perZonas() { const P = window.PLANO || {}, Z = (P.sect || []).map((s) => `Sector ${s.n}`).concat((P.sts || []).map((s) => s.id).sort((a, b) => a.localeCompare(b, 'es', { numeric: true })), ['Sala O&M', 'Línea MT / LMT', 'Perímetro', 'Obrador', 'Todo el parque']);
  return [...new Set(Z.concat(cuCfg().zonas, cuL().flatMap((c) => c.zonas || [])))]; }
const PER_FRENTES_EXTRA = [];
const perL = () => (S.personal = S.personal || []);
const cuL = () => (S.cuadrillas = S.cuadrillas || []);
const pmL = () => (S.perMov = S.perMov || []);
const peDe = (id) => perL().find((p) => p.id === id);
const cuDe = (id) => cuL().find((c) => c.id === id);
const perCatN = (k) => (PER_CAT.find((c) => c[0] === (k || '')) || PER_CAT[PER_CAT.length - 1])[1];
const perActivo = (p, f) => { f = f || today(); return (!p.ingreso || p.ingreso <= f) && (!p.baja || p.baja > f); };
const perObras = () => { const o = new Map(PER_OBRAS_DEF); perL().forEach((p) => { if (p.obra && !o.has(p.obra)) o.set(p.obra, p.obra); }); cuL().forEach((c) => { if (c.obra && !o.has(c.obra)) o.set(c.obra, c.obra); }); return [...o.entries()]; };
const perAqui = (x) => (x.obra || 'OBE-II') === 'OBE-II';
function perFrentes() { return [...new Set(PER_ACTS.concat(cuCfg().acts, cuL().flatMap(cuActs)))]; }
const perAutor = () => (typeof USR !== 'undefined' && USR ? USR.nombre : '');
function perMov(per, tipo, det, f) { pmL().push({ id: uid('pm'), _o: Date.now(), per, f: f || today(), tipo, det: det || '', por: perAutor() }); }

// listado inicial del Excel "Personal de OBE II" (30/11/2026): las columnas encabezadas por un oficial especializado son cuadrillas
const PER_SEED = { cuad: [['Cuadrilla Rampazzo', 'OBE-II', 'Rampazzo Mauricio', ['Molas Martín', 'Daniel Karaputnei', 'Jonathan Cardoso', 'Iván Fernández', 'Maximiliano Kerr', 'Agustín Piris', 'Walter Márquez', 'Emanuel Demeira', 'Emanuel Barbosa', 'Marcos Ribero', 'Víctor Duarte', 'Goitea Mauricio']],
  ['Cuadrilla Suárez', 'OBE-II', 'Suárez Carlos', ['Mario Wolhein', 'Jonathan Suárez', 'Matías Gómez', 'Carlos Pérez', 'Galarza Ricardo', 'Reyner Gamboa']],
  ['Cuadrilla Giménez', 'ADV', 'Giménez Marcelo', ['Resler Maximiliano', 'Mauro Delima', 'Joaquín Vera', 'Gabriel Wolhein', 'Michel Tavares', 'Emanuel Wole…', 'Sandro', 'Gustavo Gonzalves', 'Desagais Alejandro']]],
  sueltos: [['Rafael Pucheta', 'of', 'Maquinista'], ['Seschan David', 'of', 'Maquinista'], ['Juan Rojas', 'of', 'Maquinista'], ['Paulo Cuello', 'of', 'Maquinista'], ['Luis Ojeda', '', 'Pañolero'], ['Cristian Genske', '', 'Pañolero'], ['Rocha Alexis', 'cg', 'Capataz'], ['Mateo Lucas', 'cg', 'Capataz']] };
// grupo fijo «En obrador» (pañoleros y serenos): id fijo para que no se duplique entre PC
const CU_OBRADOR = 'cu-obrador';
function cuObrador(st, f) {
  st.cuadrillas = st.cuadrillas || []; st.perMov = st.perMov || [];
  let c = st.cuadrillas.find((x) => x.id === CU_OBRADOR), n = 0;
  if (!c) { c = { id: CU_OBRADOR, _o: 0, nombre: 'En obrador', obra: 'OBE-II', resp: '', zonas: ['Obrador'], acts: ['Pañol y depósito', 'Vigilancia'], maqs: [], activa: true, obs: 'Pañoleros y serenos' }; st.cuadrillas.push(c); }
  (st.personal || []).forEach((p) => { if (!p.cuad && (!p.baja || p.baja > f) && (p.obra || 'OBE-II') === 'OBE-II' && (/pañol|sereno/i.test(p.fun || '') || p.cat === 'se')) { p.cuad = c.id; n++; st.perMov.push({ id: 'pm-ob-' + p.id, _o: Date.now(), per: p.id, f, tipo: 'cuadrilla', det: 'sin cuadrilla → En obrador', por: '' }); } });
  return n;
}
function perCargarSeed() {
  if (perL().length) return;
  const nuevo = (nombre, cat, fun, obra, cuad) => { const p = { id: uid('pe'), _o: Date.now() + perL().length, nombre, cat, fun, obra, cuad: cuad || '', ingreso: '', baja: '', obs: '' }; perL().push(p); return p; };
  PER_SEED.cuad.forEach(([n, obra, resp, mies]) => { const c = { id: uid('cu'), _o: Date.now() + cuL().length, nombre: n, obra, zonas: [], acts: [], maqs: [], activa: true, obs: '' }; cuL().push(c);
    c.resp = nuevo(resp, 'oe', 'Operario', obra, c.id).id; mies.forEach((m) => nuevo(m, '', 'Operario', obra, c.id)); });
  PER_SEED.sueltos.forEach(([n, cat, fun]) => nuevo(n, cat, fun, 'OBE-II', ''));
  cuObrador(S, today());
  commit(`Personal: cargado el listado inicial (${perL().length} personas, ${cuL().length} cuadrillas)`);
}

// ---------- pantalla: personal ----------
const perFiltros = () => (ui.perF = ui.perF || { obra: 'OBE-II', est: 'act', cat: 'all', q: '' });
function vPersonal(el) {
  const ro = window.READONLY, F = perFiltros(), hoy = today();
  actions([['Exportar Excel', 'btn', perExcel], ...(ro ? [] : [['Importar listado de empleados (Excel)', 'btn', perImportarEmpleados], ['+ Ingreso', 'btn pri', () => perEditar(null)]])]);
  if (!perL().length) { el.innerHTML = `<div class="card empty"><b>Todavía no hay personal cargado</b><p class="muted">Cargá el listado del Excel «Personal de OBE II» (3 cuadrillas, maquinistas, pañoleros y capataces generales) y después completá categorías y fechas de ingreso. O usá <b>+ Ingreso</b> para cargar de a uno.</p>${ro ? '' : '<button class="btn pri" id="perSeed">Cargar el listado del Excel</button>'}</div>`; const b = $('#perSeed', el); if (b) b.onclick = perCargarSeed; return; }
  let L = perL().slice();
  if (F.obra !== 'all') L = L.filter((p) => (p.obra || 'OBE-II') === F.obra);
  if (F.est === 'act') L = L.filter((p) => perActivo(p, hoy)); else if (F.est === 'baja') L = L.filter((p) => !perActivo(p, hoy));
  if (F.cat !== 'all') L = L.filter((p) => (p.cat || '') === F.cat);
  if (F.q) { const q = F.q.toLowerCase(); L = L.filter((p) => `${p.nombre} ${p.fun} ${(cuDe(p.cuad) || {}).nombre || ''}`.toLowerCase().includes(q)); }
  L.sort((a, b) => PER_CAT.findIndex((c) => c[0] === (a.cat || '')) - PER_CAT.findIndex((c) => c[0] === (b.cat || '')) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
  const act = perL().filter((p) => perActivo(p, hoy)), aqui = act.filter(perAqui), fuera = act.filter((p) => !perAqui(p));
  const cnt = (k) => aqui.filter((p) => (p.cat || '') === k).length, verPert = L.some((p) => !perAqui(p));
  el.innerHTML = `<div class="kpis k5" style="margin-bottom:14px">${kpi('Personal en OBE-II', aqui.length, '', 0)}${kpi('Capataces generales', cnt('cg'), '', 0)}${kpi('Oficiales especializados', cnt('oe'), '', 0)}${kpi('Oficiales / ayudantes', cnt('of') + cnt('ay'), [cnt('se') ? `· ${cnt('se')} sereno${cnt('se') > 1 ? 's' : ''}` : '', cnt('') ? `· ${cnt('')} sin categoría` : ''].join(' '), 0)}${kpi('En otra locación', fuera.length, fuera.length ? perObras().filter(([k]) => k !== 'OBE-II' && fuera.some((p) => p.obra === k)).map(([k]) => k).join(', ') + (fuera.some((p) => p.pert) ? ' · ' + PER_PERT.map((x) => [x, fuera.filter((p) => p.pert === x).length]).filter((x) => x[1]).map(([x, n]) => `${n} ${x}`).join(', ') : '') : '', 0)}</div>
    <div class="tools"><div class="seg" id="pfO">${perObras().map(([k]) => `<button data-v="${esc(k)}">${esc(k)}</button>`).join('')}<button data-v="all">Todas</button></div>
      <div class="seg" id="pfE"><button data-v="act">Activos</button><button data-v="baja">De baja</button><button data-v="all">Todos</button></div>
      <select id="pfC"><option value="all">Todas las categorías</option>${PER_CAT.map(([k, n]) => `<option value="${k}" ${F.cat === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <input type="search" id="pfQ" placeholder="Buscar nombre, función, cuadrilla…" value="${esc(F.q)}" style="max-width:240px"><span class="muted">${L.length} persona${L.length === 1 ? '' : 's'}</span></div>
    ${F.obra !== 'OBE-II' && F.obra !== 'all' ? `<div class="alert info" style="margin:8px 0"><div><b>${esc((perObras().find((o) => o[0] === F.obra) || [F.obra, F.obra])[1])}.</b> Personal de OBE-II asignado a otra locación: no cuenta en el personal de esta obra. Para traerlo, cambiá su locación en la lista. En «Pertenece a» indicás si es de Oberá o de San Vicente.</div></div>` : ''}
    <div class="card"><div class="tblwrap"><table class="tbl pertbl"><thead><tr><th>Nombre</th><th>Categoría</th><th>Función</th><th>Cuadrilla</th><th>Locación</th>${verPert ? '<th>Pertenece a</th>' : ''}<th>Ingreso</th><th>Estado</th>${ro ? '' : '<th></th>'}</tr></thead><tbody>
    ${L.map((p) => { const c = cuDe(p.cuad), esR = c && c.resp === p.id, ac = perActivo(p, hoy), ed = !ro && ac, d = `data-pid="${p.id}"`;
      const selCat = ed ? `<select class="pin pc-${p.cat || 'x'}" ${d} data-f="cat">${PER_CAT.map(([k, n]) => `<option value="${k}" ${(p.cat || '') === k ? 'selected' : ''}>${k ? n : 'asignar…'}</option>`).join('')}</select>` : p.cat ? `<span class="pcat pc-${p.cat}">${perCatN(p.cat)}</span>` : '<span class="muted">—</span>';
      const selFun = ed ? `<input class="pin" ${d} data-f="fun" list="perFunL" value="${esc(p.fun || '')}">` : esc(p.fun || '');
      const selCu = ed ? `<select class="pin" ${d} data-f="cuad"><option value="">—</option>${cuL().filter((x) => x.activa !== false || x.id === p.cuad).map((x) => `<option value="${x.id}" ${p.cuad === x.id ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select>${esR ? ' <small class="muted">★ resp.</small>' : ''}` : c ? `${esc(c.nombre)}${esR ? ' <small class="muted">(responsable)</small>' : ''}` : '<span class="muted">—</span>';
      const selOb = ed ? `<select class="pin${perAqui(p) ? '' : ' pin-w'}" ${d} data-f="obra">${perObras().map(([k]) => `<option value="${esc(k)}" ${(p.obra || 'OBE-II') === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select>` : perAqui(p) ? 'OBE-II' : `<span class="pill p-warn">${esc(p.obra)}</span>`;
      const selPe = !verPert ? '' : `<td>${perAqui(p) ? '<span class="muted">—</span>' : ed ? `<select class="pin" ${d} data-f="pert"><option value="">—</option>${PER_PERT.map((x) => `<option ${p.pert === x ? 'selected' : ''}>${x}</option>`).join('')}</select>` : esc(p.pert || '—')}</td>`;
      const selIn = ed ? `<input type="date" class="pin" ${d} data-f="ingreso" value="${esc(p.ingreso || '')}">` : p.ingreso ? fechaCorta(p.ingreso) : '<span class="muted">—</span>';
      return `<tr${ac ? '' : ' style="opacity:.55"'}><td><b>${esc(p.nombre)}</b>${typeof rosEtiqueta === 'function' ? ' ' + rosEtiqueta(p.id, hoy) : ''}</td>
        <td>${selCat}</td><td>${selFun}</td><td style="white-space:nowrap">${selCu}</td><td>${selOb}</td>${selPe}<td>${selIn}</td>
        <td>${ac ? '<span class="pill p-done">activo</span>' : p.baja ? `<span class="pill p-bad">baja ${fechaCorta(sumDias(p.baja, -1))}</span>` : '<span class="pill">ingresa ' + fechaCorta(p.ingreso) + '</span>'}</td>
        ${ro ? '' : `<td style="white-space:nowrap"><button class="btn sm ghost" data-pe="${p.id}" title="Editar nombre y observaciones">✎</button>${ac ? ` <button class="btn sm ghost" data-pb="${p.id}" title="Registrar baja">Baja</button>` : p.baja ? ` <button class="btn sm ghost" data-pr="${p.id}" title="Reingreso">Reingreso</button>` : ''}</td>`}</tr>`; }).join('') || `<tr><td colspan="8" class="muted">Sin personas con ese filtro.</td></tr>`}</tbody></table></div></div>
    <datalist id="perFunL">${PER_FUN.map((f) => `<option value="${f}">`).join('')}</datalist>
    <p class="hint">Categoría, función, cuadrilla, locación${verPert ? ', a quién pertenece' : ''} e ingreso se cambian directo en la lista; con ✎ editás el nombre y las observaciones. Categorías: capataz general, oficial especializado, oficial y ayudante. La función (maquinista, pañolero, sereno…) va aparte. La locación separa al personal de OBE-II que está en otra obra, como Aristóbulo del Valle (ADV).</p>`;
  segBind('#pfO', F.obra, (v) => { F.obra = v; render(false); });
  segBind('#pfE', F.est, (v) => { F.est = v; render(false); });
  $('#pfC', el).onchange = (e) => { F.cat = e.target.value; render(false); };
  const q = $('#pfQ', el); q.oninput = () => { F.q = q.value; clearTimeout(q._t); q._t = setTimeout(() => { render(false); const n = $('#pfQ'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 300); };
  $$('[data-pe]', el).forEach((b) => { b.onclick = () => perEditar(b.dataset.pe); });
  $$('.pin', el).forEach((x) => { x.onchange = () => perSetCampo(x.dataset.pid, x.dataset.f, x.value.trim()); });
  $$('[data-pb]', el).forEach((b) => { b.onclick = () => perBaja(b.dataset.pb); });
  $$('[data-pr]', el).forEach((b) => { b.onclick = () => perReingreso(b.dataset.pr); });
}
async function perEditar(id) {
  if (window.READONLY) return;
  const nuevo = !id, p = nuevo ? { id: uid('pe'), nombre: '', cat: '', fun: 'Operario', obra: (ui.perF || {}).obra && ui.perF.obra !== 'all' ? ui.perF.obra : 'OBE-II', cuad: '', ingreso: today(), baja: '', obs: '' } : peDe(id);
  const res = await modal({ title: nuevo ? 'Ingreso de personal' : `Editar ${p.nombre}`,
    body: `<div class="form"><label class="full">Apellido y nombre<input type="text" name="nombre" value="${esc(p.nombre)}"></label>
      <label>Categoría<select name="cat">${PER_CAT.map(([k, n]) => `<option value="${k}" ${(p.cat || '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Función<input type="text" name="fun" list="perFun" value="${esc(p.fun || '')}"><datalist id="perFun">${PER_FUN.map((f) => `<option value="${f}">`).join('')}</datalist></label>
      <label>Cuadrilla<select name="cuad"><option value="">Sin cuadrilla</option>${cuL().filter((c) => c.activa !== false || c.id === p.cuad).map((c) => `<option value="${c.id}" ${p.cuad === c.id ? 'selected' : ''}>${esc(c.nombre)} · ${esc(c.obra || 'OBE-II')}</option>`).join('')}</select></label>
      <label>Locación<input type="text" name="obra" list="perObr" value="${esc(p.obra || 'OBE-II')}"><datalist id="perObr">${perObras().map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join('')}</datalist></label>
      <label>Pertenece a (si está en otra locación)<select name="pert"><option value="">—</option>${PER_PERT.map((x) => `<option ${p.pert === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
      <label>Fecha de ingreso<input type="date" name="ingreso" value="${esc(p.ingreso || '')}"></label>
      <label class="full">Observaciones<input type="text" name="obs" value="${esc(p.obs || '')}"></label></div>
      <p class="hint">OBE-II es esta obra; para el personal asignado a otra obra (por ejemplo ADV, Aristóbulo del Valle) cambiá la locación: deja de contar en el personal de OBE-II pero queda en el listado.</p>`,
    buttons: [...(nuevo ? [] : [['Eliminar', 'btn danger', () => 'del']]), ['Cancelar', 'btn', () => null], [nuevo ? 'Registrar ingreso' : 'Guardar', 'btn pri', (box) => {
      const g = (n) => $(`[name=${n}]`, box).value.trim();
      if (!g('nombre')) { toast('Falta el nombre', { err: true }); return false; }
      return { nombre: g('nombre'), cat: g('cat'), fun: g('fun'), cuad: g('cuad'), obra: g('obra') || 'OBE-II', pert: g('pert'), ingreso: g('ingreso'), obs: g('obs') }; }]] });
  if (!res) return;
  if (res === 'del') {
    if (!(await confirmar('Eliminar persona', `¿Eliminar a ${esc(p.nombre)} del listado? Para quien deja la obra usá <b>Baja</b>: queda el historial.`, 'Eliminar', 'btn danger'))) return;
    S.personal = perL().filter((x) => x !== p); cuL().forEach((c) => { if (c.resp === p.id) c.resp = ''; }); S.perMov = pmL().filter((m) => m.per !== p.id); commit(`Personal: eliminado ${p.nombre}`); return;
  }
  if (nuevo) { Object.assign(p, res); p._o = Date.now(); perL().push(p); perMov(p.id, 'ingreso', `${perCatN(p.cat)}${p.cuad ? ' · ' + cuDe(p.cuad).nombre : ''}${perAqui(p) ? '' : ' · ' + p.obra}`, p.ingreso || today()); commit(`Personal: ingreso de ${p.nombre}`); return; }
  const cm = [];
  if ((res.cat || '') !== (p.cat || '')) { perMov(p.id, 'categoria', `${perCatN(p.cat)} → ${perCatN(res.cat)}`); cm.push('categoría'); }
  if ((res.cuad || '') !== (p.cuad || '')) { perMov(p.id, 'cuadrilla', `${(cuDe(p.cuad) || {}).nombre || 'sin cuadrilla'} → ${(cuDe(res.cuad) || {}).nombre || 'sin cuadrilla'}`); cm.push('cuadrilla'); if (cuDe(p.cuad) && cuDe(p.cuad).resp === p.id) cuDe(p.cuad).resp = ''; }
  if ((res.obra || 'OBE-II') !== (p.obra || 'OBE-II')) { perMov(p.id, 'obra', `${p.obra || 'OBE-II'} → ${res.obra}`); cm.push('locación'); }
  Object.assign(p, res); delete p.dni; delete p.tel; commit(`Personal: ${p.nombre} actualizado${cm.length ? ' (' + cm.join(', ') + ')' : ''}`);
}
// cambio de un campo desde la lista (registra el movimiento igual que el editor)
function perSetCampo(id, f, v) {
  const p = peDe(id); if (!p) return; const ant = p[f] || '';
  if (f === 'obra') v = v || 'OBE-II';
  if ((ant || (f === 'obra' ? 'OBE-II' : '')) === v) return;
  if (f === 'cat') perMov(p.id, 'categoria', `${perCatN(ant)} → ${perCatN(v)}`);
  if (f === 'cuad') { perMov(p.id, 'cuadrilla', `${(cuDe(ant) || {}).nombre || 'sin cuadrilla'} → ${(cuDe(v) || {}).nombre || 'sin cuadrilla'}`); const c0 = cuDe(ant); if (c0 && c0.resp === p.id) c0.resp = ''; }
  if (f === 'obra') perMov(p.id, 'obra', `${ant || 'OBE-II'} → ${v}`);
  p[f] = v; if (f === 'pert' && !v) delete p.pert;
  const N = { cat: 'categoría', fun: 'función', cuad: 'cuadrilla', obra: 'locación', pert: 'pertenece a', ingreso: 'ingreso' };
  commit(`Personal: ${p.nombre} · ${N[f]} ${f === 'cat' ? perCatN(v) : f === 'cuad' ? (cuDe(v) || {}).nombre || 'sin cuadrilla' : f === 'ingreso' ? (v ? fechaCorta(v) : '—') : v || '—'}`);
}
async function perBaja(id) {
  const p = peDe(id); if (!p) return;
  const r = await modal({ title: `Baja de ${p.nombre}`, body: `<div class="form"><label>Fecha de baja<input type="date" id="pbF" value="${today()}"></label><label>Motivo<input type="text" id="pbM" list="pbML" placeholder="renuncia, fin de contrato, traslado…"><datalist id="pbML">${['Renuncia', 'Fin de contrato', 'Despido', 'Traslado a otra obra', 'Licencia prolongada'].map((x) => `<option value="${x}">`).join('')}</datalist></label></div>
    <p class="hint">Desde el día siguiente a la baja deja de contar como personal activo. Queda en el listado (filtro «De baja») con su historial.</p>`,
    buttons: [['Cancelar', 'btn', () => null], ['Registrar baja', 'btn danger', (b) => ({ f: $('#pbF', b).value || today(), m: $('#pbM', b).value.trim() })]] });
  if (!r) return;
  p.baja = sumDias(r.f, 1); p.motivo = r.m; const c = cuDe(p.cuad); if (c && c.resp === p.id) c.resp = '';
  perMov(p.id, 'baja', `${r.m || 'sin motivo'}${c ? ' · dejó ' + c.nombre : ''}`, r.f); p.cuad = '';
  commit(`Personal: baja de ${p.nombre} el ${fechaCorta(r.f)}${r.m ? ' (' + r.m + ')' : ''}`);
}
async function perReingreso(id) {
  const p = peDe(id); if (!p) return;
  const r = await modal({ title: `Reingreso de ${p.nombre}`, body: `<div class="form"><label>Fecha de reingreso<input type="date" id="prF" value="${today()}"></label><label>Cuadrilla<select id="prC"><option value="">Sin cuadrilla</option>${cuL().filter((c) => c.activa !== false).map((c) => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('')}</select></label></div>`,
    buttons: [['Cancelar', 'btn', () => null], ['Registrar reingreso', 'btn pri', (b) => ({ f: $('#prF', b).value || today(), c: $('#prC', b).value })]] });
  if (!r) return;
  p.ingreso = r.f; p.baja = ''; p.motivo = ''; p.cuad = r.c; perMov(p.id, 'reingreso', r.c ? cuDe(r.c).nombre : '', r.f); commit(`Personal: reingreso de ${p.nombre} el ${fechaCorta(r.f)}`);
}

// ---------- pantalla: cuadrillas ----------
function vCuadrillas(el) {
  const ro = window.READONLY, hoy = today(), F = (ui.cuF = ui.cuF || { obra: 'OBE-II' });
  actions([['Exportar Excel', 'btn', perExcel], ...(ro ? [] : [['Maquinaria por actividad', 'btn', cuMaqAct], ['+ Cuadrilla', 'btn pri', () => cuEditar(null)]])]);
  const miem = (c) => perL().filter((p) => p.cuad === c.id && perActivo(p, hoy));
  const L = cuL().filter((c) => F.obra === 'all' || (c.obra || 'OBE-II') === F.obra).sort((a, b) => (b.activa !== false) - (a.activa !== false) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
  const enMq = new Set(cuL().filter((c) => c.activa !== false).flatMap((c) => (c.maqs || []).map((x) => x.per))), sinC = perL().filter((p) => !p.cuad && !enMq.has(p.id) && perActivo(p, hoy) && (F.obra === 'all' || (p.obra || 'OBE-II') === F.obra));
  const fr = new Map(), zn = new Map(); cuL().filter((c) => c.activa !== false && perAqui(c)).forEach((c) => { cuActs(c).forEach((f) => fr.set(f, (fr.get(f) || 0) + miem(c).length)); (c.zonas || []).forEach((f) => zn.set(f, (zn.get(f) || 0) + miem(c).length)); });
  el.innerHTML = `<div class="tools"><div class="seg" id="cfO">${perObras().map(([k]) => `<button data-v="${esc(k)}">${esc(k)}</button>`).join('')}<button data-v="all">Todas</button></div><span class="muted">${L.length} cuadrilla${L.length === 1 ? '' : 's'}</span></div>
    ${fr.size && F.obra !== 'ADV' ? `<div class="card" style="margin:10px 0"><h3>Personal por actividad (OBE-II)</h3><div class="cufr">${[...fr.entries()].sort((a, b) => b[1] - a[1]).map(([f, n]) => `<span class="chip">${esc(f)} <b>${n}</b></span>`).join('')}</div>${zn.size ? `<h3 style="margin-top:10px">Personal por frente de obra</h3><div class="cufr">${[...zn.entries()].sort((a, b) => b[1] - a[1]).map(([f, n]) => `<span class="chip cuzn">${esc(f)} <b>${n}</b></span>`).join('')}</div>` : ''}<p class="hint" style="margin:6px 0 0">Si una cuadrilla tiene varias actividades o frentes, su gente cuenta en cada uno.</p>${(() => { const M2 = new Map(); cuL().filter((c) => c.activa !== false && perAqui(c)).forEach((c) => (c.mqEv || []).forEach((x) => { const q = M2.get(x.tipo) || M2.set(x.tipo, []).get(x.tipo); q.push(c.nombre + (x.act ? ' (' + x.act + ')' : '')); }));
      return M2.size ? `<h3 style="margin-top:10px">Maquinaria de uso eventual que piden las cuadrillas</h3><div class="cufr">${[...M2.entries()].sort((a, b) => b[1].length - a[1].length).map(([t, l]) => `<span class="chip cumev" title="${esc(l.join(' · '))}">🚜 ${esc(t)} <b>${l.length}</b></span>`).join('')}</div><p class="hint" style="margin:4px 0 0">Cantidad de cuadrillas que la usan cuando la tarea lo requiere (pasá el mouse para ver cuáles).</p>` : ''; })()}</div>` : ''}
    ${L.length ? `<div class="cugrid">${L.map((c) => { const M = miem(c), R0 = peDe(c.resp), cnt = (k) => M.filter((p) => (p.cat || '') === k).length;
      return `<div class="card cucard${c.activa === false ? ' cubaja' : ''}"><div class="phh"><div><h3 style="margin:0">${esc(c.nombre)}</h3><span class="muted">${esc(c.obra || 'OBE-II')}${c.activa === false ? ' · disuelta' : ''} · ${M.length} persona${M.length === 1 ? '' : 's'}${(c.maqs || []).length ? ` + ${c.maqs.length} maquinista${c.maqs.length > 1 ? 's' : ''}` : ''}</span></div>${ro ? '' : `<button class="btn sm ghost" data-ce="${c.id}" title="Editar cuadrilla">✎</button>`}</div>
        <div class="curesp">Responsable: <b>${R0 ? esc(R0.nombre) : '<span class="muted">sin asignar</span>'}</b>${R0 && R0.cat ? ` <span class="pcat pc-${R0.cat}">${perCatN(R0.cat)}</span>` : ''}</div>
        <div class="cuinfo"><span class="muted">Frente de obra</span><div class="cufr">${(c.zonas || []).length ? c.zonas.map((f) => `<span class="chip cuzn">${esc(f)}</span>`).join('') : '<span class="muted">sin asignar</span>'}</div></div>
        <div class="cuinfo"><span class="muted">Actividades</span><div class="cufr">${cuActs(c).length ? cuActs(c).map((f) => `<span class="chip">${esc(f)}</span>`).join('') : '<span class="muted">sin asignar</span>'}</div></div>
        ${(c.maqs || []).length ? `<div class="cuinfo"><span class="muted">Maquinistas y equipos</span><div>${c.maqs.map((x) => { const p = peDe(x.per), m = typeof maqDe === 'function' ? maqDe(x.maq) : null; return `<div class="cumq">🚜 <b>${p ? esc(p.nombre) : '<span class="muted">sin maquinista</span>'}</b>${m ? ` · ${esc(m.interno)} <span class="muted">${esc(m.descripcion || '')}</span>` : ' <span class="muted">· sin equipo</span>'}${(x.tareas || []).length ? `<div class="cufr" style="margin:2px 0 0 20px">${x.tareas.map((t) => `<span class="chip cumt">${esc(t)}</span>`).join('')}</div>` : ''}</div>`; }).join('')}</div></div>` : ''}
        ${(c.mqEv || []).length ? `<div class="cuinfo"><span class="muted">Maquinaria de uso eventual</span><div class="cufr">${c.mqEv.map((x) => `<span class="chip cumev">🚜 ${esc(x.tipo)}${x.act ? ` <small>· ${esc(x.act)}</small>` : ''}</span>`).join('')}</div></div>` : ''}
        <div class="cucnt">${cuSoloMaq(c) ? '<span class="chip cusolo">Solo maquinaria</span> ' : ''}${PER_CAT.filter(([k]) => cnt(k)).map(([k, n]) => `<span><b>${cnt(k)}</b> ${n.toLowerCase()}${cnt(k) > 1 && k ? (n.endsWith('l') ? 'es' : 's') : ''}</span>`).join(' · ') || (cuSoloMaq(c) ? '' : '<span class="muted">sin integrantes</span>')}</div>
        <ul class="culist">${M.sort((a, b) => (b.id === c.resp) - (a.id === c.resp) || String(a.nombre).localeCompare(String(b.nombre), 'es')).map((p) => `<li><span>${esc(p.nombre)}${p.id === c.resp ? ' ★' : ''}</span><span class="muted">${p.cat ? perCatN(p.cat) : 'sin categoría'}${p.fun && p.fun !== 'Operario' ? ' · ' + esc(p.fun) : ''}</span></li>`).join('')}</ul>
        ${ro ? '' : `<div style="display:flex;gap:6px;margin-top:8px"><button class="btn sm" data-ci="${c.id}">Integrantes…</button></div>`}</div>`; }).join('')}</div>` : '<div class="card empty"><b>Sin cuadrillas</b><p class="muted">Creá una con <b>+ Cuadrilla</b> y asignale frente de obra, actividades, integrantes y maquinistas con su equipo.</p></div>'}
    ${sinC.length ? `<div class="card" style="margin-top:12px"><h3>Sin cuadrilla <span class="muted" style="font-weight:400">· ${sinC.length}</span></h3><div class="cufr">${sinC.map((p) => `<span class="chip">${esc(p.nombre)}${p.fun && p.fun !== 'Operario' ? ` <small class="muted">${esc(p.fun)}</small>` : ''}</span>`).join('')}</div></div>` : ''}`;
  segBind('#cfO', F.obra, (v) => { F.obra = v; render(false); });
  $$('[data-ce]', el).forEach((b) => { b.onclick = () => cuEditar(b.dataset.ce); });
  $$('[data-ci]', el).forEach((b) => { b.onclick = () => cuIntegrantes(b.dataset.ci); });
}
async function cuEditar(id) {
  const nuevo = !id, c = nuevo ? { id: uid('cu'), nombre: '', resp: '', zonas: [], acts: [], maqs: [], obra: (ui.cuF || {}).obra && ui.cuF.obra !== 'all' ? ui.cuF.obra : 'OBE-II', activa: true, obs: '' } : cuDe(id), FR = perFrentes(), ZN = perZonas(), hoy = today(), ACT = cuActs(c);
  const maqs = (typeof maqL === 'function' ? maqL() : []).filter((m) => m.activa !== false).sort((a, b) => String(a.interno).localeCompare(String(b.interno), 'es', { numeric: true }));
  // solo el personal con función Maquinista (más el que ya estuviera cargado en esta cuadrilla)
  const yaMq = new Set((c.maqs || []).map((x) => x.per)), maqPer = perL().filter((p) => (perActivo(p, hoy) && /maquin/i.test(p.fun || '')) || yaMq.has(p.id)).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
  const filaMq = (x) => `<div class="cumqb"><div class="cumqr"><select class="cmP"><option value="">Maquinista…</option>${maqPer.map((p) => `<option value="${p.id}" ${x && x.per === p.id ? 'selected' : ''}>${esc(p.nombre)}${(cuL().find((q) => q.id !== c.id && (q.maqs || []).some((x) => x.per === p.id)) || {}).nombre ? ' · también en ' + esc(cuL().find((q) => q.id !== c.id && (q.maqs || []).some((x) => x.per === p.id)).nombre) : ''}</option>`).join('')}</select>
    <select class="cmM"><option value="">Equipo…</option>${maqs.map((m) => `<option value="${m.id}" ${x && x.maq === m.id ? 'selected' : ''}>${esc(m.interno)} · ${esc(m.descripcion || '')}</option>`).join('')}</select><button type="button" class="btn sm ghost cmX" title="Quitar">×</button></div>
    <div class="cumqt">${mqTareas().map((t) => `<button type="button" class="mtg${x && (x.tareas || []).includes(t) ? ' on' : ''}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}<input type="text" class="mtgI" placeholder="+ tarea (Enter)"></div></div>`;
  const filaEv = (x) => `<div class="cuevr"><input type="text" class="ceT" list="cuEvT" value="${esc((x && x.tipo) || '')}" placeholder="Tipo de equipo"><select class="ceA"><option value="">Para cualquier tarea</option>${[...new Set(FR.concat(x && x.act ? [x.act] : []))].map((f) => `<option ${x && x.act === f ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select><button type="button" class="btn sm ghost ceX" title="Quitar">×</button></div>`;
  const cand = perL().filter((p) => perActivo(p, hoy)).sort((a, b) => PER_CAT.findIndex((x) => x[0] === (a.cat || '')) - PER_CAT.findIndex((x) => x[0] === (b.cat || '')) || String(a.nombre).localeCompare(String(b.nombre), 'es'));
  const pmC = modal({ title: nuevo ? 'Nueva cuadrilla' : `Editar ${c.nombre}`, wide: true,
    body: `<div class="form"><label>Nombre<input type="text" name="nombre" value="${esc(c.nombre)}" placeholder="ej. Cuadrilla Rampazzo"></label>
      <label>Locación<input type="text" name="obra" list="cuObr" value="${esc(c.obra || 'OBE-II')}"><datalist id="cuObr">${perObras().map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join('')}</datalist></label>
      <label class="full">Responsable<select name="resp"><option value="">Sin asignar</option>${cand.map((p) => `<option value="${p.id}" ${c.resp === p.id ? 'selected' : ''}>${esc(p.nombre)} · ${perCatN(p.cat)}${p.cuad && p.cuad !== c.id ? ' (en ' + esc((cuDe(p.cuad) || {}).nombre || '') + ')' : ''}</option>`).join('')}</select></label>
      <div class="full"><b style="font-size:12.5px">Frente de obra (dónde trabaja)</b><div class="cufrsel cuzsel">${ZN.map((f) => `<label class="ccchk"><input type="checkbox" value="${esc(f)}" ${(c.zonas || []).includes(f) ? 'checked' : ''}>${esc(f)}</label>`).join('')}</div>
        <div class="cuadd"><input type="text" class="cuaddI" data-t="cuzsel" placeholder="Agregar frente (Enter)"><button type="button" class="btn sm cuaddB">+ Agregar</button></div></div>
      <div class="full"><b style="font-size:12.5px">Actividades que realiza</b><div class="cufrsel cuasel">${FR.map((f) => `<label class="ccchk"><input type="checkbox" value="${esc(f)}" ${ACT.includes(f) ? 'checked' : ''}>${esc(f)}${esSoloMaq(f) ? ' <small class="muted">🚜 solo maquinaria</small>' : ''}</label>`).join('')}</div>
        <div class="cuadd"><input type="text" class="cuaddI" data-t="cuasel" placeholder="Agregar actividad (Enter)"><button type="button" class="btn sm cuaddB">+ Agregar</button></div></div>
      <div class="full"><b style="font-size:12.5px">Maquinistas y equipos asociados</b><div id="cuMq">${(c.maqs || []).map(filaMq).join('')}</div><button type="button" class="btn sm" id="cuMqA" style="margin-top:6px">+ Maquinista y equipo</button>
        ${maqs.length ? '' : '<p class="hint" style="margin:4px 0 0">No hay equipos en obra cargados en Maquinaria › Equipos.</p>'}${maqPer.length ? '' : '<p class="hint" style="margin:4px 0 0">No hay personal con función Maquinista: asignala en Personal.</p>'}</div>
      <div class="full"><b style="font-size:12.5px">Maquinaria de uso eventual</b> <span class="muted" style="font-size:12px">· la que la cuadrilla pide cuando la tarea lo necesita (ej. retroexcavadora para civil)</span><div id="cuEv">${(c.mqEv || []).map(filaEv).join('')}</div>
        <div style="display:flex;gap:6px;margin-top:6px"><button type="button" class="btn sm" id="cuEvA">+ Equipo eventual</button><button type="button" class="btn sm ghost" id="cuEvS" title="Agrega la maquinaria habitual de las actividades tildadas">Sugerir según actividades</button></div><datalist id="cuEvT">${mqTipos().map((t) => `<option value="${esc(t)}">`).join('')}</datalist></div>
      <label class="chk"><input type="checkbox" name="activa" ${c.activa !== false ? 'checked' : ''}> Cuadrilla activa</label><label class="full">Observaciones<input type="text" name="obs" value="${esc(c.obs || '')}"></label></div>`,
    buttons: [...(nuevo ? [] : [['Eliminar', 'btn danger', () => 'del']]), ['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (box) => {
      const g = (n) => $(`[name=${n}]`, box).value.trim(); if (!g('nombre')) { toast('Falta el nombre', { err: true }); return false; }
      $$('.cuaddI', box).forEach((i) => { if (i.value.trim()) i.nextElementSibling.click(); }); // lo escrito y no agregado también cuenta
      const lista = (sel) => [...new Set($$(sel + ' input:checked', box).map((x) => x.value))];
      const mq = $$('#cuMq .cumqb', box).map((r) => ({ per: $('.cmP', r).value, maq: $('.cmM', r).value, tareas: $$('.mtg.on', r).map((t) => t.dataset.t) })).filter((x) => x.per || x.maq);
      const ev = $$('#cuEv .cuevr', box).map((r) => ({ tipo: $('.ceT', r).value.trim(), act: $('.ceA', r).value })).filter((x) => x.tipo);
      return { nombre: g('nombre'), obra: g('obra') || 'OBE-II', resp: g('resp'), zonas: lista('.cuzsel'), acts: lista('.cuasel'), maqs: mq, mqEv: ev, activa: $('[name=activa]', box).checked, obs: g('obs') }; }]] });
  { const b = $('#modal .mbox'), W = $('#cuMq', b), bx = () => { $$('.cmX', W).forEach((x) => { x.onclick = () => x.closest('.cumqb').remove(); });
      $$('.mtg', W).forEach((t) => { t.onclick = () => t.classList.toggle('on'); });
      $$('.mtgI', W).forEach((i) => { i.onkeydown = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); i.value.split(',').map((v) => v.trim()).filter(Boolean).forEach((v) => {
        const ya = $$('.mtg', i.parentNode).find((t) => t.dataset.t.toLowerCase() === v.toLowerCase()); if (ya) ya.classList.add('on'); else { i.insertAdjacentHTML('beforebegin', `<button type="button" class="mtg on" data-t="${esc(v)}">${esc(v)}</button>`); i.previousElementSibling.onclick = function () { this.classList.toggle('on'); }; } }); i.value = ''; }; }); };
    $('#cuMqA', b).onclick = () => { W.insertAdjacentHTML('beforeend', filaMq(null)); bx(); }; bx();
    const E = $('#cuEv', b), bxE = () => $$('.ceX', E).forEach((x) => { x.onclick = () => x.closest('.cuevr').remove(); });
    $('#cuEvA', b).onclick = () => { E.insertAdjacentHTML('beforeend', filaEv(null)); bxE(); $$('.ceT', E).pop().focus(); };
    $('#cuEvS', b).onclick = () => { const ya = new Set($$('.cuevr', E).map((r) => $('.ceT', r).value.trim().toLowerCase() + '|' + $('.ceA', r).value)); let n = 0;
      $$('.cuasel input:checked', b).forEach((i) => actMaq(i.value).forEach((t) => { if (ya.has(t.toLowerCase() + '|' + i.value)) return; E.insertAdjacentHTML('beforeend', filaEv({ tipo: t, act: i.value })); n++; }));
      bxE(); if (!n) toast('No hay maquinaria habitual para las actividades tildadas (se define en «Maquinaria por actividad»)'); };
    bxE();
    // alta rápida: queda como casilla tildada en la lista
    $$('.cuadd', b).forEach((d) => { const i = $('.cuaddI', d), cont = $('.' + i.dataset.t, b), add = () => {
      i.value.split(',').map((x) => x.trim()).filter(Boolean).forEach((v) => { const ya = $$('input', cont).find((x) => x.value.toLowerCase() === v.toLowerCase());
        if (ya) ya.checked = true; else { cont.insertAdjacentHTML('beforeend', `<label class="ccchk cunew"><input type="checkbox" value="${esc(v)}" checked>${esc(v)}</label>`); } });
      i.value = ''; i.focus(); };
      $('.cuaddB', d).onclick = add; i.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }; }); }
  const res = await pmC;
  if (!res) return;
  if (res === 'del') { if (!(await confirmar('Eliminar cuadrilla', `¿Eliminar ${esc(c.nombre)}? Sus integrantes quedan sin cuadrilla.`, 'Eliminar', 'btn danger'))) return;
    perL().forEach((p) => { if (p.cuad === c.id) { p.cuad = ''; perMov(p.id, 'cuadrilla', `${c.nombre} → sin cuadrilla (cuadrilla eliminada)`); } }); S.cuadrillas = cuL().filter((x) => x !== c); commit(`Cuadrillas: eliminada ${c.nombre}`); return; }
  { const K = cuCfg(), tB = mqTipos(); K.mtipos = (K.mtipos || []).concat([...new Set(res.mqEv.map((x) => x.tipo))].filter((t) => !tB.includes(t))); }
  { const K = cuCfg(), mB = mqTareas(); K.mtar.push(...[...new Set(res.maqs.flatMap((x) => x.tareas || []))].filter((t) => !mB.includes(t))); }
  { const K = cuCfg(), zB = perZonas(), aB = perFrentes(); K.zonas.push(...res.zonas.filter((x) => !zB.includes(x))); K.acts.push(...res.acts.filter((x) => !aB.includes(x))); }
  Object.assign(c, res); delete c.frentes;
  if (c.resp) { const p = peDe(c.resp); if (p && p.cuad !== c.id) { perMov(p.id, 'cuadrilla', `${(cuDe(p.cuad) || {}).nombre || 'sin cuadrilla'} → ${c.nombre} (responsable)`); p.cuad = c.id; } }
  if (nuevo) { c._o = Date.now(); cuL().push(c); }
  commit(`Cuadrillas: ${nuevo ? 'creada' : 'actualizada'} ${c.nombre}${c.zonas.length ? ' · ' + c.zonas.join(', ') : ''}${c.acts.length ? ' · ' + c.acts.join(', ') : ''}${c.maqs.length ? ` · ${c.maqs.length} maquinista${c.maqs.length > 1 ? 's' : ''}` : ''}${(c.mqEv || []).length ? ` · eventual: ${c.mqEv.map((x) => x.tipo).join(', ')}` : ''}`);
}
// maquinaria habitual de cada actividad (sugerencia al armar cuadrillas) y actividades que solo llevan maquinaria
async function cuMaqAct() {
  const K = cuCfg(), FR = perFrentes(), TP = mqTipos(), solo = new Set(K.soloMaq || CU_SOLO_MAQ);
  const r = await modal({ title: 'Maquinaria por actividad', sub: 'Lo que cada actividad suele pedir de forma eventual; se sugiere al armar la cuadrilla', wide: true,
    body: `<table class="tbl cumat"><thead><tr><th>Actividad</th><th>Maquinaria de uso eventual</th><th>Solo maquinaria</th></tr></thead><tbody>${FR.map((a) => `<tr data-a="${esc(a)}"><td><b>${esc(a)}</b></td><td><div class="cumqt">${TP.map((t) => `<button type="button" class="mtg${actMaq(a).includes(t) ? ' on' : ''}" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div></td><td style="text-align:center"><input type="checkbox" class="cuSolo" ${solo.has(a) ? 'checked' : ''}></td></tr>`).join('')}</tbody></table>
      <div class="cuadd" style="margin-top:8px"><input type="text" id="cuTN" placeholder="Agregar tipo de equipo (Enter)"><button type="button" class="btn sm" id="cuTB">+ Agregar</button></div>
      <p class="hint">«Solo maquinaria»: la actividad la hacen maquinistas con su equipo, sin peones (por ejemplo el zanjeo). La cuadrilla no figura como «sin integrantes».</p>`,
    buttons: [['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (b) => { const am = {}, sm = [];
      $$('tr[data-a]', b).forEach((tr) => { am[tr.dataset.a] = $$('.mtg.on', tr).map((x) => x.dataset.t); if ($('.cuSolo', tr).checked) sm.push(tr.dataset.a); });
      return { am, sm, tn: [...new Set($$('.mtg', b).map((x) => x.dataset.t))] }; }]] });
  if (!r) return;
  K.actMaq = r.am; K.soloMaq = r.sm; K.mtipos = r.tn.filter((t) => !MQ_TIPOS.includes(t)); commit('Cuadrillas: maquinaria por actividad actualizada');
}
async function cuIntegrantes(id) {
  const c = cuDe(id), hoy = today(); if (!c) return;
  const L = perL().filter((p) => perActivo(p, hoy)), sel = new Set(L.filter((p) => p.cuad === c.id).map((p) => p.id));
  const info = (p) => `${p.cat ? perCatN(p.cat) : 'sin categoría'}${p.fun && p.fun !== 'Operario' ? ' · ' + esc(p.fun) : ''}${p.cuad && p.cuad !== c.id ? ` · <span style="color:#b86200">en ${esc((cuDe(p.cuad) || {}).nombre || '')}</span>` : ''}${perAqui(p) ? '' : ' · ' + esc(p.obra)}`;
  const pm = modal({ title: `Integrantes de ${c.nombre}`, sub: 'Buscá y agregá personas; quitá con ×. Si alguien está en otra cuadrilla, pasa a esta al guardar.', wide: true,
    body: `<div class="ciw"><div><div class="cih"><b>Integrantes</b> <span class="muted" id="ciN"></span></div><div class="cilist" id="ciM"></div></div>
      <div><div class="cih"><b>Agregar</b> <label class="ccchk" style="margin-left:auto;font-size:12px"><input type="checkbox" id="ciS"> solo sin cuadrilla</label></div><input type="search" id="ciQ" placeholder="Buscar por nombre, categoría o función…" style="width:100%">
      <div class="cilist" id="ciA"></div></div></div>`,
    buttons: [['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', () => [...sel]]] });
  { const b = $('#modal .mbox'), M = $('#ciM', b), A = $('#ciA', b), q = $('#ciQ', b), so = $('#ciS', b);
    const pinta = () => {
      const mi = L.filter((p) => sel.has(p.id)).sort((x, y) => (y.id === c.resp) - (x.id === c.resp) || String(x.nombre).localeCompare(String(y.nombre), 'es'));
      M.innerHTML = mi.map((p) => `<div class="cir"><span><b>${esc(p.nombre)}</b>${p.id === c.resp ? ' ★' : ''}<small class="muted" style="display:block">${info(p)}</small></span><button type="button" class="btn sm ghost" data-q="${p.id}" title="Quitar">×</button></div>`).join('') || '<p class="muted" style="margin:6px 0">Sin integrantes.</p>';
      $('#ciN', b).textContent = `· ${mi.length}`;
      const v = q.value.trim().toLowerCase(), dis = L.filter((p) => !sel.has(p.id) && (!so.checked || !p.cuad) && (!v || `${p.nombre} ${perCatN(p.cat)} ${p.fun || ''}`.toLowerCase().includes(v))).sort((x, y) => (!!x.cuad) - (!!y.cuad) || String(x.nombre).localeCompare(String(y.nombre), 'es'));
      A.innerHTML = dis.map((p) => `<div class="cir cira" data-a="${p.id}"><span><b>${esc(p.nombre)}</b><small class="muted" style="display:block">${info(p)}</small></span><span class="btn sm">+</span></div>`).join('') || '<p class="muted" style="margin:6px 0">Nadie con ese filtro.</p>';
      $$('[data-q]', M).forEach((x) => { x.onclick = () => { sel.delete(x.dataset.q); pinta(); }; });
      $$('[data-a]', A).forEach((x) => { x.onclick = () => { sel.add(x.dataset.a); pinta(); q.select(); }; });
    };
    q.oninput = pinta; so.onchange = pinta; q.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); const f = $('[data-a]', A); if (f) f.click(); } }; pinta(); setTimeout(() => q.focus(), 50); }
  const r = await pm;
  if (!r) return;
  const set = new Set(r); let alta = 0, baja = 0;
  perL().forEach((p) => { if (set.has(p.id) && p.cuad !== c.id) { perMov(p.id, 'cuadrilla', `${(cuDe(p.cuad) || {}).nombre || 'sin cuadrilla'} → ${c.nombre}`); const c0 = cuDe(p.cuad); if (c0 && c0.resp === p.id) c0.resp = ''; p.cuad = c.id; alta++; }
    else if (!set.has(p.id) && p.cuad === c.id && perActivo(p, hoy)) { perMov(p.id, 'cuadrilla', `${c.nombre} → sin cuadrilla`); p.cuad = ''; baja++; if (c.resp === p.id) c.resp = ''; } });
  commit(`Cuadrillas: ${c.nombre} · ${alta} entran, ${baja} salen`);
}

// ---------- pantalla: ingresos y bajas ----------
function vPerMov(el) {
  const ro = window.READONLY, M = pmL().slice().sort((a, b) => (b.f || '').localeCompare(a.f || '') || (b._o || 0) - (a._o || 0)), F = (ui.pmF = ui.pmF || 'all');
  actions([['Exportar Excel', 'btn', perExcel], ...(ro ? [] : [['Importar listado de empleados (Excel)', 'btn', perImportarEmpleados], ['+ Ingreso', 'btn pri', () => perEditar(null)]])]);
  const TN = { ingreso: ['Ingreso', 'p-done'], reingreso: ['Reingreso', 'p-done'], baja: ['Baja', 'p-bad'], cuadrilla: ['Cambio de cuadrilla', ''], categoria: ['Cambio de categoría', ''], obra: ['Cambio de locación', 'p-warn'] };
  const L = M.filter((m) => F === 'all' || (F === 'ib' ? ['ingreso', 'reingreso', 'baja'].includes(m.tipo) : m.tipo === F));
  const mes = today().slice(0, 7), ing = M.filter((m) => (m.tipo === 'ingreso' || m.tipo === 'reingreso') && (m.f || '').startsWith(mes)).length, baj = M.filter((m) => m.tipo === 'baja' && (m.f || '').startsWith(mes)).length;
  el.innerHTML = `<div class="kpis k3" style="margin-bottom:14px">${kpi('Ingresos este mes', ing, '', 0)}${kpi('Bajas este mes', baj, '', 0)}${kpi('Personal activo hoy', perL().filter((p) => perActivo(p) && perAqui(p)).length, 'en OBE-II', 0)}</div>
    <div class="tools"><div class="seg" id="pmT"><button data-v="all">Todos</button><button data-v="ib">Ingresos y bajas</button><button data-v="cuadrilla">Cuadrillas</button><button data-v="categoria">Categorías</button><button data-v="obra">Locación</button></div></div>
    <div class="card"><div class="tblwrap"><table class="tbl"><thead><tr><th>Fecha</th><th>Persona</th><th>Movimiento</th><th>Detalle</th><th>Cargó</th>${ro ? '' : '<th></th>'}</tr></thead><tbody>
    ${L.map((m) => { const p = peDe(m.per), t = TN[m.tipo] || [m.tipo, '']; return `<tr><td>${fechaCorta(m.f)}</td><td><b>${p ? esc(p.nombre) : '<span class="muted">eliminado</span>'}</b></td><td><span class="pill ${t[1]}">${t[0]}</span></td><td style="white-space:normal">${esc(m.det || '')}</td><td>${esc(m.por || '')}</td>${ro ? '' : `<td><button class="btn sm ghost" data-pmd="${m.id}" title="Borrar el registro">×</button></td>`}</tr>`; }).join('') || '<tr><td colspan="6" class="muted">Sin movimientos todavía. Los ingresos, bajas y cambios de cuadrilla, categoría o locación se registran solos.</td></tr>'}</tbody></table></div></div>`;
  segBind('#pmT', F, (v) => { ui.pmF = v; render(false); });
  $$('[data-pmd]', el).forEach((b) => { b.onclick = async () => { if (await confirmar('Borrar registro', 'Se borra este registro del historial (no cambia los datos de la persona).', 'Borrar', 'btn danger')) { S.perMov = pmL().filter((m) => m.id !== b.dataset.pmd); commit('Personal: registro de historial borrado'); } }; });
}
async function perExcel() {
  const wb = XLSX.utils.book_new(), hoja = (aoa, w) => { const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = w.map((c) => ({ wch: c })); return ws; }, hoy = today();
  const a = [['Apellido y nombre', 'Categoría', 'Función', 'Cuadrilla', 'Responsable de cuadrilla', 'Locación', 'Pertenece a', 'Ingreso', 'Baja', 'Motivo de baja', 'Estado', 'Observaciones']];
  perL().slice().sort((x, y) => String(x.nombre).localeCompare(String(y.nombre), 'es')).forEach((p) => { const c = cuDe(p.cuad); a.push([p.nombre, perCatN(p.cat), p.fun || '', c ? c.nombre : '', c && c.resp === p.id ? 'Sí' : '', p.obra || 'OBE-II', p.pert || '', p.ingreso || '', p.baja ? sumDias(p.baja, -1) : '', p.motivo || '', perActivo(p, hoy) ? 'Activo' : 'Baja', p.obs || '']); });
  XLSX.utils.book_append_sheet(wb, hoja(a, [26, 20, 14, 20, 12, 10, 12, 11, 11, 18, 8, 30]), 'Personal');
  const b = [['Cuadrilla', 'Locación', 'Responsable', 'Frente de obra', 'Actividades', 'Maquinistas y equipos', 'Maquinaria de uso eventual', 'Integrantes activos', 'Capataces generales', 'Oficiales especializados', 'Oficiales', 'Ayudantes', 'Serenos', 'Sin categoría', 'Activa']];
  cuL().forEach((c) => { const M = perL().filter((p) => p.cuad === c.id && perActivo(p, hoy)), n = (k) => M.filter((p) => (p.cat || '') === k).length; b.push([c.nombre, c.obra || 'OBE-II', (peDe(c.resp) || {}).nombre || '', (c.zonas || []).join(', '), cuActs(c).join(', '), (c.maqs || []).map((x) => { const m = typeof maqDe === 'function' ? maqDe(x.maq) : null; return `${(peDe(x.per) || {}).nombre || '—'}${m ? ' (' + m.interno + ' ' + (m.descripcion || '') + ')' : ''}${(x.tareas || []).length ? ': ' + x.tareas.join(', ') : ''}`; }).join('; '), (c.mqEv || []).map((x) => x.tipo + (x.act ? ' (' + x.act + ')' : '')).join('; '), M.length, n('cg'), n('oe'), n('of'), n('ay'), n('se'), n(''), c.activa !== false ? 'Sí' : 'No']); });
  XLSX.utils.book_append_sheet(wb, hoja(b, [22, 10, 22, 24, 36, 40, 34, 10, 10, 12, 9, 9, 8, 10, 7]), 'Cuadrillas');
  const m = [['Fecha', 'Persona', 'Movimiento', 'Detalle', 'Cargó']]; pmL().slice().sort((x, y) => (x.f || '').localeCompare(y.f || '')).forEach((x) => m.push([x.f, (peDe(x.per) || {}).nombre || '', x.tipo, x.det || '', x.por || '']));
  XLSX.utils.book_append_sheet(wb, hoja(m, [11, 26, 12, 40, 16]), 'Ingresos y bajas');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Personal de obra ${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel guardado', { action: ['Abrir', () => window.api.openPath(p)] });
}

// ---------- Importar el listado de empleados activos (Excel de RR. HH.) ----------
// Columnas: Nombre · Apellido · Documento · Fecha de ingreso · Categoría · Obra · Local. El documento NO se guarda.
// Solo toca al personal de OBE-II: las filas de otra obra (psfv-adv…) y el personal de otra locación quedan como están.
// Capataces generales y serenos de la rotación conservan su categoría. Muestra todo antes de aplicar.
const PER_IMP_CAT = { 'O ESPECIAL': 'oe', 'OFICIAL ESPECIALIZADO': 'oe', OFICIAL: 'of', 'M OFICIAL': 'of', 'MEDIO OFICIAL': 'of', AYUDANTE: 'ay', SERENO: 'se', CAPATAZ: 'cg', 'CAPATAZ GENERAL': 'cg' }; // claves normalizadas (sin puntos)
const perNrm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const perTok = (s) => perNrm(s).split(/\s+/).filter(Boolean);
function perLev(a, b) { if (Math.abs(a.length - b.length) > 1) return 9; const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
const perIgual = (a, b) => a === b || (a.length >= 5 && b.length >= 5 && perLev(a, b) <= 1);
function perPuntaje(x, p) {
  const T = perTok(p.nombre), ap = perTok(x.ap), nm = perTok(x.nom), apJ = ap.join('');
  let sa = 0;
  if (ap.every((t) => T.some((u) => perIgual(t, u)))) sa = 3;
  else if (T.some((u) => u.length >= 5 && (apJ.startsWith(u) || perIgual(u, apJ)))) sa = 2;
  else if (ap.length && T.some((u) => perIgual(ap[0], u))) sa = 2;
  if (!sa) return { sa: 0, sn: 0 };
  const sn = nm.reduce((a, t) => a + (T.includes(t) ? 1 : T.some((u) => perIgual(t, u)) ? 0.5 : 0), 0); // exacto vale más que parecido (Paulo ≠ Pablo)
  return { sa, sn };
}
const perTitulo = (s, ref) => perTok(s).map((t) => (ref.get(t) || (t.charAt(0) + t.slice(1).toLowerCase()))).join(' ');
async function perImportarEmpleados(f0) {
  if (window.READONLY) return;
  const f = f0 && f0.data ? f0 : await window.api.pickExcel(); if (!f) return;
  let rows; try { const wb = XLSX.read(new Uint8Array(f.data), { type: 'array', cellDates: true }); rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' }); } catch (e) { toast('No se pudo leer el archivo', { err: true }); return; }
  const hi = rows.findIndex((r) => r.some((c) => /^apellido$/i.test(String(c).trim())) && r.some((c) => /^nombre$/i.test(String(c).trim())));
  if (hi < 0) { toast('No encuentro las columnas Nombre y Apellido', { err: true }); return; }
  const H = rows[hi].map((c) => perNrm(c)), col = (re) => H.findIndex((h) => re.test(h));
  const cN = col(/^NOMBRE$/), cA = col(/^APELLIDO$/), cI = col(/INGRESO/), cC = col(/CATEGOR/), cO = col(/^OBRA$/);
  const fch = (v) => { if (v instanceof Date) return new Date(v.getTime() - v.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); const s = String(v || '').trim(); const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/) || null; if (m) return m[0].slice(0, 10); const d = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return d ? `${d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}` : ''; };
  const X = rows.slice(hi + 1).filter((r) => String(r[cN] || r[cA] || '').trim()).map((r) => ({ nom: String(r[cN]).trim(), ap: String(r[cA]).trim(), ing: cI >= 0 ? fch(r[cI]) : '', cat: cC >= 0 ? perNrm(r[cC]).replace(/ /g, ' ') : '', catTxt: cC >= 0 ? String(r[cC]).trim() : '', obra: cO >= 0 ? String(r[cO]).trim() : '' }));
  const aqui = (x) => !x.obra || /obera|obe/i.test(x.obra);
  const P = perL(), ref = new Map(); P.forEach((p) => String(p.nombre || '').split(/\s+/).forEach((w) => { const k = perNrm(w); if (k && /[^\x00-\x7f]/.test(w)) ref.set(k, w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()); }));
  X.forEach((x) => String(x.nom + ' ' + x.ap).split(/\s+/).forEach((w) => { const k = perNrm(w); if (k && /[^\x00-\x7f]/.test(w) && !ref.has(k)) ref.set(k, w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()); }));
  // emparejar: puntaje apellido + nombres; si el apellido es único en las dos listas alcanza con el apellido
  const apU = (x) => X.filter((y) => perPuntaje(y, { nombre: x.ap }).sa >= 2).length === 1;
  const pares = [];
  X.forEach((x, i) => P.forEach((p) => { const s = perPuntaje(x, p); if (!s.sa) return;
    const unico = apU(x) && P.filter((q) => perPuntaje(x, q).sa).length === 1;
    if (s.sn || unico) pares.push({ i, p, sn: s.sn, v: s.sa * 10 + s.sn * 4 + (unico ? 1 : 0) }); }));
  pares.sort((a, b) => b.v - a.v);
  const mx = new Map(), mp = new Map();
  pares.forEach((q) => { if (mx.has(q.i) || mp.has(q.p.id)) return; mx.set(q.i, q.p); mp.set(q.p.id, q.i); });
  // duplicados: otro registro del programa que coincide (con nombre) con una fila ya emparejada
  const dup = []; pares.forEach((q) => { if (mp.has(q.p.id) || !mx.has(q.i) || q.sn < 1) return; if (dup.some((d) => d.p === q.p)) return; dup.push({ p: q.p, de: mx.get(q.i), i: q.i }); });
  // si el duplicado está en la rotación de serenos o tiene cuadrilla y el principal no, se queda el duplicado como principal
  const enVig = (p) => ((S.vig || {}).serenos || []).some((s) => perNrm(s.nombre) === perNrm(p.nombre));
  dup.forEach((d) => { const a = d.de, b = d.p; if ((enVig(b) && !enVig(a)) || (b.cuad && !a.cuad && !enVig(a))) { mx.set(d.i, b); mp.delete(a.id); mp.set(b.id, d.i); d.p = a; d.de = b; } });
  const cambios = [], altas = [], omit = [], noADV = [];
  X.forEach((x, i) => {
    const p = mx.get(i), nombre = `${perTitulo(x.ap, ref)} ${perTitulo(x.nom, ref)}`.trim();
    const catX = PER_IMP_CAT[x.cat];
    if (!aqui(x)) { omit.push({ x, p, nombre }); return; }
    if (p && (p.obra || 'OBE-II') !== 'OBE-II') { noADV.push({ x, p, nombre }); return; }
    if (!p) { altas.push({ x, nombre, cat: catX || '', fun: catX === 'se' ? 'Sereno' : 'Operario' }); return; }
    const ch = {};
    // nombres que el programa tiene y el listado no (p. ej. "Vallejos Rubén" + "David"): se agregan al final
    const ya = new Set(perTok(x.ap + ' ' + x.nom)), extra = String(p.nombre || '').split(/\s+/).filter((w) => w && !ya.has(perNrm(w)) && ![...ya].some((t) => perIgual(t, perNrm(w))));
    const nombre2 = extra.length && perPuntaje(x, p).sn === 0 ? `${nombre} ${extra.join(' ')}` : nombre;
    if (nombre2 && nombre2 !== p.nombre) ch.nombre = nombre2;
    if (x.ing && x.ing !== (p.ingreso || '')) ch.ingreso = x.ing;
    let cat = catX; if (p.cat === 'cg' || (p.cat === 'se' && enVig(p))) cat = p.cat; // capataces generales y serenos de la rotación
    if (cat && cat !== (p.cat || '')) ch.cat = cat;
    if (catX === 'se' && !/sereno/i.test(p.fun || '')) ch.fun = 'Sereno';
    if (Object.keys(ch).length) cambios.push({ x, p, ch }); });
  const sinLista = P.filter((p) => (p.obra || 'OBE-II') === 'OBE-II' && perActivo(p) && !mp.has(p.id) && !dup.some((d) => d.p === p));
  const tr = (a, b) => `<td>${a}</td><td>→</td><td><b>${b}</b></td>`;
  const body = `<p class="muted" style="margin-top:0">${X.length} empleados en el listado · ${omit.length} de otra obra (no se tocan) · el documento no se guarda.</p>
    ${cambios.length ? `<h3>Se actualizan (${cambios.length})</h3><div class="tblwrap" style="max-height:260px"><table class="tbl"><tbody>${cambios.map(({ p, ch }) => `<tr><td><b>${esc(p.nombre)}</b></td><td style="font-size:12px">${[ch.nombre ? `nombre → <b>${esc(ch.nombre)}</b>` : '', ch.cat !== undefined ? `categoría ${esc(perCatN(p.cat))} → <b>${esc(perCatN(ch.cat))}</b>` : '', ch.ingreso ? `ingreso ${p.ingreso ? fechaCorta(p.ingreso) : '—'} → <b>${fechaCorta(ch.ingreso)}</b>` : '', ch.fun ? `función → <b>${esc(ch.fun)}</b>` : ''].filter(Boolean).join(' · ')}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${altas.length ? `<h3>Ingresos nuevos (${altas.length})</h3><div class="tblwrap" style="max-height:200px"><table class="tbl"><tbody>${altas.map((a) => `<tr><td><b>${esc(a.nombre)}</b></td><td>${esc(a.x.catTxt || '—')} → ${esc(perCatN(a.cat))}</td><td>${a.x.ing ? fechaCorta(a.x.ing) : '—'}</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${dup.length ? `<h3>Duplicados: se da de baja el repetido (${dup.length})</h3><table class="tbl"><tbody>${dup.map((d) => `<tr><td>${esc(d.p.nombre)}</td><td>es la misma persona que</td><td><b>${esc(d.de.nombre)}</b></td><td style="font-size:12px">${d.p.cuad && !d.de.cuad ? 'pasa su cuadrilla' : ''}</td></tr>`).join('')}</tbody></table>` : ''}
    ${noADV.length ? `<p class="hint">En otra locación, sin cambios: ${noADV.map((n) => esc(n.p.nombre)).join(', ')}.</p>` : ''}
    ${sinLista.length ? `<div class="alert info" style="margin-top:8px">Están activos en OBE-II y no figuran en el listado: ${sinLista.map((p) => '<b>' + esc(p.nombre) + '</b>').join(', ')}. No se tocan: si dejaron la obra, dales de baja.</div>` : ''}`;
  if (!cambios.length && !altas.length && !dup.length) { await modal({ title: 'Listado de empleados', body: body + '<p><b>No hay nada para actualizar.</b></p>', buttons: [['Cerrar', 'btn pri', () => null]] }); return; }
  const ok = await modal({ title: 'Actualizar personal con el listado de empleados', wide: true, body, buttons: [['Cancelar', 'btn', () => null], ['Aplicar cambios', 'btn pri', () => true]] });
  if (!ok) return;
  cambios.forEach(({ p, ch }) => { if (ch.cat !== undefined) perMov(p.id, 'categoria', `${perCatN(p.cat)} → ${perCatN(ch.cat)} (listado de empleados)`); Object.assign(p, ch); });
  altas.forEach((a) => { const p = { id: uid('pe'), _o: Date.now(), nombre: a.nombre, cat: a.cat, fun: a.fun, obra: 'OBE-II', cuad: '', ingreso: a.x.ing || '', baja: '', obs: /M\. ?OFICIAL|MEDIO/i.test(a.x.catTxt) ? 'Medio oficial' : /MONOTRIB/i.test(a.x.catTxt) ? 'Monotributista' : '' }; perL().push(p); perMov(p.id, 'ingreso', `${perCatN(p.cat)} (listado de empleados)`, p.ingreso || today()); });
  dup.forEach(({ p, de }) => { if (p.cuad && !de.cuad) { de.cuad = p.cuad; const c = cuDe(p.cuad); if (c && c.resp === p.id) c.resp = de.id; } const c = cuDe(p.cuad); if (c && c.resp === p.id) c.resp = '';
    p.cuad = ''; p.baja = today(); p.motivo = `Duplicado de ${de.nombre}`; perMov(p.id, 'baja', `duplicado de ${de.nombre}`, today()); });
  commit(`Personal: listado de empleados aplicado · ${cambios.length} actualizados, ${altas.length} ingresos, ${dup.length} duplicados`);
}
