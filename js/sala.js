/* PSFV-OBE II · Edificio de operación y mantenimiento (sala de celdas de MT, comunicaciones y control).
   Plano de referencia: OBEII-CI-PL-371 r2 "Estructura sala eléctrica": 12 columnas con zapata (C1…C12) en 3 tipos y
   8 vigas de fundación (encadenado inferior). Las etapas de bases van por zapata, las del encadenado inferior por viga
   y el resto por avance general (%). Cada etapa pesa lo mismo en el avance del edificio. */
const SALA_ET = window.CIVIL.SALA_ET;
const SALA_ETN = Object.fromEntries(SALA_ET.map((e) => [e.k, e]));
// Geometría del plano (m, origen en C1). Zapatas: Z1 105 cm, Z2 115 cm, Z3 125 cm (lado).
const SALA_ZAP = window.CIVIL.SALA_ZAP;
const SALA_ZT = { Z1: 1.05, Z2: 1.15, Z3: 1.25 };
const SALA_VIG = window.CIVIL.SALA_VIG;
const SALA_ZB = SALA_ET.filter((e) => e.a === 'zap').findIndex((e) => e.k === 'hZ') + 1; // etapas de la zapata propiamente dicha
const SALA_CI = ['armCol', 'encCol', 'hCol'], SALA_CS = ['armColS', 'encColS', 'hColS'];
const SALA_AMB = { zap: 'por zapata', viga: 'por viga', gral: 'general' };
const SALA_COL = { ok: '#2f9e5b', cur: '#f5a524', pend: '#dfe5ec' };

