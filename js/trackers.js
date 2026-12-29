/* PSFV-OBE II · Trackers: recepción de materiales en obra contra el Bill of Materials (BOM) de Trina,
   entregas (remitos / packing lists) con lo declarado, lo recibido conforme y lo dañado, y reclamos al fabricante
   por faltantes, daños y sobrantes. El BOM se agrupa por número de material (el fabricante despacha por código). */
const TRK_CAT = {
  POST: ['Hincas (postes)', '#ec7fd0'], BEAM: ['Vigas (tubo de torsión)', '#5ab8ff'], PURLIN: ['Correas Ω', '#8b9dff'], 'MECH. PARTS': ['Piezas mecánicas', '#f2b33d'],
  BEARING: ['Rodamientos', '#2fc4b2'], FASTENER: ['Bulonería y fijaciones', '#9aa7b8'], 'DRIVE UNIT': ['Motores (slewing drive)', '#ff8f57'], DAMPER: ['Amortiguadores', '#b294ff'],
  TCU: ['TCU (control del tracker)', '#3fb27f'], NCU: ['NCU y estación meteorológica', '#4f8fe6'], ACCESSORIES: ['Accesorios y herramientas', '#c5a17a'], COMPUTER: ['Computadora de control', '#7d8796'],
};
const trkCat = (c) => TRK_CAT[String(c || '').toUpperCase()] || [c || 'Otros', '#9aa7b8'];
const TRK_TIPO = { falt: ['Faltante', 'Shortage'], dan: ['Dañado', 'Damaged'], sobr: ['Sobrante', 'Surplus'], fuera: ['Fuera del BOM', 'Not in BOM'], cod: ['Código equivocado', 'Wrong part'] };
const trkS = () => { S.trackers = S.trackers || {}; const T = S.trackers; T.ent = T.ent || []; T.recl = T.recl || []; if (!T.bom && window.BOM_TRINA) T.bom = window.BOM_TRINA; return T; };
const trkKey = (s) => String(s == null ? '' : s).replace(/\s+/g, '').toUpperCase();

// ---------- lectura del BOM de Trina (Excel) ----------
function trkParseBOM(wb, nombre) {
  const nrm = (s) => String(s == null ? '' : s).toLowerCase().replace(/[\s\n\r]+/g, '').replace(/（/g, '(').replace(/）/g, ')');
  for (const sn of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '', raw: true });
    const hi = rows.findIndex((r) => r.some((c) => nrm(c) === 'materialnumber') && r.some((c) => /^totalamount/.test(nrm(c))));
    if (hi < 0) continue;
    const hd = rows[hi].map(nrm), col = (f) => hd.findIndex(f);
    const C = { dib: col((c) => c === 'drawingnumber'), mat: col((c) => c === 'materialnumber'), cat: col((c) => c === 'category'), desc: col((c) => /description/.test(c)), size: col((c) => c === 'size'),
      matl: col((c) => c === 'material'), trat: col((c) => /surface/.test(c)), largo: col((c) => c === 'length'), peso: col((c) => c === 'weight'), neto: col((c) => c === 'quantity'),
      rep: col((c) => /^spareparts/.test(c)), ext: col((c) => c === 'extraparts'), tot: col((c) => /^totalamount/.test(c)) };
    if (C.mat < 0 || C.tot < 0) continue;
    const num = (v) => { const n = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
    const txt = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    // datos del proyecto (encabezado de Trina): el valor está a la derecha o debajo del rótulo
    const ROT = /projectname|projectno|documentname|documentno|totalamountoftrackers|totalcapacity|designer|uncertain|modification/;
    const dato = (re) => { for (let i = 0; i < hi; i++) { const r = rows[i]; for (let j = 0; j < r.length; j++) if (re.test(nrm(r[j]))) {
      for (let k = j + 1; k < r.length; k++) { const v = txt(r[k]); if (v && !ROT.test(nrm(v))) return v; if (v) break; }
      if (rows[i + 1] && txt(rows[i + 1][j])) return txt(rows[i + 1][j]); } } return ''; };
    // cantidades por tracker de cada tipo (columnas "Quantities for Each type": suelo normal y blando × 1P52/1P26 exterior, borde, interior)
    const TIP = ['1P52|Outer', '1P52|Border', '1P52|Inner', '1P26|Outer', '1P26|Border'], cT = [];
    hd.forEach((c, j) => { const mm = /^1p(52|26)(outer|border|inner)$/.exec(c); if (mm && j > C.tot) cT.push({ j, k: `1P${mm[1]}|${mm[2][0].toUpperCase() + mm[2].slice(1)}` }); });
    const tipos = cT.length === 10 ? cT.map((c, i) => `${c.k}|${i < 5 ? 'N' : 'B'}`) : null;
    const m = new Map();
    rows.slice(hi + 1).forEach((r) => {
      const mat = trkKey(r[C.mat]) || trkKey(r[C.dib]); const tot = num(r[C.tot]), neto = num(r[C.neto]);
      if (!mat || mat === 'NA' || (!tot && !neto)) return;
      const o = m.get(mat) || { k: mat, dib: [], cat: txt(r[C.cat]), desc: txt(r[C.desc]), size: txt(r[C.size]), mat: txt(r[C.matl]), trat: txt(r[C.trat]), largo: num(r[C.largo]) || null, peso: num(r[C.peso]) || null, neto: 0, rep: 0, ext: 0, tot: 0, n: 0 };
      const d = txt(r[C.dib]); if (d && d !== 'NA' && !o.dib.includes(d)) o.dib.push(d);
      o.neto += neto; o.rep += num(r[C.rep]); o.ext += num(r[C.ext]); o.tot += tot || neto; o.n++;
      if (tipos) { const q = cT.map((c) => num(r[c.j])); if (q.some(Boolean)) o.q = (o.q || Array(10).fill(0)).map((v, i) => v + q[i]); }
      if (o.mat === '0') o.mat = ''; if (o.trat === '0') o.trat = '';
      m.set(mat, o);
    });
    if (!m.size) continue;
    const items = [...m.values()];
    return { fuente: nombre || '', hoja: sn, proyecto: dato(/projectname/), nro: dato(/projectno/), doc: dato(/documentno/), nTrk: Number(dato(/totalamountoftrackers/)) || null,
      mw: Number(dato(/totalcapacity/)) || null, fecha: today(), items, ...(tipos ? { tipos } : {}) };
  }
  return null;
}
async function trkImportBOM() {
  if (window.READONLY) return;
  const f = await window.api.pickExcel(); if (!f) return;
  let b; try { b = trkParseBOM(XLSX.read(new Uint8Array(f.data), { type: 'array' }), String(f.path || '').split(/[\\/]/).pop()); } catch (e) { b = null; }
  if (!b) { toast('No encontré el BOM: el Excel tiene que tener las columnas "Material Number" y "Total amount" de Trina', { err: true, ms: 8000 }); return; }
  const T = trkS(), viejo = T.bom;
  const noEsta = viejo ? viejo.items.filter((i) => !b.items.some((x) => x.k === i.k)) : [];
  const ok = await confirmar('Cargar Bill of Materials', `<b>${esc(b.fuente)}</b><br>${b.items.length} materiales${b.proyecto ? ` · ${esc(b.proyecto)}` : ''}${b.nTrk ? ` · ${b.nTrk} trackers` : ''}${b.doc ? ` · ${esc(b.doc)}` : ''}.
    ${viejo ? `<br><br>Reemplaza al BOM actual (${viejo.items.length} materiales). Las entregas y reclamos cargados se conservan.${noEsta.length ? ` <b>${noEsta.length} código${noEsta.length > 1 ? 's' : ''} del BOM anterior no está${noEsta.length > 1 ? 'n' : ''} en el nuevo</b>: lo recibido de ellos queda como "fuera del BOM".` : ''}` : ''}`, 'Cargar BOM');
  if (!ok) return;
  T.bom = b; commit(`BOM de trackers cargado: ${b.items.length} materiales`);
}

// ---------- cálculo ----------
function trkInfo() {
  const T = trkS(), B = T.bom, items = B ? B.items : [], idx = new Map(items.map((i) => [i.k, i]));
  const por = new Map(items.map((i) => [i.k, { it: i, decl: 0, rec: 0, dan: 0, ents: [] }]));
  const difs = [], fuera = new Map(), EQ = trkEquiv();
  T.ent.forEach((e) => (e.lin || []).forEach((l) => {
    // una línea cargada con el número del packing list cuenta para su código del BOM
    const k0 = trkKey(l.mat), k = idx.has(k0) ? k0 : EQ.get(k0) || k0; const decl = Number(l.decl) || 0, rec = Number(l.rec) || 0, dan = Number(l.dan) || 0;
    let o = por.get(k);
    if (!o) { o = fuera.get(k) || { it: { k, desc: l.desc || '', cat: '', tot: 0 }, decl: 0, rec: 0, dan: 0, ents: [], fuera: true }; fuera.set(k, o); }
    o.decl += decl; o.rec += rec; o.dan += dan; o.ents.push({ e, l });
    const base = { ent: e.id, mat: k, e, l, desc: (idx.get(k) || {}).desc || l.desc || '' };
    if (!idx.has(k)) difs.push(Object.assign({ key: `${e.id}|${k}|fuera`, tipo: 'fuera', cant: rec + dan || decl }, base));
    const f = decl - rec - dan;
    if (decl && f > 0.0001) difs.push(Object.assign({ key: `${e.id}|${k}|falt`, tipo: 'falt', cant: f }, base));
    if (decl && f < -0.0001 && idx.has(k)) difs.push(Object.assign({ key: `${e.id}|${k}|sobr`, tipo: 'sobr', cant: -f }, base));
    if (dan > 0) difs.push(Object.assign({ key: `${e.id}|${k}|dan`, tipo: 'dan', cant: dan }, base));
  }));
  const enRecl = new Map(); T.recl.forEach((r) => (r.items || []).forEach((x) => enRecl.set(x.key, r)));
  difs.forEach((d) => { d.recl = enRecl.get(d.key) || null; });
  const mats = [...por.values(), ...fuera.values()].map((o) => {
    const tot = o.it.tot || 0, pend = Math.max(0, tot - o.rec);
    o.tot = tot; o.pend = pend; o.p = tot ? Math.min(1, o.rec / tot) : 0;
    o.est = o.fuera ? 'fuera' : o.rec > tot + 0.0001 ? 'exc' : o.rec >= tot - 0.0001 && tot > 0 ? 'ok' : o.rec > 0 ? 'par' : 'pend';
    o.dif = difs.some((d) => d.mat === o.it.k);
    return o;
  });
  const pesoT = items.reduce((a, i) => a + (i.peso || 0) * i.tot, 0);
  const pesoR = mats.filter((o) => !o.fuera).reduce((a, o) => a + (o.it.peso || 0) * Math.min(o.rec, o.tot), 0);
  const uT = items.reduce((a, i) => a + i.tot, 0), uR = mats.filter((o) => !o.fuera).reduce((a, o) => a + Math.min(o.rec, o.tot), 0);
  const cats = {}; mats.filter((o) => !o.fuera).forEach((o) => { const c = String(o.it.cat || 'Otros').toUpperCase(); const x = (cats[c] = cats[c] || { c, n: 0, ok: 0, pt: 0, pr: 0, ut: 0, ur: 0 });
    x.n++; if (o.est === 'ok' || o.est === 'exc') x.ok++; x.pt += (o.it.peso || 0) * o.tot; x.pr += (o.it.peso || 0) * Math.min(o.rec, o.tot); x.ut += o.tot; x.ur += Math.min(o.rec, o.tot); });
  Object.values(cats).forEach((x) => { x.p = x.pt > 0 ? x.pr / x.pt : x.ut ? x.ur / x.ut : 0; });
  return { T, B, mats, difs, sinRecl: difs.filter((d) => !d.recl && d.tipo !== 'sobr'), cats: Object.values(cats).sort((a, b) => b.pt - a.pt), pesoT, pesoR, p: pesoT ? pesoR / pesoT : uT ? uR / uT : 0, uT, uR,
    nOk: mats.filter((o) => o.est === 'ok' || o.est === 'exc').length, nItems: items.length, abiertos: T.recl.filter((r) => r.estado !== 'resuelto') };
}
const TRK_EST = { ok: ['completo', 'p-done'], exc: ['excedente', 'p-ready'], par: ['parcial', 'p-warn'], pend: ['sin recibir', 'p-prov'], fuera: ['fuera del BOM', 'p-bad'] };
const trkDescH = (i) => `${esc(i.desc || '')}${i.size ? ` <span class="muted">${esc(i.size)}</span>` : ''}${i.largo ? ` <span class="muted">· ${fmt(i.largo)} mm</span>` : ''}`;
const trkKg = (kg) => (kg >= 10000 ? `${fmt(kg / 1000, 1)} t` : `${fmt(kg)} kg`);

// ---------- sin BOM ----------
function trkSinBOM(el) {
  actions([['Cargar BOM (Excel)', 'btn pri', trkImportBOM]]);
  el.innerHTML = `<div class="card empty" style="padding:34px"><b>Falta el Bill of Materials del fabricante</b><p class="muted" style="max-width:560px;margin:8px auto 16px">Cargá el Excel del BOM de Trina (hoja con las columnas <i>Material Number</i>, <i>Quantity</i>, <i>Spare Parts</i> y <i>Total amount</i>). Con él se controla cada entrega que llega a obra.</p>${window.READONLY ? '' : '<button class="btn pri" id="tBom">Cargar BOM (Excel)</button>'}</div>`;
  const b = $('#tBom', el); if (b) b.onclick = trkImportBOM;
}

