/* PSFV-OBE II · Reporte de tendido de BT y MT: metros reales vs teóricos, porcentajes y gráficos (PDF apaisado y Excel).
   Teórico (plano) = la cantidad del circuito según el plano / planilla; requerido = largo por fase con márgenes × fases;
   real = lo registrado en los cortes de bobina (fases ejecutadas); teórico de lo tendido = el teórico de esas mismas fases. */
const RT_COL = { BT: '#0f7f72', MT: '#b86200', teo: '#ffffff', req: '#a9b2bd' }; // tonos oscuros: se leen también en impresora blanco y negro
const RT_ROJO = '#b3261e', RT_AZUL = '#1f5fae', RT_VERDE = '#1f7a45';
const rtStsDe = (c) => { const m = /STS\s*-?\s*(\d+)/i.exec(`${c.cat === 'MT' ? c.desde : c.hasta} ${c.cat === 'MT' ? c.hasta : c.desde} ${c.designacion}`) || /^TX(\d+)/i.exec(c.desde || ''); return m ? 'STS ' + m[1] : 'Sin STS'; };
const rtInvDe = (c) => { const m = /TX\d+-INV\d+/i.exec(`${c.desde || ''} ${c.hasta || ''}`); return m ? m[0].toUpperCase() : (c.desde || c.designacion); };
function rtDatos(cats, sts) {
  const { dias } = datosPorFecha();
  return cats.map((cat) => {
    const cs = R.circuitos.filter((c) => c.cat === cat && (!sts || sts === 'all' || rtStsDe(c) === sts)), sum = (f) => cs.reduce((a, c) => a + (Number(f(c)) || 0), 0);
    const teo = sum((c) => c.cantidad), req = sum((c) => c.lenFase * c.fz.length), real = sum((c) => c.realTot), teoT = sum((c) => c.teoTot), par = sum((c) => c.parcialM);
    const fz = cs.reduce((a, c) => a + c.fz.length, 0), fzE = cs.reduce((a, c) => a + c.fz.filter((f) => (c.fasesInfo[f] || {}).estado === 'ejecutado').length, 0);
    const filt = sts && sts !== 'all';
    const secs = R.resumen.filter((r) => r.cat === cat).map((r) => { const cc = cs.filter((c) => c.key === r.key), sm = (f) => cc.reduce((a, c) => a + (Number(f(c)) || 0), 0), o = Object.assign({}, r, { teo: sm((c) => c.cantidad), n: cc.length, nOk: cc.filter((c) => c.completo).length });
      // con un STS elegido, los metros salen solo de sus circuitos (el stock de bobinas es de toda la obra)
      if (filt) { o.requerido = sm((c) => c.lenFase * c.fz.length); o.tendido = sm((c) => c.realTot); o.tendidoTeo = sm((c) => c.teoTot); o.desvio = o.tendido - o.tendidoTeo; o.desvioPct = o.tendidoTeo > 0 ? o.desvio / o.tendidoTeo : 0; o.stock = null; o.saldoActual = null; }
      return o; }).filter((o) => o.n);
    const fechas = [...dias.keys()].filter((f) => f >= '2025-01-01' && f <= today()).sort(), curva = []; let acc = 0; fechas.forEach((f) => { const m = dias.get(f).m[cat] || 0; if (m > 0) { acc += m; curva.push([f, acc, m]); } });
    return { cat, cs, teo, req, real, teoT, par, desv: real - teoT, desvP: teoT > 0 ? (real - teoT) / teoT : 0, av: req > 0 ? real / req : 0, fz, fzE, nOk: cs.filter((c) => c.completo).length, secs, curva };
  });
}
// agrupado por STS y por inversor (un inversor puede tener más de un circuito)
function rtGrupos(d) {
  const G = new Map();
  d.cs.forEach((c) => { const st = rtStsDe(c), iv = d.cat === 'BT' ? rtInvDe(c) : c.designacion, g = G.get(st) || G.set(st, new Map()).get(st), x = g.get(iv) || g.set(iv, { inv: iv, cs: [] }).get(iv); x.cs.push(c); });
  const num = (t) => (String(t).match(/\d+/g) || []).map(Number), cmp = (a, b) => { const x = num(a), y = num(b); for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return String(a).localeCompare(String(b)); };
  return [...G.entries()].sort((a, b) => cmp(a[0], b[0])).map(([st, g]) => {
    const inv = [...g.values()].sort((a, b) => cmp(a.inv, b.inv)).map((x) => { const sm = (f) => x.cs.reduce((a, c) => a + (Number(f(c)) || 0), 0), fz = x.cs.reduce((a, c) => a + c.fz.length, 0), fzE = x.cs.reduce((a, c) => a + c.fz.filter((f) => (c.fasesInfo[f] || {}).estado === 'ejecutado').length, 0);
      return Object.assign(x, { teo: sm((c) => c.cantidad), req: sm((c) => c.lenFase * c.fz.length), real: sm((c) => c.realTot), teoT: sm((c) => c.teoTot), fz, fzE, ok: x.cs.every((c) => c.completo), fe: x.cs.flatMap((c) => c.fz.map((f) => (c.fasesInfo[f] || {}).fecha)).filter(Boolean).sort().pop() || '' }); });
    const sm = (k) => inv.reduce((a, x) => a + x[k], 0);
    return { sts: st, inv, teo: sm('teo'), req: sm('req'), real: sm('real'), teoT: sm('teoT'), fz: sm('fz'), fzE: sm('fzE'), nOk: inv.filter((x) => x.ok).length };
  });
}
// ---------- gráficos SVG ----------
function rtAnillo(p, col, txt, sub) {
  const r = 46, C = 2 * Math.PI * r, v = Math.max(0, Math.min(1, p));
  return `<svg viewBox="0 0 130 130" width="130" height="130"><circle cx="65" cy="65" r="${r}" fill="none" stroke="#d5dbe3" stroke-width="14"/>
    <circle cx="65" cy="65" r="${r}" fill="none" stroke="${col}" stroke-width="14" stroke-dasharray="${(C * v).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 65 65)" stroke-linecap="butt"/>
    <text x="65" y="64" text-anchor="middle" font-size="22" font-weight="800" fill="#142033">${fmt(v * 100, v < 0.1 && v > 0 ? 1 : 0)} %</text><text x="65" y="84" text-anchor="middle" font-size="11" fill="#333">${esc(txt)}</text></svg>${sub ? `<div style="text-align:center;font-size:10px;color:#333;margin-top:2px">${esc(sub)}</div>` : ''}`;
}
// barras horizontales por sección: teórico, requerido y real
function rtBarras(D) {
  const filas = D.flatMap((d) => d.secs.map((s) => ({ cat: d.cat, lab: `${d.cat} ${s.seccion} mm²`, teo: s.teo, req: s.requerido, real: s.tendido })));
  if (!filas.length) return '';
  const max = Math.max(1, ...filas.flatMap((f) => [f.teo, f.req, f.real])), W = 640, L = 110, bw = W - L - 70, rh = 44, H = filas.length * rh + 30, x = (v) => L + (v / max) * bw;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-height:${Math.min(H, 520)}px">`;
  filas.forEach((f, i) => { const y = 8 + i * rh;
    s += `<text x="${L - 8}" y="${y + 20}" text-anchor="end" font-size="11.5" font-weight="700" fill="#142033">${esc(f.lab)}</text>`;
    [['teo', RT_COL.teo, f.teo, 'teórico'], ['req', RT_COL.req, f.req, 'requerido'], ['real', RT_COL[f.cat], f.real, 'real']].forEach(([k, c, v, n], j) => {
      const yy = y + j * 11; s += `<rect x="${L}" y="${yy}" width="${Math.max(0.5, x(v) - L).toFixed(1)}" height="9" rx="1" fill="${c}" stroke="#222" stroke-width="${k === 'teo' ? 0.8 : 0}"/><text x="${(x(v) + 4).toFixed(1)}" y="${yy + 8}" font-size="8.5" fill="#222" font-weight="${k === 'real' ? 700 : 400}">${fmt(v)} m${k === 'real' && f.req ? ` · ${fmt((f.real / f.req) * 100)} %` : ''}</text>`; }); });
  const ty = H - 12; s += `<g font-size="10" fill="#222"><rect x="${L}" y="${ty - 8}" width="10" height="9" fill="${RT_COL.teo}" stroke="#222" stroke-width=".8"/><text x="${L + 14}" y="${ty}">Teórico del plano</text><rect x="${L + 120}" y="${ty - 8}" width="10" height="9" fill="${RT_COL.req}"/><text x="${L + 134}" y="${ty}">Requerido (con márgenes)</text>
    <rect x="${L + 280}" y="${ty - 8}" width="10" height="9" fill="${RT_COL.BT}"/><rect x="${L + 291}" y="${ty - 8}" width="10" height="9" fill="${RT_COL.MT}"/><text x="${L + 305}" y="${ty}">Real tendido (BT / MT)</text></g>`;
  return s + '</svg>';
}
// curva de tendido acumulado por fecha
function rtCurva(D) {
  const ser = D.filter((d) => d.curva.length); if (!ser.length) return '<p class="muted">Todavía no hay tendido con fecha.</p>';
  const fs = [...new Set(ser.flatMap((d) => d.curva.map((p) => p[0])))].sort(), t0 = new Date(fs[0]).getTime(), t1 = Math.max(t0 + 864e5, new Date(fs[fs.length - 1]).getTime());
  const max = Math.max(...ser.map((d) => Math.max(d.req, d.curva[d.curva.length - 1][1]))), W = 640, H = 250, L = 54, B = 30, T = 12, Rr = 14;
  const X = (f) => L + ((new Date(f).getTime() - t0) / (t1 - t0)) * (W - L - Rr), Y = (v) => H - B - (v / max) * (H - B - T);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%">`;
  for (let i = 0; i <= 4; i++) { const v = (max * i) / 4; s += `<line x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#d5dbe3"/><text x="${L - 6}" y="${Y(v) + 3}" text-anchor="end" font-size="9" fill="#333">${fmt(v / 1000, 1)} km</text>`; }
  const nt = Math.min(6, fs.length); for (let i = 0; i < nt; i++) { const f = fs[Math.round((i * (fs.length - 1)) / Math.max(1, nt - 1))]; s += `<text x="${X(f)}" y="${H - 12}" text-anchor="middle" font-size="9" fill="#333">${fechaCorta(f).slice(0, 5)}</text>`; }
  ser.forEach((d) => { const c = RT_COL[d.cat]; s += `<line x1="${L}" x2="${W - Rr}" y1="${Y(d.req)}" y2="${Y(d.req)}" stroke="${c}" stroke-dasharray="5 4"/><text x="${L + 4}" y="${Y(d.req) - 4}" font-size="9.5" font-weight="700" fill="${c}">requerido ${d.cat} ${fmt(d.req)} m</text>`;
    const pts = d.curva.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`); s += `<polyline points="${X(fs[0]).toFixed(1)},${Y(0)} ${pts.join(' ')}" fill="none" stroke="${c}" stroke-width="2.5" stroke-dasharray="${d.cat === 'MT' ? '7 3' : '0'}"/>`;
    const u = d.curva[d.curva.length - 1]; s += `<circle cx="${X(u[0])}" cy="${Y(u[1])}" r="3.5" fill="${c}"/><text x="${X(u[0]) - 6}" y="${Y(u[1]) - 7}" text-anchor="end" font-size="10" font-weight="700" fill="${c}">${d.cat} ${fmt(u[1])} m</text>`; });
  return s + '</svg>';
}
// desvío real vs teórico por sección: escala acotada a ±15 % (lo que pasa se corta con «»), así los desvíos chicos se leen bien
function rtDesvio(D) {
  const filas = D.flatMap((d) => d.secs.map((s) => ({ cat: d.cat, lab: `${d.cat} ${s.seccion} mm²`, p: s.tendidoTeo > 0 ? s.desvioPct : null, m: s.desvio, t: s.tendido, teo: s.tendidoTeo })));
  if (!filas.length) return '';
  const ps = filas.filter((f) => f.p != null).map((f) => Math.abs(f.p)), lim = Math.min(0.15, Math.max(0.05, ...ps, 0)) * 1.08;
  const W = 960, L = 100, Rt = 300, rh = 17, H = filas.length * rh + 22, ancho = W - L - Rt, c0 = L + ancho / 2, sc = ancho / 2 / lim;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-height:${H}px">`;
  [-lim / 1.08, 0, lim / 1.08].forEach((v) => { const x = c0 + v * sc; s += `<line x1="${x}" x2="${x}" y1="0" y2="${H - 16}" stroke="${v ? '#d5dbe3' : '#555'}"/><text x="${x}" y="${H - 4}" text-anchor="middle" font-size="9" fill="#8a97a8">${v > 0 ? '+' : ''}${fmt(v * 100)} %</text>`; });
  filas.forEach((f, i) => { const y = 2 + i * rh;
    s += `<text x="${L - 8}" y="${y + 11}" text-anchor="end" font-size="10.5" font-weight="700" fill="#142033">${esc(f.lab)}</text>`;
    if (f.p == null) { s += `<text x="${c0 + 6}" y="${y + 11}" font-size="10" fill="#333">sin tendido todavía</text>`; return; }
    const cl = Math.max(-lim, Math.min(lim, f.p)), w = cl * sc, col = f.p > 0.03 ? RT_ROJO : f.p < -0.03 ? RT_AZUL : RT_VERDE, corta = Math.abs(f.p) > lim;
    s += `<rect x="${Math.min(c0, c0 + w).toFixed(1)}" y="${y + 3}" width="${Math.max(1.5, Math.abs(w)).toFixed(1)}" height="10" rx="2" fill="${col}"/>${corta ? `<text x="${(c0 + w + (w > 0 ? -2 : 2)).toFixed(1)}" y="${y + 11.5}" text-anchor="${w > 0 ? 'end' : 'start'}" font-size="10" font-weight="800" fill="#fff">${w > 0 ? '»' : '«'}</text>` : ''}
      <text x="${W - Rt + 10}" y="${y + 11}" font-size="10" fill="${col}" font-weight="700">${f.p > 0 ? '+' : ''}${fmt(f.p * 100, 1)} %</text><text x="${W - Rt + 70}" y="${y + 11}" font-size="10" fill="#222">${f.m > 0 ? '+' : ''}${fmt(f.m)} m · real ${fmt(f.t)} / teórico ${fmt(f.teo)} m</text>`; });
  return s + '</svg><p class="muted" style="font-size:9.5px;margin:2px 0 0">Verde: dentro de ±3 % · rojo: más cable que el teórico · azul: menos. La escala llega a ±' + fmt((lim / 1.08) * 100) + ' %; las barras que pasan se cortan («»), el valor real está a la derecha.</p>';
}
// ---------- reporte ----------
async function repTendido() {
  const r = await modal({ title: 'Reporte de tendido BT y MT', sub: 'Metros reales y teóricos, porcentajes y gráficos',
    body: `<div class="form"><label>Incluir<select id="rtC"><option value="BT,MT">BT y MT</option><option value="BT">Solo BT</option><option value="MT">Solo MT</option></select></label>
      <label>STS<select id="rtS"><option value="all">Todos</option>${[...new Set(R.circuitos.filter((c) => c.cat === 'BT').map(rtStsDe))].sort().map((x) => `<option>${x}</option>`).join('')}</select></label>
      <label>Detalle<select id="rtG"><option value="sts">Por STS e inversor</option><option value="circ">Por circuito</option><option value="no">Sin detalle</option></select></label></div>
      <p class="hint">Teórico = cantidad del plano · requerido = largo por fase con márgenes × fases · real = metros registrados en los cortes de bobina. El desvío compara lo real con el teórico de las mismas fases tendidas.</p>`,
    buttons: [['Cancelar', 'btn', () => null], ['Excel', 'btn', (b) => ({ f: 'xls', c: $('#rtC', b).value.split(','), d: $('#rtG', b).value, s: $('#rtS', b).value })], ['PDF', 'btn pri', (b) => ({ f: 'pdf', c: $('#rtC', b).value.split(','), d: $('#rtG', b).value, s: $('#rtS', b).value })]] });
  if (!r) return;
  const D = rtDatos(r.c, r.s); D.sts = r.s;
  if (r.f === 'pdf') rtPdf(D, r.d); else rtExcel(D);
}
function rtPdf(D, det) {
  const pc = (v) => `${fmt(v * 100, 1)} %`, sg = (v) => (v > 0 ? '+' : '') + fmt(v), sgp = (v) => (v > 0 ? '+' : '') + fmt(v * 100, 1) + ' %';
  const kpiCat = (d) => `<div class="rtk"><div class="rtkh" style="border-color:${RT_COL[d.cat]}"><b>${d.cat === 'BT' ? 'Baja tensión' : 'Media tensión'}</b> <span class="muted">${d.cs.length} circuitos · ${d.nOk} tendidos · ${d.fzE} de ${d.fz} fases</span></div>
    <div class="rtkg"><div>${rtAnillo(d.av, RT_COL[d.cat], 'avance', `${fmt(d.real)} / ${fmt(d.req)} m`)}</div><table class="tbl rtkt"><tbody>
    <tr><td>Teórico del plano</td><td class="n"><b>${fmt(d.teo)} m</b></td></tr><tr><td>Requerido (con márgenes)</td><td class="n"><b>${fmt(d.req)} m</b> <small class="muted">${d.teo ? sgp((d.req - d.teo) / d.teo) : ''}</small></td></tr>
    <tr><td>Real tendido</td><td class="n"><b>${fmt(d.real)} m</b> <small>${pc(d.av)}</small></td></tr>${d.par ? `<tr><td>Tendido parcial (sin corte)</td><td class="n">${fmt(d.par)} m</td></tr>` : ''}
    <tr><td>Teórico de lo tendido</td><td class="n">${fmt(d.teoT)} m</td></tr><tr><td>Desvío real − teórico</td><td class="n"><b style="color:${Math.abs(d.desvP) > 0.03 ? RT_ROJO : RT_VERDE}">${sg(d.desv)} m · ${sgp(d.desvP)}</b></td></tr>
    <tr><td>Falta tender (requerido − real)</td><td class="n">${fmt(Math.max(0, d.req - d.real))} m</td></tr></tbody></table></div></div>`;
  const tSec = `<table class="tbl stkpdf" style="table-layout:fixed;width:100%"><thead><tr><th>Cable</th><th class="n">Circuitos</th><th class="n">Teórico plano</th><th class="n">Requerido</th><th class="n">Real tendido</th><th class="n">Avance</th><th class="n">Teórico de lo tendido</th><th class="n">Desvío (m)</th><th class="n">Desvío %</th><th class="n">Stock</th><th class="n">Saldo</th></tr></thead><tbody>
    ${D.flatMap((d) => d.secs.map((s) => `<tr><td><b>${d.cat} ${esc(String(s.seccion))} mm²</b></td><td class="n">${s.nOk} / ${s.n}</td><td class="n">${fmt(s.teo)}</td><td class="n">${fmt(s.requerido)}</td><td class="n"><b>${fmt(s.tendido)}</b></td><td class="n">${s.requerido ? pc(s.tendido / s.requerido) : '–'}</td><td class="n">${fmt(s.tendidoTeo)}</td><td class="n">${s.tendidoTeo ? sg(s.desvio) : '–'}</td><td class="n">${s.tendidoTeo ? sgp(s.desvioPct) : '–'}</td><td class="n">${s.stock == null ? '–' : fmt(s.stock)}</td><td class="n">${s.stock == null ? '–' : fmt(s.saldoActual != null ? s.saldoActual : s.stock - s.tendido)}</td></tr>`)).join('')}
    ${D.map((d) => `<tr class="ttot"><td><b>Total ${d.cat}</b></td><td class="n"><b>${d.nOk} / ${d.cs.length}</b></td><td class="n"><b>${fmt(d.teo)}</b></td><td class="n"><b>${fmt(d.req)}</b></td><td class="n"><b>${fmt(d.real)}</b></td><td class="n"><b>${pc(d.av)}</b></td><td class="n"><b>${fmt(d.teoT)}</b></td><td class="n"><b>${sg(d.desv)}</b></td><td class="n"><b>${sgp(d.desvP)}</b></td><td></td><td></td></tr>`).join('')}</tbody></table>`;
  const tCirc = (d) => `<h3 style="margin:16px 0 6px;break-after:avoid;page-break-after:avoid">Detalle por circuito · ${d.cat} <span class="muted" style="font-weight:400">· ${d.cs.length} circuitos</span></h3>
    <table class="tbl stkpdf" style="table-layout:fixed;width:100%"><colgroup><col style="width:20%"><col style="width:9%"><col style="width:6%"><col style="width:9%"><col style="width:9%"><col style="width:9%"><col style="width:8%"><col style="width:8%"><col style="width:12%"><col style="width:10%"></colgroup>
    <thead><tr><th>Circuito</th><th>Cable</th><th class="n">Fases</th><th class="n">Teórico</th><th class="n">Requerido</th><th class="n">Real</th><th class="n">Desvío (m)</th><th class="n">Desvío %</th><th>Estado</th><th>Último corte</th></tr></thead><tbody>
    ${d.cs.slice().sort((a, b) => a.idx - b.idx).map((c) => { const fe = c.fz.map((f) => (c.fasesInfo[f] || {}).fecha).filter(Boolean).sort().pop(), dp = c.teoTot > 0 ? c.desvio / c.teoTot : null;
      return `<tr><td><b>${esc(c.designacion)}</b></td><td>${esc(String(c.formacion || c.seccion))}</td><td class="n">${c.fz.filter((f) => (c.fasesInfo[f] || {}).estado === 'ejecutado').length}/${c.fz.length}</td><td class="n">${fmt(c.cantidad)}</td><td class="n">${fmt(c.lenFase * c.fz.length)}</td><td class="n"><b>${c.realTot ? fmt(c.realTot) : '–'}</b></td>
        <td class="n">${c.realTot ? sg(c.desvio) : '–'}</td><td class="n" style="${dp != null && Math.abs(dp) > 0.05 ? 'color:' + RT_ROJO + ';font-weight:800;text-decoration:underline' : ''}">${dp != null ? sgp(dp) : '–'}</td><td>${esc(c.estado)}</td><td>${fe ? fechaCorta(fe) : '–'}</td></tr>`; }).join('')}</tbody></table>`;
  const tSts = (d) => { const GG = rtGrupos(d); return `<h3 style="margin:16px 0 6px;break-after:avoid;page-break-after:avoid">${d.cat === 'BT' ? 'Baja tensión' : 'Media tensión'} por STS${d.cat === 'BT' ? ' e inversor' : ''}</h3>
    <table class="tbl stkpdf" style="table-layout:fixed;width:100%"><thead><tr><th>STS</th><th class="n">${d.cat === 'BT' ? 'Inversores' : 'Circuitos'} tendidos</th><th class="n">Fases</th><th class="n">Teórico</th><th class="n">Requerido</th><th class="n">Real</th><th class="n">Avance</th><th class="n">Desvío %</th><th class="n">Falta tender</th></tr></thead><tbody>
    ${GG.map((g) => `<tr><td><b>${g.sts}</b></td><td class="n">${g.nOk} / ${g.inv.length}</td><td class="n">${g.fzE}/${g.fz}</td><td class="n">${fmt(g.teo)}</td><td class="n">${fmt(g.req)}</td><td class="n"><b>${fmt(g.real)}</b></td><td class="n"><b>${g.req ? pc(g.real / g.req) : '–'}</b></td><td class="n">${g.teoT ? sgp((g.real - g.teoT) / g.teoT) : '–'}</td><td class="n">${fmt(Math.max(0, g.req - g.real))}</td></tr>`).join('')}</tbody></table>
    ${GG.map((g) => `<div style="break-inside:avoid;page-break-inside:avoid"><h3 style="margin:14px 0 4px">${g.sts} <span class="muted" style="font-weight:400">· ${g.nOk}/${g.inv.length} ${d.cat === 'BT' ? 'inversores' : 'circuitos'} tendidos · ${fmt(g.real)} de ${fmt(g.req)} m (${g.req ? pc(g.real / g.req) : '–'})</span></h3>
      <table class="tbl stkpdf" style="table-layout:fixed;width:100%"><colgroup><col style="width:13%"><col style="width:19%"><col style="width:10%"><col style="width:7%"><col style="width:9%"><col style="width:9%"><col style="width:9%"><col style="width:8%"><col style="width:7%"><col style="width:9%"></colgroup>
      <thead><tr><th>${d.cat === 'BT' ? 'Inversor' : 'Circuito'}</th><th>Circuito${d.cat === 'BT' ? '(s)' : ''}</th><th>Cable</th><th class="n">Fases</th><th class="n">Teórico</th><th class="n">Requerido</th><th class="n">Real</th><th class="n">Desvío %</th><th>Estado</th><th>Último corte</th></tr></thead><tbody>
      ${g.inv.map((x) => { const dp = x.teoT > 0 ? (x.real - x.teoT) / x.teoT : null, est = x.ok ? 'Tendido' : x.fzE ? 'En curso' : 'Pendiente';
        return `<tr><td><b>${esc(x.inv)}</b></td><td>${x.cs.map((c) => esc(c.designacion)).join('<br>')}</td><td>${[...new Set(x.cs.map((c) => String(c.formacion || c.seccion)))].map(esc).join(' · ')}</td><td class="n">${x.fzE}/${x.fz}</td><td class="n">${fmt(x.teo)}</td><td class="n">${fmt(x.req)}</td><td class="n"><b>${x.real ? fmt(x.real) : '–'}</b></td>
          <td class="n" style="${dp != null && Math.abs(dp) > 0.05 ? 'color:' + RT_ROJO + ';font-weight:800' : ''}">${dp != null ? sgp(dp) : '–'}</td><td>${x.ok ? '<b>✓ Tendido</b>' : est}</td><td>${x.fe ? fechaCorta(x.fe) : '–'}</td></tr>`; }).join('')}
      <tr class="ttot"><td><b>Total ${g.sts}</b></td><td></td><td></td><td class="n"><b>${g.fzE}/${g.fz}</b></td><td class="n"><b>${fmt(g.teo)}</b></td><td class="n"><b>${fmt(g.req)}</b></td><td class="n"><b>${fmt(g.real)}</b></td><td class="n"><b>${g.teoT ? sgp((g.real - g.teoT) / g.teoT) : '–'}</b></td><td></td><td></td></tr></tbody></table></div>`).join('')}`; };
  const fS = D.sts && D.sts !== 'all' ? ' · ' + D.sts : '';
  const h = prHead('Reporte de tendido de cables BT y MT' + fS, `Al ${fechaCorta(today())} · metros reales vs teóricos del plano${fS ? ' · solo los circuitos de ' + D.sts : ''}`)
    + `<div class="rtgrid">${D.map(kpiCat).join('')}</div>
    <div class="rtgrid" style="margin-top:10px"><div class="rtbox"><h3>Metros por sección: teórico, requerido y real</h3>${rtBarras(D)}</div><div class="rtbox"><h3>Tendido acumulado por fecha <span class="muted" style="font-weight:400">· como en Tendido por fecha (incluye el avance parcial con fecha)</span></h3>${rtCurva(D)}</div></div>
    <div class="rtbox" style="margin-top:10px;break-inside:avoid"><h3>Desvío real vs teórico por sección</h3>${rtDesvio(D)}</div>
    <h3 style="margin:16px 0 6px;break-after:avoid;page-break-after:avoid">Resumen por sección</h3>${tSec}
    ${det === 'sts' ? D.map(tSts).join('') : det === 'circ' || det === true ? D.map(tCirc).join('') : ''}
    <p class="hint" style="margin-top:10px">Teórico = cantidad del plano. Requerido = largo por fase con los márgenes de la obra × fases. Real = metros registrados en los cortes de bobina. Desvío = real − teórico de las fases ya tendidas: positivo, se usó más cable que el del plano.</p>`;
  printHTML(`<div class="stkdoc">${h}</div>`, `Reporte de tendido ${D.map((d) => d.cat).join(' y ')}${fS.replace(' · ', ' ')} ${today()}.pdf`, true);
}
async function rtExcel(D) {
  const wb = XLSX.utils.book_new(), hoja = (aoa, w) => { const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = w.map((c) => ({ wch: c })); return ws; }, r1 = (v) => Math.round(v * 10) / 10, p4 = (v) => Math.round(v * 10000) / 10000;
  const a = [['Categoría', 'Circuitos', 'Circuitos tendidos', 'Fases', 'Fases tendidas', 'Teórico plano (m)', 'Requerido (m)', 'Real tendido (m)', 'Avance %', 'Tendido parcial (m)', 'Teórico de lo tendido (m)', 'Desvío (m)', 'Desvío %', 'Falta tender (m)']];
  D.forEach((d) => a.push([d.cat, d.cs.length, d.nOk, d.fz, d.fzE, r1(d.teo), r1(d.req), r1(d.real), p4(d.av), r1(d.par), r1(d.teoT), r1(d.desv), p4(d.desvP), r1(Math.max(0, d.req - d.real))]));
  const ws = hoja(a, [10, 10, 12, 8, 10, 14, 13, 14, 10, 14, 18, 11, 10, 14]); a.slice(1).forEach((_, i) => { ['I', 'M'].forEach((c) => { const x = ws[`${c}${i + 2}`]; if (x) x.z = '0.0%'; }); });
  XLSX.utils.book_append_sheet(wb, ws, 'Resumen');
  const b = [['Categoría', 'Sección', 'Circuitos', 'Tendidos', 'Teórico plano (m)', 'Requerido (m)', 'Real tendido (m)', 'Avance %', 'Teórico de lo tendido (m)', 'Desvío (m)', 'Desvío %', 'Stock (m)']];
  D.forEach((d) => d.secs.forEach((s) => b.push([d.cat, s.seccion, s.n, s.nOk, r1(s.teo), r1(s.requerido), r1(s.tendido), s.requerido ? p4(s.tendido / s.requerido) : 0, r1(s.tendidoTeo), r1(s.desvio), p4(s.desvioPct), r1(s.stock)])));
  const ws2 = hoja(b, [10, 9, 10, 9, 14, 13, 14, 10, 18, 11, 10, 11]); b.slice(1).forEach((_, i) => { ['H', 'K'].forEach((c) => { const x = ws2[`${c}${i + 2}`]; if (x) x.z = '0.0%'; }); });
  XLSX.utils.book_append_sheet(wb, ws2, 'Por sección');
  const c = [['Categoría', 'Circuito', 'Desde', 'Hasta', 'Cable', 'Fases', 'Fases tendidas', 'Teórico (m)', 'Requerido (m)', 'Real (m)', 'Desvío (m)', 'Desvío %', 'Estado', 'Último corte']];
  D.forEach((d) => d.cs.slice().sort((x, y) => x.idx - y.idx).forEach((k) => c.push([d.cat, k.designacion, k.desde || '', k.hasta || '', k.formacion || k.seccion, k.fz.length, k.fz.filter((f) => (k.fasesInfo[f] || {}).estado === 'ejecutado').length, r1(k.cantidad || 0), r1(k.lenFase * k.fz.length), r1(k.realTot), k.realTot ? r1(k.desvio) : '', k.teoTot > 0 ? p4(k.desvio / k.teoTot) : '', k.estado, k.fz.map((f) => (k.fasesInfo[f] || {}).fecha).filter(Boolean).sort().pop() || ''])));
  const ws3 = hoja(c, [10, 30, 14, 14, 12, 7, 10, 11, 12, 10, 10, 10, 18, 12]); c.slice(1).forEach((_, i) => { const x = ws3[`L${i + 2}`]; if (x && x.v !== '') x.z = '0.0%'; });
  XLSX.utils.book_append_sheet(wb, ws3, 'Circuitos');
  const g1 = [['Categoría', 'STS', 'Inversores / circuitos', 'Tendidos', 'Fases', 'Fases tendidas', 'Teórico (m)', 'Requerido (m)', 'Real (m)', 'Avance %', 'Desvío %', 'Falta tender (m)']], g2 = [['Categoría', 'STS', 'Inversor', 'Circuito(s)', 'Cable', 'Fases', 'Fases tendidas', 'Teórico (m)', 'Requerido (m)', 'Real (m)', 'Desvío %', 'Estado', 'Último corte']];
  D.forEach((d) => rtGrupos(d).forEach((g) => { g1.push([d.cat, g.sts, g.inv.length, g.nOk, g.fz, g.fzE, r1(g.teo), r1(g.req), r1(g.real), g.req ? p4(g.real / g.req) : 0, g.teoT ? p4((g.real - g.teoT) / g.teoT) : '', r1(Math.max(0, g.req - g.real))]);
    g.inv.forEach((x) => g2.push([d.cat, g.sts, d.cat === 'BT' ? x.inv : '', x.cs.map((c) => c.designacion).join(', '), [...new Set(x.cs.map((c) => String(c.formacion || c.seccion)))].join(' · '), x.fz, x.fzE, r1(x.teo), r1(x.req), r1(x.real), x.teoT ? p4((x.real - x.teoT) / x.teoT) : '', x.ok ? 'Tendido' : x.fzE ? 'En curso' : 'Pendiente', x.fe])); }));
  const wg1 = hoja(g1, [10, 8, 18, 9, 7, 12, 12, 13, 11, 10, 10, 15]); g1.slice(1).forEach((_, i) => { ['J', 'K'].forEach((c) => { const x = wg1[`${c}${i + 2}`]; if (x && x.v !== '') x.z = '0.0%'; }); });
  const wg2 = hoja(g2, [10, 8, 12, 30, 12, 7, 12, 11, 12, 10, 10, 11, 12]); g2.slice(1).forEach((_, i) => { const x = wg2[`K${i + 2}`]; if (x && x.v !== '') x.z = '0.0%'; });
  XLSX.utils.book_append_sheet(wb, wg1, 'Resumen por STS'); XLSX.utils.book_append_sheet(wb, wg2, 'Por STS e inversor');
  const fs = [...new Set(D.flatMap((d) => d.curva.map((p) => p[0])))].sort(), e = [['Fecha', ...D.flatMap((d) => [`${d.cat} del día (m)`, `${d.cat} acumulado (m)`])]];
  fs.forEach((f) => e.push([f, ...D.flatMap((d) => { const p = d.curva.find((x) => x[0] === f), prev = d.curva.filter((x) => x[0] <= f).pop(); return [p ? r1(p[2]) : 0, prev ? r1(prev[1]) : 0]; })]));
  XLSX.utils.book_append_sheet(wb, hoja(e, [12, 14, 16, 14, 16]), 'Por fecha');
  const p = await window.api.saveBinary(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }), `Reporte de tendido ${D.map((d) => d.cat).join(' y ')}${D.sts && D.sts !== 'all' ? ' ' + D.sts : ''} ${today()}.xlsx`, 'xlsx', 'Excel');
  if (p) toast('Excel guardado', { action: ['Abrir', () => window.api.openPath(p)] });
}