const salaS = () => { S.sala = S.sala || {}; S.sala.cfg = S.sala.cfg || {}; S.sala.av = S.sala.av || {}; return S.sala; };
const salaEls = (e) => (e.a === 'zap' ? SALA_ZAP.map((z) => z.id) : e.a === 'viga' ? SALA_VIG.map((v) => v.id) : ['G']);
const salaAv = (k, el) => (salaS().av[k + '|' + el]) || {};
function salaEtInfo(e) {
  const els = salaEls(e);
  if (e.a === 'gral') {
    const v = salaAv(e.k, 'G'), p = v.ok ? 1 : v.ini ? Math.max(0, Math.min(99, Number(v.pct) || 0)) / 100 : 0;
    return { e, n: 1, ok: v.ok ? 1 : 0, cur: !v.ok && v.ini ? 1 : 0, p, v, ini: v.ini || '', fin: v.ok ? v.fin || '' : '' };
  }
  const vs = els.map((x) => salaAv(e.k, x)), ok = vs.filter((v) => v.ok).length, cur = vs.filter((v) => v.ini && !v.ok).length;
  const inis = vs.map((v) => v.ini).filter(Boolean).sort(), fins = vs.map((v) => v.ok && v.fin).filter(Boolean).sort();
  return { e, n: els.length, ok, cur, p: ok / els.length, ini: inis[0] || '', fin: ok === els.length ? fins[fins.length - 1] || '' : '' };
}
function salaInfo() {
  const ets = SALA_ET.map(salaEtInfo);
  const p = ets.reduce((a, x) => a + x.p, 0) / ets.length;
  const curso = ets.filter((x) => (x.cur || (x.ok && x.ok < x.n)) && x.p < 1);
  const sig = ets.find((x) => x.p < 1);
  const done = ets.filter((x) => x.p >= 1).length;
  const inis = ets.map((x) => x.ini).filter(Boolean).sort();
  // por zapata: última etapa de bases terminada
  const zEts = SALA_ET.filter((e) => e.a === 'zap');
  const zap = SALA_ZAP.map((z) => { let n = 0; zEts.forEach((e, i) => { if (salaAv(e.k, z.id).ok && n === i) n = i + 1; }); const cur = zEts.find((e) => { const v = salaAv(e.k, z.id); return v.ini && !v.ok; }); // la zapata en sí (excavación → hormigón) va aparte de sus columnas: está lista al terminar sus 6 etapas de bases
    const nb = Math.min(n, SALA_ZB), cnt = (ks) => ks.filter((k) => salaAv(k, z.id).ok).length, enC = (ks) => ks.some((k) => { const v = salaAv(k, z.id); return v.ini && !v.ok; });
    return Object.assign({}, z, { n, cur, nb, curB: cur && zEts.indexOf(cur) < SALA_ZB ? cur : null, ci: cnt(SALA_CI), cs: cnt(SALA_CS), cCur: enC(SALA_CI) || enC(SALA_CS) }); });
  const vEts = SALA_ET.filter((e) => e.a === 'viga');
  const vig = SALA_VIG.map((g) => { let n = 0; vEts.forEach((e, i) => { if (salaAv(e.k, g.id).ok && n === i) n = i + 1; }); const cur = vEts.find((e) => { const v = salaAv(e.k, g.id); return v.ini && !v.ok; }); return Object.assign({}, g, { n, cur }); });
  return { ets, p, curso, sig, done, ini: inis[0] || '', zap, vig, nZH: zap.filter((z) => z.n >= zEts.findIndex((e) => e.k === 'hZ') + 1).length, nCH: SALA_ZAP.filter((z) => salaAv('hCol', z.id).ok).length, nCS: SALA_ZAP.filter((z) => salaAv('hColS', z.id).ok).length };
}
// ---- planta esquemática: zapatas coloreadas por avance y vigas de fundación ----
function salaPlantaSVG(I, opts = {}) {
  I = I || salaInfo();
  const pad = 1.4, W = 12.78 + pad * 2, H = 7.8 + pad * 2, sc = opts.w ? opts.w / W : 46, X = (x) => (x + pad) * sc, Y = (y) => (7.8 - y + pad) * sc;
  const zN = SALA_ET.filter((e) => e.a === 'zap').length, vN = SALA_ET.filter((e) => e.a === 'viga').length;
  const colZ = (z) => (z.nb >= SALA_ZB ? SALA_COL.ok : z.nb || z.curB ? `rgba(245,165,36,${0.35 + 0.65 * (z.nb / SALA_ZB)})` : '#e9eef4');
  // columna: verde con la superior hormigonada, verde claro con la inferior hormigonada, naranja en curso
  const colC = (z) => (z.cs >= 3 ? '#1f7a45' : z.ci >= 3 ? '#5cc48a' : z.ci || z.cs || z.cCur ? SALA_COL.cur : null);
  const pos = Object.fromEntries(SALA_ZAP.map((z) => [z.id, z]));
  let s = `<svg class="salasvg" viewBox="0 0 ${(W * sc).toFixed(0)} ${(H * sc).toFixed(0)}" role="img" aria-label="Planta de fundaciones del edificio">`;
  s += `<rect x="${X(-0.3)}" y="${Y(8.1)}" width="${13.38 * sc}" height="${8.4 * sc}" class="salamuro" rx="3"/>`;
  I.vig.forEach((g) => {
    const pts = g.cs.map((c) => `${X(pos[c].x).toFixed(1)},${Y(pos[c].y).toFixed(1)}`).join(' ');
    const col = g.n >= vN ? SALA_COL.ok : g.n || g.cur ? SALA_COL.cur : '#c9d3df';
    s += `<polyline points="${pts}" class="salaviga${opts.ro ? '' : ' clk'}" data-sv="${g.id}" style="stroke:${col}"><title>${g.id} (${g.cs.join('–')}) · ${g.n}/${vN} etapas${g.cur ? ' · en curso: ' + esc(g.cur.n) : ''}</title></polyline>`;
    const m = pos[g.cs[Math.floor((g.cs.length - 1) / 2)]], m2 = pos[g.cs[Math.floor((g.cs.length - 1) / 2) + 1]];
    s += `<text x="${((X(m.x) + X(m2.x)) / 2).toFixed(1)}" y="${((Y(m.y) + Y(m2.y)) / 2 - 5).toFixed(1)}" class="salavt">${g.id}</text>`;
  });
  I.zap.forEach((z) => {
    const L = SALA_ZT[z.t] * sc;
    s += `<g class="salazap${opts.ro ? '' : ' clk'}" data-sz="${z.id}"><title>${z.id} · zapata ${z.t} (${fmt(SALA_ZT[z.t] * 100)} cm) · zapata ${z.nb >= SALA_ZB ? 'lista ✓' : z.nb + '/' + SALA_ZB + ' etapas'} · columna inferior ${z.ci}/3 · columna superior ${z.cs}/3${z.cur ? ' · en curso: ' + esc(z.cur.n) : ''}</title>
      <rect x="${(X(z.x) - L / 2).toFixed(1)}" y="${(Y(z.y) - L / 2).toFixed(1)}" width="${L.toFixed(1)}" height="${L.toFixed(1)}" rx="3" style="fill:${colZ(z)}" class="${z.curB ? 'cur' : ''}"/>
      <rect x="${(X(z.x) - 0.09 * sc).toFixed(1)}" y="${(Y(z.y) - 0.09 * sc).toFixed(1)}" width="${(0.18 * sc).toFixed(1)}" height="${(0.18 * sc).toFixed(1)}" class="salacol"${colC(z) ? ` style="fill:${colC(z)}"` : ''}/>
      <text x="${X(z.x).toFixed(1)}" y="${(Y(z.y) + L / 2 + 13).toFixed(1)}" class="salazt">${z.id}</text>
      <text x="${X(z.x).toFixed(1)}" y="${(Y(z.y) - L / 2 - 4).toFixed(1)}" class="salazn">${z.nb >= SALA_ZB ? '✓' : z.nb + '/' + SALA_ZB}${z.ci || z.cs ? ` · C ${z.ci + z.cs}/6` : ''}</text></g>`;
  });
  return s + '</svg>';
}
// ---- vista ----
const salaModo = () => { try { return localStorage.getItem('sala3d') || '3d'; } catch (_) { return '3d'; } };
function vSala(el) {
  const ro = window.READONLY, I = salaInfo();
  actions([['Exportar Excel', 'btn', exportSala], ['Exportar PDF', 'btn pri', printSala]]);
  const zEts = SALA_ET.filter((e) => e.a === 'zap'), vEts = SALA_ET.filter((e) => e.a === 'viga');
  const estP = (x) => (x.p >= 1 ? '<span class="pill p-done">terminada</span>' : x.ok || x.cur || x.p > 0 ? '<span class="pill p-warn">en curso</span>' : '<span class="pill p-prov">pendiente</span>');
  let h = `<div class="grid salatop" style="margin-bottom:14px">
    <div class="card tile"><div>${Charts.ring(I.p, '#7a5af8', 'edificio')}</div><div><h3 style="margin-bottom:6px">Edificio de O&amp;M</h3>
      <div class="kpis k1" style="gap:6px">${kpi('Etapas terminadas', I.done, `/ ${SALA_ET.length}`, 0)}${kpi('Zapatas hormigonadas', I.nZH, `/ ${SALA_ZAP.length}`, 0)}${kpi('Columnas inferiores hormigonadas', I.nCH, `/ ${SALA_ZAP.length}`, 0)}${kpi('Columnas superiores hormigonadas', I.nCS, `/ ${SALA_ZAP.length}`, 0)}</div>
      <div class="muted" style="margin-top:8px;font-size:12.5px">${I.curso.length ? `<b>En curso:</b> ${I.curso.map((x) => esc(x.e.n)).join(', ')}` : I.sig ? `<b>Próxima:</b> ${esc(I.sig.e.n)}` : '<b>Edificio terminado</b>'}${I.ini ? `<br>Inicio de obra ${fechaCorta(I.ini)}` : ''}</div></div></div>
    <div class="card"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><h3 style="margin:0">Fundaciones</h3><span class="muted" style="font-size:12px">12 zapatas · 8 vigas · plano OBEII-CI-PL-371 r2</span><span style="flex:1"></span>
      <div class="seg s3seg"><button data-sm="3d" class="${salaModo() === '3d' ? 'on' : ''}">3D</button><button data-sm="pl" class="${salaModo() === 'pl' ? 'on' : ''}">Planta</button></div></div>
      ${salaModo() === '3d' ? sala3dHTML() : `<div class="salaplanta">${salaPlantaSVG(I, { ro })}</div>`}
      <div class="legend"><span><i style="background:#e9eef4"></i>Sin iniciar</span><span><i style="background:${SALA_COL.cur}"></i>Bases en ejecución (más intenso = más avanzada)</span><span><i style="background:${SALA_COL.ok}"></i>Zapata hormigonada / viga terminada</span>${salaModo() === '3d' ? '' : '<span><i style="background:#5cc48a"></i>Columna inferior hormigonada</span><span><i style="background:#1f7a45"></i>Columna superior hormigonada</span>'}${salaModo() === '3d' ? '<span><i style="background:#f5a524"></i>Mampostería en curso (sube según el %)</span><span><i style="background:#f1eee8;border:1px solid #bbb"></i>Mampostería terminada</span><span><i style="background:#2f6fb0"></i>Puertas</span><span><i style="background:#8fd0f5"></i>Ventanas</span><span class="muted">· en contorno lo que falta construir</span>' : ro ? '' : '<span class="muted">· tocá una zapata o una viga para cargar su avance</span>'}</div></div></div>`;
  // etapas
  let g0 = '';
  h += `<div class="card" style="margin-bottom:14px"><h3>Etapas del edificio</h3><div class="tblwrap" style="max-height:none"><table class="tbl salatbl"><thead><tr><th>#</th><th>Etapa</th><th>Avance</th><th>Estado</th><th>Inicio</th><th>Fin</th>${ro ? '' : '<th></th>'}</tr></thead><tbody>`;
  I.ets.forEach((x, i) => {
    if (x.e.g !== g0) { g0 = x.e.g; h += `<tr class="salag"><td colspan="${ro ? 6 : 7}">${esc(g0)}</td></tr>`; }
    const det = x.e.a === 'gral' ? (x.v.obs ? ` <span class="muted" title="${esc(x.v.obs)}">· ${esc(x.v.obs.length > 40 ? x.v.obs.slice(0, 39) + '…' : x.v.obs)}</span>` : '') : ` <span class="muted">${x.ok}/${x.n}${x.cur ? ` · ${x.cur} en curso` : ''}</span>`;
    h += `<tr><td class="muted">${i + 1}</td><td><b>${esc(x.e.n)}</b> <small class="muted">· ${SALA_AMB[x.e.a]}</small></td>
      <td><div class="salabar"><div style="width:${(x.p * 100).toFixed(1)}%;background:${x.p >= 1 ? SALA_COL.ok : SALA_COL.cur}"></div></div><small>${fmt(x.p * 100)} %</small>${det}</td>
      <td>${estP(x)}</td><td>${x.ini ? fechaCorta(x.ini) : '–'}</td><td>${x.fin ? fechaCorta(x.fin) : '–'}</td>
      ${ro ? '' : `<td style="white-space:nowrap">${x.e.a === 'gral' ? `<button class="btn sm ghost" data-sg="${x.e.k}">Cargar avance</button>` : `<button class="btn sm ghost" data-st="${x.e.k}">Marcar todas…</button>`}</td>`}</tr>`;
  });
  h += `</tbody></table></div><p class="hint">Cada etapa pesa lo mismo en el avance del edificio (${SALA_ET.length} etapas). Las de bases y columnas avanzan por zapata (cada columna arranca de su zapata) y las del encadenado inferior por viga; el resto se carga con un % de avance hasta darla por terminada.</p></div>`;
  // matrices por zapata y por viga
  const tipoDe = (els) => (els === SALA_ZAP ? 'zap' : 'viga');
  const selBar = (tipo, els) => { if (ro) return ''; const sel = salaSel[tipo], n = sel.size;
    return `<div class="salasel" data-tipo="${tipo}"><span class="muted">Elegí ${tipo === 'zap' ? 'zapatas' : 'vigas'}:</span>${els.map((x) => `<button class="ssel ${sel.has(x.id) ? 'on' : ''}" data-ss="${tipo}|${x.id}">${x.id}</button>`).join('')}
      <button class="btn sm ghost" data-sa="${tipo}|all">${n === els.length ? 'Ninguna' : 'Todas'}</button><button class="btn sm ${n ? 'pri' : 'dis'}" data-sm2="${tipo}" ${n ? '' : 'disabled'}>Cargar avance${n ? ` (${n})` : ''}</button></div>`; };
  const matriz = (ets, els, tit, lbl) => `<div class="card tblcard" style="margin-bottom:14px"><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><h3 style="margin:0">${tit}</h3>${selBar(tipoDe(els), els)}</div><div class="tblwrap"><table class="tbl ftbl salamx"><thead><tr><th>Etapa</th>${els.map((e) => `<th class="fc ${!ro ? 'shd' : ''} ${salaSel[tipoDe(els)].has(e.id) ? 'on' : ''}" ${ro ? '' : `data-ss="${tipoDe(els)}|${e.id}" title="Tocá para elegir ${e.id} y cargar varias juntas"`}>${lbl(e)}</th>`).join('')}</tr></thead><tbody>
    ${ets.map((e, i) => `${i && e.g !== ets[i - 1].g ? `<tr class="salagr"><td colspan="${els.length + 1}">${esc(e.g)}${e.g === 'Columnas superiores' ? ' · después del encadenado inferior, atajan la mampostería' : ''}</td></tr>` : ''}<tr><td><b>${esc(e.n)}</b></td>${els.map((x) => { const v = salaAv(e.k, x.id), est = v.ok ? 'ok' : v.ini ? 'cur' : '';
      const tit2 = `${x.id} · ${e.n}${v.ini ? ' · inicio ' + fechaCorta(v.ini) : ''}${v.ok && v.fin ? ' · fin ' + fechaCorta(v.fin) : ''}${v.obs ? ' · ' + v.obs : ''}`;
      return `<td class="fc"><button class="smx ${est}" ${ro ? 'disabled' : ''} data-sc="${e.k}|${x.id}" title="${esc(tit2)}${ro ? '' : est === 'ok' ? ' · tocá para corregir' : est === 'cur' ? ' · tocá para finalizar hoy' : ' · tocá para iniciar hoy'}">${v.ok ? `✓<small>${fechaCorta(v.fin || v.ini).slice(0, 5)}</small>` : v.ini ? `▶<small>${fechaCorta(v.ini).slice(0, 5)}</small>` : '·'}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table></div></div>`;
  h += matriz(zEts, SALA_ZAP, 'Bases y columnas por zapata', (z) => `${z.id}<small>${z.t}</small>`);
  h += matriz(vEts, SALA_VIG, 'Encadenado inferior por viga de fundación', (g) => `${g.id}<small>${g.cs[0]}–${g.cs[g.cs.length - 1]}</small>`);
  if (!ro) h += `<p class="hint">En las tablas: un toque en <b>·</b> inicia la etapa con fecha de hoy, un toque en <b>▶</b> la finaliza hoy y un toque en <b>✓</b> abre la carga para corregir fechas, agregar una observación o quitar el registro. <b>Marcar todas…</b> carga la misma fecha a todas las zapatas o vigas juntas. Para trabajar varias a la vez, elegilas arriba de cada tabla (o tocando su encabezado) y usá <b>Cargar avance</b>: cambiás varias etapas de todas las elegidas en un solo paso.</p>`;
  el.innerHTML = h; Charts.bindTips(el);
  $$('[data-sm]', el).forEach((b) => { b.onclick = () => { try { localStorage.setItem('sala3d', b.dataset.sm); } catch (_) { /* sin storage */ } vSala(el); }; });
  if (salaModo() === '3d') sala3dMontar(el, I);
  if (ro) return;
  $$('[data-sc]', el).forEach((b) => { b.onclick = () => { const [k, x] = b.dataset.sc.split('|'); salaToque(k, x); }; });
  $$('[data-sg]', el).forEach((b) => { b.onclick = () => salaEditGral(b.dataset.sg); });
  $$('[data-st]', el).forEach((b) => { b.onclick = () => salaTodas(b.dataset.st); });
  $$('[data-ss]', el).forEach((b) => { b.onclick = () => { const [t, x] = b.dataset.ss.split('|'), S2 = salaSel[t]; if (S2.has(x)) S2.delete(x); else S2.add(x); vSala(el); }; });
  $$('[data-sa]', el).forEach((b) => { b.onclick = () => { const t = b.dataset.sa.split('|')[0], ids = (t === 'zap' ? SALA_ZAP : SALA_VIG).map((q) => q.id); salaSel[t] = salaSel[t].size === ids.length ? new Set() : new Set(ids); vSala(el); }; });
  $$('[data-sm2]', el).forEach((b) => { b.onclick = () => salaEditVarios(b.dataset.sm2, [...salaSel[b.dataset.sm2]]); });
  $$('[data-sz]', el).forEach((g) => { g.onclick = () => salaEditElem('zap', g.dataset.sz); });
  $$('[data-sv]', el).forEach((g) => { g.onclick = () => salaEditElem('viga', g.dataset.sv); });
}
// ---- carga ----
function salaSet(k, x, ch, msg) {
  const A = salaS().av, key = k + '|' + x, v = Object.assign({}, A[key]);
  ['ini', 'fin', 'obs', 'pct'].forEach((f) => { if (f in ch) { if (ch[f] || ch[f] === 0) v[f] = ch[f]; else delete v[f]; } });
  if ('ok' in ch) { if (ch.ok) { v.ok = true; v.fin = v.fin || today(); v.ini = v.ini || v.fin; } else { delete v.ok; delete v.fin; } }
  if (!v.ok && !v.ini && !v.obs) delete A[key]; else A[key] = v;
  if (msg !== false) commit(msg || `${x === 'G' ? '' : x + ' · '}${SALA_ETN[k].n}: ${v.ok ? 'terminada' : v.ini ? 'en curso' : 'sin registro'} · edificio ${fmt(salaInfo().p * 100)} %`);
}
function salaToque(k, x) {
  if (window.READONLY) return;
  const v = salaAv(k, x);
  if (v.ok) return salaEditCelda(k, x);
  if (v.ini) salaSet(k, x, { ok: true, fin: today() < v.ini ? v.ini : today() });
  else salaSet(k, x, { ini: today() });
}
const salaEstSel = (v) => `<select name="est"><option value="">Pendiente</option><option value="cur" ${v.ini && !v.ok ? 'selected' : ''}>En curso</option><option value="ok" ${v.ok ? 'selected' : ''}>Terminada</option></select>`;
async function salaEditCelda(k, x) {
  const v = salaAv(k, x), e = SALA_ETN[k];
  const res = await modal({ title: `${x} · ${esc(e.n)}`, sub: 'Edificio de O&M',
    body: `<div class="form"><label>Estado${salaEstSel(v)}</label><label>Inicio<input type="date" name="ini" value="${v.ini || today()}"></label><label>Fin<input type="date" name="fin" value="${v.fin || today()}"></label><label class="full">Observación<input name="obs" value="${esc(v.obs || '')}" placeholder="Opcional"></label></div>`,
    buttons: [['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (box) => salaLeer(box)]] });
  if (!res) return;
  salaAplicar(k, x, res);
}
function salaLeer(box) {
  const est = $('[name=est]', box).value, ini = $('[name=ini]', box).value, fin = $('[name=fin]', box).value, obs = ($('[name=obs]', box) || { value: '' }).value.trim();
  const pctI = $('[name=pct]', box), pct = pctI ? Math.max(0, Math.min(100, Number(pctI.value) || 0)) : null;
  if (est && !ini) { toast('Cargá la fecha de inicio', { err: true }); return false; }
  if (est === 'ok' && fin && fin < ini) { toast('La fecha de fin no puede ser anterior al inicio', { err: true }); return false; }
  return { est, ini, fin, obs, pct };
}
function salaAplicar(k, x, r, msg) {
  if (!r.est) { const o = salaS().av; delete o[k + '|' + x]; if (r.obs) o[k + '|' + x] = { obs: r.obs }; if (msg !== false) commit(msg || `${x === 'G' ? '' : x + ' · '}${SALA_ETN[k].n}: sin registro`); return; }
  salaSet(k, x, { ini: r.ini, obs: r.obs, ...(r.pct != null ? { pct: r.est === 'ok' ? 100 : r.pct } : {}), ...(r.est === 'ok' ? { ok: true, fin: r.fin || today() } : { ok: false }) }, msg);
}
async function salaEditGral(k) {
  const v = salaAv(k, 'G'), e = SALA_ETN[k];
  const res = await modal({ title: esc(e.n), sub: `Edificio de O&M · ${esc(e.g)}`,
    body: `<div class="form"><label>Estado${salaEstSel(v)}</label><label>Avance (%)<input type="number" name="pct" min="0" max="100" step="5" value="${v.ok ? 100 : Number(v.pct) || 0}"></label>
      <label>Inicio<input type="date" name="ini" value="${v.ini || today()}"></label><label>Fin<input type="date" name="fin" value="${v.fin || today()}"></label>
      <label class="full">Observación<input name="obs" value="${esc(v.obs || '')}" placeholder="Opcional: frente, sector, faltantes…"></label></div>
      <p class="hint" style="display:block">El % cuenta mientras la etapa está en curso; al marcarla <b>Terminada</b> pasa a 100 %.</p>`,
    buttons: [['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (box) => { const r = salaLeer(box); if (r && r.pct > 0 && !r.est) r.est = 'cur'; if (r && r.est === 'cur' && r.pct >= 100) r.est = 'ok'; return r; }]] });
  if (!res) return;
  salaAplicar(k, 'G', res);
}
async function salaTodas(k) {
  const e = SALA_ETN[k], els = e.a === 'zap' ? SALA_ZAP.map((z) => z.id) : SALA_VIG.map((g) => g.id);
  const res = await modal({ title: esc(e.n), sub: `Marcar ${e.a === 'zap' ? 'las 12 zapatas' : 'las 8 vigas'} juntas`,
    body: `<div class="form"><label>Estado${salaEstSel({})}</label><label>Inicio<input type="date" name="ini" value="${today()}"></label><label>Fin<input type="date" name="fin" value="${today()}"></label><label class="full">Observación<input name="obs" placeholder="Opcional"></label></div>
      <div class="salachk">${els.map((x) => `<label><input type="checkbox" value="${x}" ${salaAv(k, x).ok ? '' : 'checked'}> ${x}${salaAv(k, x).ok ? ' ✓' : salaAv(k, x).ini ? ' ▶' : ''}</label>`).join('')}</div>
      <p class="hint" style="display:block">Se aplica a las tildadas. Las que ya están terminadas vienen sin tildar.</p>`,
    buttons: [['Cancelar', 'btn', () => null], ['Aplicar', 'btn pri', (box) => { const r = salaLeer(box); if (!r) return false; if (!r.est) { toast('Elegí el estado', { err: true }); return false; } r.els = $$('.salachk input:checked', box).map((i) => i.value); if (!r.els.length) { toast('Tildá al menos una', { err: true }); return false; } return r; }]] });
  if (!res) return;
  res.els.forEach((x) => salaAplicar(k, x, res, false));
  commit(`${e.n}: ${res.els.length} ${e.a === 'zap' ? 'zapatas' : 'vigas'} ${res.est === 'ok' ? 'terminadas' : 'en curso'} · edificio ${fmt(salaInfo().p * 100)} %`);
}
// selección de varias zapatas o vigas para cargar su avance juntas (se trabajan a la vez)
const salaSel = { zap: new Set(), viga: new Set() };
async function salaEditVarios(tipo, xs) {
  if (window.READONLY || !xs.length) return;
  const orden = (tipo === 'zap' ? SALA_ZAP : SALA_VIG).map((q) => q.id); xs = orden.filter((x) => xs.includes(x));
  if (xs.length === 1) return salaEditElem(tipo, xs[0]);
  const ets = SALA_ET.filter((e) => e.a === tipo);
  const resu = (k) => { const n = { ok: 0, cur: 0, pend: 0 }; xs.forEach((x) => { const v = salaAv(k, x); n[v.ok ? 'ok' : v.ini ? 'cur' : 'pend']++; });
    return [n.ok && `<span class="smx ok sm">✓ ${n.ok}</span>`, n.cur && `<span class="smx cur sm">▶ ${n.cur}</span>`, n.pend && `<span class="smx sm">· ${n.pend}</span>`].filter(Boolean).join(' '); };
  const res = await modal({ title: `${tipo === 'zap' ? 'Zapatas' : 'Vigas de fundación'} ${xs.join(', ')}`, sub: `Cargar avance de ${xs.length} ${tipo === 'zap' ? 'zapatas' : 'vigas'} juntas`, wide: true,
    body: `<table class="tbl salaed"><thead><tr><th>Etapa</th><th>Ahora</th><th>Nuevo estado</th><th>Inicio</th><th>Fin</th></tr></thead><tbody>${ets.map((e) => `<tr data-k="${e.k}"><td><b>${esc(e.n)}</b></td><td style="white-space:nowrap">${resu(e.k)}</td>
      <td><select name="est"><option value="=">Sin cambios</option><option value="">Pendiente</option><option value="cur">En curso</option><option value="ok">Terminada</option></select></td>
      <td><input type="date" name="ini" value="${xs.map((x) => salaAv(e.k, x).ini).filter(Boolean).sort()[0] || today()}"></td><td><input type="date" name="fin" value="${today()}"></td></tr>`).join('')}</tbody></table>
      <p class="hint" style="display:block">Solo se cambian las etapas donde elijas un estado nuevo, y se aplica igual a ${xs.join(', ')}. Si una ya tenía fecha de inicio, se la respeta al pasarla a terminada.</p>`,
    buttons: [['Cancelar', 'btn', () => null], ['Aplicar', 'btn pri', (box) => {
      const r = $$('tbody tr', box).map((tr) => ({ k: tr.dataset.k, est: $('[name=est]', tr).value, ini: $('[name=ini]', tr).value || today(), fin: $('[name=fin]', tr).value || today() })).filter((x) => x.est !== '=');
      if (!r.length) { toast('Elegí el nuevo estado de al menos una etapa', { err: true }); return false; }
      r.forEach((x) => { if (x.est === 'ok' && x.fin < x.ini) x.ini = x.fin; });
      return r; }]] });
  if (!res) return;
  res.forEach((r) => xs.forEach((x) => { const v = salaAv(r.k, x);
    salaAplicar(r.k, x, { est: r.est, ini: r.est === 'ok' && v.ini && v.ini <= r.fin ? v.ini : r.est === 'cur' && v.ini && !v.ok ? v.ini : r.ini, fin: r.fin, obs: v.obs || '' }, false); }));
  salaSel[tipo] = new Set();
  commit(`${tipo === 'zap' ? 'Zapatas' : 'Vigas'} ${xs.join(', ')}: ${res.map((r) => `${SALA_ETN[r.k].n} ${r.est === 'ok' ? 'terminada' : r.est === 'cur' ? 'en curso' : 'pendiente'}`).join(' · ')} · edificio ${fmt(salaInfo().p * 100)} %`);
}
// todas las etapas de una zapata o una viga juntas (desde la planta)
async function salaEditElem(tipo, x) {
  if (window.READONLY) return;
  const ets = SALA_ET.filter((e) => e.a === tipo), z = SALA_ZAP.find((q) => q.id === x), g = SALA_VIG.find((q) => q.id === x);
  const res = await modal({ title: tipo === 'zap' ? `Zapata ${x}` : `Viga de fundación ${x}`, sub: tipo === 'zap' ? `Tipo ${z.t} · ${fmt(SALA_ZT[z.t] * 100)} × ${fmt(SALA_ZT[z.t] * 100)} cm · columna 18 × 18` : `Tramo ${g.cs.join(' – ')}`, wide: true,
    body: `<table class="tbl salaed"><thead><tr><th>Etapa</th><th>Estado</th><th>Inicio</th><th>Fin</th></tr></thead><tbody>${ets.map((e) => { const v = salaAv(e.k, x);
      return `<tr data-k="${e.k}"><td><b>${esc(e.n)}</b></td><td>${salaEstSel(v)}</td><td><input type="date" name="ini" value="${v.ini || ''}"></td><td><input type="date" name="fin" value="${v.ok ? v.fin || '' : ''}"></td></tr>`; }).join('')}</tbody></table>
      <p class="hint" style="display:block">Si dejás la fecha vacía al cambiar el estado, se carga la de hoy.</p>`,
    buttons: [['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (box) => $$('tbody tr', box).map((tr) => ({ k: tr.dataset.k, est: $('[name=est]', tr).value, ini: $('[name=ini]', tr).value || today(), fin: $('[name=fin]', tr).value || today(), obs: salaAv(tr.dataset.k, x).obs || '' }))]] });
  if (!res) return;
  res.forEach((r) => { const v = salaAv(r.k, x); if (!r.est && !v.ini && !v.ok) return; salaAplicar(r.k, x, r, false); });
  commit(`${tipo === 'zap' ? 'Zapata' : 'Viga'} ${x} actualizada · edificio ${fmt(salaInfo().p * 100)} %`);
}
// ---- exportes ----
async function exportSala() {
  const wb = XLSX.utils.book_new(), I = salaInfo(), est = (v) => (v.ok ? 'Terminada' : v.ini ? 'En curso' : '');
  const a = [['#', 'Grupo', 'Etapa', 'Se carga', 'Terminadas', 'En curso', 'Total', 'Avance %', 'Inicio', 'Fin', 'Observación']];
  I.ets.forEach((x, i) => a.push([i + 1, x.e.g, x.e.n, SALA_AMB[x.e.a], x.ok, x.cur, x.n, Math.round(x.p * 1000) / 10, x.ini, x.fin, x.e.a === 'gral' ? x.v.obs || '' : '']));
  a.push([]); a.push(['', '', 'Avance del edificio %', '', '', '', '', Math.round(I.p * 1000) / 10]);
  const w1 = XLSX.utils.aoa_to_sheet(a); w1['!cols'] = [4, 26, 52, 12, 11, 9, 7, 10, 11, 11, 36].map((w) => ({ wch: w })); XLSX.utils.book_append_sheet(wb, w1, 'Etapas');
  const mx = (ets, els, nom) => { const b = [['Etapa', ...els.flatMap((x) => [x, 'Inicio', 'Fin'])]]; ets.forEach((e) => b.push([e.n, ...els.flatMap((x) => { const v = salaAv(e.k, x); return [est(v), v.ini || '', v.ok ? v.fin || '' : '']; })])); const w = XLSX.utils.aoa_to_sheet(b); w['!cols'] = [44, ...els.flatMap(() => [10, 11, 11])].map((c) => ({ wch: c })); XLSX.utils.book_append_sheet(wb, w, nom); };
  mx(SALA_ET.filter((e) => e.a === 'zap'), SALA_ZAP.map((z) => z.id), 'Zapatas');
  mx(SALA_ET.filter((e) => e.a === 'viga'), SALA_VIG.map((g) => g.id), 'Vigas de fundación');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Edificio OyM ${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel exportado', { action: ['Abrir', () => window.api.openPath(p)] });
}
function printSala() {
  const v = document.createElement('div'); const ro = window.READONLY; window.READONLY = true; vSala(v); window.READONLY = ro;
  $$('.hint', v).forEach((x) => x.remove()); $$('.card', v).forEach((x) => x.classList.add('prday'));
  printHTML(prHead('Edificio de operación y mantenimiento · avance de obra') + v.innerHTML, `Edificio OyM ${today()}.pdf`, true);
  render(false);
}
// ---- Inicio y Avance de obra ----
function salaModHTML() {
  const I = salaInfo(), grupos = [...new Set(SALA_ET.map((e) => e.g))];
  const fila = (g) => { const xs = I.ets.filter((x) => x.e.g === g), p = xs.reduce((a, x) => a + x.p, 0) / xs.length; return `<div class="mrow"><span>${esc(g)}</span><div class="sbt"><div style="width:${(p * 100).toFixed(1)}%;background:#7a5af8"></div></div><b>${fmt(p * 100)}%</b></div>`; };
  return `<div class="card mcard" data-go="sala" title="Ver detalle del edificio"><div class="mh"><div>${Charts.ring(I.p, '#7a5af8', 'edificio')}</div><div><h3>Edificio de O&amp;M</h3><div class="muted">${I.done}/${SALA_ET.length} etapas · ${I.nZH}/${SALA_ZAP.length} zapatas · ${I.nCH}/${SALA_ZAP.length} col. inf. · ${I.nCS}/${SALA_ZAP.length} col. sup.${I.curso.length ? `<br>en curso: ${esc(I.curso[0].e.n)}${I.curso.length > 1 ? ' y ' + (I.curso.length - 1) + ' más' : ''}` : ''}</div></div></div>${grupos.slice(0, 5).map(fila).join('')}</div>`;
}
function salaAvanceHTML() {
  const I = salaInfo();
  return `<h2 class="sech">Edificio de operación y mantenimiento</h2><div class="grid g2 stagger" style="margin-bottom:16px"><div class="card"><h3>Planta de fundaciones</h3><div class="salaplanta">${salaPlantaSVG(I, { ro: true })}</div>
    <div class="kpis k2" style="margin-top:8px">${kpi('Avance del edificio', I.p * 100, '%', 1)}${kpi('Etapas terminadas', I.done, `/ ${SALA_ET.length}`, 0)}${kpi('Zapatas hormigonadas', I.nZH, `/ ${SALA_ZAP.length}`, 0)}${kpi('Columnas inferiores hormigonadas', I.nCH, `/ ${SALA_ZAP.length}`, 0)}${kpi('Columnas superiores hormigonadas', I.nCS, `/ ${SALA_ZAP.length}`, 0)}</div></div>
    <div class="card"><h3>Avance por etapa</h3>${Charts.hbars(I.ets.map((x) => ({ label: x.e.n.length > 40 ? x.e.n.slice(0, 39) + '…' : x.e.n, right: x.e.a === 'gral' ? `${fmt(x.p * 100)} %` : `${x.ok}/${x.n}`, parts: x.e.a === 'gral' ? [{ v: x.p, color: x.p >= 1 ? FCOL.done : FCOL.curso, name: 'Avance' }, { v: 1 - x.p, color: FCOL.pend, name: 'Pendiente' }] : [{ v: x.ok, color: FCOL.done, name: 'Terminado' }, { v: x.cur, color: FCOL.curso, name: 'En curso' }, { v: x.n - x.ok - x.cur, color: FCOL.pend, name: 'Pendiente' }] })), { labelW: 260, rightW: 60 })}${Charts.legend([[FCOL.done, 'Terminado'], [FCOL.curso, 'En curso'], [FCOL.pend, 'Pendiente']])}</div></div>`;
}

// separación de "piso técnico y mampostería" en dos etapas: lo cargado en la etapa vieja pasa a mampostería
function salaMigMamp() {
  if (window.VISOR) return; S.migr = S.migr || {}; if (S.migr.salaMamp) return;
  const A = (S.sala && S.sala.av) || {}; S.migr.salaMamp = true;
  const v = A['piso|G'];
  if (!v || A['mamp|G']) { commit(null); return; }
  A['mamp|G'] = Object.assign({}, v); delete A['piso|G'];
  const ro = window.READONLY; window.READONLY = false;
  try { commit('Edificio O&M: mampostería y piso técnico separados; el avance cargado pasa a mampostería (contrapiso y piso técnico después de la cubierta)'); } finally { window.READONLY = ro; }
}

// 14/12/2026: el encadenado superior pasa a tres etapas (estructura, encofrado y hormigón); las dos primeras se informaron terminadas
function salaMigrCS(st) {
  st.migr = st.migr || {}; if (st.migr.salaCS1214) return; st.migr.salaCS1214 = true;
  st.sala = st.sala || {}; st.sala.av = st.sala.av || {}; const f = '2026-12-14';
  ['armCS|G', 'encCS|G'].forEach((k) => { const v = st.sala.av[k]; if (!(v && v.ok)) st.sala.av[k] = { ini: (v && v.ini) || f, fin: f, ok: true }; });
}