// ---------- vista: recepción de materiales (estado por material) ----------
const trkUI = { cat: 'all', est: 'all', q: '' };
function vTrkRec(el) {
  const I = trkInfo(); if (!I.B) return trkSinBOM(el);
  actions([['Por contenedor', 'btn', () => trpReporte('cont')], ['Por PL', 'btn', () => trpReporte('pl')], ['Exportar Excel', 'btn', trkExport], ['Importar packing list…', 'btn', () => trkImportPL()], ['+ Recepción', 'btn pri', () => trkEditEnt(null)]]);
  const q = trkUI.q.toLowerCase();
  const list = I.mats.filter((o) => (trkUI.cat === 'all' || String(o.it.cat).toUpperCase() === trkUI.cat)
    && (trkUI.est === 'all' || (trkUI.est === 'dif' ? o.dif : trkUI.est === 'falta' ? o.est === 'pend' || o.est === 'par' : o.est === trkUI.est))
    && (!q || `${o.it.k} ${o.it.desc} ${o.it.size} ${(o.it.dib || []).join(' ')}`.toLowerCase().includes(q)));
  const B = I.B, nEnt = I.T.ent.length, ult = I.T.ent.map((e) => e.fecha).sort().pop();
  let h = `<div class="grid trktop stagger" style="margin-bottom:14px">
    <div class="card tile"><div>${Charts.ring(I.p, '#3fb27f', 'recibido')}</div><div><h3 style="margin-bottom:6px">Materiales de trackers</h3>
      <div class="kpis k1" style="gap:6px">${kpi('Recibido (por peso)', I.pesoR / 1000, ` / ${fmt(I.pesoT / 1000, 1)} t`, 1)}${kpi('Códigos completos', I.nOk, ` / ${I.nItems}`, 0)}</div>
      <div class="muted" style="margin-top:8px;font-size:12.5px">${nEnt ? `${nEnt} entrega${nEnt > 1 ? 's' : ''} registrada${nEnt > 1 ? 's' : ''} · última ${fechaCorta(ult)}` : 'Todavía no se registraron entregas'}<br>BOM ${esc(B.doc || B.fuente || '')}${B.proyecto ? ` · ${esc(B.proyecto)}` : ''}${B.nTrk ? ` · ${B.nTrk} trackers` : ''}</div></div></div>
    <div class="card"><h3>Por tipo de material</h3><div class="trkcats">${I.cats.map((x) => { const [n, c] = trkCat(x.c); return `<button class="trkcat ${trkUI.cat === x.c ? 'on' : ''}" data-cat="${esc(x.c)}" title="${esc(n)}: ${x.ok} de ${x.n} códigos completos · ${trkKg(x.pr)} de ${trkKg(x.pt)} · tocá para filtrar"><span><i style="background:${c}"></i>${esc(n)}</span><div class="sbt"><div style="width:${(x.p * 100).toFixed(1)}%;background:${c}"></div></div><b>${fmt(x.p * 100)}%</b></button>`; }).join('')}</div></div>
    <div class="card trkalert">${I.sinRecl.length ? `<div class="alert error"><div><b>${I.sinRecl.length} diferencia${I.sinRecl.length > 1 ? 's' : ''} sin reclamar</b><br>Faltantes, dañados o códigos fuera del BOM de las entregas.<br><button class="btn sm" data-go="trecl" style="margin-top:6px">Ver y reclamar</button></div></div>` : '<div class="alert ok"><div><b>Sin diferencias pendientes de reclamo</b></div></div>'}
      ${I.abiertos.length ? `<div class="alert aviso" style="margin-top:8px"><div><b>${I.abiertos.length} reclamo${I.abiertos.length > 1 ? 's' : ''} abierto${I.abiertos.length > 1 ? 's' : ''}</b> a Trina: ${I.abiertos.map((r) => esc(r.num)).join(', ')}</div></div>` : ''}</div></div>
    <div class="tools"><div class="seg" id="tE"><button data-v="all">Todos</button><button data-v="falta">Falta recibir</button><button data-v="ok">Completos</button><button data-v="dif">Con diferencias</button><button data-v="exc">Excedentes</button>${I.mats.some((o) => o.fuera) ? '<button data-v="fuera">Fuera del BOM</button>' : ''}</div>
    ${trkUI.cat !== 'all' ? `<button class="chip" id="tCat0" title="Quitar filtro">${esc(trkCat(trkUI.cat)[0])} ✕</button>` : ''}<span class="muted">${list.length} códigos</span><span class="sp"></span><input type="search" id="tQ" placeholder="Buscar código, descripción, plano…" value="${esc(trkUI.q)}" style="width:240px"></div>
    <div class="tblwrap"><table class="tbl trktbl"><thead><tr><th>Código</th><th>Descripción</th><th>Tipo</th><th class="n" title="Cantidad del BOM incluidos repuestos (spare) y extras">BOM total</th><th class="n">Recibido</th><th class="n">Dañado</th><th class="n">Falta</th><th style="width:150px">Avance</th><th>Estado</th></tr></thead><tbody>`;
  list.forEach((o) => { const [cn, cc] = trkCat(o.it.cat), [en, ec] = TRK_EST[o.est];
    h += `<tr data-k="${esc(o.it.k)}" class="trow"><td class="mono">${esc(o.it.k)}${o.it.dib && o.it.dib.length ? `<small class="muted" style="display:block">${esc(o.it.dib[0])}${o.it.dib.length > 1 ? ' +' + (o.it.dib.length - 1) : ''}</small>` : ''}</td><td>${trkDescH(o.it)}</td>
      <td><span class="tcat"><i style="background:${cc}"></i>${esc(cn)}</span></td><td class="n">${o.fuera ? '–' : fmt(o.tot)}</td><td class="n"><b>${fmt(o.rec)}</b></td><td class="n ${o.dan ? 'tneg' : 'muted'}">${o.dan ? fmt(o.dan) : '–'}</td><td class="n">${o.fuera ? '–' : o.pend ? fmt(o.pend) : '<span class="muted">0</span>'}</td>
      <td><div class="sbt"><div style="width:${(o.p * 100).toFixed(1)}%;background:${o.est === 'ok' || o.est === 'exc' ? '#2f9e5b' : '#f5a524'}"></div></div><small class="muted">${fmt(o.p * 100)} %</small></td>
      <td><span class="pill ${ec}">${en}</span>${o.dif ? ' <span class="pill p-bad" title="Hay faltantes o dañados en alguna entrega">dif.</span>' : ''}</td></tr>`; });
  h += `</tbody></table>${list.length ? '' : '<div class="empty"><b>Sin resultados</b></div>'}</div>
    <p class="hint">El total del BOM incluye los repuestos (<i>spare parts</i>) y extras que manda Trina. <b>Recibido</b> es lo que llegó conforme; lo dañado no cuenta como recibido y queda para reclamar. El avance general se mide por peso. Tocá un código para ver en qué entregas llegó.</p>`;
  el.innerHTML = h;
  segBind('#tE', trkUI.est, (v) => { trkUI.est = v; render(false); });
  searchBind('#tQ', (v) => { trkUI.q = v; });
  $$('.trkcat', el).forEach((b) => { b.onclick = () => { trkUI.cat = trkUI.cat === b.dataset.cat ? 'all' : b.dataset.cat; render(false); }; });
  const c0 = $('#tCat0', el); if (c0) c0.onclick = () => { trkUI.cat = 'all'; render(false); };
  $$('[data-go]', el).forEach((b) => { b.onclick = () => go(b.dataset.go); });
  $$('tr.trow', el).forEach((tr) => { tr.onclick = () => trkVerMat(tr.dataset.k); });
}
function trkVerMat(k) {
  const I = trkInfo(), o = I.mats.find((x) => x.it.k === k); if (!o) return;
  const ds = I.difs.filter((d) => d.mat === k);
  modal({ title: `${k} · ${o.it.desc || ''}`, sub: `${esc(trkCat(o.it.cat)[0])}${o.it.size ? ' · ' + esc(o.it.size) : ''}${o.it.largo ? ` · ${fmt(o.it.largo)} mm` : ''}${o.it.peso ? ` · ${fmt(o.it.peso, 2)} kg c/u` : ''}${o.it.dib && o.it.dib.length ? ' · plano ' + o.it.dib.map(esc).join(', ') : ''}`, wide: true,
    body: `<div class="kpis k4" style="margin-bottom:12px">${kpi('BOM neto', o.it.neto || 0, '', 0)}${kpi('Repuestos + extra', (o.it.rep || 0) + (o.it.ext || 0), '', 0)}${kpi('Recibido', o.rec, ` / ${fmt(o.tot)}`, 0)}${kpi('Falta', o.pend, '', 0)}</div>
      <table class="tbl"><thead><tr><th>Fecha</th><th>Remito / packing list</th><th>Transporte</th><th class="n">Declarado</th><th class="n">Recibido</th><th class="n">Dañado</th><th>Observación</th></tr></thead><tbody>
      ${o.ents.map(({ e, l }) => `<tr><td>${fechaCorta(e.fecha)}</td><td>${esc(e.remito || '–')}</td><td>${esc(e.cont || '')}</td><td class="n">${fmt(l.decl)}</td><td class="n">${fmt(l.rec)}</td><td class="n ${l.dan ? 'tneg' : ''}">${l.dan ? fmt(l.dan) : '–'}</td><td>${esc(l.obs || '')}</td></tr>`).join('') || '<tr><td colspan="7" class="muted" style="padding:14px">Todavía no llegó en ninguna entrega.</td></tr>'}</tbody></table>
      ${ds.length ? `<h4 style="margin:14px 0 6px">Diferencias</h4>${ds.map((d) => `<div>${TRK_TIPO[d.tipo][0]}: <b>${fmt(d.cant)}</b> · remito ${esc(d.e.remito || '–')} (${fechaCorta(d.e.fecha)}) · ${d.recl ? `reclamo <b>${esc(d.recl.num)}</b> (${d.recl.estado})` : '<span class="tneg">sin reclamar</span>'}</div>`).join('')}` : ''}`,
    buttons: [['Cerrar', 'btn', () => true]] });
}

