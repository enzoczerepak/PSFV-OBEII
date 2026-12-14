/* PSFV-OBE II · Avance de obra por fecha (todos los frentes).
   Reemplaza al antiguo "Tendido por fecha": el calendario muestra qué frentes tuvieron avance cada día
   y el detalle del día es el mismo del parte diario. El detalle del tendido de cables sigue disponible abajo. */
const AVD_FR = [
  ['msu', 'Movimiento de suelos', '#a0703c', '%'], ['cab', 'Tendido de cables', '#2fc4b2', 'm'], ['zan', 'Zanjas', '#f5a524', 'm'], ['pat', 'PAT de BT', '#b8865b', 'm'],
  ['cc', 'Cable solar', '#e8b923', 'm'], ['fo', 'Fibra óptica', '#5ab8ff', 'tramos'], ['lmt', 'Línea aérea MT', '#8b9dff', 'etapas'],
  ['fund', 'Fundaciones STS', '#e07b39', 'etapas'], ['sala', 'Edificio O&M', '#b294ff', 'etapas'], ['hinc', 'Hincado', '#3fb27f', 'hincas'], ['hdh', 'Distribución de hincas', '#7c5cbf', 'trackers'], ['hdt', 'Distribución de tubos de torque', '#d9952a', 'trackers'],
  ['mont', 'Montaje', '#1f7a55', 'etapas'], ['rec', 'Recepción de materiales', '#8a96a8', 'remitos'],
];
const AVDN = Object.fromEntries(AVD_FR.map((x) => [x[0], x]));

// mapa fecha → { frente: cantidad } con una sola pasada por cada registro
function avdCalc() {
  const M = new Map(), add = (f, k, v) => { if (!f || !(v > 0)) return; const o = M.get(f) || {}; o[k] = (o[k] || 0) + v; M.set(f, o); };
  let tend = { dias: new Map(), sinFecha: 0 };
  try { tend = datosPorFecha(); } catch (e) { console.error(e); }
  tend.dias.forEach((D, f) => {
    add(f, 'cab', D.total + (D.nPuntas ? 0.0001 : 0));
    add(f, 'zan', D.zav.reduce((a, x) => a + x.m, 0) + (D.zanjas.length ? 0.0001 : 0) + (D.arq.length ? 0.0001 : 0));
    add(f, 'pat', D.pat.reduce((a, x) => a + (Number(x.metros) || 0), 0) || (D.pat.length ? 0.0001 : 0));
    add(f, 'fund', D.fund.length);
  });
  try { ccReg().forEach((x) => add(x.f, 'cc', Number(x.metros) || 0)); } catch (_) {}
  try { Object.values(foS().z).forEach((v) => { if (v && v.fecha) add(v.fecha, 'fo', 1); }); } catch (_) {}
  try { Object.values(lmtS().av || {}).forEach((v) => { if (v.ini) add(v.ini, 'lmt', 1); if (v.ok && v.fin && v.fin !== v.ini) add(v.fin, 'lmt', 1); }); } catch (_) {}
  try { Object.values(salaS().av).forEach((v) => { if (v.ini) add(v.ini, 'sala', 1); if (v.ok && v.fin && v.fin !== v.ini) add(v.fin, 'sala', 1); }); } catch (_) {}
  try { const H = S.hincado || {}, fs = new Set(); Object.values(H.avance || {}).forEach((v) => { if (v && v.f) fs.add(v.f); (v && v.hd || []).forEach((x) => x && fs.add(x)); }); Object.values(H.parc || {}).forEach((v) => (v.h || []).forEach((x) => x && fs.add(x))); fs.forEach((f) => add(f, 'hinc', hincDia(f).hincas)); } catch (_) {}
  try { if (typeof sueDelta === 'function') sueDelta().by.forEach((n, f) => { if (n > 0.0001) add(f, 'msu', n); }); } catch (_) {}
  try { const DD = hmDistDia(); DD.h.forEach((n, f) => add(f, 'hdh', n)); DD.t.forEach((n, f) => add(f, 'hdt', n)); } catch (_) {}
  try { monL().forEach((r) => Object.values(r.et || {}).forEach((f) => { if (typeof f === 'string') add(f, 'mont', 1); })); } catch (_) {}
  try { trkS().ent.forEach((e) => add(e.fecha, 'rec', 1)); } catch (_) {}
  return { M, tend };
}
const avdKeys = (o) => AVD_FR.map((x) => x[0]).filter((k) => o && o[k] > 0);
const avdVal = (k, v) => (AVDN[k][3] === '%' ? `${fmt(v, 1)} %` : AVDN[k][3] === 'm' ? (v >= 1 ? `${fmt(v)} m` : 'registrado') : `${fmt(Math.round(v))} ${AVDN[k][3]}`);

