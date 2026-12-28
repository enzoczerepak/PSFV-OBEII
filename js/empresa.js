/* PSFV-OBE II · Datos de la empresa (INGALFA S.A.) y membrete: logo en pantallas de impresión y en todos los Excel que exporta el programa.
   Los PDF con márgenes reciben encabezado y pie en main/membrete.js; los planos (ramming, movimiento de suelos) llevan el logo en su rótulo. */
const EMP_DEF = { razon: 'INGALFA S.A.', lema: 'Construction & Innovation', est: '1976', cuit: '', domicilio: '', tel: '', email: '', web: '' };
function empresa() { const e = Object.assign({}, EMP_DEF, (typeof S !== 'undefined' && S && S.empresa) || {}); if (!String(e.razon || '').trim()) e.razon = EMP_DEF.razon; return e; }
// línea de contacto: solo los datos cargados en Ajustes → Empresa
function empresaContacto(e = empresa()) { return [e.cuit && 'CUIT ' + e.cuit, e.domicilio, e.tel && 'Tel. ' + e.tel, e.email, e.web].filter(Boolean).join(' · '); }
function empresaInfo() { const e = empresa(); return { razon: e.razon, lema: e.lema, est: e.est, contacto: empresaContacto(e), obra: (typeof S !== 'undefined' && S && S.nombre) || '' }; }
// logo vectorial para HTML (pantalla e impresión); alto en cualquier unidad CSS
function logoSVG(alto = '9mm', lema = true) {
  const L = LOGO_INGALFA, t = lema ? L.lema.map(([s, x, y, h]) => `<text x="${x}" y="${y}" font-family="Arial, Helvetica, sans-serif" font-size="${h}" fill="${L.color}">${s.replace(/&/g, '&amp;')}</text>`).join('') : '';
  return `<svg class="logoing" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L.w} ${lema ? L.h : 72}" style="height:${alto};width:auto;display:block" role="img" aria-label="INGALFA"><path fill="${L.color}" fill-rule="evenodd" d="${L.d}"/>${t}</svg>`;
}
// bloque de membrete para el rótulo de los planos impresos
function membreteHTML(alto = '8mm') {
  const e = empresa(), c = empresaContacto(e);
  return `<div class="pmemb">${logoSVG(alto)}<div><b>${esc(e.razon)}</b>${c ? `<br>${esc(c)}` : ''}</div></div>`;
}

// ---------- Excel: filas de membrete + logo en cada hoja ----------
const MB_FILAS = 5; // 4 de membrete + 1 en blanco antes de los datos
function membreteHoja(ws, nombreHoja) {
  if (!ws || ws._mb) return; const U = XLSX.utils, K = MB_FILAS, nw = {};
  Object.keys(ws).forEach((k) => {
    if (k[0] === '!') return; const a = U.decode_cell(k); a.r += K; nw[U.encode_cell(a)] = ws[k]; delete ws[k]; });
  Object.assign(ws, nw);
  const R = ws['!ref'] ? U.decode_range(ws['!ref']) : { s: { r: 0, c: 0 }, e: { r: -K, c: 0 } };
  R.s.r = 0; R.e.r += K;
  if (ws['!merges']) ws['!merges'] = ws['!merges'].map((m) => ({ s: { r: m.s.r + K, c: m.s.c }, e: { r: m.e.r + K, c: m.e.c } }));
  if (ws['!autofilter'] && ws['!autofilter'].ref) { const f = U.decode_range(ws['!autofilter'].ref); f.s.r += K; f.e.r += K; ws['!autofilter'] = { ref: U.encode_range(f) }; }
  const filas = ws['!rows'] || []; ws['!rows'] = [{ hpt: 15 }, { hpt: 15 }, { hpt: 15 }, { hpt: 15 }, { hpt: 8 }, ...filas];
  // el texto arranca en la primera columna que queda a la derecha del logo (150 px)
  const cols = ws['!cols'] || [], px = (i) => { const c = cols[i] || {}; return c.wpx || (c.wch ? c.wch * 7 + 5 : 64); };
  let c0 = 0, acc = 0; while (acc < 158 && c0 < 30) acc += px(c0++);
  const e = empresa(), obra = (typeof S !== 'undefined' && S && S.nombre) || '', cont = empresaContacto(e);
  const L = [`${e.razon} · ${e.lema}${e.est ? ' · Est. ' + e.est : ''}`, [obra && 'Obra: ' + obra, nombreHoja].filter(Boolean).join(' · '),
    cont || 'Constructora de infraestructura de energías renovables', `Generado el ${new Date().toLocaleString('es-AR')} · Documento propiedad de ${e.razon}`];
  L.forEach((s, i) => { ws[U.encode_cell({ r: i, c: c0 })] = { t: 's', v: s }; });
  R.e.c = Math.max(R.e.c, c0); ws['!ref'] = U.encode_range(R); ws._mb = 1;
}
function logoEnXlsx(arr, nHojas) {
  const CFB = XLSX.CFB, z = CFB.read(new Uint8Array(arr), { type: 'array' }), enc = new TextEncoder(), dec = new TextDecoder();
  const get = (p) => { const f = CFB.find(z, '/' + p); return f ? dec.decode(f.content) : null; };
  const put = (p, d) => { const b = typeof d === 'string' ? enc.encode(d) : d, f = CFB.find(z, '/' + p); if (f) { f.content = b; f.size = b.length; } else CFB.utils.cfb_add(z, '/' + p, b); };
  const L = LOGO_INGALFA, wpx = 150, hpx = Math.round(wpx * L.pngH / L.pngW), E = 9525, png = Uint8Array.from(atob(L.png), (c) => c.charCodeAt(0));
  put('xl/media/logo_ingalfa.png', png);
  let ct = get('[Content_Types].xml'); if (!ct) return arr;
  if (!/Extension="png"/i.test(ct)) ct = ct.replace(/<Default /, '<Default Extension="png" ContentType="image/png"/><Default ');
  const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  for (let i = 1; i <= nHojas; i++) {
    const sp = `xl/worksheets/sheet${i}.xml`; let sx = get(sp); if (!sx || /<drawing /.test(sx)) continue;
    put(`xl/drawings/drawing${i}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${4 * E}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${6 * E}</xdr:rowOff></xdr:from><xdr:ext cx="${wpx * E}" cy="${hpx * E}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo INGALFA"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="${NS_R}" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${wpx * E}" cy="${hpx * E}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`);
    put(`xl/drawings/_rels/drawing${i}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${NS_R}/image" Target="../media/logo_ingalfa.png"/></Relationships>`);
    const rp = `xl/worksheets/_rels/sheet${i}.xml.rels`, rel = `<Relationship Id="rIdLogoIng" Type="${NS_R}/drawing" Target="../drawings/drawing${i}.xml"/>`;
    const rx = get(rp); put(rp, rx ? rx.replace('</Relationships>', rel + '</Relationships>') : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel}</Relationships>`);
    if (!/xmlns:r=/.test(sx)) sx = sx.replace(/<worksheet /, `<worksheet xmlns:r="${NS_R}" `);
    const tag = '<drawing r:id="rIdLogoIng"/>', m = sx.match(/<(legacyDrawing|legacyDrawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)[\s>/]/);
    sx = m ? sx.slice(0, m.index) + tag + sx.slice(m.index) : sx.replace('</worksheet>', tag + '</worksheet>');
    put(sp, sx);
    ct = ct.replace('</Types>', `<Override PartName="/xl/drawings/drawing${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>`);
  }
  put('[Content_Types].xml', ct);
  return CFB.write(z, { type: 'array', fileType: 'zip', compression: true });
}
(function () {
  if (typeof XLSX === 'undefined' || XLSX._membrete) return;
  const W0 = XLSX.write; XLSX._membrete = true;
  XLSX.write = function (wb, o) {
    o = o || {}; if (o.bookType !== 'xlsx' || o.membrete === false || !wb || !wb.SheetNames) return W0.call(this, wb, o);
    try { wb.SheetNames.forEach((n) => membreteHoja(wb.Sheets[n], n)); } catch (e) { console.error('membrete xlsx', e); }
    const out = W0.call(this, wb, Object.assign({}, o, { type: 'array' }));
    let fin = out; try { fin = logoEnXlsx(out, wb.SheetNames.length); } catch (e) { console.error('logo xlsx', e); }
    if (!o.type || o.type === 'array') return fin;
    const u8 = fin instanceof Uint8Array ? fin : Uint8Array.from(fin);
    if (o.type === 'buffer' && typeof Buffer !== 'undefined') return Buffer.from(u8);
    if (o.type === 'base64') { let s = ''; u8.forEach((b) => { s += String.fromCharCode(b); }); return btoa(s); }
    return W0.call(this, wb, o);
  };
})();