// ---------- entregas ----------
function trkEntResumen(e, I) {
  const ds = I.difs.filter((d) => d.ent === e.id && d.tipo !== 'sobr');
  return { n: (e.lin || []).length, piezas: (e.lin || []).reduce((a, l) => a + (Number(l.rec) || 0), 0), ds };
}
// Entregas y reclamos van juntos: pestañas arriba de las dos vistas
function trkEntTabs(I, v) {
  const p = I.difs.filter((d) => !d.recl).length, b = trkS().recl.filter((r) => r.estado !== 'resuelto').length;
  return `<div class="tools"><div class="seg" id="tEntTab"><button data-v="tent" class="${v === 'tent' ? 'on' : ''}">Entregas y remitos</button><button data-v="trecl" class="${v === 'trecl' ? 'on' : ''}">Reclamos al fabricante${p || b ? ` <span class="pill ${p ? 'p-bad' : 'p-warn'}" style="margin-left:4px">${p ? p + ' sin reclamar' : b + ' abiertos'}</span>` : ''}</button></div></div>`;
}
const trkEntTabsBind = (el) => $$('#tEntTab button', el).forEach((b) => { b.onclick = () => { if (b.dataset.v !== view) go(b.dataset.v); }; });
function vTrkEnt(el) {
  const I = trkInfo(); if (!I.B) return trkSinBOM(el);
  actions([['Por contenedor', 'btn', () => trpReporte('cont')], ['Por PL', 'btn', () => trpReporte('pl')], ['Exportar Excel', 'btn', trkExport], ['Importar packing list…', 'btn', () => trkImportPL()], ['+ Recepción', 'btn pri', () => trkEditEnt(null)]]);
  const es = I.T.ent.slice().sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || (b._o || 0) - (a._o || 0));
  el.innerHTML = `${trkEntTabs(I, 'tent')}<div class="tblwrap"><table class="tbl"><thead><tr><th>Fecha</th><th>Remito / packing list</th><th>Contenedor / camión</th><th>Recibió</th><th class="n">Ítems</th><th class="n">Paquetes</th><th class="n">Unid. declaradas</th><th class="n">Recibidas OK</th><th class="n">Dañadas</th><th>Control</th><th></th></tr></thead><tbody>
    ${es.map((e) => { const r = trkEntResumen(e, I), sr = r.ds.filter((d) => !d.recl), L = e.lin || [], sm = (f) => L.reduce((a, l) => a + (Number(l[f]) || 0), 0), pq = L.reduce((a, l) => a + (l.paq || []).reduce((q, x) => q + (Number(x.n) || 0), 0), 0);
      return `<tr data-id="${e.id}" class="trow"><td>${fechaCorta(e.fecha)}</td><td><b>${esc(e.remito || '–')}</b>${e.obs ? `<small class="muted" style="display:block">${esc(e.obs)}</small>` : ''}</td><td>${esc(e.cont || '')}${e.transp ? `<small class="muted" style="display:block">${esc(e.transp)}</small>` : ''}</td><td>${esc(e.resp || '')}</td>
        <td class="n">${r.n}</td><td class="n">${pq ? fmt(pq) : '–'}</td><td class="n">${fmt(sm('decl'))}</td><td class="n">${fmt(sm('rec'))}</td><td class="n">${sm('dan') ? fmt(sm('dan')) : '–'}</td>
        <td>${r.ds.length ? `<span class="pill p-bad">${r.ds.length} diferencia${r.ds.length > 1 ? 's' : ''}</span>${sr.length ? ' <small class="tneg">sin reclamar</small>' : ' <small class="muted">reclamadas</small>'}` : '<span class="pill p-done">✓ conforme</span>'}</td>
        <td style="white-space:nowrap"><button class="btn sm ghost" data-a="pdf" title="Constancia de recepción en PDF">PDF</button>${window.READONLY ? '' : '<button class="btn sm ghost" data-a="e">✎</button>'}</td></tr>`; }).join('') || '<tr><td colspan="11" class="muted" style="padding:20px">Todavía no se registraron entregas. Usá <b>+ Recepción</b> o <b>Importar packing list…</b></td></tr>'}
    ${es.length ? (() => { const all = es.flatMap((e) => e.lin || []), sm = (f) => all.reduce((a, l) => a + (Number(l[f]) || 0), 0), pq = all.reduce((a, l) => a + (l.paq || []).reduce((q, x) => q + (Number(x.n) || 0), 0), 0);
      return `<tr class="ttot"><td colspan="4"><b>Total ${es.length} entrega${es.length > 1 ? 's' : ''}</b></td><td class="n"><b>${new Set(all.map((l) => trkKey(l.mat))).size}</b></td><td class="n"><b>${pq ? fmt(pq) : '–'}</b></td><td class="n"><b>${fmt(sm('decl'))}</b></td><td class="n"><b>${fmt(sm('rec'))}</b></td><td class="n"><b>${sm('dan') ? fmt(sm('dan')) : '–'}</b></td><td colspan="2"></td></tr>`; })() : ''}
    </tbody></table></div>
    <div class="card" style="margin-top:16px"><h3>Cómo controlar una entrega</h3><ol class="hlist"><li>Con el remito o el <i>packing list</i> en mano, tocá <b>+ Recepción</b> (o <b>Importar packing list…</b> en PDF o Excel; podés elegir varios a la vez, uno por camión: se cargan solos los códigos y cantidades declaradas, y los números de material que Trina cambió se cruzan con el BOM por número de plano).</li>
      <li>Por cada código, cargá lo <b>declarado</b> en el remito, lo que <b>contaste</b> conforme y lo que llegó <b>dañado</b>. Si coincide, el botón <b>= declarado</b> lo completa.</li>
      <li>Las diferencias (faltantes, dañados, códigos que no están en el BOM) quedan marcadas y pasan a <b>Reclamos al fabricante</b>, desde donde se arma el reporte para Trina.</li></ol></div>`;
  $$('tr.trow', el).forEach((tr) => { tr.onclick = (ev) => { const a = ev.target.closest('[data-a]'); if (a && a.dataset.a === 'pdf') return trkPdfEnt(tr.dataset.id); trkEditEnt(tr.dataset.id); }; });
  trkEntTabsBind(el);
}
// formulario de una entrega: encabezado del remito y una línea por código
async function trkEditEnt(id, pre) {
  const I = trkInfo(), T = I.T, e0 = id ? T.ent.find((x) => x.id === id) : null;
  if (window.READONLY) { if (e0) trkPdfEnt(id); return; }
  const idx = new Map(I.B.items.map((i) => [i.k, i])), est = new Map(I.mats.map((o) => [o.it.k, o]));
  const e = e0 ? JSON.parse(JSON.stringify(e0)) : Object.assign({ fecha: today(), remito: '', cont: '', transp: '', resp: '', obs: '', lin: [] }, pre || {});
  const EQ = trkEquiv(), opt = I.B.items.map((i) => `<option value="${esc(i.k)}">${esc(i.desc)}${i.size ? ' ' + esc(i.size) : ''}${i.largo ? ' · ' + i.largo + ' mm' : ''}${(i.dib || [])[0] ? ' · ' + esc(i.dib[0]) : ''}</option>`).join('')
    + [...EQ.entries()].map(([c, k]) => { const i = idx.get(k); return `<option value="${esc(c)}">código del packing list → BOM ${esc(k)} · ${esc(i ? i.desc : '')}${i && i.dib && i.dib[0] ? ' · ' + esc(i.dib[0]) : ''}</option>`; }).join('');
  // un código puede venir en varios paquetes: cada fila es un paquete o grupo de paquetes (cantidad × unidades por paquete); al guardar se suman por código
  const filas0 = []; (e.lin || []).forEach((l) => { if (l.paq && l.paq.length) l.paq.forEach((q) => filas0.push(Object.assign({ mat: l.mat, plc: l.plc, desc: l.desc }, q))); else filas0.push(l); });
  const fila = (l) => { const k = trkKey(l.mat), it = idx.get(k), o = est.get(k), propio = e0 && (e0.lin || []).find((x) => trkKey(x.mat) === k);
    const pend = o ? Math.max(0, o.tot - o.rec + (propio ? Number(propio.rec) || 0 : 0)) : null;
    return `<tr data-k="${esc(k)}" data-plc="${esc(l.plc || '')}"><td class="mono">${esc(k)}${it ? '' : ' <span class="pill p-bad">fuera del BOM</span>'}</td><td>${it ? trkDescH(it) : `<input type="text" class="tl-desc" value="${esc(l.desc || '')}" placeholder="Descripción del remito"><select class="tl-asoc" title="Si es un número nuevo de Trina para un material del BOM, elegilo acá: queda registrado como &quot;en packing list&quot;"><option value="">Asociar a un material del BOM…</option>${optAsoc}</select>`}${l.plc ? `<small class="muted" style="display:block">en packing list: <span class="mono">${esc(l.plc)}</span></small>` : ''}<small class="muted" style="display:block">${it ? `falta recibir ${fmt(pend)} de ${fmt(it.tot)}` : ''}</small></td>
      <td class="tl-pqc"><input type="number" class="tl-pq" min="0" step="1" value="${l.n || ''}" placeholder="–" title="Cantidad de paquetes"><span>×</span><input type="number" class="tl-up" min="0" step="1" value="${l.u || ''}" placeholder="–" title="Unidades por paquete"></td>
      <td><input type="number" class="tl-decl" min="0" step="1" value="${l.decl ?? ''}"></td><td><input type="number" class="tl-rec" min="0" step="1" value="${l.rec ?? ''}"></td><td><input type="number" class="tl-dan" min="0" step="1" value="${l.dan || ''}" placeholder="0"></td>
      <td class="tl-dif"></td><td><input type="text" class="tl-obs" value="${esc(l.obs || '')}" placeholder="Opcional"></td><td><button class="btn sm ghost tl-eq" title="Recibido = declarado">=</button><button class="btn sm ghost tl-dup" title="Otro paquete de este código">+📦</button><button class="btn sm ghost tl-x" title="Quitar">✕</button></td></tr>`; };
  // desplegable para asociar un número desconocido a un material del BOM (por descripción, sección, largo y plano)
  const cats = [...new Set(I.B.items.map((i) => i.cat))], optAsoc = cats.map((c) => `<optgroup label="${esc(trkCat(c)[0] || c)}">${I.B.items.filter((i) => i.cat === c).map((i) => `<option value="${esc(i.k)}">${esc(i.desc)}${i.size ? ' ' + esc(i.size) : ''}${i.largo ? ' · ' + fmt(i.largo) + ' mm' : ''}${(i.dib || [])[0] ? ' · ' + esc(i.dib[0]) : ''} · ${esc(i.k)}</option>`).join('')}</optgroup>`).join('');
  setTimeout(() => trkEntBind(fila), 30);
  const res = await modal({ title: e0 ? `Entrega ${e0.remito || ''}` : 'Recepción de materiales de trackers', sub: 'Controlá cada código contra el remito o packing list de Trina', wide: true,
    body: `<div class="form"><label>Fecha<input type="date" id="teF" value="${e.fecha}"></label><label>Remito / packing list N°<input type="text" id="teR" value="${esc(e.remito || '')}" placeholder="ej. PL-498P26050-012"></label>
      <label>Contenedor / patente<input type="text" id="teC" value="${esc(e.cont || '')}" placeholder="ej. MSKU 123456-7"></label><label>Transporte<input type="text" id="teT" value="${esc(e.transp || '')}"></label>
      <label>Recibió<input type="text" id="teP" value="${esc(e.resp || '')}"></label><label>Observación<input type="text" id="teO" value="${esc(e.obs || '')}" placeholder="Estado general, embalaje, precintos…"></label></div>
      <div class="trkadd"><input type="text" id="teQ" list="teL" placeholder="Agregar código: escribí el número de material o la descripción…" autocomplete="off"><datalist id="teL">${opt}</datalist><button class="btn sm" id="teA">Agregar</button><button class="btn sm ghost" id="teEq" title="Completa lo recibido con lo declarado en todas las líneas vacías">Recibido = declarado en todo</button></div>
      <div class="tblwrap" style="max-height:46vh"><table class="tbl trkent"><thead><tr><th>Código</th><th>Descripción</th><th class="n" title="Cantidad de paquetes × unidades por paquete">Paquetes × unid.</th><th class="n">Declarado</th><th class="n">Recibido OK</th><th class="n">Dañado</th><th>Diferencia</th><th>Observación</th><th></th></tr></thead><tbody id="teB">${filas0.map(fila).join('')}</tbody></table></div>
      <div id="teTot" class="tetot"></div><div id="teS" class="muted" style="margin-top:6px"></div>`,
    buttons: (e0 ? [['Eliminar', 'btn danger', () => 'del']] : []).concat([['Cancelar', 'btn', () => null], ['Guardar entrega', 'btn pri', (box) => {
      const rows = $$('#teB tr', box).map((tr) => ({ mat: tr.dataset.k, plc: tr.dataset.plc || '', n: Number($('.tl-pq', tr).value) || 0, u: Number($('.tl-up', tr).value) || 0, decl: Number($('.tl-decl', tr).value) || 0, rec: Number($('.tl-rec', tr).value) || 0, dan: Number($('.tl-dan', tr).value) || 0, obs: $('.tl-obs', tr).value.trim(),
        desc: idx.has(tr.dataset.k) ? '' : ($('.tl-desc', tr) || { value: '' }).value.trim() })).filter((l) => l.decl || l.rec || l.dan);
      const G = new Map(); rows.forEach((r) => { const g = G.get(r.mat) || []; g.push(r); G.set(r.mat, g); });
      const lin = [...G.entries()].map(([mat, g]) => { const sum = (f) => g.reduce((a, r) => a + r[f], 0), plc = [...new Set(g.flatMap((r) => r.plc.split(/,\s*/)).filter(Boolean))].join(', '), obs = [...new Set(g.map((r) => r.obs).filter(Boolean))].join(' · '), desc = g.map((r) => r.desc).find(Boolean);
        const o = { mat, ...(plc ? { plc } : {}), decl: sum('decl'), rec: sum('rec'), dan: sum('dan'), obs, ...(desc ? { desc } : {}) };
        if (g.length > 1 || g.some((r) => r.n || r.u)) o.paq = g.map((r) => Object.assign({ decl: r.decl, rec: r.rec, dan: r.dan }, r.n ? { n: r.n } : {}, r.u ? { u: r.u } : {}, r.obs ? { obs: r.obs } : {}));
        return o; });
      if (!lin.length) { toast('Agregá al menos un código con cantidades', { err: true }); return false; }
      return { fecha: $('#teF', box).value || today(), remito: $('#teR', box).value.trim(), cont: $('#teC', box).value.trim(), transp: $('#teT', box).value.trim(), resp: $('#teP', box).value.trim(), obs: $('#teO', box).value.trim(), lin };
    }]]) });
  if (res === 'del') {
    const enR = T.recl.filter((r) => (r.items || []).some((x) => x.ent === id));
    if (await confirmar('Eliminar entrega', `Se borra la entrega ${esc(e0.remito || '')} con sus ${(e0.lin || []).length} códigos.${enR.length ? ` Está citada en ${enR.map((r) => esc(r.num)).join(', ')}.` : ''}`, 'Eliminar', 'btn danger')) { T.ent = T.ent.filter((x) => x.id !== id); commit(`Entrega ${e0.remito || ''} eliminada`); }
    return;
  }
  if (!res) return;
  if (e0) Object.assign(e0, res); else T.ent.push(Object.assign({ id: uid('te'), _o: Date.now() }, res));
  const I2 = trkInfo(), ent = e0 || T.ent[T.ent.length - 1], nd = I2.difs.filter((d) => d.ent === ent.id && d.tipo !== 'sobr').length;
  commit(`Entrega ${res.remito || fechaCorta(res.fecha)}: ${res.lin.length} códigos${nd ? ` · ${nd} diferencia${nd > 1 ? 's' : ''} para reclamar` : ' · conforme'}`);
  if (nd) toast(`${nd} diferencia${nd > 1 ? 's' : ''} registrada${nd > 1 ? 's' : ''}: quedan en Reclamos al fabricante`, { action: ['Ver', () => go('trecl')], ms: 9000 });
}
function trkEntBind(fila) {
  const box = $('#modal'); if (!box || !$('#teB', box)) return;
  const upd = () => {
    let nOk = 0, nDif = 0;
    $$('#teB tr', box).forEach((tr) => { const d = Number($('.tl-decl', tr).value) || 0, r = Number($('.tl-rec', tr).value) || 0, dn = Number($('.tl-dan', tr).value) || 0, f = d - r - dn, c = $('.tl-dif', tr);
      const t = []; if (d && f > 0) t.push(`<span class="tneg">faltan ${fmt(f)}</span>`); if (d && f < 0) t.push(`<span class="tpos">sobran ${fmt(-f)}</span>`); if (dn) t.push(`<span class="tneg">${fmt(dn)} dañad${dn > 1 ? 'os' : 'o'}</span>`);
      c.innerHTML = t.length ? t.join('<br>') : d || r ? '<span class="tpos">✓</span>' : ''; tr.classList.toggle('tdif', t.length > 0); if (t.length) nDif++; else if (d || r) nOk++; });
    const ks = $$('#teB tr', box).map((tr) => tr.dataset.k), rep = [...new Set(ks.filter((k, i) => ks.indexOf(k) !== i))];
    $$('#teB tr', box).forEach((tr) => tr.classList.toggle('tlrep', rep.includes(tr.dataset.k)));
    const tot = (k, f) => $$('#teB tr', box).filter((tr) => tr.dataset.k === k).reduce((a, tr) => a + (Number($(f, tr).value) || 0), 0);
    // totales de la entrega para controlar contra el remito o el packing list
    const T = (f) => $$('#teB tr', box).reduce((a, tr) => a + (Number($(f, tr).value) || 0), 0), tD = T('.tl-decl'), tR = T('.tl-rec'), tX = T('.tl-dan'), tP = T('.tl-pq'), dif = tD - tR - tX;
    const kB = new Set(((trkS().bom || {}).items || []).map((i) => i.k)), nFuera = [...new Set(ks)].filter((k) => !kB.has(k)).length;
    $('#teTot', box).innerHTML = `<div><small>Ítems (códigos)</small><b>${fmt(new Set(ks).size)}</b>${ks.length !== new Set(ks).size ? `<small>${ks.length} filas</small>` : ''}</div><div><small>Paquetes</small><b>${tP ? fmt(tP) : '–'}</b></div><div><small>Unidades declaradas</small><b>${fmt(tD)}</b></div><div><small>Recibidas OK</small><b>${fmt(tR)}</b></div><div><small>Dañadas</small><b>${fmt(tX)}</b></div><div class="${Math.abs(dif) > 0.0001 ? 'tdneg' : 'tdok'}"><small>${dif > 0 ? 'Faltan' : dif < 0 ? 'Sobran' : 'Diferencia'}</small><b>${Math.abs(dif) > 0.0001 ? fmt(Math.abs(dif)) : '✓ 0'}</b></div>${nFuera ? `<div class="tdneg"><small>Fuera del BOM</small><b>${nFuera}</b></div>` : ''}`;
    $('#teS', box).innerHTML = `${new Set(ks).size} códigos en ${ks.length} filas${rep.length ? ` · en varios paquetes: ${rep.map((k) => `<b class="mono">${esc(k)}</b> ${fmt(tot(k, '.tl-decl'))} declarados / ${fmt(tot(k, '.tl-rec'))} recibidos`).join(' · ')}` : ''} · ${nOk} filas conformes${nDif ? ` · <b class="tneg">${nDif} filas con diferencias</b> (se registran para reclamar a Trina)` : ''}`;
  };
  const add = () => { const q = $('#teQ', box), k = trkKey(q.value.split(/\s/)[0] || q.value); if (!k) return;
    const B = trkS().bom, eq = trkEquiv().get(k), qq = q.value.trim().toUpperCase();
    const hit = B.items.find((i) => i.k === (eq || k)) || B.items.find((i) => (i.dib || []).some((d) => String(d).toUpperCase() === qq)) || B.items.find((i) => `${i.desc} ${i.size} ${(i.dib || []).join(' ')}`.toUpperCase().includes(qq));
    if (eq && hit) toast(`${k} es el número del packing list de Trina: en el BOM es ${hit.k} (${(hit.dib || [])[0] || hit.desc})`, { ms: 7000 });
    const plcN = eq ? k : '';
    const kk = hit ? hit.k : k, ya = $$(`#teB tr[data-k="${CSS.escape(kk)}"]`, box).pop();
    if (ya) { ya.insertAdjacentHTML('afterend', fila({ mat: kk, plc: ya.dataset.plc || plcN })); toast('Otro paquete del mismo código: se suman al guardar'); q.value = ''; $('.tl-pq', ya.nextElementSibling).focus(); upd(); return; }
    $('#teB', box).insertAdjacentHTML('afterbegin', fila({ mat: kk, plc: plcN })); q.value = '';
    if (!hit) { toast(`${kk} no está en el BOM ni en las equivalencias: si es un número nuevo de Trina, elegí el material en "Asociar a un material del BOM…"`, { ms: 9000 }); $('#teB tr .tl-asoc', box).focus(); } else $('#teB tr .tl-pq', box).focus(); upd(); };
  $('#teA', box).onclick = add;
  $('#teQ', box).onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); add(); } };
  $('#teEq', box).onclick = () => { $$('#teB tr', box).forEach((tr) => { const r = $('.tl-rec', tr); if (r.value === '') r.value = Math.max(0, (Number($('.tl-decl', tr).value) || 0) - (Number($('.tl-dan', tr).value) || 0)); }); upd(); };
  $('#teB', box).addEventListener('input', (ev) => { const tr = ev.target.closest('tr');
    if (ev.target.classList.contains('tl-pq') || ev.target.classList.contains('tl-up')) { const n = Number($('.tl-pq', tr).value) || 0, u = Number($('.tl-up', tr).value) || 0; if (n && u) { $('.tl-decl', tr).value = n * u; if (tr.dataset.auto === '1') $('.tl-rec', tr).value = n * u; } }
    if (ev.target.classList.contains('tl-decl') && tr.dataset.auto === '1') $('.tl-rec', tr).value = ev.target.value; upd(); });
  // número nuevo asociado a un material del BOM: la fila pasa a ese código y guarda el número como "en packing list"
  $('#teB', box).addEventListener('change', (ev) => { if (!ev.target.classList.contains('tl-asoc') || !ev.target.value) return; const tr = ev.target.closest('tr'), viejo = tr.dataset.k, k = ev.target.value;
    const v = (c) => Number($(c, tr).value) || undefined, plc = [...new Set(String(tr.dataset.plc || '').split(/,\s*/).concat(viejo).filter(Boolean))].join(', ');
    tr.insertAdjacentHTML('afterend', fila({ mat: k, plc, n: v('.tl-pq'), u: v('.tl-up'), decl: v('.tl-decl'), rec: v('.tl-rec'), dan: v('.tl-dan'), obs: $('.tl-obs', tr).value })); tr.remove();
    $$(`#teB tr[data-k="${CSS.escape(viejo)}"]`, box).forEach((o) => { const sel = $('.tl-asoc', o); if (sel) { sel.value = k; sel.dispatchEvent(new Event('change', { bubbles: true })); } });
    toast(`${viejo} queda asociado a ${k}: suma para ese material del BOM y se recuerda para las próximas entregas`, { ms: 7000 }); upd(); });
  $('#teB', box).addEventListener('click', (ev) => { const tr = ev.target.closest('tr'); if (!tr) return;
    if (ev.target.closest('.tl-x')) { tr.remove(); upd(); }
    if (ev.target.closest('.tl-dup')) { tr.insertAdjacentHTML('afterend', fila({ mat: tr.dataset.k, plc: tr.dataset.plc, u: Number($('.tl-up', tr).value) || undefined })); $('.tl-pq', tr.nextElementSibling).focus(); upd(); }
    if (ev.target.closest('.tl-eq')) { $('.tl-rec', tr).value = Math.max(0, (Number($('.tl-decl', tr).value) || 0) - (Number($('.tl-dan', tr).value) || 0)); upd(); } });
  upd();
}
// ---------- equivalencias: número de material del packing list de Trina → código del BOM ----------
// Trina despacha 23 materiales con otro número (mismo plano). Tabla de los packing lists SHSM26090614 A-D más lo que vaya
// apareciendo en las entregas importadas (campo plc de cada línea).
const TRK_EQ0 = {"QA014157": "QA012784", "QA040872": "QA040737", "QA041102": "QA040730", "QA041103": "QA040731", "QA041104": "QA040732", "QA041105": "QA040733", "QA041106": "QA040734", "QA041107": "QA040735", "QA041109": "QA040739", "QA041114": "QA040718", "QA041115": "QA040719", "QA041116": "QA040720", "QA041118": "QA040722", "QA041121": "QA040725", "QA041122": "QA040726", "QA041123": "QA040727", "QA041125": "QA040729", "QA041127": "QA040708", "QA041128": "QA040709", "QA041129": "QA040710", "QA041130": "QA040711", "QA041132": "QA040713", "QA041134": "QA040715", "QA040873": "QA040738", "QA041126": "QA040707", "QA041112": "QA040716", "QA041117": "QA040721", "QA041124": "QA040728", "QA041131": "QA040712", "QA041108": "QA040736", "QA041113": "QA040717", "QA041119": "QA040723", "QA041120": "QA040724", "QA041133": "QA040714"};
function trkEquiv() {
  const m = new Map(Object.entries(TRK_EQ0)), B = trkS().bom, ks = new Set(((B && B.items) || []).map((i) => i.k));
  (trkS().ent || []).forEach((e) => (e.lin || []).forEach((l) => String(l.plc || '').split(/,\s*/).filter(Boolean).forEach((c) => { const k = trkKey(c); if (k && k !== trkKey(l.mat) && !ks.has(k) && ks.has(trkKey(l.mat))) m.set(k, trkKey(l.mat)); })));
  [...m.keys()].forEach((k) => { if (ks.has(k) || !ks.has(m.get(k))) m.delete(k); });
  return m;
}
// ---------- importación de packing lists ----------
// Trina despacha con números de material distintos de los del BOM (ej. hinca 26050-PW606-1A: BOM QA040718, packing list QA041114).
// Lo que coincide siempre es el número de plano, que viene en la descripción: se cruza por código y, si no está, por plano.
function trkMatch(code, desc) {
  const B = trkS().bom; if (!B) return null;
  const k = trkKey(code), byK = B.items.find((i) => i.k === k); if (byK) return { it: byK, como: 'código' };
  const eq = trkEquiv().get(k), byE = eq && B.items.find((i) => i.k === eq); if (byE) return { it: byE, como: 'plano' };
  const D = String(desc || '').toUpperCase();
  const toks = (D.match(/[0-9A-Z]{3,}(?:-[0-9A-Z]+)+|[A-Z]{5}\d{9}/g) || []).map(trkKey);
  for (const t of toks) { const h = B.items.filter((i) => (i.dib || []).some((d) => trkKey(d) === t)); if (h.length === 1) return { it: h[0], como: 'plano' }; }
  // plano cortado en dos renglones (ej. "VG1P-0118-MS0S-" + "2007"): se compara sin guiones finales
  const Dn = trkKey(D).replace(/-/g, '');
  const h = B.items.filter((i) => (i.dib || []).some((d) => { const dn = trkKey(d).replace(/-/g, ''); return dn.length >= 8 && Dn.includes(dn); }));
  if (h.length === 1) return { it: h[0], como: 'plano' };
  return null;
}
// lectura del texto de un packing list PDF de Trina (uno o varios contenedores por archivo)
function trkParsePLPdf(paginas) {
  const num = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
  const esNum = (s) => /^\d{1,3}(\.\d{3})*(,\d+)?$|^\d+(,\d+)?$/.test(String(s).trim());
  const reCod = /^[A-Z]{2,}\d{6,}$/;
  const pls = []; let cur = null;
  for (const pg of paginas) {
    const fil = [];
    pg.items.filter((t) => String(t.s).trim()).forEach((t) => { let f = fil.find((r) => Math.abs(r.y - t.y) < 2.5); if (!f) { f = { y: t.y, c: [] }; fil.push(f); } f.c.push({ x: t.x, s: String(t.s).trim() }); });
    fil.sort((a, b) => b.y - a.y); fil.forEach((f) => f.c.sort((a, b) => a.x - b.x));
    const val = (re) => { for (const f of fil) { const i = f.c.findIndex((c) => re.test(c.s)); if (i >= 0 && f.c[i + 1]) return f.c[i + 1].s; } return ''; };
    const plNo = val(/^PACKING LIST NO/i);
    if (plNo || !cur) { cur = { pl: plNo, cont: '', bl: '', lin: [], tot: null }; pls.push(cur); }
    cur.cont = val(/^CONTAINERS? NO/i) || cur.cont; cur.bl = val(/^BL NO/i) || cur.bl;
    fil.forEach((f, fi) => {
      const c = f.c;
      const tI = c.findIndex((x) => /^TOTAL:?$/i.test(x.s)); if (tI >= 0 && c[tI + 1] && esNum(c[tI + 1].s)) { cur.tot = num(c[tI + 1].s); return; }
      if (c.length < 4 || !/^\d+$/.test(c[0].s) || !reCod.test(c[1].s)) return;
      const n1 = c.findIndex((x, i) => i > 1 && esNum(x.s)); if (n1 < 0 || !c[n1 + 1] || !esNum(c[n1 + 1].s)) return;
      let desc = c.slice(2, n1).map((x) => x.s).join(' ');
      if (!desc) { // descripción en dos renglones, arriba y abajo de la fila
        const x0 = c[1].x + 20, x1 = c[n1].x - 5, cerca = fil.filter((g, gi) => gi !== fi && Math.abs(g.y - f.y) < 14 && !(g.c[0] && /^\d+$/.test(g.c[0].s) && g.c[1] && reCod.test(g.c[1].s)));
        desc = cerca.sort((a, b) => b.y - a.y).map((g) => g.c.filter((x) => x.x > x0 && x.x < x1).map((x) => x.s).join(' ')).filter(Boolean).join(' ');
      }
      const bul = c[n1 + 2] && /^\d+$/.test(c[n1 + 2].s) ? Number(c[n1 + 2].s) : 0, upp = num(c[n1].s);
      cur.lin.push({ pos: Number(c[0].s), plc: c[1].s, desc: desc.replace(/\s+/g, ' ').trim(), uni: num(c[n1 + 1].s), upp, bul });
    });
  }
  return pls.filter((p) => p.lin.length);
}
// lectura de un packing list en Excel: columnas de código, cantidad y descripción
function trkParsePLXlsx(data) {
  let rows = []; const wb = XLSX.read(new Uint8Array(data), { type: 'array' }); wb.SheetNames.forEach((sn) => { rows = rows.concat(XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, defval: '' })); });
  const nrm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  const reC = /material ?(number|no|n°|code|nr)|part ?(number|no)|item code|codigo|^material$|^item$|sap/, reQ = /total units|q'?ty|quantity|cantidad|pcs|cant\b/;
  const lin = []; let hi = -1, cC = -1, cQ = -1, cD = -1;
  rows.forEach((r, i) => {
    const hd = r.map(nrm), c1 = hd.findIndex((c) => reC.test(c)), c2 = hd.findIndex((c, j) => j !== c1 && reQ.test(c));
    if (c1 >= 0 && c2 >= 0) { hi = i; cC = c1; cQ = c2; cD = hd.findIndex((c) => /descrip/.test(c)); return; }
    if (hi < 0) return;
    const k = trkKey(r[cC]), q = Number(String(r[cQ]).replace(',', '.'));
    if (!k || !isFinite(q) || q <= 0 || /total/i.test(k)) return;
    lin.push({ plc: k, desc: cD >= 0 ? String(r[cD]).trim() : '', uni: q });
  });
  if (!lin.length) { const B = trkS().bom; rows.forEach((r) => { const j = r.findIndex((c) => trkMatch(c, '')); if (j < 0) return; const q = r.slice(j + 1).map((c) => Number(c)).find((n) => isFinite(n) && n > 0); if (q) lin.push({ plc: trkKey(r[j]), desc: '', uni: q }); }); }
  return lin.length ? [{ pl: '', cont: '', bl: '', lin, tot: null }] : [];
}
// una entrega por archivo (camión): se suman los contenedores y se agrupa por código del BOM
function trkPLaEntrega(nombre, pls) {
  const tot = new Map(); let nPlano = 0; const avisos = [];
  pls.forEach((p) => {
    const s = p.lin.reduce((a, l) => a + l.uni, 0);
    if (p.tot != null && Math.abs(s - p.tot) > 0.5) avisos.push(`${p.pl || 'packing list'}: las líneas suman ${fmt(s)} y el total dice ${fmt(p.tot)}`);
    p.lin.forEach((l) => {
      const m = trkMatch(l.plc, l.desc), k = m ? m.it.k : trkKey(l.plc);
      if (m && m.como === 'plano') nPlano++;
      const o = tot.get(k) || { mat: k, decl: 0, plc: new Set(), desc: m ? '' : l.desc, paq: [] }; o.decl += l.uni; if (trkKey(l.plc) !== k) o.plc.add(l.plc);
      // paquetes del packing list: cantidad × unidades por paquete (los bultos mixtos no traen cantidad propia)
      const n = l.bul && l.upp && Math.abs(l.bul * l.upp - l.uni) < 0.5 ? l.bul : l.upp && l.uni % l.upp === 0 ? l.uni / l.upp : 0;
      const igual = n && o.paq.find((q) => q.n && q.u === l.upp && (q.obs || '') === (p.cont || ''));
      if (igual) { igual.n += n; igual.decl += l.uni; igual.rec += l.uni; } else o.paq.push(Object.assign({ decl: l.uni, rec: l.uni, dan: 0 }, n ? { n, u: l.upp } : {}, p.cont ? { obs: p.cont } : {}));
      tot.set(k, o);
    });
  });
  const lin = [...tot.values()].map((o) => ({ mat: o.mat, decl: o.decl, rec: o.decl, desc: o.desc, plc: [...o.plc].join(', '), obs: o.plc.size ? `En packing list: ${[...o.plc].join(', ')}` : '', ...(o.paq.length > 1 || o.paq.some((q) => q.n) ? { paq: o.paq } : {}) }));
  const plsN = pls.map((p) => p.pl).filter(Boolean), conts = pls.map((p) => p.cont).filter(Boolean);
  const m = nombre.match(/SHSM\d+[A-Z]?/i);
  return { pre: { remito: m ? m[0].toUpperCase() : nombre, cont: conts.join(' · '), obs: plsN.length ? `PL ${plsN.join(', ')}${pls[0].bl ? ` · BL ${pls[0].bl}` : ''}` : '', lin },
    nPlano, avisos, nCod: lin.length, fuera: lin.filter((l) => !trkMatch(l.mat, '')).length, uni: lin.reduce((a, l) => a + l.decl, 0) };
}
async function trkImportPL() {
  if (window.READONLY) return;
  if (!trkS().bom) { toast('Primero cargá el BOM de Trina', { err: true }); return; }
  let fs = window.api.pickPackingList ? await window.api.pickPackingList() : null;
  if (!window.api.pickPackingList) { const f = await window.api.pickExcel(); fs = f ? [f] : null; }
  if (!fs || !fs.length) return;
  const T = trkS();
  for (const [n, f] of fs.entries()) {
    const nombre = String(f.path || '').split(/[\\/]/).pop().replace(/\.[^.]+$/, '');
    let pls = [];
    try { pls = f.paginas ? trkParsePLPdf(f.paginas) : f.data ? trkParsePLXlsx(f.data) : []; } catch (e) { pls = []; }
    if (f.error || !pls.length) { toast(`${nombre}: no encontré códigos y cantidades${f.error ? ` (${f.error})` : ''}`, { err: true, ms: 8000 }); continue; }
    const r = trkPLaEntrega(nombre, pls);
    if (T.ent.some((e) => trkKey(e.remito) === trkKey(r.pre.remito)) && !(await confirmar('Entrega ya cargada', `Ya hay una entrega con remito <b>${esc(r.pre.remito)}</b>. ¿La cargo de nuevo?`, 'Cargar igual'))) continue;
    toast(`${fs.length > 1 ? `${n + 1}/${fs.length} · ` : ''}${r.pre.remito}: ${pls.length} contenedor${pls.length > 1 ? 'es' : ''}, ${fmt(r.uni)} unidades en ${r.nCod} códigos${r.nPlano ? ` · ${r.nPlano} líneas cruzadas por número de plano` : ''}${r.fuera ? ` · ${r.fuera} fuera del BOM` : ''}. Revisá lo recibido y guardá`, { ms: 10000 });
    if (r.avisos.length) toast(r.avisos.join(' · '), { err: true, ms: 12000 });
    await trkEditEnt(null, r.pre);
  }
}

