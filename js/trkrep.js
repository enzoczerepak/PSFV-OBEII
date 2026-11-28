/* PSFV-OBE II · Reportes de recepción de materiales de trackers por contenedor y por packing list (PL).
   Cada entrega guarda "remito / PL" y "contenedor / patente" (ver stkEnt en montaje.js). Las líneas importadas de un packing list
   traen el contenedor de cada paquete (paq[].obs), así una entrega de varios contenedores se reparte por contenedor.
   Si hay tantos PL como contenedores se aparean en el orden cargado; con un solo PL, todos sus contenedores son de ese PL. */
const TRP_SIN = 'Sin contenedor';
function trpFilas() {
  const T = trkS(), B = T.bom, idx = new Map(((B && B.items) || []).map((i) => [i.k, i])), EQ = trkEquiv(), F = [];
  (T.ent || []).forEach((e) => {
    const d = stkEnt(e), conts = d.cont ? d.cont.split(' / ') : [], pls = d.pl ? d.pl.split(/\s*[\/,]\s*/).filter(Boolean) : [];
    const plDe = (c) => { const i = conts.indexOf(c); return pls.length === conts.length && i >= 0 ? pls[i] : pls.length === 1 ? pls[0] : pls.length ? pls.join(' / ') : ''; };
    const contSin = conts.length ? conts.join(' / ') : d.pat ? `Camión ${d.pat}` : TRP_SIN;
    (e.lin || []).forEach((l) => {
      const k0 = trkKey(l.mat), k = idx.has(k0) ? k0 : EQ.get(k0) || k0, it = idx.get(k);
      const plc = [...new Set([k0 !== k ? String(l.mat).trim() : '', ...String(l.plc || '').split(/[,;]/).map((x) => x.trim())].filter((x) => x && trkKey(x) !== k))].join(', ');
      const base = { e, d, k, plc, desc: it ? it.desc : l.desc || '', fuera: !it };
      const P = (l.paq || []).filter((q) => q.obs);
      if (P.length && conts.length > 1) {
        // repartido por contenedor según los paquetes; lo que no tiene contenedor queda en el conjunto
        const por = new Map(); P.forEach((q) => { const c = String(q.obs).trim(), o = por.get(c) || { decl: 0, rec: 0, dan: 0 }; o.decl += Number(q.decl) || 0; o.rec += Number(q.rec) || 0; o.dan += Number(q.dan) || 0; por.set(c, o); });
        const sd = [...por.values()].reduce((a, o) => a + o.decl, 0), sr = [...por.values()].reduce((a, o) => a + o.rec, 0), sdn = [...por.values()].reduce((a, o) => a + o.dan, 0);
        por.forEach((o, c) => F.push(Object.assign({ cont: c, pl: plDe(c) }, base, o)));
        const rd = (Number(l.decl) || 0) - sd, rr = (Number(l.rec) || 0) - sr, rdn = (Number(l.dan) || 0) - sdn;
        if (Math.abs(rd) + Math.abs(rr) + Math.abs(rdn) > 0.001) F.push(Object.assign({ cont: contSin, pl: d.pl }, base, { decl: rd, rec: rr, dan: rdn }));
      } else {
        const c = conts.length === 1 ? conts[0] : contSin;
        F.push(Object.assign({ cont: c, pl: conts.length === 1 ? plDe(c) : d.pl }, base, { decl: Number(l.decl) || 0, rec: Number(l.rec) || 0, dan: Number(l.dan) || 0 }));
      }
    });
  });
  return F;
}
// agrupa por contenedor o por PL; cada grupo junta sus códigos (sumando si el mismo código vino en varias entregas)
function trpGrupos(modo) {
  const G = new Map();
  trpFilas().forEach((f) => {
    const key = modo === 'cont' ? f.cont : f.pl || 'Sin PL';
    const g = G.get(key) || { key, cods: new Map(), ents: new Set(), conts: new Set(), pls: new Set() };
    g.ents.add(f.e); g.conts.add(f.cont); if (f.pl) g.pls.add(f.pl);
    const c = g.cods.get(f.k) || { k: f.k, plc: new Set(), desc: f.desc, fuera: f.fuera, decl: 0, rec: 0, dan: 0 };
    if (f.plc) f.plc.split(', ').forEach((x) => c.plc.add(x)); c.decl += f.decl; c.rec += f.rec; c.dan += f.dan; g.cods.set(f.k, c); G.set(key, g);
  });
  return [...G.values()].map((g) => { const L = [...g.cods.values()].sort((a, b) => String(a.k).localeCompare(String(b.k)));
    const E = [...g.ents].sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '')), D = E.map(stkEnt), u = (k) => [...new Set(D.map((d) => d[k]).filter(Boolean))].join(' / ');
    return { key: g.key, L, E, fecha: D.map((d) => d.fecha).filter(Boolean).sort()[0] || '', remito: u('remito'), pat: u('pat'), transp: u('transp'), resp: u('resp'), conts: [...g.conts].filter((c) => c !== TRP_SIN).join(' / '), pls: [...g.pls].join(' / '),
      decl: L.reduce((a, x) => a + x.decl, 0), rec: L.reduce((a, x) => a + x.rec, 0), dan: L.reduce((a, x) => a + x.dan, 0) }; })
    .sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '') || String(a.key).localeCompare(String(b.key), 'es', { numeric: true }));
}
const TRP_N = { cont: ['contenedor', 'Contenedor', 'contenedores'], pl: ['packing list', 'Packing list', 'packing lists'] };
async function trpReporte(modo) {
  const G = trpGrupos(modo), N = TRP_N[modo];
  if (!G.length) { toast('Todavía no hay entregas cargadas', { err: true }); return; }
  const r = await modal({ title: `Reporte por ${N[0]}`, sub: `${G.length} ${N[2]} en ${trkS().ent.length} entrega${trkS().ent.length > 1 ? 's' : ''}`,
    body: `<div class="form"><label class="full">${N[1]}<select id="trpS"><option value="">Todos (${G.length})</option>${G.map((g, i) => `<option value="${i}">${esc(g.key)} · ${g.fecha ? fechaCorta(g.fecha) : ''} · ${g.L.length} código${g.L.length === 1 ? '' : 's'} · ${fmt(g.rec)} unid.</option>`).join('')}</select></label></div>
      <p class="hint">Cada ${N[0]} con sus códigos (BOM y número del packing list cuando cambia), lo declarado, lo recibido conforme, lo dañado y la diferencia, más remito, ${modo === 'cont' ? 'PL' : 'contenedor'}, patente y transporte.</p>`,
    buttons: [['Cancelar', 'btn', () => null], ['Excel', 'btn', (b) => ({ f: 'xls', s: $('#trpS', b).value })], ['PDF', 'btn pri', (b) => ({ f: 'pdf', s: $('#trpS', b).value })]] });
  if (!r) return;
  const sel = r.s === '' ? G : [G[Number(r.s)]], nom = `Recepción por ${N[0]}${sel.length === 1 ? ' ' + String(sel[0].key).replace(/[\\/:*?"<>|]/g, '-') : ''} ${today()}`;
  if (r.f === 'pdf') trpPdf(sel, modo, nom); else trpExcel(sel, modo, nom);
}
function trpPdf(G, modo, nom) {
  const N = TRP_N[modo], dif = (x) => x.rec + x.dan - x.decl;
  const h = prHead(`Recepción de materiales por ${N[0]}`, `${G.length} ${G.length === 1 ? N[0] : N[2]} · ${fmt(G.reduce((a, g) => a + g.rec, 0))} unidades recibidas OK · ${fmt(G.reduce((a, g) => a + g.L.length, 0))} líneas`) + G.map((g, gi) => {
    const datos = [[modo === 'cont' ? 'Packing list' : 'Contenedor', modo === 'cont' ? g.pls : g.conts], ['Remito', g.remito], ['Fecha', g.E.map((e) => fechaCorta(e.fecha)).filter((v, i, a) => a.indexOf(v) === i).join(' / ')], ['Patente', g.pat], ['Transporte', g.transp], ['Recibió', g.resp]].filter((x) => x[1]);
    return `<div class="trpg"${gi ? ' style="margin-top:16px"' : ''}><h3 style="margin:8px 0 4px;break-after:avoid;page-break-after:avoid">${modo === 'cont' && /^(Camión|Sin )/.test(g.key) ? '' : N[1] + ' '}<b>${esc(g.key)}</b> <span class="muted" style="font-weight:400">· ${g.L.length} código${g.L.length === 1 ? '' : 's'} · ${fmt(g.rec)} unid. OK${g.dan ? ` · ${fmt(g.dan)} dañadas` : ''}</span></h3>
      <div class="trpd" style="break-after:avoid;page-break-after:avoid">${datos.map(([k, v]) => `<span><small class="muted">${k}</small> <b>${esc(v)}</b></span>`).join('')}</div>
      <table class="tbl stkpdf" style="table-layout:fixed;width:100%"><colgroup><col style="width:13%"><col style="width:13%"><col style="width:42%"><col style="width:8%"><col style="width:8%"><col style="width:7%"><col style="width:9%"></colgroup>
      <thead><tr><th>Código BOM</th><th>Código en packing list</th><th>Descripción</th><th class="n">Declarado</th><th class="n">Recibido OK</th><th class="n">Dañado</th><th class="n">Diferencia</th></tr></thead><tbody>
      ${g.L.map((x) => { const df = dif(x); return `<tr><td><b>${esc(x.k)}</b>${x.fuera ? ' <small style="color:#d9573f">fuera del BOM</small>' : ''}</td><td>${x.plc.size ? `<b style="color:#c26a00">${esc([...x.plc].join(', '))}</b>` : '<span class="muted">igual</span>'}</td><td>${esc(x.desc)}</td><td class="n">${fmt(x.decl)}</td><td class="n"><b>${fmt(x.rec)}</b></td><td class="n">${x.dan ? `<span style="color:#d9573f">${fmt(x.dan)}</span>` : '–'}</td><td class="n">${Math.abs(df) < 0.001 ? '✓' : `<b style="color:#d9573f">${df > 0 ? '+' : ''}${fmt(df)}</b>`}</td></tr>`; }).join('')}
      <tr class="ttot"><td colspan="3"><b>Total ${esc(g.key)}</b></td><td class="n"><b>${fmt(g.decl)}</b></td><td class="n"><b>${fmt(g.rec)}</b></td><td class="n"><b>${g.dan ? fmt(g.dan) : '–'}</b></td><td class="n"><b>${Math.abs(g.rec + g.dan - g.decl) < 0.001 ? '✓' : fmt(g.rec + g.dan - g.decl)}</b></td></tr></tbody></table></div>`; }).join('')
    + `<p class="hint" style="margin-top:12px">Diferencia = recibido OK + dañado − declarado (negativo: faltante). ${modo === 'cont' ? 'Las entregas de varios contenedores se reparten según el contenedor de cada paquete del packing list importado; lo que no tiene contenedor figura con todos los de la entrega.' : 'Si una entrega tiene tantos PL como contenedores se aparean en el orden cargado ("PL A / PL B" con "contenedor A / contenedor B").'}</p>`;
  printHTML(`<div class="stkdoc">${h}</div>`, `${nom}.pdf`, true);
}
async function trpExcel(G, modo, nom) {
  const N = TRP_N[modo], wb = XLSX.utils.book_new(), hoja = (aoa, w) => { const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = w.map((c) => ({ wch: c })); return ws; };
  const a = [[N[1], modo === 'cont' ? 'Packing list' : 'Contenedor', 'Remito', 'Fecha', 'Patente', 'Transporte', 'Código BOM', 'Código en packing list', 'Descripción', 'Declarado', 'Recibido OK', 'Dañado', 'Diferencia']];
  G.forEach((g) => g.L.forEach((x) => a.push([g.key, modo === 'cont' ? g.pls : g.conts, g.remito, g.fecha, g.pat, g.transp, x.k, [...x.plc].join(', '), x.desc, x.decl, x.rec, x.dan, x.rec + x.dan - x.decl])));
  XLSX.utils.book_append_sheet(wb, hoja(a, [18, 20, 18, 11, 16, 20, 14, 18, 42, 10, 11, 8, 10]), 'Detalle');
  const b = [[N[1], modo === 'cont' ? 'Packing list' : 'Contenedor', 'Remito', 'Fecha', 'Patente', 'Transporte', 'Recibió', 'Códigos', 'Declarado', 'Recibido OK', 'Dañado', 'Diferencia']];
  G.forEach((g) => b.push([g.key, modo === 'cont' ? g.pls : g.conts, g.remito, g.fecha, g.pat, g.transp, g.resp, g.L.length, g.decl, g.rec, g.dan, g.rec + g.dan - g.decl]));
  XLSX.utils.book_append_sheet(wb, hoja(b, [18, 20, 18, 11, 16, 20, 14, 8, 10, 11, 8, 10]), 'Resumen');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `${nom}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel guardado', { action: ['Abrir', () => window.api.openPath(p)] });
}