// ---------- Ajustes → Empresa ----------
function empCardHTML() {
  const e = empresa(), f = (k, l, ph, full) => `<label${full ? ' class="full"' : ''}>${l}<input type="text" class="empF" data-k="${k}" value="${esc(((S && S.empresa) || {})[k] ?? '')}" placeholder="${esc(ph)}"></label>`;
  return `<h3>Empresa</h3><div style="margin:2px 0 10px">${logoSVG('13mm')}</div><div class="form">
    ${f('razon', 'Razón social', EMP_DEF.razon)}${f('cuit', 'CUIT', 'XX-XXXXXXXX-X')}${f('domicilio', 'Domicilio', 'Calle, número, localidad, provincia', true)}
    ${f('tel', 'Teléfono', '')}${f('email', 'Correo', '')}${f('web', 'Sitio web', '')}${f('lema', 'Lema', EMP_DEF.lema)}</div>
    <p class="hint">El logo y estos datos salen en el encabezado y el pie de los PDF, en el rótulo de los planos y en las primeras filas de cada hoja de los Excel. Solo se muestran los datos cargados.${e.cuit ? '' : ' Cargá el CUIT y el domicilio para que figuren.'}</p>`;
}
function empBind() {
  $$('.empF').forEach((i) => { i.onchange = () => { S.empresa = Object.assign({}, S.empresa || {}); const v = i.value.trim(); if (v) S.empresa[i.dataset.k] = v; else delete S.empresa[i.dataset.k]; commit(); toast('Datos de la empresa guardados'); }; });
}

// ---------- planos y hojas a página completa (sin márgenes): logo en el rótulo o en el encabezado de cada hoja ----------
function membretePaginas(root) {
  const emp = empresa();
  root.querySelectorAll('section.rmpg').forEach((pg) => {
    const rot = pg.querySelector('.rmrt'), hd = pg.querySelector('.rmpgh, .mspdfh, .pohd');
    if (rot) { const d = document.createElement('div'); d.className = 'rmlogo'; d.innerHTML = `${logoSVG('6.5mm')}<span>${esc(emp.razon)}${emp.cuit ? ' · CUIT ' + esc(emp.cuit) : ''}</span>`; rot.prepend(d); return; }
    if (hd) { const d = document.createElement('div'); d.className = 'hdlogo'; d.innerHTML = logoSVG('9mm'); hd.prepend(d); if (hd.children[1]) hd.children[1].style.flex = '1'; return; }
    const d = document.createElement('div'); d.className = 'pglogo'; d.innerHTML = logoSVG('6mm', false); pg.style.position = pg.style.position || 'relative'; pg.appendChild(d);
  });
}