// ---------- reclamos al fabricante ----------
const reclUI = { sel: new Set() };
function vTrkRecl(el) {
  const I = trkInfo(); if (!I.B) return trkSinBOM(el);
  actions([['Exportar Excel', 'btn', trkExport]]);
  const pend = I.difs.filter((d) => !d.recl).sort((a, b) => String(b.e.fecha).localeCompare(String(a.e.fecha)));
  [...reclUI.sel].forEach((k) => { if (!pend.some((d) => d.key === k)) reclUI.sel.delete(k); });
  const n = reclUI.sel.size, ro = window.READONLY;
  const rs = I.T.recl.slice().sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || String(b.num).localeCompare(String(a.num)));
  const EST = { borrador: ['borrador', 'p-prov'], enviado: ['enviado a Trina', 'p-warn'], resuelto: ['resuelto', 'p-done'] };
  el.innerHTML = `${trkEntTabs(I, 'trecl')}<div class="card" style="margin-bottom:16px"><div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><h3 style="margin:0">Diferencias sin reclamar</h3><span class="muted">${pend.length}</span><span class="sp" style="flex:1"></span>
      ${ro || !pend.length ? '' : `<button class="btn sm ghost" id="rSelT">${n && n === pend.filter((d) => d.tipo !== 'sobr').length ? 'Ninguna' : 'Elegir todas'}</button><button class="btn sm pri ${n ? '' : 'dis'}" id="rNew" ${n ? '' : 'disabled'}>Armar reclamo${n ? ` (${n})` : ''}</button>`}</div>
    ${pend.length ? `<div class="tblwrap" style="margin-top:10px"><table class="tbl"><thead><tr>${ro ? '' : '<th></th>'}<th>Tipo</th><th>Código</th><th>Descripción</th><th class="n">Cantidad</th><th>Entrega</th><th>Observación</th></tr></thead><tbody>
      ${pend.map((d) => `<tr data-k="${esc(d.key)}" class="${reclUI.sel.has(d.key) ? 'sel' : ''}">${ro ? '' : `<td><input type="checkbox" class="rsel" ${reclUI.sel.has(d.key) ? 'checked' : ''}></td>`}<td><span class="pill ${d.tipo === 'sobr' ? 'p-ready' : 'p-bad'}">${TRK_TIPO[d.tipo][0]}</span></td><td class="mono">${esc(d.mat)}</td><td>${esc(d.desc)}</td><td class="n"><b>${fmt(d.cant)}</b></td>
        <td>${fechaCorta(d.e.fecha)} · ${esc(d.e.remito || '–')}</td><td class="muted">${esc(d.l.obs || '')}</td></tr>`).join('')}</tbody></table></div>
      <p class="hint">Faltante: lo declarado en el remito menos lo recibido y lo dañado. Los sobrantes se informan solo si los incluís.</p>` : '<p class="muted" style="margin:10px 0 0">No hay diferencias pendientes: todo lo recibido coincide con los remitos o ya está reclamado.</p>'}</div>
    <h2 class="sech">Reclamos</h2>
    <div class="tblwrap"><table class="tbl"><thead><tr><th>N°</th><th>Fecha</th><th>Ítems</th><th>Detalle</th><th>Estado</th><th></th></tr></thead><tbody>
    ${rs.map((r) => { const [en, ec] = EST[r.estado] || EST.borrador, c = {}; (r.items || []).forEach((x) => { c[x.tipo] = (c[x.tipo] || 0) + 1; });
      return `<tr data-id="${r.id}"><td><b>${esc(r.num)}</b></td><td>${fechaCorta(r.fecha)}</td><td>${(r.items || []).length}</td><td>${Object.entries(c).map(([t, k]) => `${k} ${({ falt: ['faltante', 'faltantes'], dan: ['dañado', 'dañados'], sobr: ['sobrante', 'sobrantes'], fuera: ['fuera del BOM', 'fuera del BOM'], cod: ['código equivocado', 'códigos equivocados'] })[t][k > 1 ? 1 : 0]}`).join(' · ')}${r.enviadoF ? `<small class="muted" style="display:block">enviado ${fechaCorta(r.enviadoF)}${r.ref ? ' · ref. ' + esc(r.ref) : ''}</small>` : ''}${r.resol ? `<small class="muted" style="display:block">${esc(r.resol)}</small>` : ''}</td>
        <td><span class="pill ${ec}">${en}</span></td><td style="white-space:nowrap"><button class="btn sm ghost" data-a="pdf">PDF</button><button class="btn sm ghost" data-a="xls">Excel</button>${ro ? '' : '<button class="btn sm ghost" data-a="e">Estado…</button>'}</td></tr>`; }).join('') || '<tr><td colspan="6" class="muted" style="padding:20px">Todavía no hay reclamos.</td></tr>'}</tbody></table></div>
    <p class="hint">El reporte sale en inglés y castellano con los datos del proyecto del BOM (${esc(I.B.proyecto || '')} ${esc(I.B.nro || '')}), el código de material, el plano, el remito y las cantidades. Cuando lo mandes, marcalo <b>enviado</b>; cuando Trina reponga, registrá la reposición como una entrega más y marcá el reclamo <b>resuelto</b>.</p>`;
  if (!ro) {
    $$('.rsel', el).forEach((c) => { c.onchange = () => { const k = c.closest('tr').dataset.k; if (c.checked) reclUI.sel.add(k); else reclUI.sel.delete(k); render(false); }; });
    const st = $('#rSelT', el); if (st) st.onclick = () => { const ks = pend.filter((d) => d.tipo !== 'sobr').map((d) => d.key); reclUI.sel = reclUI.sel.size === ks.length ? new Set() : new Set(ks); render(false); };
    const nb = $('#rNew', el); if (nb) nb.onclick = () => trkNuevoRecl(pend.filter((d) => reclUI.sel.has(d.key)));
  }
  $$('tr[data-id]', el).forEach((tr) => { const r = I.T.recl.find((x) => x.id === tr.dataset.id);
    $$('[data-a]', tr).forEach((b) => { b.onclick = () => (b.dataset.a === 'pdf' ? trkPdfRecl(r) : b.dataset.a === 'xls' ? trkXlsRecl(r) : trkEstadoRecl(r)); }); });
  trkEntTabsBind(el);
}
async function trkNuevoRecl(ds) {
  if (!ds.length) return;
  const T = trkS(), n = T.recl.reduce((a, r) => Math.max(a, Number(String(r.num).replace(/\D/g, '')) || 0), 0) + 1, num = `NC-${String(n).padStart(3, '0')}`;
  const res = await modal({ title: `Reclamo ${num} a Trina`, sub: `${ds.length} diferencia${ds.length > 1 ? 's' : ''} de ${[...new Set(ds.map((d) => d.ent))].length} entrega${[...new Set(ds.map((d) => d.ent))].length > 1 ? 's' : ''}`, wide: true,
    body: `<div class="form"><label>Fecha<input type="date" id="rcF" value="${today()}"></label><label>Contacto en Trina (opcional)<input type="text" id="rcC" placeholder="Nombre / mail"></label><label class="full">Comentario para el fabricante (inglés o castellano)<input type="text" id="rcO" placeholder="ej. Please replace damaged parts in the next shipment"></label></div>
      <table class="tbl" style="margin-top:10px"><thead><tr><th>Tipo</th><th>Código</th><th>Descripción</th><th class="n">Cantidad</th><th>Remito</th><th>Detalle (va en el reporte)</th></tr></thead><tbody>
      ${ds.map((d) => `<tr data-k="${esc(d.key)}"><td>${TRK_TIPO[d.tipo][0]}</td><td class="mono">${esc(d.mat)}</td><td>${esc(d.desc)}</td><td class="n">${fmt(d.cant)}</td><td>${esc(d.e.remito || '–')}</td><td><input type="text" class="rc-o" value="${esc(d.l.obs || '')}" placeholder="ej. tubo abollado, caja abierta…"></td></tr>`).join('')}</tbody></table>`,
    buttons: [['Cancelar', 'btn', () => null], ['Crear reclamo', 'btn pri', (box) => ({ fecha: $('#rcF', box).value || today(), contacto: $('#rcC', box).value.trim(), obs: $('#rcO', box).value.trim(), det: Object.fromEntries($$('tbody tr', box).map((tr) => [tr.dataset.k, $('.rc-o', tr).value.trim()])) })]] });
  if (!res) return;
  const r = { id: uid('tn'), num, fecha: res.fecha, estado: 'borrador', contacto: res.contacto, obs: res.obs, _o: Date.now(),
    items: ds.map((d) => ({ key: d.key, ent: d.ent, mat: d.mat, tipo: d.tipo, cant: d.cant, desc: d.desc, remito: d.e.remito || '', fechaEnt: d.e.fecha, decl: Number(d.l.decl) || 0, rec: Number(d.l.rec) || 0, dan: Number(d.l.dan) || 0, det: res.det[d.key] || '' })) };
  T.recl.push(r); reclUI.sel.clear();
  commit(`Reclamo ${num} armado: ${ds.length} ítem${ds.length > 1 ? 's' : ''}`);
  toast(`Reclamo ${num} creado: exportalo en PDF o Excel para mandarlo a Trina`, { action: ['PDF', () => trkPdfRecl(r)], ms: 9000 });
}
async function trkEstadoRecl(r) {
  const res = await modal({ title: `Reclamo ${r.num}`, sub: `${(r.items || []).length} ítems · ${fechaCorta(r.fecha)}`,
    body: `<div class="form"><label>Estado<select id="reE"><option value="borrador" ${r.estado === 'borrador' ? 'selected' : ''}>Borrador</option><option value="enviado" ${r.estado === 'enviado' ? 'selected' : ''}>Enviado a Trina</option><option value="resuelto" ${r.estado === 'resuelto' ? 'selected' : ''}>Resuelto</option></select></label>
      <label>Fecha de envío<input type="date" id="reF" value="${r.enviadoF || today()}"></label><label>Referencia / N° de caso de Trina<input type="text" id="reR" value="${esc(r.ref || '')}"></label><label>Fecha de resolución<input type="date" id="reS" value="${r.resolF || today()}"></label>
      <label class="full">Resolución<input type="text" id="reT" value="${esc(r.resol || '')}" placeholder="ej. Repuesto en el contenedor del 20/12, packing list PL-…"></label></div>`,
    buttons: [['Eliminar reclamo', 'btn danger', () => 'del'], ['Cancelar', 'btn', () => null], ['Guardar', 'btn pri', (box) => ({ estado: $('#reE', box).value, enviadoF: $('#reF', box).value, ref: $('#reR', box).value.trim(), resolF: $('#reS', box).value, resol: $('#reT', box).value.trim() })]] });
  if (res === 'del') { if (await confirmar('Eliminar reclamo', `Se borra ${esc(r.num)}; sus diferencias vuelven a quedar sin reclamar.`, 'Eliminar', 'btn danger')) { const T = trkS(); T.recl = T.recl.filter((x) => x.id !== r.id); commit(`Reclamo ${r.num} eliminado`); } return; }
  if (!res) return;
  r.estado = res.estado; r.ref = res.ref; r.resol = res.resol;
  if (res.estado !== 'borrador') r.enviadoF = res.enviadoF || today(); else delete r.enviadoF;
  if (res.estado === 'resuelto') r.resolF = res.resolF || today(); else delete r.resolF;
  commit(`Reclamo ${r.num}: ${res.estado === 'enviado' ? 'enviado a Trina' : res.estado}`);
}