function vAvDia(el) {
  const { M, tend } = avdCalc();
  const fechas = [...M.keys()].sort();
  if (!ui.dia) ui.dia = fechas.length ? fechas[fechas.length - 1] : today();
  if (!ui.cal) { const [y0, m0] = ui.dia.split('-').map(Number); ui.cal = { y: y0, m: m0 - 1 }; }
  const { y, m } = ui.cal, ym = `${y}-${String(m + 1).padStart(2, '0')}`;
  actions([['Copiar parte (WhatsApp)', 'btn', () => { PDIA.f = ui.dia; pdiaCopiar(); }], ['Excel del mes', 'btn', () => avdExcel(ym)], ['PDF del día', 'btn', () => pdiaPdf(ui.dia)], ['PDF del mes', 'btn pri', () => avdPdfMes(ym)]]);
  const first = new Date(y, m, 1), nd = new Date(y, m + 1, 0).getDate(), off = (first.getDay() + 6) % 7, hoy = today();
  const delMes = fechas.filter((d) => d.startsWith(ym));
  const nMax = Math.max(1, ...delMes.map((d) => avdKeys(M.get(d)).length));
  let cal = `<div class="calh"><button class="btn sm" data-cm="-1" title="Mes anterior">‹</button><b>${MESES[m]} ${y}</b><button class="btn sm" data-cm="1" title="Mes siguiente">›</button></div><div class="calg">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => `<span class="dow">${d}</span>`).join('')}`;
  for (let i = 0; i < off; i++) cal += '<span></span>';
  for (let d = 1; d <= nd; d++) {
    const k = `${ym}-${String(d).padStart(2, '0')}`, o = M.get(k), ks = avdKeys(o), h = ks.length ? 0.18 + 0.82 * (ks.length / nMax) : 0;
    cal += `<button class="cd${k === ui.dia ? ' csel' : ''}${k === hoy ? ' hoy' : ''}${ks.length ? ' con' : ''}" data-d="${k}" style="--h:${(h * 100).toFixed(0)}%" title="${ks.length ? ks.map((x) => `${AVDN[x][1]}: ${avdVal(x, o[x])}`).join(' · ') : 'Sin registros'}">
      <span class="n">${d}</span>${ks.length ? `<span class="m">${ks.length} fr.</span>` : ''}<span class="dots avdots">${ks.map((x) => `<i style="background:${AVDN[x][2]}"></i>`).join('')}</span></button>`;
  }
  cal += '</div>';
  // resumen del mes por frente
  const tot = {}, dias = {}; delMes.forEach((d) => { const o = M.get(d); avdKeys(o).forEach((k) => { tot[k] = (tot[k] || 0) + o[k]; dias[k] = (dias[k] || 0) + 1; }); });
  const conAv = delMes.filter((d) => avdKeys(M.get(d)).length).length;
  cal += `<div class="legend avleg" style="margin-top:10px">${AVD_FR.map(([, n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div>
    <div class="kpis" style="grid-template-columns:1fr 1fr;margin-top:14px">${kpi('Días con avance', conAv, '')}${kpi('Frentes activos en el mes', Object.keys(tot).length, `/ ${AVD_FR.length}`)}</div>
    <table class="tbl avdres" style="margin-top:12px"><thead><tr><th>Frente</th><th class="num">Días</th><th class="num">Avance del mes</th></tr></thead><tbody>
    ${AVD_FR.filter(([k]) => tot[k]).map(([k, n, c]) => `<tr><td><i class="avsw" style="background:${c}"></i>${n}</td><td class="num">${dias[k]}</td><td class="num"><b>${avdVal(k, tot[k])}</b>${k === 'hinc' && dias[k] ? `<br><small class="muted">${fmt(tot[k] / dias[k])} hincas/día</small>` : ''}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Sin avances registrados en el mes</td></tr>'}</tbody></table>
    ${tend.sinFecha ? `<p class="hint">${fmt(tend.sinFecha)} m de cable tendidos no tienen fecha cargada y no figuran en el calendario.</p>` : ''}`;
  // detalle del día: lo mismo que el parte diario, más el detalle del tendido de cables
  const P = pdiaDatos(ui.dia), Dt = tend.dias.get(ui.dia);
  let det = `<h3>${fechaLarga(ui.dia)}${P.clima ? ` <span class="pdcl" style="--c:${(LLU_EST[P.clima.k] || [, '#ccc'])[1]}">${esc(P.clima.txt)}</span>` : ''}</h3><div class="pdg avdg">${pdiaHTML(P)}</div>`;
  if (Dt && (Dt.total > 0 || Dt.nPuntas)) det += `<details class="avdet2"><summary>Detalle del tendido de cables (circuitos, fases y bobinas)</summary>${diaHTML(Dt)}</details>`;
  // gráfico: frentes con avance por día
  const colsData = [];
  for (let d = 1; d <= nd; d++) { const k = `${ym}-${String(d).padStart(2, '0')}`, o = M.get(k); colsData.push({ key: k, label: String(d), sel: k === ui.dia, tip: fechaCorta(k), parts: AVD_FR.map(([kk, n, c]) => ({ v: o && o[kk] > 0 ? 1 : 0, color: c, name: n })) }); }
  el.innerHTML = `<div class="diario"><div class="card calcard">${cal}</div><div class="card daycard">${det}</div></div>
    <div class="card" style="margin-top:16px"><h3>Frentes con avance por día · ${MESES[m]} ${y}</h3>${Charts.cols(colsData, { unit: 'frentes' })}${Charts.legend(AVD_FR.map(([, n, c]) => [c, n]))}</div>
    <div class="card" style="margin-top:16px"><h3>Tendido de cables por día · ${MESES[m]} ${y} <span class="muted" style="font-weight:400">· metros</span></h3>${Charts.cols(Array.from({ length: nd }, (_, i) => { const k = `${ym}-${String(i + 1).padStart(2, '0')}`, X = tend.dias.get(k); return { key: k, label: String(i + 1), sel: k === ui.dia, tip: fechaCorta(k), parts: catsUso().map((c) => ({ v: X ? X.m[c] : 0, color: SERIE[c], name: CATN[c] })) }; }))}${Charts.legend(catsUso().map((c) => [SERIE[c], CATN[c]]))}
    <div class="row" style="gap:8px;margin-top:8px"><button class="btn sm" id="avdTx">Excel de tendidos</button><button class="btn sm" id="avdTp">PDF de tendido del mes</button></div></div>`;
  $$('[data-cm]', el).forEach((b) => { b.onclick = () => { let mm = ui.cal.m + Number(b.dataset.cm), yy = ui.cal.y; if (mm < 0) { mm = 11; yy--; } if (mm > 11) { mm = 0; yy++; } ui.cal = { y: yy, m: mm }; render(false); }; });
  $$('[data-d], [data-dkey]', el).forEach((b) => { b.onclick = () => { ui.dia = b.dataset.d || b.dataset.dkey; render(false); }; });
  $('#avdTx', el).onclick = () => exportTendidos(); $('#avdTp', el).onclick = () => printMes(ym);
  Charts.bindTips(el);
}

function avdPdfMes(ym) {
  const { M } = avdCalc(), [y, m] = ym.split('-').map(Number), nd = new Date(y, m, 0).getDate();
  const ds = [...M.keys()].filter((d) => d.startsWith(ym) && avdKeys(M.get(d)).length).sort();
  const tot = {}, dias = {}; ds.forEach((d) => { const o = M.get(d); avdKeys(o).forEach((k) => { tot[k] = (tot[k] || 0) + o[k]; dias[k] = (dias[k] || 0) + 1; }); });
  const colsData = []; for (let d = 1; d <= nd; d++) { const k = `${ym}-${String(d).padStart(2, '0')}`, o = M.get(k); colsData.push({ label: String(d), parts: AVD_FR.map(([kk, n, c]) => ({ v: o && o[kk] > 0 ? 1 : 0, color: c, name: n })) }); }
  let h = prHead(`Avance de obra · ${MESES[m - 1]} ${y}`);
  h += `<div class="card"><div class="kpis k4">${kpi('Días con avance', ds.length, '')}${kpi('Frentes activos', Object.keys(tot).length, `/ ${AVD_FR.length}`)}${kpi('Cable tendido', tot.cab || 0)}${kpi('Hincas hincadas', Math.round(tot.hinc || 0), '')}</div>
    <h3 style="margin-top:10px">Frentes con avance por día</h3>${Charts.cols(colsData, { h: 160, unit: 'frentes' })}${Charts.legend(AVD_FR.map(([, n, c]) => [c, n]))}</div>`;
  h += `<div class="card"><h3>Resumen del mes por frente</h3><table class="tbl"><thead><tr><th>Frente</th><th class="num">Días con avance</th><th class="num">Avance del mes</th></tr></thead><tbody>
    ${AVD_FR.filter(([k]) => tot[k]).map(([k, n]) => `<tr><td>${n}</td><td class="num">${dias[k]}</td><td class="num"><b>${avdVal(k, tot[k])}</b></td></tr>`).join('') || '<tr><td colspan="3">Sin avances registrados</td></tr>'}</tbody></table></div>`;
  h += `<div class="card prday"><h3>Resumen por día</h3><table class="tbl dtbl"><thead><tr><th>Fecha</th>${AVD_FR.filter(([k]) => tot[k]).map(([, n]) => `<th class="num">${n}</th>`).join('')}</tr></thead><tbody>
    ${ds.map((d) => { const o = M.get(d); return `<tr><td>${fechaCorta(d)}</td>${AVD_FR.filter(([k]) => tot[k]).map(([k]) => `<td class="num">${o[k] > 0 ? avdVal(k, o[k]) : ''}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>`;
  ds.forEach((d) => { h += `<div class="card prday"><h3>${fechaLarga(d)}</h3><div class="pr-g">${pdiaHTML(pdiaDatos(d), true)}</div></div>`; });
  printHTML(h, `Avance de obra ${ym}.pdf`, true);
}

async function avdExcel(ym) {
  const { M } = avdCalc(), ds = [...M.keys()].filter((d) => d.startsWith(ym) && avdKeys(M.get(d)).length).sort();
  const a = [['Fecha', ...AVD_FR.map(([, n, , u]) => `${n} (${u})`)]];
  ds.forEach((d) => { const o = M.get(d); a.push([d, ...AVD_FR.map(([k]) => (o[k] > 0 ? (AVDN[k][3] === 'm' ? Math.round(o[k] * 10) / 10 : Math.round(o[k])) : ''))]); });
  const b = [['Fecha', 'Frente', 'Detalle']];
  ds.forEach((d) => { const t = pdiaTexto(pdiaDatos(d)).split('\n').slice(3); let fr = ''; t.forEach((l) => { if (!l.trim() || /^☁/.test(l)) return; if (/^\*/.test(l)) { fr = l.replace(/\*/g, '').replace(/:.*$/, ''); const r = l.split(':*')[1]; if (r) b.push([d, fr, r.trim()]); } else b.push([d, fr, l.replace(/^• /, '')]); }); });
  const wb = XLSX.utils.book_new(), hoja = (x, w) => { const ws = XLSX.utils.aoa_to_sheet(x); ws['!cols'] = w.map((c) => ({ wch: c })); return ws; };
  XLSX.utils.book_append_sheet(wb, hoja(a, [12, ...AVD_FR.map(() => 16)]), 'Por día y frente');
  XLSX.utils.book_append_sheet(wb, hoja(b, [12, 24, 90]), 'Detalle');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Avance de obra ${ym}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel guardado', { action: ['Abrir', () => window.api.openPath(p)] });
}