// ---------- reportes ----------
const trkProy = () => { const B = trkS().bom || {}; return { p: B.proyecto || S.nombre, nro: B.nro || '', doc: B.doc || '' }; };
function trkPdfRecl(r) {
  const P = trkProy(), it = r.items || [];
  const tot = (t) => it.filter((x) => x.tipo === t).reduce((a, x) => a + x.cant, 0);
  const html = `<div class="pr-h"><div><h1>Material receipt non-conformity report · Reclamo por recepción de materiales</h1>Report N° <b>${esc(r.num)}</b> · ${fechaCorta(r.fecha)} · ${esc(S.nombre)}</div><div>${esc(ED.app)}</div></div>
    <table class="tbl" style="margin:8px 0 12px;width:auto"><tbody><tr><td>Supplier / Proveedor</td><td><b>ChangZhou Trina Solar Energy Co., Ltd.</b></td></tr><tr><td>Project / Proyecto</td><td><b>${esc(P.p)}</b>${P.nro ? ' · Project No ' + esc(P.nro) : ''}</td></tr>
      <tr><td>Reference BOM</td><td>${esc(P.doc)}</td></tr>${r.contacto ? `<tr><td>Attention / Atención</td><td>${esc(r.contacto)}</td></tr>` : ''}<tr><td>Summary / Resumen</td><td>${['falt', 'dan', 'fuera', 'sobr'].filter((t) => tot(t)).map((t) => `${TRK_TIPO[t][1]} / ${TRK_TIPO[t][0]}: <b>${fmt(tot(t))}</b> pcs`).join(' · ')}</td></tr></tbody></table>
    <table class="tbl"><thead><tr><th>#</th><th>Issue / Tipo</th><th>Material Number</th><th>Drawing</th><th>Description</th><th>Delivery note / Packing list</th><th>Date</th><th class="n">Qty on PL</th><th class="n">Received OK</th><th class="n">Damaged</th><th class="n">Claimed qty</th><th>Remarks / Detalle</th></tr></thead><tbody>
    ${it.map((x, i) => { const b = (trkS().bom || { items: [] }).items.find((q) => q.k === x.mat) || {}; return `<tr><td>${i + 1}</td><td>${TRK_TIPO[x.tipo][1]}<br><small>${TRK_TIPO[x.tipo][0]}</small></td><td class="mono">${esc(x.mat)}</td><td class="mono">${esc((b.dib || [])[0] || '')}</td><td>${esc(b.desc || x.desc || '')}${b.size ? ' ' + esc(b.size) : ''}${b.largo ? ` · L=${b.largo} mm` : ''}</td><td>${esc(x.remito)}</td><td>${fechaCorta(x.fechaEnt)}</td><td class="n">${fmt(x.decl)}</td><td class="n">${fmt(x.rec)}</td><td class="n">${x.dan ? fmt(x.dan) : '–'}</td><td class="n"><b>${fmt(x.cant)}</b></td><td>${esc(x.det || '')}</td></tr>`; }).join('')}</tbody></table>
    ${r.obs ? `<p style="margin-top:12px"><b>Comments / Comentarios:</b> ${esc(r.obs)}</p>` : ''}
    <p style="margin-top:12px;font-size:11px">We kindly request the replacement of the parts listed above (shortages and damaged items) in the next shipment, or the corresponding credit note. · Solicitamos la reposición de los materiales indicados (faltantes y dañados) en el próximo envío o la nota de crédito correspondiente.</p>
    <div style="display:flex;gap:60px;margin-top:46px"><div style="border-top:1px solid #999;padding-top:4px;width:240px;font-size:11px">Received by / Recibió (${esc(S.nombre)})</div><div style="border-top:1px solid #999;padding-top:4px;width:240px;font-size:11px">Trina Solar acknowledgment</div></div>`;
  printHTML(html, `Reclamo ${r.num} Trina ${P.p}.pdf`, true);
}
async function trkXlsRecl(r) {
  const P = trkProy(), B = trkS().bom || { items: [] }, wb = XLSX.utils.book_new();
  const a = [['Material receipt non-conformity report · Reclamo por recepción de materiales'], ['Report N°', r.num, 'Date', r.fecha], ['Supplier', 'ChangZhou Trina Solar Energy Co., Ltd.'], ['Project', P.p, 'Project No', P.nro], ['Reference BOM', P.doc], ['Contractor', S.nombre], [],
    ['#', 'Issue', 'Tipo', 'Material Number', 'Drawing', 'Description', 'Size', 'Length (mm)', 'Delivery note / Packing list', 'Delivery date', 'Qty on PL', 'Received OK', 'Damaged', 'Claimed qty', 'Remarks']];
  (r.items || []).forEach((x, i) => { const b = B.items.find((q) => q.k === x.mat) || {}; a.push([i + 1, TRK_TIPO[x.tipo][1], TRK_TIPO[x.tipo][0], x.mat, (b.dib || [])[0] || '', b.desc || x.desc || '', b.size || '', b.largo || '', x.remito, x.fechaEnt, x.decl, x.rec, x.dan, x.cant, x.det || '']); });
  if (r.obs) { a.push([]); a.push(['Comments', r.obs]); }
  const w = XLSX.utils.aoa_to_sheet(a); w['!cols'] = [4, 11, 13, 16, 22, 40, 14, 10, 26, 11, 9, 11, 9, 11, 40].map((x) => ({ wch: x })); XLSX.utils.book_append_sheet(wb, w, r.num);
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Reclamo ${r.num} Trina ${P.p}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Reclamo exportado', { action: ['Abrir', () => window.api.openPath(p)] });
}
// paquetes de una línea: "18 × 576 + 2 × 100" (o la cantidad de cada fila cuando no se cargó el desglose)
const trkPaqTxt = (l) => (l.paq && l.paq.length ? l.paq.map((q) => (q.n && q.u ? `${fmt(q.n)} × ${fmt(q.u)}` : fmt(q.decl))).join(' + ') : '');
function trkPdfEnt(id) {
  const I = trkInfo(), e = I.T.ent.find((x) => x.id === id); if (!e) return;
  const idx = new Map(I.B.items.map((i) => [i.k, i]));
  const html = prHead('Constancia de recepción de materiales · trackers', `${fechaCorta(e.fecha)} · remito ${esc(e.remito || '–')}`) +
    `<p>Contenedor / patente: <b>${esc(e.cont || '–')}</b> · Transporte: ${esc(e.transp || '–')} · Recibió: ${esc(e.resp || '–')}${e.obs ? ` · ${esc(e.obs)}` : ''}</p>
    <table class="tbl"><thead><tr><th>Código</th><th>Descripción</th><th>Paquetes</th><th class="n">Declarado</th><th class="n">Recibido OK</th><th class="n">Dañado</th><th class="n">Diferencia</th><th>Observación</th></tr></thead><tbody>
    ${(e.lin || []).map((l) => { const it = idx.get(trkKey(l.mat)), f = (Number(l.decl) || 0) - (Number(l.rec) || 0) - (Number(l.dan) || 0);
      return `<tr><td class="mono">${esc(l.mat)}</td><td>${it ? trkDescH(it) : esc(l.desc || '') + ' <b>(fuera del BOM)</b>'}</td><td>${trkPaqTxt(l)}</td><td class="n">${fmt(l.decl)}</td><td class="n">${fmt(l.rec)}</td><td class="n">${l.dan ? fmt(l.dan) : '–'}</td><td class="n">${f > 0 ? `<b>faltan ${fmt(f)}</b>` : f < 0 ? `sobran ${fmt(-f)}` : '✓'}</td><td>${esc(l.obs || '')}</td></tr>`; }).join('')}
    ${(() => { const L = e.lin || [], sm = (f) => L.reduce((a, l) => a + (Number(l[f]) || 0), 0), pq = L.reduce((a, l) => a + (l.paq || []).reduce((q, x) => q + (Number(x.n) || 0), 0), 0), f = sm('decl') - sm('rec') - sm('dan');
      return `<tr style="font-weight:700;background:#f3f5f8"><td colspan="2">Total: ${L.length} ítems</td><td>${pq ? fmt(pq) + ' paquetes' : ''}</td><td class="n">${fmt(sm('decl'))}</td><td class="n">${fmt(sm('rec'))}</td><td class="n">${sm('dan') ? fmt(sm('dan')) : '–'}</td><td class="n">${f > 0 ? `faltan ${fmt(f)}` : f < 0 ? `sobran ${fmt(-f)}` : '✓'}</td><td></td></tr>`; })()}</tbody></table>
    <div style="display:flex;gap:60px;margin-top:46px"><div style="border-top:1px solid #999;padding-top:4px;width:220px;font-size:11px">Recibió</div><div style="border-top:1px solid #999;padding-top:4px;width:220px;font-size:11px">Transportista</div></div>`;
  printHTML(html, `Recepcion trackers ${e.fecha} ${e.remito || ''}.pdf`.replace(/\s+\.pdf$/, '.pdf'), true);
}
async function trkExport() {
  const I = trkInfo(); if (!I.B) return;
  const wb = XLSX.utils.book_new();
  const a = [['Código', 'Plano', 'Tipo', 'Descripción', 'Tamaño', 'Largo (mm)', 'Peso unit. (kg)', 'BOM neto', 'Repuestos', 'Extra', 'BOM total', 'Recibido OK', 'Dañado', 'Falta recibir', 'Avance %', 'Estado']];
  I.mats.forEach((o) => a.push([o.it.k, (o.it.dib || []).join(', '), trkCat(o.it.cat)[0], o.it.desc, o.it.size || '', o.it.largo || '', o.it.peso || '', o.it.neto || '', o.it.rep || '', o.it.ext || '', o.tot, o.rec, o.dan, o.pend, Math.round(o.p * 1000) / 10, TRK_EST[o.est][0]]));
  const w1 = XLSX.utils.aoa_to_sheet(a); w1['!cols'] = [16, 22, 22, 40, 14, 10, 10, 9, 9, 7, 10, 11, 8, 11, 9, 12].map((x) => ({ wch: x })); XLSX.utils.book_append_sheet(wb, w1, 'Estado por código');
  const b = [['Fecha', 'Remito / packing list', 'Contenedor / patente', 'Transporte', 'Recibió', 'Código', 'Descripción', 'Declarado', 'Recibido OK', 'Dañado', 'Diferencia', 'Observación']];
  I.T.ent.slice().sort((x, y) => String(x.fecha).localeCompare(String(y.fecha))).forEach((e) => (e.lin || []).forEach((l) => { const it = I.B.items.find((q) => q.k === trkKey(l.mat)) || {}; b.push([e.fecha, e.remito, e.cont, e.transp, e.resp, l.mat, it.desc || l.desc || '', l.decl, l.rec, l.dan || 0, (Number(l.decl) || 0) - (Number(l.rec) || 0) - (Number(l.dan) || 0), l.obs || '']); }));
  const w2 = XLSX.utils.aoa_to_sheet(b); w2['!cols'] = [11, 22, 18, 16, 16, 16, 36, 10, 11, 8, 10, 30].map((x) => ({ wch: x })); XLSX.utils.book_append_sheet(wb, w2, 'Entregas');
  const c = [['Diferencia', 'Código', 'Descripción', 'Cantidad', 'Remito', 'Fecha entrega', 'Reclamo', 'Estado del reclamo']];
  I.difs.forEach((d) => c.push([TRK_TIPO[d.tipo][0], d.mat, d.desc, d.cant, d.e.remito, d.e.fecha, d.recl ? d.recl.num : 'sin reclamar', d.recl ? d.recl.estado : '']));
  const w3 = XLSX.utils.aoa_to_sheet(c); w3['!cols'] = [14, 16, 36, 9, 22, 12, 10, 14].map((x) => ({ wch: x })); XLSX.utils.book_append_sheet(wb, w3, 'Diferencias');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Recepcion materiales trackers ${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel exportado', { action: ['Abrir', () => window.api.openPath(p)] });
}
// ---------- Inicio ----------
function trkModHTML() {
  const I = trkInfo(); if (!I.B) return '';
  return `<div class="card mcard" data-go="trec" title="Ver recepción de materiales"><div class="mh"><div>${Charts.ring(I.p, '#3fb27f', 'recibido')}</div><div><h3>Materiales de trackers</h3><div class="muted">${fmt(I.pesoR / 1000, 1)} / ${fmt(I.pesoT / 1000, 1)} t recibidas · ${I.nOk}/${I.nItems} códigos completos${I.sinRecl.length ? `<br><b class="tneg">${I.sinRecl.length} diferencia${I.sinRecl.length > 1 ? 's' : ''} sin reclamar</b>` : ''}${I.abiertos.length ? `<br>${I.abiertos.length} reclamo${I.abiertos.length > 1 ? 's' : ''} abierto${I.abiertos.length > 1 ? 's' : ''}` : ''}</div></div></div>
    ${I.cats.slice(0, 5).map((x) => { const [n, c] = trkCat(x.c); return `<div class="mrow"><span>${esc(n)}</span><div class="sbt"><div style="width:${(x.p * 100).toFixed(1)}%;background:${c}"></div></div><b>${fmt(x.p * 100)}%</b></div>`; }).join('')}</div>`;
}

// apartados de Trackers todavía en preparación
function vPronto(el) {
  actions([]);
  const t = view === 'tarm' ? ['Armado de estructuras', 'Avance por tracker del montaje de la estructura: motor (slewing drive), vigas de torsión, correas, rodamientos, amortiguadores y TCU, con el material recibido de cada código.']
    : ['Instalación de paneles solares', 'Avance por tracker del montaje de los módulos (52 o 26 por tracker), con conexionado de strings y control de bulonería.'];
  el.innerHTML = `<div class="card" style="padding:44px 24px;text-align:center"><span class="pill p-warn" style="text-transform:uppercase;letter-spacing:.4px">Pronto</span><h3 style="margin:14px 0 8px;font-size:18px">${t[0]}</h3><p class="muted" style="max-width:560px;margin:0 auto">${t[1]}</p></div>`;
}

// 29/12/2026: remito 5574 / packing list 049CN (viaje 39, contenedor TIIU4826572), recibido el 21/12/2026 por Cristian en estado correcto.
// Cargado del PL escaneado: 162 posiciones, 54.231 unidades. Los códigos del PL que no son los del BOM van como equivalentes (plc).
const TRK_PL049 = [{"mat":"EA001564","decl":2645,"rec":2645,"dan":0,"obs":"","paq":[{"decl":1516,"rec":1516,"dan":0,"n":1,"u":1516},{"decl":1129,"rec":1129,"dan":0,"n":1,"u":1129}]},{"mat":"EA001236","decl":105,"rec":105,"dan":0,"obs":"","paq":[{"decl":60,"rec":60,"dan":0,"n":1,"u":60},{"decl":45,"rec":45,"dan":0,"n":1,"u":45}]},{"mat":"QA026459","decl":53,"rec":53,"dan":0,"obs":"","paq":[{"decl":30,"rec":30,"dan":0,"n":1,"u":30},{"decl":23,"rec":23,"dan":0,"n":1,"u":23}]},{"mat":"TATCF000000003","decl":1323,"rec":1323,"dan":0,"obs":"","paq":[{"decl":758,"rec":758,"dan":0,"n":1,"u":758},{"decl":565,"rec":565,"dan":0,"n":1,"u":565}]},{"mat":"EA001544","decl":419,"rec":419,"dan":0,"obs":"","paq":[{"decl":240,"rec":240,"dan":0,"n":1,"u":240},{"decl":179,"rec":179,"dan":0,"n":1,"u":179}]},{"mat":"QA013177","decl":1173,"rec":1173,"dan":0,"obs":"","paq":[{"decl":672,"rec":672,"dan":0,"n":1,"u":672},{"decl":501,"rec":501,"dan":0,"n":1,"u":501}]},{"mat":"EA001533","decl":348,"rec":348,"dan":0,"obs":"","paq":[{"decl":120,"rec":120,"dan":0,"n":1,"u":120},{"decl":128,"rec":128,"dan":0,"n":1,"u":128},{"decl":100,"rec":100,"dan":0,"n":1,"u":100}]},{"mat":"EA001565","decl":3074,"rec":3074,"dan":0,"obs":"","paq":[{"decl":1888,"rec":1888,"dan":0,"n":1,"u":1888},{"decl":1186,"rec":1186,"dan":0,"n":1,"u":1186}]},{"mat":"EA001567","decl":321,"rec":321,"dan":0,"obs":"","paq":[{"decl":120,"rec":120,"dan":0,"n":1,"u":120},{"decl":201,"rec":201,"dan":0,"n":1,"u":201}]},{"mat":"EA001568","decl":105,"rec":105,"dan":0,"obs":"","paq":[{"decl":60,"rec":60,"dan":0,"n":1,"u":60},{"decl":45,"rec":45,"dan":0,"n":1,"u":45}]},{"mat":"EA001562","decl":5440,"rec":5440,"dan":0,"obs":"","paq":[{"decl":3240,"rec":3240,"dan":0,"n":1,"u":3240},{"decl":30,"rec":30,"dan":0,"n":1,"u":30},{"decl":2170,"rec":2170,"dan":0,"n":1,"u":2170}]},{"mat":"EA001563","decl":4619,"rec":4619,"dan":0,"obs":"","paq":[{"decl":3421,"rec":3421,"dan":0,"n":1,"u":3421},{"decl":1190,"rec":1190,"dan":0,"n":1,"u":1190},{"decl":8,"rec":8,"dan":0,"n":1,"u":8}]},{"mat":"EA001810","decl":3074,"rec":3074,"dan":0,"obs":"","paq":[{"decl":1888,"rec":1888,"dan":0,"n":1,"u":1888},{"decl":1186,"rec":1186,"dan":0,"n":1,"u":1186}]},{"mat":"EA001865","decl":5440,"rec":5440,"dan":0,"obs":"","paq":[{"decl":3240,"rec":3240,"dan":0,"n":1,"u":3240},{"decl":2170,"rec":2170,"dan":0,"n":1,"u":2170},{"decl":30,"rec":30,"dan":0,"n":1,"u":30}]},{"mat":"EA001905","decl":4478,"rec":4478,"dan":0,"obs":"","paq":[{"decl":3346,"rec":3346,"dan":0,"n":1,"u":3346},{"decl":1132,"rec":1132,"dan":0,"n":1,"u":1132}]},{"mat":"EA001206","decl":36,"rec":36,"dan":0,"obs":"","paq":[{"decl":15,"rec":15,"dan":0,"n":1,"u":15},{"decl":13,"rec":13,"dan":0,"n":1,"u":13},{"decl":8,"rec":8,"dan":0,"n":1,"u":8}]},{"mat":"EA001689","decl":419,"rec":419,"dan":0,"obs":"","paq":[{"decl":240,"rec":240,"dan":0,"n":1,"u":240},{"decl":179,"rec":179,"dan":0,"n":1,"u":179}]},{"mat":"EA001636","decl":210,"rec":210,"dan":0,"obs":"","paq":[{"decl":120,"rec":120,"dan":0,"n":1,"u":120},{"decl":90,"rec":90,"dan":0,"n":1,"u":90}]},{"mat":"EA001774","decl":105,"rec":105,"dan":0,"obs":"","paq":[{"decl":60,"rec":60,"dan":0,"n":1,"u":60},{"decl":45,"rec":45,"dan":0,"n":1,"u":45}]},{"mat":"EA001597","decl":587,"rec":587,"dan":0,"obs":"","paq":[{"decl":336,"rec":336,"dan":0,"n":1,"u":336},{"decl":251,"rec":251,"dan":0,"n":1,"u":251}]},{"mat":"TATCF000000001","decl":294,"rec":294,"dan":0,"obs":"","paq":[{"decl":168,"rec":168,"dan":0,"n":1,"u":168},{"decl":126,"rec":126,"dan":0,"n":1,"u":126}]},{"mat":"QA023553","decl":182,"rec":182,"dan":0,"obs":"","paq":[{"decl":104,"rec":104,"dan":0,"n":1,"u":104},{"decl":78,"rec":78,"dan":0,"n":1,"u":78}]},{"mat":"EA001035","decl":182,"rec":182,"dan":0,"obs":"","paq":[{"decl":104,"rec":104,"dan":0,"n":1,"u":104},{"decl":78,"rec":78,"dan":0,"n":1,"u":78}]},{"mat":"EA001520","decl":186,"rec":186,"dan":0,"obs":"","paq":[{"decl":176,"rec":176,"dan":0,"n":1,"u":176},{"decl":10,"rec":10,"dan":0,"n":1,"u":10}]},{"mat":"EA001524","decl":202,"rec":202,"dan":0,"obs":"","paq":[{"decl":192,"rec":192,"dan":0,"n":1,"u":192},{"decl":10,"rec":10,"dan":0,"n":1,"u":10}]},{"mat":"EA001541","decl":362,"rec":362,"dan":0,"obs":"","paq":[{"decl":352,"rec":352,"dan":0,"n":1,"u":352},{"decl":10,"rec":10,"dan":0,"n":1,"u":10}]},{"mat":"EA001812","decl":111,"rec":111,"dan":0,"obs":"","paq":[{"decl":111,"rec":111,"dan":0,"n":1,"u":111}]},{"mat":"EA001594","decl":26,"rec":26,"dan":0,"obs":"","paq":[{"decl":10,"rec":10,"dan":0,"n":1,"u":10},{"decl":16,"rec":16,"dan":0,"n":1,"u":16}]},{"mat":"EA001592","decl":116,"rec":116,"dan":0,"obs":"","paq":[{"decl":20,"rec":20,"dan":0,"n":1,"u":20},{"decl":96,"rec":96,"dan":0,"n":1,"u":96}]},{"mat":"EA001593","decl":74,"rec":74,"dan":0,"obs":"","paq":[{"decl":10,"rec":10,"dan":0,"n":1,"u":10},{"decl":64,"rec":64,"dan":0,"n":1,"u":64}]},{"mat":"TATCF000000048","decl":1173,"rec":1173,"dan":0,"obs":"","paq":[{"decl":501,"rec":501,"dan":0,"n":1,"u":501},{"decl":672,"rec":672,"dan":0,"n":1,"u":672}]},{"mat":"TAEPT000000017","decl":4,"rec":4,"dan":0,"obs":"","paq":[{"decl":4,"rec":4,"dan":0,"n":1,"u":4}]},{"mat":"TAEPT000000018","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"TAEPT000000016","decl":2,"rec":2,"dan":0,"obs":"","paq":[{"decl":2,"rec":2,"dan":0,"n":1,"u":2}]},{"mat":"TACPF000000080","decl":9,"rec":9,"dan":0,"obs":"","paq":[{"decl":8,"rec":8,"dan":0,"n":1,"u":8},{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA010218","decl":130,"rec":130,"dan":0,"obs":"","paq":[{"decl":78,"rec":78,"dan":0,"n":1,"u":78},{"decl":52,"rec":52,"dan":0,"n":1,"u":52}]},{"mat":"QA026451","decl":42,"rec":42,"dan":0,"obs":"","paq":[{"decl":12,"rec":12,"dan":0,"n":1,"u":12},{"decl":30,"rec":30,"dan":0,"n":1,"u":30}]},{"mat":"QA011620","plc":"E9000027","decl":10,"rec":10,"dan":0,"obs":"","paq":[{"decl":8,"rec":8,"dan":0,"n":1,"u":8},{"decl":1,"rec":1,"dan":0,"n":1,"u":1},{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"TACPF000000094","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA012784","plc":"QA014157","decl":130,"rec":130,"dan":0,"obs":"","paq":[{"decl":52,"rec":52,"dan":0,"n":1,"u":52},{"decl":78,"rec":78,"dan":0,"n":1,"u":78}]},{"mat":"QA040737","plc":"QA040872","decl":916,"rec":916,"dan":0,"obs":"","paq":[{"decl":263,"rec":263,"dan":0,"n":1,"u":263},{"decl":158,"rec":158,"dan":0,"n":1,"u":158},{"decl":495,"rec":495,"dan":0,"n":1,"u":495}]},{"mat":"QA022202","plc":"E9000039","decl":29,"rec":29,"dan":0,"obs":"","paq":[{"decl":23,"rec":23,"dan":0,"n":1,"u":23},{"decl":6,"rec":6,"dan":0,"n":1,"u":6}]},{"mat":"QA040738","plc":"QA040873","decl":144,"rec":144,"dan":0,"obs":"","paq":[{"decl":144,"rec":144,"dan":0,"n":1,"u":144}]},{"mat":"QA026453","decl":36,"rec":36,"dan":0,"obs":"","paq":[{"decl":6,"rec":6,"dan":0,"n":1,"u":6},{"decl":30,"rec":30,"dan":0,"n":1,"u":30}]},{"mat":"TAMEP000000161","decl":1887,"rec":1887,"dan":0,"obs":"","paq":[{"decl":1129,"rec":1129,"dan":0,"n":1,"u":1129},{"decl":758,"rec":758,"dan":0,"n":1,"u":758}]},{"mat":"QA026452","decl":299,"rec":299,"dan":0,"obs":"","paq":[{"decl":179,"rec":179,"dan":0,"n":1,"u":179},{"decl":120,"rec":120,"dan":0,"n":1,"u":120}]},{"mat":"QA040707","plc":"QA041126","decl":13,"rec":13,"dan":0,"obs":"","paq":[{"decl":13,"rec":13,"dan":0,"n":1,"u":13}]},{"mat":"QA030636","decl":11400,"rec":11400,"dan":0,"obs":"","paq":[{"decl":11175,"rec":11175,"dan":0,"n":1,"u":11175},{"decl":225,"rec":225,"dan":0,"n":1,"u":225}]},{"mat":"QA004824","decl":8,"rec":8,"dan":0,"obs":"","paq":[{"decl":8,"rec":8,"dan":0,"n":1,"u":8}]},{"mat":"QA025033","decl":8,"rec":8,"dan":0,"obs":"","paq":[{"decl":8,"rec":8,"dan":0,"n":1,"u":8}]},{"mat":"TAMEP000000057","decl":34,"rec":34,"dan":0,"obs":"","paq":[{"decl":34,"rec":34,"dan":0,"n":1,"u":34}]},{"mat":"QA004472","decl":8,"rec":8,"dan":0,"obs":"","paq":[{"decl":8,"rec":8,"dan":0,"n":1,"u":8}]},{"mat":"QA004471","decl":8,"rec":8,"dan":0,"obs":"","paq":[{"decl":8,"rec":8,"dan":0,"n":1,"u":8}]},{"mat":"QA004470","decl":16,"rec":16,"dan":0,"obs":"","paq":[{"decl":16,"rec":16,"dan":0,"n":1,"u":16}]},{"mat":"QA004469","decl":8,"rec":8,"dan":0,"obs":"","paq":[{"decl":8,"rec":8,"dan":0,"n":1,"u":8}]},{"mat":"QA013977","decl":740,"rec":740,"dan":0,"obs":"","paq":[{"decl":390,"rec":390,"dan":0,"n":1,"u":390},{"decl":350,"rec":350,"dan":0,"n":1,"u":350}]},{"mat":"TADRI000000006","decl":6,"rec":6,"dan":0,"obs":"","paq":[{"decl":2,"rec":2,"dan":0,"n":1,"u":2},{"decl":4,"rec":4,"dan":0,"n":1,"u":4}]},{"mat":"TADRI000000023","decl":20,"rec":20,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1},{"decl":12,"rec":12,"dan":0,"n":1,"u":12},{"decl":7,"rec":7,"dan":0,"n":1,"u":7}]},{"mat":"TABED000000003","decl":194,"rec":194,"dan":0,"obs":"","paq":[{"decl":17,"rec":17,"dan":0,"n":1,"u":17},{"decl":177,"rec":177,"dan":0,"n":1,"u":177}]},{"mat":"QA006864","decl":388,"rec":388,"dan":0,"obs":"","paq":[{"decl":34,"rec":34,"dan":0,"n":1,"u":34},{"decl":354,"rec":354,"dan":0,"n":1,"u":354}]},{"mat":"TAMEP000000163","decl":46,"rec":46,"dan":0,"obs":"","paq":[{"decl":23,"rec":23,"dan":0,"n":1,"u":23},{"decl":15,"rec":15,"dan":0,"n":1,"u":15},{"decl":8,"rec":8,"dan":0,"n":1,"u":8}]},{"mat":"TAMEP000000165","decl":46,"rec":46,"dan":0,"obs":"","paq":[{"decl":23,"rec":23,"dan":0,"n":1,"u":23},{"decl":15,"rec":15,"dan":0,"n":1,"u":15},{"decl":8,"rec":8,"dan":0,"n":1,"u":8}]},{"mat":"QA023934","decl":3,"rec":3,"dan":0,"obs":"","paq":[{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"QA026904","decl":6,"rec":6,"dan":0,"obs":"","paq":[{"decl":6,"rec":6,"dan":0,"n":1,"u":6}]},{"mat":"QA023936","decl":6,"rec":6,"dan":0,"obs":"","paq":[{"decl":6,"rec":6,"dan":0,"n":1,"u":6}]},{"mat":"QA004473","decl":202,"rec":202,"dan":0,"obs":"","paq":[{"decl":34,"rec":34,"dan":0,"n":1,"u":34},{"decl":168,"rec":168,"dan":0,"n":1,"u":168}]},{"mat":"QA006862","decl":194,"rec":194,"dan":0,"obs":"","paq":[{"decl":177,"rec":177,"dan":0,"n":1,"u":177},{"decl":17,"rec":17,"dan":0,"n":1,"u":17}]},{"mat":"QA037056","decl":9,"rec":9,"dan":0,"obs":"","paq":[{"decl":2,"rec":2,"dan":0,"n":1,"u":2},{"decl":1,"rec":1,"dan":0,"n":1,"u":1},{"decl":2,"rec":2,"dan":0,"n":1,"u":2},{"decl":2,"rec":2,"dan":0,"n":1,"u":2},{"decl":2,"rec":2,"dan":0,"n":1,"u":2}]},{"mat":"TAC07000060001","decl":40,"rec":40,"dan":0,"obs":"","paq":[{"decl":40,"rec":40,"dan":0,"n":1,"u":40}]},{"mat":"QA004475","decl":4,"rec":4,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1},{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"QA004479","decl":4,"rec":4,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1},{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"TACPF000000025","decl":18,"rec":18,"dan":0,"obs":"","paq":[{"decl":15,"rec":15,"dan":0,"n":1,"u":15},{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"TACPF000000083","decl":18,"rec":18,"dan":0,"obs":"","paq":[{"decl":15,"rec":15,"dan":0,"n":1,"u":15},{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"QA006922","decl":5,"rec":5,"dan":0,"obs":"","paq":[{"decl":4,"rec":4,"dan":0,"n":1,"u":4},{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA027250","decl":16,"rec":16,"dan":0,"obs":"","paq":[{"decl":13,"rec":13,"dan":0,"n":1,"u":13},{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"QA004474","decl":4,"rec":4,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1},{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"QA011911","decl":3,"rec":3,"dan":0,"obs":"","paq":[{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"QA011912","decl":3,"rec":3,"dan":0,"obs":"","paq":[{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"CA003260","decl":9,"rec":9,"dan":0,"obs":"","paq":[{"decl":9,"rec":9,"dan":0,"n":1,"u":9}]},{"mat":"TATCU000640000","decl":3,"rec":3,"dan":0,"obs":"","paq":[{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"QA011910","decl":3,"rec":3,"dan":0,"obs":"","paq":[{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"QA011913","decl":3,"rec":3,"dan":0,"obs":"","paq":[{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"QA011914","decl":3,"rec":3,"dan":0,"obs":"","paq":[{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"QA011915","decl":3,"rec":3,"dan":0,"obs":"","paq":[{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"QA023554","decl":63,"rec":63,"dan":0,"obs":"","paq":[{"decl":60,"rec":60,"dan":0,"n":1,"u":60},{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"QA040677","decl":3,"rec":3,"dan":0,"obs":"","paq":[{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]},{"mat":"QA022363","decl":125,"rec":125,"dan":0,"obs":"","paq":[{"decl":111,"rec":111,"dan":0,"n":1,"u":111},{"decl":14,"rec":14,"dan":0,"n":1,"u":14}]},{"mat":"QA004601","decl":16,"rec":16,"dan":0,"obs":"","paq":[{"decl":13,"rec":13,"dan":0,"n":1,"u":13},{"decl":3,"rec":3,"dan":0,"n":1,"u":3}]}];
function trkMigr1229(st) {
  st.migr = st.migr || {}; if (st.migr.trkPL049) return; st.migr.trkPL049 = true;
  const T = st.trackers; if (!T || !T.bom) return; T.ent = T.ent || [];
  if (T.ent.some((e) => /^\s*5574\b/.test(e.remito || '') || /049\s*CN/i.test(e.remito || ''))) return;
  T.ent.push({ id: 'te5574pl049', _o: Date.now(), fecha: '2026-12-21', remito: '5574/049CN', cont: 'TIIU4826572', transp: '', resp: 'CRISTIAN', obs: 'CORRECTO · Viaje 39 · cargado del packing list escaneado', lin: JSON.parse(JSON.stringify(TRK_PL049)) });
}

// 29/12/2026: 10 contenedores (viajes 40 a 49) recibidos por Cristian en estado correcto, transporte Tauro Express.
// Fecha de recepción 23/12/2026 en todos (los del 28/12 se corrigen a mano). Cargados de los packing lists escaneados.
const TRK_PL_1229 = [{"id":"te3621pl032","fecha":"2026-12-23","remito":"3621/032CN","cont":"UETU6591031","transp":"TAURO EXPRESS","resp":"CRISTIAN","obs":"CORRECTO · Viaje 40 · cargado del packing list escaneado","lin":[{"mat":"QA040733","plc":"QA041105","decl":192,"rec":192,"dan":0,"obs":"","paq":[{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16}]}]},{"id":"te3618pl015","fecha":"2026-12-23","remito":"3618/015CN","cont":"UETU6025646","transp":"TAURO EXPRESS","resp":"CRISTIAN","obs":"CORRECTO · Viaje 41 · cargado del packing list escaneado","lin":[{"mat":"QA040716","plc":"QA041112","decl":128,"rec":128,"dan":0,"obs":"","paq":[{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32}]},{"mat":"QA040721","plc":"QA041117","decl":224,"rec":224,"dan":0,"obs":"","paq":[{"decl":28,"rec":28,"dan":0,"n":1,"u":28},{"decl":28,"rec":28,"dan":0,"n":1,"u":28},{"decl":28,"rec":28,"dan":0,"n":1,"u":28},{"decl":28,"rec":28,"dan":0,"n":1,"u":28},{"decl":28,"rec":28,"dan":0,"n":1,"u":28},{"decl":28,"rec":28,"dan":0,"n":1,"u":28},{"decl":28,"rec":28,"dan":0,"n":1,"u":28},{"decl":28,"rec":28,"dan":0,"n":1,"u":28}]}]},{"id":"te3622pl017","fecha":"2026-12-23","remito":"3622/017CN","cont":"TLLU8593491","transp":"TAURO EXPRESS","resp":"CRISTIAN","obs":"CORRECTO · Viaje 42 · cargado del packing list escaneado","lin":[{"mat":"QA040728","plc":"QA041124","decl":150,"rec":150,"dan":0,"obs":"","paq":[{"decl":24,"rec":24,"dan":0,"n":1,"u":24},{"decl":24,"rec":24,"dan":0,"n":1,"u":24},{"decl":24,"rec":24,"dan":0,"n":1,"u":24},{"decl":24,"rec":24,"dan":0,"n":1,"u":24},{"decl":24,"rec":24,"dan":0,"n":1,"u":24},{"decl":6,"rec":6,"dan":0,"n":1,"u":6},{"decl":24,"rec":24,"dan":0,"n":1,"u":24}]},{"mat":"QA040707","plc":"QA041126","decl":102,"rec":102,"dan":0,"obs":"","paq":[{"decl":24,"rec":24,"dan":0,"n":1,"u":24},{"decl":24,"rec":24,"dan":0,"n":1,"u":24},{"decl":24,"rec":24,"dan":0,"n":1,"u":24},{"decl":24,"rec":24,"dan":0,"n":1,"u":24},{"decl":6,"rec":6,"dan":0,"n":1,"u":6}]},{"mat":"QA040712","plc":"QA041131","decl":18,"rec":18,"dan":0,"obs":"","paq":[{"decl":18,"rec":18,"dan":0,"n":1,"u":18}]},{"mat":"QA040721","plc":"QA041117","decl":16,"rec":16,"dan":0,"obs":"","paq":[{"decl":16,"rec":16,"dan":0,"n":1,"u":16}]}]},{"id":"te3619pl038","fecha":"2026-12-23","remito":"3619/038CN","cont":"TEMU8251040","transp":"TAURO EXPRESS","resp":"CRISTIAN","obs":"CORRECTO · Viaje 43 · cargado del packing list escaneado","lin":[{"mat":"EA001905","decl":72000,"rec":72000,"dan":0,"obs":"","paq":[{"decl":72000,"rec":72000,"dan":0,"n":1,"u":72000}]},{"mat":"EA001774","decl":2980,"rec":2980,"dan":0,"obs":"","paq":[{"decl":2980,"rec":2980,"dan":0,"n":1,"u":2980}]},{"mat":"TATCF000000001","decl":8340,"rec":8340,"dan":0,"obs":"","paq":[{"decl":8340,"rec":8340,"dan":0,"n":1,"u":8340}]},{"mat":"EA001689","decl":11920,"rec":11920,"dan":0,"obs":"","paq":[{"decl":11920,"rec":11920,"dan":0,"n":1,"u":11920}]},{"mat":"QA023553","decl":5160,"rec":5160,"dan":0,"obs":"","paq":[{"decl":5160,"rec":5160,"dan":0,"n":1,"u":5160}]},{"mat":"EA001035","decl":5160,"rec":5160,"dan":0,"obs":"","paq":[{"decl":5160,"rec":5160,"dan":0,"n":1,"u":5160}]},{"mat":"QA040734","plc":"QA041106","decl":192,"rec":192,"dan":0,"obs":"","paq":[{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16}]},{"mat":"QA006864","decl":2304,"rec":2304,"dan":0,"obs":"","paq":[{"decl":1152,"rec":1152,"dan":0,"n":1,"u":1152},{"decl":1152,"rec":1152,"dan":0,"n":1,"u":1152}]},{"mat":"TABED000000003","decl":1152,"rec":1152,"dan":0,"obs":"","paq":[{"decl":576,"rec":576,"dan":0,"n":1,"u":576},{"decl":576,"rec":576,"dan":0,"n":1,"u":576}]}]},{"id":"te3620pl048","fecha":"2026-12-23","remito":"3620/048CN","cont":"FFAU3053563","transp":"TAURO EXPRESS","resp":"CRISTIAN","obs":"CORRECTO · Viaje 44 · cargado del packing list escaneado","lin":[{"mat":"QA040739","plc":"QA041109","decl":27,"rec":27,"dan":0,"obs":"","paq":[{"decl":10,"rec":10,"dan":0,"n":1,"u":10},{"decl":1,"rec":1,"dan":0,"n":1,"u":1},{"decl":16,"rec":16,"dan":0,"n":1,"u":16}]},{"mat":"QA040736","plc":"QA041108","decl":5,"rec":5,"dan":0,"obs":"","paq":[{"decl":4,"rec":4,"dan":0,"n":1,"u":4},{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040734","plc":"QA041106","decl":2,"rec":2,"dan":0,"obs":"","paq":[{"decl":2,"rec":2,"dan":0,"n":1,"u":2}]},{"mat":"QA040733","plc":"QA041105","decl":2,"rec":2,"dan":0,"obs":"","paq":[{"decl":2,"rec":2,"dan":0,"n":1,"u":2}]},{"mat":"QA023843","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040730","plc":"QA041102","decl":27,"rec":27,"dan":0,"obs":"","paq":[{"decl":10,"rec":10,"dan":0,"n":1,"u":10},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040731","plc":"QA041103","decl":27,"rec":27,"dan":0,"obs":"","paq":[{"decl":10,"rec":10,"dan":0,"n":1,"u":10},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040735","plc":"QA041107","decl":5,"rec":5,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1},{"decl":4,"rec":4,"dan":0,"n":1,"u":4}]},{"mat":"QA040732","plc":"QA041104","decl":2,"rec":2,"dan":0,"obs":"","paq":[{"decl":2,"rec":2,"dan":0,"n":1,"u":2}]},{"mat":"QA040716","plc":"QA041112","decl":134,"rec":134,"dan":0,"obs":"","paq":[{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":2,"rec":2,"dan":0,"n":1,"u":2},{"decl":4,"rec":4,"dan":0,"n":1,"u":4},{"decl":32,"rec":32,"dan":0,"n":1,"u":32}]},{"mat":"QA040718","plc":"QA041114","decl":9,"rec":9,"dan":0,"obs":"","paq":[{"decl":9,"rec":9,"dan":0,"n":1,"u":9}]},{"mat":"QA040725","plc":"QA041121","decl":4,"rec":4,"dan":0,"obs":"","paq":[{"decl":4,"rec":4,"dan":0,"n":1,"u":4}]},{"mat":"QA040708","plc":"QA041127","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040709","plc":"QA041128","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040713","plc":"QA041132","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040719","plc":"QA041115","decl":2,"rec":2,"dan":0,"obs":"","paq":[{"decl":2,"rec":2,"dan":0,"n":1,"u":2}]},{"mat":"QA040711","plc":"QA041130","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040715","plc":"QA041134","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040722","plc":"QA041118","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040720","plc":"QA041116","decl":7,"rec":7,"dan":0,"obs":"","paq":[{"decl":7,"rec":7,"dan":0,"n":1,"u":7}]},{"mat":"QA040717","plc":"QA041113","decl":27,"rec":27,"dan":0,"obs":"","paq":[{"decl":26,"rec":26,"dan":0,"n":1,"u":26},{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040710","plc":"QA041129","decl":3,"rec":3,"dan":0,"obs":"","paq":[{"decl":2,"rec":2,"dan":0,"n":1,"u":2},{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040723","plc":"QA041119","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040724","plc":"QA041120","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040721","plc":"QA041117","decl":13,"rec":13,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1},{"decl":12,"rec":12,"dan":0,"n":1,"u":12}]},{"mat":"QA040728","plc":"QA041124","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040707","plc":"QA041126","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040712","plc":"QA041131","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040714","plc":"QA041133","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040727","plc":"QA041123","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040726","plc":"QA041122","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]},{"mat":"QA040729","plc":"QA041125","decl":1,"rec":1,"dan":0,"obs":"","paq":[{"decl":1,"rec":1,"dan":0,"n":1,"u":1}]}]},{"id":"te3624pl033","fecha":"2026-12-23","remito":"3624/033CN","cont":"TXGU8499189","transp":"TAURO EXPRESS","resp":"CRISTIAN","obs":"CORRECTO · Viaje 45 · cargado del packing list escaneado","lin":[{"mat":"QA040733","plc":"QA041105","decl":192,"rec":192,"dan":0,"obs":"","paq":[{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16},{"decl":16,"rec":16,"dan":0,"n":1,"u":16}]}]},{"id":"te3625pl013","fecha":"2026-12-23","remito":"3625/013CN","cont":"MSNU9874310","transp":"TAURO EXPRESS","resp":"CRISTIAN","obs":"CORRECTO · Viaje 46 · cargado del packing list escaneado","lin":[{"mat":"QA040716","plc":"QA041112","decl":384,"rec":384,"dan":0,"obs":"","paq":[{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32}]},{"mat":"QA040723","plc":"QA041119","decl":12,"rec":12,"dan":0,"obs":"","paq":[{"decl":12,"rec":12,"dan":0,"n":1,"u":12}]}]},{"id":"te3626pl043","fecha":"2026-12-23","remito":"3626/043CN","cont":"TXGU4792326","transp":"TAURO EXPRESS","resp":"CRISTIAN","obs":"CORRECTO · Viaje 47 · cargado del packing list escaneado","lin":[{"mat":"TATCF000000048","decl":33360,"rec":33360,"dan":0,"obs":"","paq":[{"decl":33360,"rec":33360,"dan":0,"n":1,"u":33360}]},{"mat":"QA013977","decl":12984,"rec":12984,"dan":0,"obs":"","paq":[{"decl":910,"rec":910,"dan":0,"n":1,"u":910},{"decl":910,"rec":910,"dan":0,"n":1,"u":910},{"decl":910,"rec":910,"dan":0,"n":1,"u":910},{"decl":910,"rec":910,"dan":0,"n":1,"u":910},{"decl":910,"rec":910,"dan":0,"n":1,"u":910},{"decl":910,"rec":910,"dan":0,"n":1,"u":910},{"decl":910,"rec":910,"dan":0,"n":1,"u":910},{"decl":910,"rec":910,"dan":0,"n":1,"u":910},{"decl":910,"rec":910,"dan":0,"n":1,"u":910},{"decl":910,"rec":910,"dan":0,"n":1,"u":910},{"decl":910,"rec":910,"dan":0,"n":1,"u":910},{"decl":910,"rec":910,"dan":0,"n":1,"u":910},{"decl":910,"rec":910,"dan":0,"n":1,"u":910},{"decl":244,"rec":244,"dan":0,"n":1,"u":244},{"decl":910,"rec":910,"dan":0,"n":1,"u":910}]}]},{"id":"te3628pl047","fecha":"2026-12-23","remito":"3628/047CN","cont":"","transp":"TAURO EXPRESS","resp":"CRISTIAN","obs":"CORRECTO · Viaje 48 · cargado del packing list escaneado","lin":[{"mat":"QA022202","plc":"E9000039","decl":745,"rec":745,"dan":0,"obs":"","paq":[{"decl":48,"rec":48,"dan":0,"n":1,"u":48},{"decl":25,"rec":25,"dan":0,"n":1,"u":25},{"decl":48,"rec":48,"dan":0,"n":1,"u":48},{"decl":48,"rec":48,"dan":0,"n":1,"u":48},{"decl":48,"rec":48,"dan":0,"n":1,"u":48},{"decl":48,"rec":48,"dan":0,"n":1,"u":48},{"decl":48,"rec":48,"dan":0,"n":1,"u":48},{"decl":48,"rec":48,"dan":0,"n":1,"u":48},{"decl":48,"rec":48,"dan":0,"n":1,"u":48},{"decl":48,"rec":48,"dan":0,"n":1,"u":48},{"decl":48,"rec":48,"dan":0,"n":1,"u":48},{"decl":48,"rec":48,"dan":0,"n":1,"u":48},{"decl":48,"rec":48,"dan":0,"n":1,"u":48},{"decl":48,"rec":48,"dan":0,"n":1,"u":48},{"decl":48,"rec":48,"dan":0,"n":1,"u":48},{"decl":48,"rec":48,"dan":0,"n":1,"u":48}]},{"mat":"QA040738","plc":"QA040873","decl":12022,"rec":12022,"dan":0,"obs":"","paq":[{"decl":990,"rec":990,"dan":0,"n":1,"u":990},{"decl":990,"rec":990,"dan":0,"n":1,"u":990},{"decl":142,"rec":142,"dan":0,"n":1,"u":142},{"decl":990,"rec":990,"dan":0,"n":1,"u":990},{"decl":990,"rec":990,"dan":0,"n":1,"u":990},{"decl":990,"rec":990,"dan":0,"n":1,"u":990},{"decl":990,"rec":990,"dan":0,"n":1,"u":990},{"decl":990,"rec":990,"dan":0,"n":1,"u":990},{"decl":990,"rec":990,"dan":0,"n":1,"u":990},{"decl":990,"rec":990,"dan":0,"n":1,"u":990},{"decl":990,"rec":990,"dan":0,"n":1,"u":990},{"decl":990,"rec":990,"dan":0,"n":1,"u":990},{"decl":990,"rec":990,"dan":0,"n":1,"u":990}]},{"mat":"QA012784","plc":"QA014157","decl":852,"rec":852,"dan":0,"obs":"","paq":[{"decl":432,"rec":432,"dan":0,"n":1,"u":432},{"decl":420,"rec":420,"dan":0,"n":1,"u":420}]}]},{"id":"te3627pl014","fecha":"2026-12-23","remito":"3627/014CN","cont":"MSDU8935480","transp":"TAURO EXPRESS","resp":"CRISTIAN","obs":"CORRECTO · Viaje 49 · cargado del packing list escaneado","lin":[{"mat":"QA040716","plc":"QA041112","decl":384,"rec":384,"dan":0,"obs":"","paq":[{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32},{"decl":32,"rec":32,"dan":0,"n":1,"u":32}]},{"mat":"QA040724","plc":"QA041120","decl":12,"rec":12,"dan":0,"obs":"","paq":[{"decl":12,"rec":12,"dan":0,"n":1,"u":12}]}]}];
function trkMigr1229b(st) {
  st.migr = st.migr || {}; if (st.migr.trkPL1229b) return; st.migr.trkPL1229b = true;
  const T = st.trackers; if (!T || !T.bom) return; T.ent = T.ent || []; const t0 = Date.now();
  TRK_PL_1229.forEach((e, i) => { const n = e.remito.split('/')[0];
    if (T.ent.some((x) => String(x.remito || '').trim().startsWith(n))) return;
    T.ent.push(Object.assign({ _o: t0 + i }, JSON.parse(JSON.stringify(e)))); });
}
