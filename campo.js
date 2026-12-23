/* App de campo para capataces: plan de corte del día y carga de partes (tendido, PAT, zanja, observaciones).
   Los partes viajan cifrados al buzón; la PC de obra los recibe y se aprueban en la oficina. */
(function () {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const W = window.WebCore, KEY = 'campo-sesion';
  let KQ = 'campo-cola', KH = 'campo-hist';
  const fmt = (n, d = 0) => Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
  // metros: enteros (bobinas metradas); si el dato real tiene decimales, se muestra con uno
  const fm = (n) => { const v = Math.round(Number(n || 0) * 10) / 10; return fmt(v, Number.isInteger(v) ? 0 : 1); };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hoy = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const fAdd = (f, n) => { const d = new Date(f + 'T12:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const fDia = (f) => new Date(f + 'T12:00').toLocaleDateString('es-AR', { weekday: 'long' });
  const fLarga = (f) => `${fDia(f)} ${f.slice(8, 10)}/${f.slice(5, 7)}`;
  // selector de la fecha del trabajo: hoy, ayer, anteayer u otra (hasta 30 días atrás, nunca futura); avisa cuando no es hoy
  function fechaSel(k, txt) {
    const h = hoy(), val = ui[k] || h, op = [[h, 'Hoy'], [fAdd(h, -1), 'Ayer'], [fAdd(h, -2), fDia(fAdd(h, -2)).replace(/^./, (c) => c.toUpperCase())]];
    return `<div class="fsel"><b>${txt}</b><div class="fchips">${op.map(([f, t]) => `<button type="button" data-fv="${f}" data-fk="${k}" class="${val === f ? 'on' : ''}">${t}<small>${f.slice(8, 10)}/${f.slice(5, 7)}</small></button>`).join('')}
      <label class="fotra ${op.some(([f]) => f === val) ? '' : 'on'}">Otra<small>${op.some(([f]) => f === val) ? 'elegir' : val.slice(8, 10) + '/' + val.slice(5, 7)}</small><input type="date" data-fk="${k}" value="${val}" max="${h}" min="${fAdd(h, -30)}"></label></div>
      ${val !== h ? `<div class="fwarn">⚠ Se carga con fecha <b>${fLarga(val)}</b>, no la de hoy</div>` : ''}</div>`;
  }
  function fechaBind(v) {
    $$('[data-fv]', v).forEach((b) => { b.onclick = () => { ui[b.dataset.fk] = b.dataset.fv; render(); }; });
    $$('input[data-fk]', v).forEach((i) => { i.onchange = () => { const h = hoy(); let f = i.value || h; if (f > h) { toast('La fecha no puede ser futura', true); f = h; } ui[i.dataset.fk] = f; render(); }; });
  }
  const ls = { get(k, def) { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch (_) { return def; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* nada */ } } };
  const toast = (t, err) => { const d = document.createElement('div'); d.textContent = t; if (err) d.className = 'e'; $('#toast').appendChild(d); setTimeout(() => d.remove(), 4500); };
  let S = null, R = null, D = null, ses = null, enviar = null, tab = 'plan', ui = { cat: 'BT', carga: 'tendido', circ: null, zanja: null, modo: (() => { try { return JSON.parse(localStorage.getItem('campo-modo')) || 'inv'; } catch (_) { return 'inv'; } })(), frente: (() => { try { return JSON.parse(localStorage.getItem('campo-frente')) || 'em'; } catch (_) { return 'em'; } })(), trzK: (() => { try { return JSON.parse(localStorage.getItem('campo-trzk')) || 'pan'; } catch (_) { return 'pan'; } })(), civ: 'fund', sts: null, sEt: null, sEls: [] };
  const lbl = (f) => (f === 'C' ? 'Cu' : f);

  // ---------- sesión ----------
  let MGc = null, MGt = null;
  const tolF = () => Math.max(0, Math.min(100, Number(S.params && S.params.tolSeg != null ? S.params.tolSeg : 50))) / 100;
  const tolDe = (c) => { if (!MGc || !c || c.cat === 'PAT') return null; const g = MGc.find((x) => x.key === c.key); return g ? window.Margen.tolerancia(g, c.lenFase, tolF()) : null; };
  // tolerancia de un corte: margen de la sección, limitado por lo que queda en su bobina
  const tolP = (c, p) => { if (!c || c.cat === 'PAT') return null; const t = tolDe(c); if (!t && !MGc) return null; return window.Margen.topeBobina ? window.Margen.topeBobina(t, Object.assign({ key: c.key, cid: c.id }, p), R, c.lenFase) : t; };
  const bobTxt = (t) => (t && t.bob ? `<span class="tolbob ${t.bob.corto ? 'bad' : ''}">Bobina ${esc(t.bob.codigo)}: quedan ${fm(t.bob.saldo)} m${t.bob.n > 1 ? ` · sobran ${fm(t.bob.holg)} m repartidos entre sus ${t.bob.n} cortes de hoy` : ''}${t.bob.corto ? ' · no alcanza para el teórico' : ''}</span>` : '');
  const tolTxt = (t) => (!t ? '' : (t.sinMargen ? `<span class="tol bad">sin margen: no pasarse de ${fm(Math.min(t.L, t.max))} m</span>` : `<span class="tol"><i class="ok">seguro ≤ ${fm(t.seg)}</i><i class="warn">riesgo ≤ ${fm(t.max)}</i></span>`) + bobTxt(t));
  async function cargar(d, id, k, nombre, u) {
    const txt = await W.abrir(d, id, k);
    S = JSON.parse(txt); R = window.Engine.calcular(S); D = d;
    // margen de tendido (tolerancia por conductor), en segundo plano
    MGc = null; if (MGt) MGt.cancelar();
    if (window.Margen) MGt = window.Margen.enSegundoPlano(S, R, { metros: false, it: 9, cats: ['BT', 'MT', 'LA'], demora: 400 }, (dd) => { MGc = dd; MGt = null; if (tab === 'plan' || tab === 'cargar') { const y = window.scrollY; render(); window.scrollTo(0, y); } });
    if (!enviar) enviar = await W.enviador(d, id, k).catch(() => null);
    ses = { id, k, nombre, cap: !!(u && (u.cap || u.ed)) };
    KQ = 'campo-cola-' + id.slice(0, 16); KH = 'campo-hist-' + id.slice(0, 16);
  }
  async function entrar(usuario, pass, rec) {
    const d = await W.bajar();
    const r = await W.login(usuario, pass, d);
    if (!(r.u.cap || r.u.ed)) throw new Error('perm');
    await cargar(d, r.id, r.k, usuario.trim(), r.u);
    const st = { id: r.id, k: W.b64(r.k), n: usuario.trim() };
    try { (rec ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(st)); } catch (_) { /* nada */ }
    arrancar();
  }
  async function auto() {
    let st = null; try { st = JSON.parse(localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || 'null'); } catch (_) { st = null; }
    if (!st) return false;
    try { const d = await W.bajar(); const u = (d.usuarios || []).find((x) => x.id === st.id); if (!u || !(u.cap || u.ed)) throw 0; await cargar(d, st.id, W.b64d(st.k), st.n, u); arrancar(); return true; }
    catch (_) { return false; }
  }
  function salir() {
    const q = ls.get(KQ, []).length;
    if (q && !confirm(`Tenés ${q} parte${q > 1 ? 's' : ''} sin enviar (sin señal). Quedan guardados en este celular y se envían cuando vuelvas a entrar con tu usuario. ¿Salir igual?`)) return;
    try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch (_) { /* nada */ }
    location.reload();
  }
  function arrancar() {
    $('#hSalir').onclick = salir;
    $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
    $('#hNom').textContent = ses.nombre.split(/\s+/).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
    render(); setInterval(refrescar, 30000); setInterval(vaciarCola, 30000); window.addEventListener('online', vaciarCola); vaciarCola();
  }
  async function refrescar() {
    try { const d = await W.bajar(); if (d.actualizado === (D && D.actualizado)) return; await cargar(d, ses.id, ses.k, ses.nombre); render(); } catch (_) { /* sin red */ }
  }
  function estado() {
    const q = ls.get(KQ, []).length;
    $('#hEst').innerHTML = `${q ? `<span class="q">${q} en cola${navigator.onLine ? '' : ' · sin señal'}</span><br>` : ''}Datos al ${D ? new Date(D.actualizado).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–'}`;
    $('#hFecha').textContent = new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
    const pend = ls.get(KH, []).filter((p) => est(p) === 'cola' || est(p) === 'pend').length;
    $('#tBadge').textContent = pend || '';
  }

  // ---------- cola de envío ----------
  async function encolar(p) {
    p.id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); p.creado = new Date().toISOString();
    const h = ls.get(KH, []); h.unshift(p); ls.set(KH, h.slice(0, 200));
    const q = ls.get(KQ, []); q.push(p); ls.set(KQ, q);
    await vaciarCola(true);
  }
  let vaciando = false;
  async function vaciarCola(avisar) {
    if (vaciando) return; vaciando = true;
    try {
      let q = ls.get(KQ, []);
      while (q.length) {
        if (!enviar) throw new Error('Tu usuario no tiene permiso de carga');
        await enviar(new TextEncoder().encode(JSON.stringify(q[0])), { ext: 'parte', archivo: 'parte ' + q[0].tipo, mensaje: 'Parte de campo' });
        const h = ls.get(KH, []); const x = h.find((y) => y.id === q[0].id); if (x) x.enviado = new Date().toISOString(); ls.set(KH, h);
        q.shift(); ls.set(KQ, q);
        if (avisar) toast('Parte enviado ✓ Queda pendiente de aprobación en la oficina');
      }
    } catch (e) { if (avisar) toast(navigator.onLine ? 'No se pudo enviar ahora: queda en cola y se reintenta solo' : 'Sin señal: el parte queda guardado y se envía cuando haya conexión', !navigator.onLine ? false : true); }
    finally { vaciando = false; estado(); if (tab === 'mios') render(); }
  }
  const est2 = (p) => est(p);
  const est = (p) => { const r = (S && S.partes || []).find((x) => x.id === p.id); if (r) return r.estado === 'aprobado' ? 'ok' : r.estado === 'rechazado' ? 'no' : 'pend'; return p.enviado ? 'pend' : 'cola'; };

  // ---------- vistas ----------
  function render() {
    estado(); $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
    const v = $('#v'), civ = ui.frente === 'civ', pan = ui.frente === 'pan' && !!window.PLANO, hin = ui.frente === 'hin' && !!window.PLANO;
    const tp = $('#tabs [data-t="plan"]'); if (tp) tp.lastChild.textContent = pan || hin ? 'Avance' : civ ? 'Avance civil' : 'Plan del día';
    const tc = $('#tabs [data-t="cargar"]'); if (tc) tc.lastChild.textContent = pan ? 'Escanear' : hin ? 'Registrar' : 'Cargar';
    ({ plan: hin ? vHinPlan : pan ? vPanPlan : civ ? vCivPlan : vPlan, cargar: hin ? vHinCargar : pan ? vPanCargar : civ ? vCivCargar : vCargar, mios: vMios })[tab](v);
    if (tab !== 'mios') { v.insertAdjacentHTML('afterbegin', `<div class="frente ${window.PLANO ? 'f4' : 'f3'}"><button data-fr="em" class="${civ || pan || hin ? '' : 'on'}">⚡ Electro</button><button data-fr="civ" class="${civ ? 'on' : ''}">🏗️ Civil</button>${window.PLANO ? `<button data-fr="hin" class="${hin ? 'on' : ''}">🔩 Hincado</button><button data-fr="pan" class="${pan ? 'on' : ''}">▦ Trazab.</button>` : ''}</div>`);
      $$('[data-fr]', v).forEach((b) => { b.onclick = () => { ui.frente = b.dataset.fr; ls.set('campo-frente', ui.frente); render(); }; }); }
    window.scrollTo(0, 0);
    if (pan && tab === 'cargar') panFoco();
  }
  const circ = (id) => R.circuitos.find((c) => c.id === id);
  // lo que importa en campo: a qué inversor(es) se tiende, con qué bobina y cuántos metros (teórico, seguro, riesgo); el circuito queda como dato secundario
  const destino = (c) => (c.cat === 'PAT' ? 'PAT Cu ' + c.seccion + ' mm²' : c.cat === 'BT' ? c.desde : `${c.desde} → ${c.hasta}`);
  const tolBox = (c, teo, t) => {
    t = t === undefined ? tolDe(c) : t; const m = (lbl, v, k) => `<div class="tb ${k}"><small>${lbl}</small><b>${v}</b></div>`;
    const teoB = m('Teórico', teo != null ? fm(teo) + ' m' : 'ver fases', 'teo');
    if (c.cat === 'PAT') return `<div class="tolb">${teoB}</div>`;
    if (!t) return `<div class="tolb">${teoB}${MGt ? m('Seguro / riesgo', 'calculando…', 'calc') : ''}</div>`;
    if (t.sinMargen) return `<div class="tolb">${teoB}${m(t.bob ? 'Tope de bobina' : 'Sin margen', 'no pasarse de ' + fm(Math.min(t.L, t.max)) + ' m', 'bad')}</div>${bobTxt(t)}`;
    return `<div class="tolb">${teoB}${m('Seguro hasta', fm(t.seg) + ' m', 'ok')}${m('Riesgo hasta', fm(t.max) + ' m', 'warn')}</div>${bobTxt(t)}`;
  };
  // tendidos ya cargados por cualquier capataz y todavía sin aprobar en la oficina: 'circuito|fase' → quién
  // (los de otros llegan con los datos publicados por la PC; los propios, desde lo enviado en este celular)
  function reportados() {
    const m = new Map();
    (S.partes || []).filter((p) => p.tipo === 'tendido' && p.estado === 'pendiente').forEach((p) => (p.fases || []).forEach((f) => m.set(p.circuito + '|' + f.f, p.autor || 'otro capataz')));
    ls.get(KH, []).filter((p) => p.tipo === 'tendido' && (est(p) === 'cola' || est(p) === 'pend')).forEach((p) => (p.fases || []).forEach((f) => m.set(p.circuito + '|' + f.f, 'vos')));
    return m;
  }
  function vPlan(v) {
    const cat = ui.cat, H = hoy(), modo = ui.modo || 'inv', REP = reportados();
    const enviadosHoy = new Set(REP.keys());
    const repCat = [...REP.entries()].filter(([k]) => { const c = circ(k.split('|')[0]); return c && c.cat === cat; });
    // lo ya cargado por alguien desaparece de la lista (hasta que la oficina lo apruebe o lo rechace)
    const ps = R.piezas.filter((p) => p.cat === cat && p.bobina && ((p.estado === 'listo' && !REP.has(p.cid + '|' + p.fase)) || (p.estado === 'ejecutado' && p.fecha === H)));
    const porB = new Map(); ps.forEach((p) => { if (!porB.has(p.bobina)) porB.set(p.bobina, []); porB.get(p.bobina).push(p); });
    let h = `<div class="chips">${['BT', 'MT', 'PAT', ...(S.circuitos.some((x) => x.cat === 'LA') ? ['LA'] : [])].map((c) => `<button data-c="${c}" class="${c === cat ? 'on' : ''}">${c}</button>`).join('')}
</div><div class="seg2"><button data-m="inv" class="${modo === 'inv' ? 'on' : ''}">Por inversor</button><button data-m="bob" class="${modo === 'bob' ? 'on' : ''}">Por bobina</button></div>`;
    if (repCat.length) { const quien = new Map(); repCat.forEach(([k, a]) => { const c = circ(k.split('|')[0]); const d = destino(c); const x = quien.get(d) || { a, f: [] }; x.f.push(lbl(k.split('|')[1])); quien.set(d, x); });
      h += `<details class="card repc"><summary>✓ ${quien.size} tendido${quien.size === 1 ? '' : 's'} ya cargado${quien.size === 1 ? '' : 's'}, esperando aprobación</summary>${[...quien.entries()].map(([d, x]) => `<div class="repr"><b>${esc(d)}</b> <span class="muted">${x.f.join(', ')} · ${esc(x.a)}</span></div>`).join('')}</details>`; }
    if (!porB.size) h += `<div class="card empty"><b>Sin cortes listos en ${cat}</b><br>${repCat.length ? 'Lo listo ya fue cargado: falta que la oficina lo apruebe.' : 'Los cortes aparecen cuando la oficina abre las zanjas.'}</div>`;
    else if (modo === 'inv') {
      // bobinas a llevar hoy
      const bobs = [...porB.entries()].map(([cod, arr]) => [cod, arr.filter((p) => p.estado === 'listo').reduce((a, p) => a + p.len, 0), (R.bobinas.find((x) => x.codigo === cod && x.cat === cat) || {}).saldoActual]).filter((x) => x[1] > 0).sort((a, b) => a[0].localeCompare(b[0], 'es', { numeric: true }));
      if (bobs.length) h += `<div class="card llevar"><div class="muted"><b>Bobinas a llevar</b></div><div class="bobs">${bobs.map(([cod, m, sal]) => `<span class="bob"><b>${esc(cod)}</b> ${fmt(m, 0)} m${sal != null ? ` <small>· saldo ${fmt(sal, 0)}</small>` : ''}</span>`).join('')}</div></div>`;
      const porC = new Map(); ps.forEach((p) => { if (!porC.has(p.cid)) porC.set(p.cid, []); porC.get(p.cid).push(p); });
      [...porC.entries()].map(([cid, arr]) => [circ(cid), arr]).sort((a, b) => a[0].idx - b[0].idx).forEach(([c, arr]) => {
        arr.sort((a, b) => String(a.fase).localeCompare(String(b.fase)));
        const pend = arr.filter((p) => p.estado === 'listo'), todo = !pend.length;
        const lens = [...new Set(pend.map((p) => Math.round(p.len * 10)))], teo = pend.length && lens.length === 1 ? pend[0].len : todo ? c.lenFase : null;
        h += `<div class="card inv ${todo ? 'ok' : ''}"><div class="invh"><span class="tag t-${c.cat}">${c.cat}</span><b class="invn">${esc(destino(c))}</b>${c.cat === 'BT' ? `<span class="muted">→ ${esc(c.hasta)}</span>` : ''}${todo ? '<span class="okm">✓ tendido</span>' : ''}</div>
          ${todo ? '' : (() => { const ts = pend.map((p) => tolP(c, p)).filter(Boolean); if (!ts.length) return tolBox(c, teo);
            const w = ts.reduce((a, t) => (t.seg < a.seg || (t.seg === a.seg && t.max < a.max) ? t : a)); return tolBox(c, teo, w); })()}
          <div class="frs">${arr.map((p) => { const ya = p.estado === 'ejecutado', env = enviadosHoy.has(c.id + '|' + p.fase);
            const tp = ya ? null : tolP(c, p), dif = tp && pend.some((q) => { const o = tolP(c, q); return o && (Math.abs(o.seg - tp.seg) > 0.05 || Math.abs(o.max - tp.max) > 0.05); });
            return `<div class="fr ${ya ? 'ok' : env ? 'pend' : ''}"><b class="fl">${lbl(p.fase)}</b><span class="bob"><small>Bobina</small> <b>${esc(p.bobina)}</b></span><span class="m">${fm(p.len)} m</span>${dif ? `<span class="r2">seguro ≤ ${fm(tp.seg)} · riesgo ≤ ${fm(tp.max)}${tp.bob ? ' · tope de la bobina' : ''}</span>` : ''}${env && !ya ? '<span class="r">enviado, falta aprobar</span>' : ''}</div>`; }).join('')}</div>
          ${!todo && c.cat !== 'PAT' ? `<button class="b acc" data-cg="${c.id}">Cargar tendido</button>` : ''}
          <div class="sec">Circuito ${esc(c.designacion || '')} · ${c.seccion || ''} mm²${c.zTitulo && c.zTitulo !== `${c.desde} → ${c.hasta}` ? ` · zanja compartida: ${esc(c.zTitulo)}` : ''}</div></div>`;
      });
      h += `<p class="hint">Cada tarjeta es un tendido: el inversor, la bobina de cada conductor y los metros. <b>Seguro</b>: hasta ahí el plan de corte no se ve afectado. <b>Riesgo</b>: puede faltar cable más adelante. Más que eso, falta cable.</p>`;
    } else {
      const yaBoton = new Set();
      [...porB.entries()].sort((a, b) => a[0].localeCompare(b[0], 'es', { numeric: true })).forEach(([cod, arr]) => {
        const b = R.bobinas.find((x) => x.codigo === cod && x.cat === cat) || {};
        arr.sort((a, c) => a.orden - c.orden);
        const tot = arr.filter((p) => p.estado === 'listo').reduce((a, p) => a + p.len, 0);
        h += `<div class="card"><h3><span><span class="tag t-${cat}">${cat}</span> Bobina ${esc(cod)}</span><span class="muted">${b.seccion || ''} mm²</span></h3>
          <div class="muted">Saldo actual ${fmt(b.saldoActual, 0)} m · a cortar hoy ${fmt(tot, 0)} m</div>
          ${arr.map((p) => { const c = circ(p.cid); const ya = p.estado === 'ejecutado', env = enviadosHoy.has(p.cid + '|' + p.fase);
            return `<div class="corte ${ya ? 'ok' : env ? 'pend' : ''}"><b>${esc(destino(c))} · ${lbl(p.fase)}</b><span class="m">${fm(p.len)} m</span>${!ya ? tolTxt(tolP(c, p)) : ''}<span class="r">${esc(c.designacion || '')}${c.cat === 'BT' ? ' → ' + esc(c.hasta) : ''}${env && !ya ? ' · enviado, falta aprobar' : ''}</span>${!ya && c.cat !== 'PAT' && !yaBoton.has(c.id) && yaBoton.add(c.id) ? `<button class="b" data-cg="${c.id}">Cargar tendido de ${esc(destino(c))}</button>` : ''}</div>`; }).join('')}</div>`;
      });
      h += `<p class="hint">Cortes listos para hoy (zanjas abiertas), en el orden de corte de cada bobina. Los tachados ya están registrados.</p>`;
    }
    v.innerHTML = h;
    $$('[data-c]', v).forEach((b) => { b.onclick = () => { ui.cat = b.dataset.c; render(); }; });
    $$('[data-m]', v).forEach((b) => { b.onclick = () => { ui.modo = b.dataset.m; ls.set('campo-modo', ui.modo); render(); }; });
    $$('[data-cg]', v).forEach((b) => { b.onclick = () => { ui.carga = 'tendido'; ui.circ = b.dataset.cg; tab = 'cargar'; render(); }; });
  }
  function vCargar(v) {
    const t = ui.carga;
    let h = `<div class="chips">${[['tendido', 'Tendido de cable'], ['str', 'Cable solar'], ['pat', 'PAT'], ['zanja', 'Zanja'], ['obs', 'Observación']].map(([k, n]) => `<button data-k="${k}" class="${k === t ? 'on' : ''}">${n}</button>`).join('')}</div><div class="card"><div class="form" id="f">`;
    const zanjasAb = R.zlist.filter((z) => z.estado !== 'cerrada' || (z.pat && !z.pat.completo)).sort((a, b) => (a.estado === 'abierta' ? 0 : 1) - (b.estado === 'abierta' ? 0 : 1) || a.titulo.localeCompare(b.titulo, 'es', { numeric: true }));
    const optZ = (sel, f) => zanjasAb.filter(f || (() => true)).map((z) => `<option value="${z.id}" ${z.id === sel ? 'selected' : ''}>${esc(z.titulo)}${z.estado === 'abierta' ? ' · abierta' : z.estado === 'cerrada' ? ' · cerrada' : ''}</option>`).join('');
    if (t === 'tendido') {
      const REP = reportados();
      const cs = R.circuitos.filter((c) => c.cat !== 'PAT' && !c.completo && !c.fz.every((f) => (c.fasesInfo[f] || {}).estado === 'ejecutado' || REP.has(c.id + '|' + f))).sort((a, b) => (a.listo === b.listo ? a.cat.localeCompare(b.cat) || a.idx - b.idx : a.listo ? -1 : 1));
      const c = circ(ui.circ) || null;
      h += `<label>Inversor a tender<select id="fC"><option value="">Elegí el inversor / circuito…</option>${cs.map((x) => `<option value="${x.id}" ${c && x.id === c.id ? 'selected' : ''}>${x.listo ? '● ' : ''}${esc(destino(x))}${x.cat === 'BT' ? ' → ' + esc(x.hasta) : ''} · ${esc(x.designacion)}</option>`).join('')}</select></label>`;
      if (c) {
        const bobs = R.bobinas.filter((b) => b.key === c.key);
        h += `<div class="invh"><span class="tag t-${c.cat}">${c.cat}</span><b class="invn">${esc(destino(c))}</b>${c.cat === 'BT' ? `<span class="muted">→ ${esc(c.hasta)}</span>` : ''}</div>${(() => { const ts = c.fz.filter((f) => (c.fasesInfo[f] || {}).estado !== 'ejecutado').map((f) => tolP(c, { fase: f, bobina: (c.fasesInfo[f] || {}).bobina, len: c.lenFase })).filter(Boolean);
          return tolBox(c, c.lenFase, ts.length ? ts.reduce((a, t) => (t.seg < a.seg ? t : a)) : undefined); })()}<div class="sec" style="margin-top:0">Circuito ${esc(c.designacion)} · ${c.seccion} mm²</div>`;
        c.fz.forEach((f) => {
          const pl = c.fasesInfo[f] || {}, rep = REP.get(c.id + '|' + f), real = pl.estado === 'ejecutado' || !!rep;
          h += `<div class="fase ${real ? 'off' : ''}" data-f="${f}"${rep ? ` title="Ya la cargó ${esc(rep)}: falta aprobar"` : ''}><label class="chk"><input type="checkbox" class="fon" ${real ? 'disabled' : 'checked'}><span class="fl">${lbl(f)}${rep ? ` <small class="muted">(cargada por ${esc(rep)})</small>` : ''}</span></label>
            <select class="fb" ${real ? 'disabled' : ''}>${bobs.map((b) => `<option value="${esc(b.codigo)}" ${b.codigo === pl.bobina ? 'selected' : ''}>${esc(b.codigo)} · ${fmt(b.saldoActual, 0)} m</option>`).join('')}</select>
            <input type="number" inputmode="numeric" step="1" class="fm" placeholder="${fm(c.lenFase)} m" value="${pl.estado === 'ejecutado' ? fm(pl.len) : ''}" ${real ? 'disabled' : ''}></div>`;
        });
        h += `<p class="hint">Cargá los metros reales tirados de cada conductor (la bobina propuesta es la del plan). Las fases ya registradas aparecen bloqueadas.</p>`;
      }
    } else if (t === 'str') {
      // cable solar: largo real del conductor rojo (+) y negro (−) de cada string hasta su inversor
      const SL = (window.STRINGS || []), stsL = [...new Set(SL.map((r) => 'STS ' + r[1].match(/^TX(\d+)/)[1]))].sort();
      if (!ui.strSts || !stsL.includes(ui.strSts)) ui.strSts = stsL[0];
      const invs = [...new Set(SL.filter((r) => 'STS ' + r[1].match(/^TX(\d+)/)[1] === ui.strSts).map((r) => r[1]))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
      const env = {}; ls.get(KH, []).filter((x) => x.tipo === 'str' && (est(x) === 'cola' || est(x) === 'pend')).forEach((x) => (x.items || []).forEach((y) => { env[y.id] = y; }));
      const med = (id) => ((S.ccStr || {})[id]) || null;
      h += `<div class="chips" style="margin:0 0 8px">${stsL.map((x) => `<button data-sts="${x}" class="${x === ui.strSts ? 'on' : ''}">${x}</button>`).join('')}</div>
        <label>Inversor<select id="fSi"><option value="">Elegí el inversor…</option>${invs.map((x) => { const L = SL.filter((r) => r[1] === x), n = L.filter((r) => med(r[0]) || env[r[0]]).length; return `<option value="${x}" ${x === ui.strInv ? 'selected' : ''}>${x} · ${n}/${L.length} strings</option>`; }).join('')}</select></label>`;
      if (ui.strInv) {
        const L = SL.filter((r) => r[1] === ui.strInv).sort((a, b) => a[0].localeCompare(b[0], 'es', { numeric: true }));
        h += `<div class="muted" style="margin:4px 0 6px">Metros de cada conductor desde el string hasta el inversor. Entre paréntesis, el estimado del plano.</div>
          <div class="strh"><span>String</span><span>Rojo +</span><span>Negro −</span></div>
          ${L.map((r) => { const m = med(r[0]), e = env[r[0]];
            return `<div class="strr ${m ? 'ok' : e ? 'en' : ''}" data-s="${r[0]}"><div><b>${esc(r[0].replace(/^TX\d+-INV\d+-/, 'ST '))}</b><small>${esc(r[2])}${r[4] > 1 ? (r[3] === 0 ? ' norte' : ' sur') : ''}${m ? ` · ✓ ${fm(m.r || 0)}/${fm(m.n || 0)}` : e ? ' · ⏳ enviado' : ''}</small></div>
              <input type="number" inputmode="decimal" step="0.1" class="sr" placeholder="(${fm(r[5])})"><input type="number" inputmode="decimal" step="0.1" class="sn" placeholder="(${fm(r[6])})"></div>`; }).join('')}
          <p class="hint">Cargá solo los strings que mediste; podés enviar de a poco. Si un string ya estaba cargado, la nueva medición lo reemplaza.</p>`;
      }
    } else if (t === 'pat' && (ui.patT || 'bt') === 'bt') {
      const bobs = R.bobinas.filter((b) => b.key === 'PAT|25');
      h += `<div class="chips" style="margin:0 0 8px"><button data-pt="bt" class="on">PAT de BT (por tramo)</button><button data-pt="mt">PAT en zanja de MT</button></div>
        <div class="muted">Cu desnudo 25 mm² · va aparte del zanjeo de cables</div>
        <label>Tramo (por dónde va)<input type="text" id="fPd" placeholder="Ej.: fila TRK 204–229 · STS 4 → INV 4.12"></label>
        <div class="dos"><label>Metros de PAT<input type="number" inputmode="decimal" step="0.1" id="fPm" value=""></label>
        <label>Bobina<select id="fPb"><option value="">Sin bobina / no sé</option>${bobs.map((b) => `<option value="${esc(b.codigo)}">${esc(b.codigo)}</option>`).join('')}</select></label></div>
        <div class="dos"><label>Saltos instalados<input type="number" inputmode="numeric" step="1" id="fPs" value=""></label><label>Jabalinas<input type="number" inputmode="numeric" step="1" id="fPj" value=""></label></div>`;
    } else if (t === 'pat') {
      const z = R.zlist.find((x) => x.id === ui.zanja);
      h += `<div class="chips" style="margin:0 0 8px"><button data-pt="bt">PAT de BT (por tramo)</button><button data-pt="mt" class="on">PAT en zanja de MT</button></div>`;
      h += `<label>Zanja<select id="fZ"><option value="">Elegí la zanja…</option>${optZ(ui.zanja, (x) => x.pat)}</select></label>`;
      if (z && z.pat) {
        const bobs = R.bobinas.filter((b) => b.key === z.pat.key);
        h += `<div class="muted">PAT Cu ${z.pat.seccion} mm² · largo de zanja ${fm(z.largo)} m</div>
          <div class="dos"><label>Metros de PAT<input type="number" inputmode="decimal" step="0.1" id="fPm" value="${z.largo || ''}"></label>
          <label>Bobina<select id="fPb"><option value="">Sin bobina / no sé</option>${bobs.map((b) => `<option value="${esc(b.codigo)}" ${b.codigo === (z.pat.fasesInfo.C || {}).bobina ? 'selected' : ''}>${esc(b.codigo)}</option>`).join('')}</select></label></div>`;
      }
    } else if (t === 'zanja') {
      const z = R.zlist.find((x) => x.id === ui.zanja);
      h += `<label>Zanja<select id="fZ"><option value="">Elegí la zanja…</option>${optZ(ui.zanja)}</select></label>`;
      if (z) h += `<div class="muted">${z.miembros.length} circuito${z.miembros.length > 1 ? 's' : ''} · largo actual ${fm(z.largo)} m</div><label>Largo real de la zanja terminada (m)<input type="number" inputmode="decimal" step="0.1" id="fZl" value=""></label>`;
    } else {
      h += `<label>Sobre (opcional)<select id="fZ"><option value="">General</option>${optZ(ui.zanja)}</select></label>`;
    }
    h += `<label>Fecha del trabajo<input type="date" id="fD" value="${hoy()}" max="${hoy()}" min="${fAdd(hoy(), -30)}"></label><label>Observación${t === 'obs' ? '' : ' (opcional)'}<textarea id="fO" placeholder="Ej.: se encontró roca, faltó material, quedó cable de más…"></textarea></label>
      <button class="b pri" id="fEnv">Enviar parte</button></div></div>`;
    v.innerHTML = h;
    $$('[data-k]', v).forEach((b) => { b.onclick = () => { ui.carga = b.dataset.k; render(); }; });
    $$('[data-pt]', v).forEach((b) => { b.onclick = () => { ui.patT = b.dataset.pt; render(); }; });
    $$('[data-sts]', v).forEach((b) => { b.onclick = () => { ui.strSts = b.dataset.sts; ui.strInv = ''; render(); }; });
    { const si = $('#fSi', v); if (si) si.onchange = () => { ui.strInv = si.value; render(); }; }
    const fc = $('#fC', v); if (fc) fc.onchange = () => { ui.circ = fc.value; render(); };
    const fz = $('#fZ', v); if (fz && t !== 'obs') fz.onchange = () => { ui.zanja = fz.value; render(); };
    $$('.fon', v).forEach((c) => { c.onchange = () => c.closest('.fase').classList.toggle('off', !c.checked); });
    const cc = circ(ui.circ);
    $$('.fm', v).forEach((i) => { const fila = i.closest('.fase'); const up = () => { const tt = tolP(cc, { fase: fila.dataset.f, bobina: $('.fb', fila).value, len: cc.lenFase }); const m = Number(String(i.value).replace(',', '.')); const nv = tt && m > 0 ? window.Margen.nivel(tt, m) : null; i.classList.remove('lv-ok', 'lv-riesgo', 'lv-falta'); if (nv) i.classList.add('lv-' + nv); }; i.oninput = up; $('.fb', fila).addEventListener('change', up); up(); });
    $('#fEnv', v).onclick = () => enviarForm(t, v);
  }
  async function enviarForm(t, v) {
    const fecha = $('#fD', v).value || hoy(), obs = $('#fO', v).value.trim();
    let p = null;
    if (t === 'tendido') {
      const c = circ(ui.circ); if (!c) return toast('Elegí el inversor a tender', true);
      const fases = $$('.fase', v).filter((r) => { const k = $('.fon', r); return k.checked && !k.disabled; }).map((r) => ({ f: r.dataset.f, bobina: $('.fb', r).value, metros: Number(String($('.fm', r).value).replace(',', '.')) }));
      if (!fases.length) return toast('Marcá al menos un conductor', true);
      if (fases.some((f) => !(f.metros > 0))) return toast('Completá los metros de cada conductor marcado', true);
      if (fases.some((f) => f.metros > c.lenFase * 1.5 || f.metros < c.lenFase * 0.5)) { if (!confirm('Algún valor difiere mucho de la lista (' + fm(c.lenFase) + ' m). ¿Enviar igual?')) return; }
      p = { tipo: 'tendido', circuito: c.id, designacion: c.designacion, desde: c.desde, hasta: c.hasta, cat: c.cat, fases };
    } else if (t === 'str') {
      if (!ui.strInv) return toast('Elegí el inversor', true);
      const SL = new Map((window.STRINGS || []).map((r) => [r[0], r])), nv = (i) => { const x = Number(String(i.value).replace(',', '.')); return x > 0 ? Math.round(x * 10) / 10 : 0; };
      const items = $$('.strr', v).map((r) => ({ id: r.dataset.s, r: nv($('.sr', r)), n: nv($('.sn', r)) })).filter((x) => x.r || x.n);
      if (!items.length) return toast('Cargá los metros de al menos un string', true);
      const raro = items.filter((x) => { const e = SL.get(x.id); return e && ((x.r && (x.r > e[6] * 1.6 + 20 || x.r < e[5] * 0.4)) || (x.n && (x.n > e[6] * 1.6 + 20 || x.n < e[5] * 0.4))); });
      if (raro.length && !confirm(`${raro.map((x) => x.id).join(', ')}: los metros difieren mucho del estimado. ¿Enviar igual?`)) return;
      p = { tipo: 'str', inv: ui.strInv, items };
    } else if (t === 'pat' && (ui.patT || 'bt') === 'bt') {
      const n = (id) => Number(String($(id, v).value).replace(',', '.')) || 0;
      const m = n('#fPm'), sa = Math.round(n('#fPs')), ja = Math.round(n('#fPj')), d = $('#fPd', v).value.trim();
      if (!d) return toast('Escribí por dónde va el tramo', true);
      if (!(m > 0) && !sa && !ja) return toast('Cargá los metros de PAT (o los saltos / jabalinas)', true);
      p = { tipo: 'patbt', desc: d, metros: m, bobina: $('#fPb', v).value, saltos: sa, jab: ja };
    } else if (t === 'pat') {
      const z = R.zlist.find((x) => x.id === ui.zanja); if (!z) return toast('Elegí la zanja', true);
      const m = Number(String($('#fPm', v).value).replace(',', '.')); if (!(m > 0)) return toast('Cargá los metros de PAT', true);
      p = { tipo: 'pat', zanja: z.id, titulo: z.titulo, metros: m, bobina: $('#fPb', v).value };
    } else if (t === 'zanja') {
      const z = R.zlist.find((x) => x.id === ui.zanja); if (!z) return toast('Elegí la zanja', true);
      const m = Number(String($('#fZl', v).value).replace(',', '.')); if (!(m > 0)) return toast('Cargá el largo real', true);
      p = { tipo: 'zanja', zanja: z.id, titulo: z.titulo, largo: m };
    } else {
      if (!obs) return toast('Escribí la observación', true);
      const z = R.zlist.find((x) => x.id === $('#fZ', v).value);
      p = { tipo: 'obs', zanja: z ? z.id : '', titulo: z ? z.titulo : '' };
    }
    p.fecha = fecha; if (obs) p.obs = obs;
    $('#fEnv', v).disabled = true;
    await encolar(p);
    ui.circ = null; tab = 'mios'; render();
  }
  // ---------- frente civil: fundaciones de STS y edificio O&M ----------
  const CV = () => window.CIVIL || { ETAPAS: [], SALA_ET: [], SALA_ZAP: [], SALA_VIG: [], STS: [] };
  const stsL = () => { const ks = Object.keys(S.fundaciones || {}); const b = CV().STS.slice(); ks.forEach((k) => { if (!b.includes(k)) b.push(k); }); return b.sort((a, c) => a.localeCompare(c, 'es', { numeric: true })); };
  const fAv = (s, k) => (((S.fundaciones || {})[s]) || {})[k] || {};
  const sAv = (k, el) => (((S.sala || {}).av || {})[k + '|' + el]) || {};
  const sEls = (e) => (e.a === 'zap' ? CV().SALA_ZAP.map((z) => z.id) : e.a === 'viga' ? CV().SALA_VIG.map((x) => x.id) : ['G']);
  const estC = (v) => (v.ok ? 'ok' : v.ini ? 'cur' : 'pend');
  const ESTN = { ok: '✓ terminada', cur: '▶ en curso', pend: 'pendiente' };
  const fc = (f) => (f ? new Date(f + 'T12:00').toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }) : '');
  // partes civiles enviados y todavía sin aprobar (para no cargar dos veces)
  const civEnviados = () => ls.get(KH, []).filter((p) => (p.tipo === 'fund' || p.tipo === 'sala') && (est2(p) === 'cola' || est2(p) === 'pend'));
  function vCivPlan(v) {
    const ET = CV().ETAPAS, pend = civEnviados();
    let h = '<h3 class="cvh">Fundaciones de STS</h3>';
    stsL().forEach((s) => {
      const done = ET.filter(([k]) => fAv(s, k).ok).length, cur = ET.find(([k]) => { const x = fAv(s, k); return x.ini && !x.ok; }), sig = ET.find(([k]) => !fAv(s, k).ok && !fAv(s, k).ini);
      h += `<div class="card cv"><div class="cvt"><b>${esc(s)}</b><span class="cvp">${Math.round(done / ET.length * 100)} %</span></div><div class="cvbar">${ET.map(([k, n]) => `<i class="${estC(fAv(s, k))}" title="${esc(n)}"></i>`).join('')}</div>
        <div class="muted">${cur ? `En curso: <b>${esc(cur[1])}</b>` : ''}${cur && sig ? ' · ' : ''}${sig ? `Sigue: ${esc(sig[1])}` : done === ET.length ? '<b style="color:var(--ok)">Base terminada</b>' : ''}</div>
        ${pend.filter((p) => p.tipo === 'fund' && p.sts === s).map((p) => `<div class="cvpend">Enviado: ${esc(p.n)} ${p.accion === 'fin' ? 'terminada' : 'iniciada'} · falta aprobar</div>`).join('')}
        <button class="b" data-cvf="${esc(s)}">Cargar avance de ${esc(s)}</button></div>`;
    });
    const SE = CV().SALA_ET;
    if (SE.length) {
      const pe = SE.map((e) => { const els = sEls(e), vs = els.map((x) => sAv(e.k, x)); return { e, n: els.length, ok: vs.filter((x) => x.ok).length, cur: vs.filter((x) => x.ini && !x.ok).length }; });
      const pct = Math.round(pe.reduce((a, x) => a + x.ok / x.n, 0) / pe.length * 100);
      h += `<h3 class="cvh">Edificio O&M</h3><div class="card cv"><div class="cvt"><b>Avance del edificio</b><span class="cvp">${pct} %</span></div>
        ${pe.filter((x) => x.ok < x.n).slice(0, 6).map((x) => `<div class="cvr"><span>${esc(x.e.n)}</span><span class="muted">${x.n > 1 ? `${x.ok}/${x.n}${x.cur ? ` · ${x.cur} en curso` : ''}` : ESTN[x.cur ? 'cur' : 'pend']}</span></div>`).join('')}
        ${pend.filter((p) => p.tipo === 'sala').map((p) => `<div class="cvpend">Enviado: ${esc(p.n)}${p.els && p.els[0] !== 'G' ? ' · ' + p.els.join(', ') : ''} · falta aprobar</div>`).join('')}
        <button class="b" data-cvs="1">Cargar avance del edificio</button></div>`;
    }
    v.innerHTML = h + '<p class="hint">Lo que cargues llega a la oficina como parte y se suma al avance cuando se aprueba.</p>';
    $$('[data-cvf]', v).forEach((b) => { b.onclick = () => { ui.civ = 'fund'; ui.sts = b.dataset.cvf; tab = 'cargar'; render(); }; });
    $$('[data-cvs]', v).forEach((b) => { b.onclick = () => { ui.civ = 'sala'; tab = 'cargar'; render(); }; });
  }
  function vCivCargar(v) {
    const t = ui.civ;
    let h = `<div class="chips">${[['fund', 'Fundaciones STS'], ['hinv', 'Hincado inversores'], ['sala', 'Edificio O&M'], ['obs', 'Observación']].map(([k, n]) => `<button data-ck="${k}" class="${k === t ? 'on' : ''}">${n}</button>`).join('')}</div><div class="card"><div class="form">`;
    if (t === 'fund') {
      const s = ui.sts || stsL()[0]; ui.sts = s;
      h += `<label>STS<select id="cS">${stsL().map((x) => `<option ${x === s ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
        <div class="muted">Elegí la etapa y si se inició o se terminó.</div><div class="cvets">${CV().ETAPAS.map(([k, n]) => { const a = fAv(s, k), e = estC(a);
          return `<label class="cvet ${e}"><input type="radio" name="cE" value="${k}" ${e === 'ok' ? '' : ''}><span class="n">${esc(n)}</span><span class="e">${ESTN[e]}${a.ini ? ' · ' + fc(a.ini) : ''}${a.ok && a.fin ? ' → ' + fc(a.fin) : ''}</span></label>`; }).join('')}</div>`;
    } else if (t === 'hinv') {
      // hincas de soporte de los inversores: se tocan las hincas hechas (o el inversor entero)
      const IV = (window.PLANO ? window.PLANO.inv : []).slice().sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true })), stI = (id) => 'STS ' + ((/^TX(\d+)/.exec(id) || [])[1] || '?');
      const stsI = [...new Set(IV.map((x) => stI(x.id)))].sort(); if (!ui.hvSts || !stsI.includes(ui.hvSts)) ui.hvSts = stsI[0];
      const HV = S.hincInv || {}, nDe = (id) => ((HV.t || {})[id] || {}).n || (HV.cfg || {}).n || 2, hecha = (id, i) => !!((((HV.t || {})[id] || {}).h || [])[i]);
      const env = {}; ls.get(KH, []).filter((x) => x.tipo === 'hinv' && (est(x) === 'cola' || est(x) === 'pend')).forEach((x) => (x.items || []).forEach((y) => { (env[y.id] = env[y.id] || new Set()); (y.todas ? Array.from({ length: nDe(y.id) }, (_, i) => i) : y.p).forEach((q) => env[y.id].add(q)); }));
      ui.hvSel = ui.hvSel || {};
      h += `<div class="chips" style="margin:0 0 8px">${stsI.map((x) => `<button data-hs="${x}" class="${x === ui.hvSts ? 'on' : ''}">${x}</button>`).join('')}</div>
        <div class="muted">Tocá los inversores que se hincaron. Verde = ya registrado · azul = enviado.</div>
        <div class="hvgrid">${IV.filter((x) => stI(x.id) === ui.hvSts).map((x) => { const n = nDe(x.id), ok = Array.from({ length: n }, (_, i) => hecha(x.id, i)).every(Boolean), en = env[x.id] && env[x.id].size >= n, k = ok ? 'ok' : en ? 'en' : ui.hvSel[x.id] ? 'sel' : '';
          return `<button class="hvt1 ${k}" data-iv="${x.id}" ${ok || en ? 'disabled' : ''}><b>${esc(x.id.replace(/^TX\d+-/, ''))}</b><span>${ok ? '✓ hincado' : en ? '⏳ enviado' : 'pendiente'}</span></button>`; }).join('')}</div>`;
    } else if (t === 'sala') {
      const SE = CV().SALA_ET, e = SE.find((x) => x.k === ui.sEt) || SE.find((x) => sEls(x).some((el) => !sAv(x.k, el).ok)) || SE[0]; ui.sEt = e.k;
      const grupos = [...new Set(SE.map((x) => x.g))];
      h += `<label>Etapa<select id="cSE">${grupos.map((g) => `<optgroup label="${esc(g)}">${SE.filter((x) => x.g === g).map((x) => { const els = sEls(x), ok = els.filter((el) => sAv(x.k, el).ok).length; return `<option value="${x.k}" ${x.k === e.k ? 'selected' : ''}>${esc(x.n)} (${ok === els.length ? '✓' : els.length > 1 ? ok + '/' + els.length : sAv(x.k, 'G').ini ? 'en curso' : 'pendiente'})</option>`; }).join('')}</optgroup>`).join('')}</select></label>`;
      if (e.a !== 'gral') {
        const els = sEls(e);
        h += `<div class="muted">${e.a === 'zap' ? 'Zapatas' : 'Vigas'}: tocá las que se trabajaron (podés elegir varias)</div><div class="cvels">${els.map((el) => { const a = sAv(e.k, el); return `<button class="cvel ${estC(a)} ${ui.sEls.includes(el) ? 'sel' : ''}" data-el="${el}">${el}<small>${a.ok ? '✓' : a.ini ? '▶' : ''}</small></button>`; }).join('')}</div>
          <div class="cvsel"><button class="b" id="cAll">Todas las pendientes</button><button class="b" id="cNone">Ninguna</button></div>`;
      } else { const a = sAv(e.k, 'G'); h += `<div class="muted">Estado: ${ESTN[estC(a)]}${a.pct && !a.ok ? ` · ${a.pct} %` : ''}</div><label>Avance estimado (%) si sigue en curso<input type="number" inputmode="numeric" id="cP" min="0" max="99" step="5" placeholder="ej. 50" value="${a.pct && !a.ok ? a.pct : ''}"></label>`; }
    }
    if (t !== 'obs' && t !== 'hinv') h += `<div class="seg2" id="cA"><button data-ac="ini" class="${ui.cAc !== 'fin' ? 'on' : ''}">▶ Se inició</button><button data-ac="fin" class="${ui.cAc === 'fin' ? 'on' : ''}">✓ Se terminó</button></div>`;
    h += `<label>Fecha del trabajo<input type="date" id="fD" value="${hoy()}" max="${hoy()}" min="${fAdd(hoy(), -30)}"></label><label>Observación${t === 'obs' ? '' : ' (opcional)'}<textarea id="fO" placeholder="Ej.: llovió y se suspendió el hormigonado, faltó hierro…"></textarea></label>
      <button class="b pri" id="fEnv">Enviar parte</button></div></div>`;
    v.innerHTML = h;
    $$('[data-ck]', v).forEach((b) => { b.onclick = () => { ui.civ = b.dataset.ck; render(); }; });
    const cs = $('#cS', v); if (cs) cs.onchange = () => { ui.sts = cs.value; render(); };
    $$('[data-hs]', v).forEach((b) => { b.onclick = () => { ui.hvSts = b.dataset.hs; render(); }; });
    $$('.hvt1[data-iv]:not([disabled])', v).forEach((b) => { b.onclick = () => { const id = b.dataset.iv; ui.hvSel[id] = !ui.hvSel[id]; b.classList.toggle('sel', !!ui.hvSel[id]); b.querySelector('span').textContent = ui.hvSel[id] ? 'a enviar' : 'pendiente'; }; });
    const se = $('#cSE', v); if (se) se.onchange = () => { ui.sEt = se.value; ui.sEls = []; render(); };
    $$('[data-el]', v).forEach((b) => { b.onclick = () => { const el = b.dataset.el; ui.sEls = ui.sEls.includes(el) ? ui.sEls.filter((x) => x !== el) : ui.sEls.concat(el); b.classList.toggle('sel'); }; });
    const ca = $('#cAll', v); if (ca) ca.onclick = () => { const e = CV().SALA_ET.find((x) => x.k === ui.sEt); ui.sEls = sEls(e).filter((el) => !sAv(e.k, el).ok); render(); };
    const cn = $('#cNone', v); if (cn) cn.onclick = () => { ui.sEls = []; render(); };
    $$('[data-ac]', v).forEach((b) => { b.onclick = () => { ui.cAc = b.dataset.ac; $$('[data-ac]', v).forEach((x) => x.classList.toggle('on', x === b)); }; });
    $('#fEnv', v).onclick = () => enviarCivil(t, v);
  }
  async function enviarCivil(t, v) {
    const fecha = $('#fD', v).value || hoy(), obs = $('#fO', v).value.trim(), accion = ui.cAc === 'fin' ? 'fin' : 'ini';
    let p = null;
    if (t === 'fund') {
      const r = $('input[name=cE]:checked', v); if (!r) return toast('Elegí la etapa', true);
      const et = CV().ETAPAS.find(([k]) => k === r.value); p = { tipo: 'fund', sts: ui.sts, etapa: et[0], n: et[1], accion };
      const a = fAv(ui.sts, et[0]); if (a.ok && !confirm(`${et[1]} ya figura terminada en ${ui.sts}. ¿Enviar igual?`)) return;
    } else if (t === 'hinv') {
      const items = Object.entries(ui.hvSel || {}).filter(([, on]) => on).map(([id]) => ({ id, todas: true }));
      if (!items.length) return toast('Tocá al menos un inversor', true);
      p = { tipo: 'hinv', items };
    } else if (t === 'sala') {
      const e = CV().SALA_ET.find((x) => x.k === ui.sEt); const els = e.a === 'gral' ? ['G'] : ui.sEls.slice();
      if (!els.length) return toast('Tocá al menos una ' + (e.a === 'zap' ? 'zapata' : 'viga'), true);
      p = { tipo: 'sala', etapa: e.k, n: e.n, els, accion };
      if (e.a === 'gral' && accion === 'ini') { const pc = Number($('#cP', v) && $('#cP', v).value); if (pc > 0) p.pct = Math.min(99, pc); }
    } else { if (!obs) return toast('Escribí la observación', true); p = { tipo: 'obs', titulo: 'Frente civil' }; }
    p.fecha = fecha; if (obs) p.obs = obs;
    $('#fEnv', v).disabled = true;
    await encolar(p);
    ui.sEls = []; ui.cAc = null; ui.hvSel = {}; tab = 'mios'; render();
  }
  // ---------- registro de hincado de trackers (Calidad): por tracker completo o hinca por hinca ----------
  // Las hincas se numeran de norte a sur (1 = norte). Lo marcado queda guardado en el celular hasta enviarlo,
  // así un tracker a medio hincar se completa al día siguiente. Llega a la oficina como parte «htrk».
  const hTrk = () => (window.PLANO ? window.PLANO.trk : []);
  const hN = (t) => ((window.REPLANTEO && window.REPLANTEO.trk[t.id]) || {}).n || (t.t === '1P26' ? 7 : 13);
  const hNum = (id) => String(id).replace('TRK-', '');
  const hH = () => S.hincado || {};
  const KHD = () => 'campo-hin-' + ses.id.slice(0, 16);
  const hDraft = () => ls.get(KHD(), {}), hDraftSet = (d) => ls.set(KHD(), d);
  // lo enviado y sin aprobar (propio y de otros usuarios): tracker → Set de posiciones (0..n-1)
  function hEnv() {
    const m = {}, add = (p) => (p.items || []).forEach((x) => { const t = hTrk().find((y) => y.id === x.id); if (!t) return; const st = (m[x.id] = m[x.id] || new Set()); (x.todas ? Array.from({ length: hN(t) }, (_, i) => i) : x.p || []).forEach((q) => st.add(q)); });
    (S.partes || []).filter((p) => p.tipo === 'htrk' && p.estado === 'pendiente').forEach(add);
    ls.get(KH, []).filter((p) => p.tipo === 'htrk' && (est(p) === 'cola' || est(p) === 'pend')).forEach(add);
    return m;
  }
  // estado de cada hinca: ok (aprobado), en (enviado), dr (marcada en este celular), '' (pendiente)
  function hPos(t, E) {
    const n = hN(t), av = (hH().avance || {})[t.id], pc = ((hH().parc || {})[t.id] || {}).h || [], e = (E || hEnv())[t.id] || new Set(), d = hDraft()[t.id] || [];
    return Array.from({ length: n }, (_, i) => ({ i, k: av || pc[i] ? 'ok' : e.has(i) ? 'en' : d.includes(i) ? 'dr' : '', f: av ? av.f : pc[i] || null }));
  }
  const hCnt = (t, E) => { const P = hPos(t, E); return { n: P.length, ok: P.filter((x) => x.k === 'ok').length, en: P.filter((x) => x.k === 'en').length, dr: P.filter((x) => x.k === 'dr').length }; };
  const hSecs = () => [...new Set(hTrk().map((t) => t.s))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  function hTile(t, E) {
    const c = hCnt(t, E), hech = c.ok + c.en + c.dr, k = c.ok >= c.n ? 'ok' : c.dr ? 'dr' : c.en && c.ok + c.en >= c.n ? 'en' : hech ? 'par' : '';
    return `<button class="ptile htile ${k}" data-ht="${t.id}"><b>${hNum(t.id)}</b><small>${c.ok >= c.n ? '✓' : `${hech}/${c.n}`}</small></button>`;
  }
  function vHinPlan(v) {
    const secs = hSecs(); if (!ui.hSec || !secs.includes(ui.hSec)) ui.hSec = secs[0];
    const E = hEnv(), T = hTrk(); let nT = 0, nH = 0, tot = 0, hoyT = 0, parT = 0; const d0 = hoy();
    T.forEach((t) => { const c = hCnt(t, E); tot += c.n; nH += c.ok; if (c.ok >= c.n) { nT++; if (((hH().avance || {})[t.id] || {}).f === d0) hoyT++; } else if (c.ok) parT++; });
    const nDr = Object.values(hDraft()).reduce((a, l) => a + l.length, 0);
    v.innerHTML = `<div class="card pkpi"><div><small>Trackers hincados</small><b>${fmt(nT)}</b><span>de ${fmt(T.length)} · ${fmt(T.length ? nT / T.length * 100 : 0, 1)} %</span></div><div class="pbar"><i style="width:${T.length ? (nT / T.length * 100).toFixed(1) : 0}%"></i></div>
      <div class="muted">${fmt(nH)} de ${fmt(tot)} hincas${parT ? ` · ${parT} tracker${parT > 1 ? 's' : ''} a medio hincar` : ''}${hoyT ? ` · ${hoyT} completado${hoyT > 1 ? 's' : ''} hoy` : ''}</div>
      ${nDr ? `<div class="muted"><b style="color:#b7791f">${nDr} hinca${nDr > 1 ? 's' : ''} marcada${nDr > 1 ? 's' : ''} en este celular sin enviar</b></div>` : ''}</div>
      <div class="chips">${secs.map((x) => { const L = T.filter((t) => t.s === x), ok = L.filter((t) => { const c = hCnt(t, E); return c.ok >= c.n; }).length; return `<button data-hsx="${x}" class="${x === ui.hSec ? 'on' : ''}">Sector ${x} · ${ok}/${L.length}</button>`; }).join('')}</div>
      ${(() => { const r = dResumen(T, {}), rs = dResumen(T.filter((t) => t.s === ui.hSec), {}), pc = (a, b) => fmt(b ? a / b * 100 : 0, 0);
        return `<div class="dsec"><div><b>Distribución de hincas</b><span>Obra ${pc(r.hu, r.nh)} % · Sector ${esc(ui.hSec)}: ${fmt(rs.hu)}/${fmt(rs.nh)} hincas (${rs.h}/${rs.n} trackers)</span></div><button class="b" data-dir="dh">Registrar</button></div>
          ${(() => { const c = poCuenta(); return c.n ? `<div class="dsec"><div><b>Pull out test</b><span>${c.listas} lista${c.listas === 1 ? '' : 's'} para ensayar${c.seg ? ` · <b style="color:#b3261e">${c.seg} reemplazo${c.seg > 1 ? 's' : ''} por falla</b>` : ''} · ${c.ens} de ${c.n} ensayadas</span></div><button class="b" data-dir="po">Registrar</button></div>` : ''; })()}
          <div class="dsec"><div><b>Distribución de tubos de torque</b><span>Obra ${pc(r.tu, r.nt)} % · Sector ${esc(ui.hSec)}: ${fmt(rs.tu)}/${fmt(rs.nt)} tubos (${rs.t}/${rs.n} trackers)</span></div><button class="b" data-dir="dt">Registrar</button></div>`; })()}
      <div class="ptiles">${T.filter((t) => t.s === ui.hSec).map((t) => hTile(t, E)).join('')}</div>
      <p class="hint">Verde: hincado · celeste: a medio hincar · azul: enviado, falta aprobar · ámbar: marcado en este celular sin enviar. Tocá un tracker para registrarlo.</p>`;
    $$('[data-dir]', v).forEach((b) => { b.onclick = () => { ui.hReg = b.dataset.dir; ls.set('campo-hreg', ui.hReg); tab = 'cargar'; render(); }; });
    $$('[data-hsx]', v).forEach((b) => { b.onclick = () => { ui.hSec = b.dataset.hsx; render(); }; });
    $$('[data-ht]', v).forEach((b) => { b.onclick = () => { ui.hSec = (hTrk().find((t) => t.id === b.dataset.ht) || {}).s || ui.hSec; ui.hAbre = b.dataset.ht; ui.hReg = 'hin'; tab = 'cargar'; render(); }; });
  }
  const hRegSeg = () => `<div class="seg2 hreg" id="hRg"><button data-rg="hin" class="${!['dh', 'dt', 'po', 'corr'].includes(ui.hReg) ? 'on' : ''}">🔩 Hincado</button><button data-rg="dh" class="${ui.hReg === 'dh' ? 'on' : ''}">🚚 Dist. hincas</button><button data-rg="dt" class="${ui.hReg === 'dt' ? 'on' : ''}">🚚 Dist. tubos</button><button data-rg="po" class="${ui.hReg === 'po' ? 'on' : ''}">🧪 Pull out</button><button data-rg="corr" class="${ui.hReg === 'corr' ? 'on' : ''}">✏️ Corregir</button></div>`;
  const hRegBind = (v) => $$('[data-rg]', v).forEach((b) => { b.onclick = () => { ui.hReg = b.dataset.rg; ls.set('campo-hreg', ui.hReg); render(); }; });
  function vHinCargar(v) {
    if (ui.hReg == null) ui.hReg = ls.get('campo-hreg', 'hin');
    if (ui.hReg === 'dist') ui.hReg = 'dh'; // versión anterior: distribución con hincas y tubos juntos
    if (ui.hReg === 'dh' || ui.hReg === 'dt') return vDistCargar(v);
    if (ui.hReg === 'po') return vPoCargar(v);
    if (ui.hReg === 'corr') return vCorr(v);
    const secs = hSecs(); if (!ui.hSec || !secs.includes(ui.hSec)) ui.hSec = secs[0];
    if (!ui.hFecha) ui.hFecha = hoy(); if (!ui.hModo) ui.hModo = ls.get('campo-hmodo', 'trk');
    const E = hEnv(), D0 = hDraft(), T = hTrk();
    const nTr = Object.keys(D0).filter((id) => D0[id].length).length, nHi = Object.values(D0).reduce((a, l) => a + l.length, 0);
    v.innerHTML = `${hRegSeg()}<div class="card hcab">${fechaSel('hFecha', 'Fecha de hincado')}
        <div class="seg2" id="hMo"><button data-hm="trk" class="${ui.hModo === 'trk' ? 'on' : ''}">Tracker completo</button><button data-hm="hin" class="${ui.hModo === 'hin' ? 'on' : ''}">Hinca por hinca</button></div>
        <div class="muted">${ui.hModo === 'trk' ? 'Tocá los trackers que quedaron <b>completos</b>. Tocá de nuevo para sacarlo.' : 'Tocá un tracker y marcá las hincas que se hicieron (1 = norte). Sirve para los que quedan a medio hincar.'} Para <b>corregir</b> uno ya registrado (✓), tocalo.</div></div>
      <div class="chips">${secs.map((x) => `<button data-hsx="${x}" class="${x === ui.hSec ? 'on' : ''}">Sector ${x}</button>`).join('')}</div>
      <div class="ptiles">${T.filter((t) => t.s === ui.hSec).map((t) => hTile(t, E)).join('')}</div>
      <div class="hbar ${nHi ? '' : 'vacia'}"><div><b>${nTr} tracker${nTr === 1 ? '' : 's'}</b><span>${nHi} hinca${nHi === 1 ? '' : 's'} marcada${nHi === 1 ? '' : 's'}</span></div>
        <button class="b" id="hLim" ${nHi ? '' : 'disabled'}>Limpiar</button><button class="b pri" id="hEnv" ${nHi ? '' : 'disabled'}>Enviar parte</button></div>
`;
    hRegBind(v);
    fechaBind(v);
    $$('[data-hm]', v).forEach((b) => { b.onclick = () => { ui.hModo = b.dataset.hm; ls.set('campo-hmodo', ui.hModo); render(); }; });
    $$('[data-hsx]', v).forEach((b) => { b.onclick = () => { ui.hSec = b.dataset.hsx; render(); }; });
    $$('[data-ht]', v).forEach((b) => { b.onclick = () => {
      const t = T.find((x) => x.id === b.dataset.ht), P = hPos(t, E), libres = P.filter((x) => x.k === '' || x.k === 'dr').map((x) => x.i);
      if (!libres.length) { if (P.every((x) => x.k === 'ok')) hCorr(v, t, 'hin'); else toast(`${t.id} ya está enviado: falta aprobarlo en la oficina`); return; }
      if (ui.hModo === 'trk') { const d = hDraft(), todas = libres.every((i) => (d[t.id] || []).includes(i)); if (todas) delete d[t.id]; else d[t.id] = libres; hDraftSet(d); hRefresca(v); }
      else hHoja(v, t); }; });
    $('#hLim', v).onclick = () => { if (confirm('¿Borrar todo lo marcado en este celular sin enviar?')) { hDraftSet({}); render(); } };
    $('#hEnv', v).onclick = () => hEnviar(v);
    // desde Avance: se abre directo la hoja del tracker tocado
    if (ui.hAbre) { const t = T.find((x) => x.id === ui.hAbre); ui.hAbre = null; if (t) { const c = hCnt(t, E); if (c.ok + c.en < c.n) hHoja(v, t); } }
  }
  // vuelve a dibujar manteniendo la posición de la lista
  // contenedor de las hojas, directo en el body (fuera de cualquier animación de la vista)
  const hBox = () => document.getElementById('hSheetB') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'hSheetB' }));
  const hRefresca = (v) => { const y = window.scrollY; render(); window.scrollTo(0, y); };
  // hoja con las hincas de un tracker, de norte a sur
  function hHoja(v, t) {
    const box = hBox(), E = hEnv(), P = hPos(t, E), d = new Set(hDraft()[t.id] || []);
    const dib = () => { const lib = P.filter((x) => x.k === '' || x.k === 'dr');
      box.innerHTML = `<div class="hsh-bg"></div><div class="hsh"><div class="hsh-h"><div><b>${t.id}</b><span>Sector ${t.s} · ${P.length} hincas · ${P.filter((x) => x.k === 'ok').length} ya registradas</span></div><button class="hsh-x" aria-label="Cerrar">✕</button></div>
        <div class="hsh-n">▲ NORTE</div><div class="hsh-l">${P.map((x) => { const k = x.k === 'ok' || x.k === 'en' ? x.k : d.has(x.i) ? 'dr' : '';
          return `<button class="hpin ${k}" data-hi="${x.i}" ${x.k === 'ok' || x.k === 'en' ? 'disabled' : ''}><b>${x.i + 1}</b><span>${x.k === 'ok' ? '✓ hincada' + (x.f ? ' ' + new Date(x.f + 'T12:00').toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }) : '') : x.k === 'en' ? 'enviada' : d.has(x.i) ? '✓ marcada' : 'pendiente'}</span></button>`; }).join('')}</div><div class="hsh-n">▼ SUR</div>
        <div class="hsh-b"><button class="b" id="hTo">${lib.length && lib.every((x) => d.has(x.i)) ? 'Ninguna' : 'Todas las pendientes'}</button><button class="b pri" id="hOk">Listo</button></div></div>`;
      $$('[data-hi]', box).forEach((b) => { b.onclick = () => { const i = Number(b.dataset.hi); if (d.has(i)) d.delete(i); else d.add(i); dib(); }; });
      $('#hTo', box).onclick = () => { const todas = lib.length && lib.every((x) => d.has(x.i)); lib.forEach((x) => (todas ? d.delete(x.i) : d.add(x.i))); dib(); };
      const cerrar = () => { const D1 = hDraft(); if (d.size) D1[t.id] = [...d].sort((a, b) => a - b); else delete D1[t.id]; hDraftSet(D1); box.innerHTML = ''; document.body.classList.remove('hsh-on'); hRefresca(v); };
      $('#hOk', box).onclick = cerrar; $('.hsh-x', box).onclick = cerrar; $('.hsh-bg', box).onclick = cerrar; };
    document.body.classList.add('hsh-on'); dib();
  }
  async function hEnviar(v) {
    const D0 = hDraft(), T = hTrk(), items = [];
    Object.entries(D0).forEach(([id, l]) => { const t = T.find((x) => x.id === id); if (!t || !l.length) return; const P = hPos(t), falta = P.filter((x) => x.k === '' || x.k === 'dr').map((x) => x.i);
      const pos = l.filter((i) => falta.includes(i)); if (!pos.length) return;
      items.push(pos.length === falta.length && !P.some((x) => x.k === 'ok' || x.k === 'en') ? { id, todas: true } : { id, p: pos }); });
    if (!items.length) return toast('No hay hincas marcadas', true);
    const nH = items.reduce((a, x) => a + (x.todas ? hN(T.find((t) => t.id === x.id)) : x.p.length), 0), box = hBox();
    // confirmación en una hoja (sin prompt(): no anda en todos los celulares)
    box.innerHTML = `<div class="hsh-bg"></div><div class="hsh"><div class="hsh-h"><div><b>Enviar parte de hincado</b><span>${new Date(ui.hFecha + 'T12:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}${ui.hFecha && ui.hFecha !== hoy() ? ' · <b style="color:#b86200">no es hoy</b>' : ''}</span></div><button class="hsh-x" aria-label="Cerrar">✕</button></div>
      <div class="hsh-l" style="margin-top:10px">${items.map((x) => `<div class="hpin ${x.todas ? 'ok' : 'dr'}"><b>${hNum(x.id)}</b><span>${x.todas ? 'tracker completo' : `hincas ${x.p.map((i) => i + 1).join(', ')}`}</span></div>`).join('')}</div>
      <div class="muted" style="margin:8px 0 4px">${items.length} tracker${items.length > 1 ? 's' : ''} · ${nH} hincas</div>
      <textarea id="hObs" placeholder="Observación (opcional): rechazo, hinca cambiada, etc." style="font:inherit;font-size:15px;padding:9px;border:1.5px solid var(--line);border-radius:10px;min-height:60px"></textarea>
      <div class="hsh-b"><button class="b" id="hNo">Volver</button><button class="b pri" id="hSi">Enviar</button></div></div>`;
    document.body.classList.add('hsh-on');
    const cerrar = () => { box.innerHTML = ''; document.body.classList.remove('hsh-on'); };
    $('.hsh-x', box).onclick = cerrar; $('#hNo', box).onclick = cerrar; $('.hsh-bg', box).onclick = cerrar;
    $('#hSi', box).onclick = async () => { $('#hSi', box).disabled = true; const obs = $('#hObs', box).value.trim();
      const p = { tipo: 'htrk', fecha: ui.hFecha || hoy(), items }; if (obs) p.obs = obs;
      cerrar(); hDraftSet({}); await encolar(p); tab = 'mios'; render(); };
  }
  // ---------- corrección de un registro ya aprobado (hincado o distribución): cambiar la fecha o quitarlo ----------
  // Llega a la oficina como parte «hcorr» y se aplica al aprobarlo.
  function hCorrEnv() { const m = new Set(), add = (p) => (p.items || [{ trk: p.trk }]).forEach((x) => m.add(x.trk + '|' + p.mat)); (S.partes || []).filter((p) => p.tipo === 'hcorr' && p.estado === 'pendiente').forEach(add); ls.get(KH, []).filter((p) => p.tipo === 'hcorr' && (est(p) === 'cola' || est(p) === 'pend')).forEach(add); return m; }
  function hCorr(v, t, mat) {
    if (!t) return; if (hCorrEnv().has(t.id + '|' + mat)) { toast(`Ya hay una corrección de ${t.id} enviada: falta aprobarla en la oficina`); return; }
    const H = hH(), box = hBox(), qu = mat === 'hin' ? 'el hincado' : mat === 't' ? 'la distribución de tubos de torque' : 'la distribución de hincas';
    const av = (H.avance || {})[t.id], pc = ((H.parc || {})[t.id] || {}).h || [], fa = mat === 'hin' ? (av ? av.f : pc.filter(Boolean).sort().pop()) : ((H.dist || {})[t.id] || {})[mat];
    const hinc = !!av || pc.some(Boolean), noQuitar = mat === 'h' && hinc, f2 = (f) => (f ? new Date(f + 'T12:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'numeric' }) : '');
    let acc = 'fecha', fn = fa || hoy();
    const dib = () => {
      box.innerHTML = `<div class="hsh-bg"></div><div class="hsh"><div class="hsh-h"><div><b>${t.id} · corregir ${qu.replace(/^la |^el /, '')}</b><span>Sector ${esc(t.s)} · registrado el ${f2(fa)}</span></div><button class="hsh-x" aria-label="Cerrar">✕</button></div>
        <div class="seg2" style="margin-top:12px"><button data-ca="fecha" class="${acc === 'fecha' ? 'on' : ''}">Cambiar la fecha</button><button data-ca="quitar" class="${acc === 'quitar' ? 'on' : ''}" ${noQuitar ? 'disabled' : ''}>Quitar (no se hizo)</button></div>
        ${noQuitar ? '<div class="muted" style="font-size:12.5px;margin-top:4px">El tracker está hincado: lo hincado siempre tiene las hincas distribuidas. Si no se hincó, corregí primero el hincado.</div>' : ''}
        ${acc === 'fecha' ? `<label class="polab">Fecha correcta<input type="date" id="cF" value="${fn}" max="${hoy()}" min="${fAdd(hoy(), -60)}"></label>` : `<div class="fwarn" style="margin-top:10px">Se quita ${qu} de ${t.id}: vuelve a figurar ${mat === 'hin' ? 'sin hincar' : 'sin distribuir'}.${mat === 'hin' && hinc ? ' La distribución de hincas queda como está.' : ''}</div>`}
        <label class="polab">Motivo<textarea id="cO" placeholder="Por ejemplo: se cargó con la fecha equivocada, se marcó un tracker que no era…"></textarea></label>
        <div class="hsh-b"><button class="b" id="cNo">Volver</button><button class="b pri" id="cSi">Enviar corrección</button></div></div>`;
      $$('[data-ca]', box).forEach((b) => { b.onclick = () => { if (b.disabled) return; acc = b.dataset.ca; dib(); }; });
      const iF = $('#cF', box); if (iF) iF.onchange = () => { fn = iF.value || fn; };
      const cerrar = () => { box.innerHTML = ''; document.body.classList.remove('hsh-on'); };
      $('.hsh-x', box).onclick = cerrar; $('#cNo', box).onclick = cerrar; $('.hsh-bg', box).onclick = cerrar;
      $('#cSi', box).onclick = async () => {
        if (acc === 'fecha') { if (!fn || fn > hoy()) return toast('Elegí una fecha que no sea futura', true); if (fn === fa) return toast('Es la misma fecha que ya figura', true); }
        const obs = $('#cO', box).value.trim(), p = { tipo: 'hcorr', fecha: hoy(), mat, acc, items: [{ trk: t.id, fAnt: fa || '' }] }; if (acc === 'fecha') p.fNueva = fn; if (obs) p.obs = obs;
        cerrar(); await encolar(p); toast('Corrección enviada: se aplica cuando la aprueben en la oficina'); hRefresca(v); };
    };
    document.body.classList.add('hsh-on'); dib();
  }
  // ---------- apartado «Corregir»: ver lo registrado por sector, elegir los trackers que no están conformes y mandar un parte de corrección ----------
  // registro de un tracker para un material: fecha (o null si no está registrado)
  function cReg(t, mat) {
    const H = hH(); if (mat === 'hin') { const av = (H.avance || {})[t.id]; if (av) return av.f; const pc = (((H.parc || {})[t.id] || {}).h || []).filter(Boolean).sort(); return pc.length ? pc[pc.length - 1] : null; }
    return ((H.dist || {})[t.id] || {})[mat] || null;
  }
  const cHinc = (t) => !!cReg(t, 'hin');
  const cParc = (t) => { const H = hH(); return !(H.avance || {})[t.id] && (((H.parc || {})[t.id] || {}).h || []).some(Boolean); };
  const dm = (f) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}` : '');
  function vCorr(v) {
    const secs = hSecs(); if (!ui.hSec || !secs.includes(ui.hSec)) ui.hSec = secs[0];
    const mat = ui.cMat || 'hin', T = hTrk(), L = T.filter((t) => t.s === ui.hSec), PE = hCorrEnv(); ui.cSel = ui.cSel || {}; const sel = new Set(ui.cSel[mat] || []);
    const reg = L.filter((t) => cReg(t, mat)), qu = mat === 'hin' ? 'hincados' : mat === 't' ? 'con tubos de torque distribuidos' : 'con hincas distribuidas';
    const porF = {}; reg.forEach((t) => { const f = cReg(t, mat); porF[f] = (porF[f] || 0) + 1; });
    const fechas = Object.keys(porF).sort().reverse();
    v.innerHTML = `${hRegSeg()}<div class="card hcab"><b>Corregir lo registrado</b>
        <div class="seg2" id="cMa"><button data-cm="hin" class="${mat === 'hin' ? 'on' : ''}">Hincado</button><button data-cm="h" class="${mat === 'h' ? 'on' : ''}">Dist. hincas</button><button data-cm="t" class="${mat === 't' ? 'on' : ''}">Dist. tubos</button></div>
        <div class="muted">Se ven los trackers ${qu} con su fecha. Tocá los que <b>no están conformes</b> (se cargaron con otra fecha o no se hicieron) y tocá <b>Corregir</b>. Llega a la oficina como parte de corrección.</div></div>
      <div class="chips">${secs.map((x) => `<button data-hsx="${x}" class="${x === ui.hSec ? 'on' : ''}">Sector ${x}</button>`).join('')}</div>
      <div class="dsec"><div><b>Sector ${esc(ui.hSec)}</b><span>${reg.length} de ${L.length} trackers ${qu}</span></div></div>
      ${fechas.length ? `<div class="cfech"><small>Elegir todos los de una fecha:</small>${fechas.map((f) => `<button data-cf="${f}">${dm(f)} · ${porF[f]}</button>`).join('')}</div>` : ''}
      <div class="ptiles">${L.map((t) => { const f = cReg(t, mat), pe = PE.has(t.id + '|' + mat), on = sel.has(t.id);
        return `<button class="ptile htile ctile ${!f ? 'nada' : pe ? 'en' : on ? 'csel' : 'ok'}" data-ct="${t.id}" ${!f ? 'disabled' : ''}><b>${hNum(t.id)}</b><small>${!f ? '—' : pe ? '⏳' : on ? '✏️ ' + dm(f) : dm(f) + (mat === 'hin' && cParc(t) ? '*' : '')}</small></button>`; }).join('')}</div>
      <div class="hbar ${sel.size ? '' : 'vacia'}"><div><b>${sel.size} tracker${sel.size === 1 ? '' : 's'}</b><span>para corregir</span></div>
        <button class="b" id="cLim" ${sel.size ? '' : 'disabled'}>Limpiar</button><button class="b pri" id="cGo" ${sel.size ? '' : 'disabled'}>Corregir…</button></div>
      <p class="hint">dd/mm: fecha registrada · ✏️ elegido para corregir · ⏳ corrección enviada, falta aprobar · — sin registrar${mat === 'hin' ? ' · * a medio hincar' : ''}.</p>`;
    hRegBind(v);
    const guarda = () => { ui.cSel[mat] = [...sel]; hRefresca(v); };
    $$('[data-cm]', v).forEach((b) => { b.onclick = () => { ui.cMat = b.dataset.cm; render(); }; });
    $$('[data-hsx]', v).forEach((b) => { b.onclick = () => { ui.hSec = b.dataset.hsx; render(); }; });
    $$('[data-ct]', v).forEach((b) => { b.onclick = () => { const id = b.dataset.ct; if (PE.has(id + '|' + mat)) { toast(`La corrección de ${id} ya está enviada: falta aprobarla`); return; } if (sel.has(id)) sel.delete(id); else sel.add(id); guarda(); }; });
    $$('[data-cf]', v).forEach((b) => { b.onclick = () => { const ids = reg.filter((t) => cReg(t, mat) === b.dataset.cf && !PE.has(t.id + '|' + mat)).map((t) => t.id), todos = ids.every((id) => sel.has(id)); ids.forEach((id) => (todos ? sel.delete(id) : sel.add(id))); guarda(); }; });
    $('#cLim', v).onclick = () => { sel.clear(); guarda(); };
    $('#cGo', v).onclick = () => cEnviar(v, mat, T.filter((t) => sel.has(t.id)));
  }
  function cEnviar(v, mat, L) {
    if (!L.length) return; const box = hBox(), qu = mat === 'hin' ? 'el hincado' : mat === 't' ? 'la distribución de tubos de torque' : 'la distribución de hincas';
    const noQ = mat === 'h' ? L.filter(cHinc) : [], fs = [...new Set(L.map((t) => cReg(t, mat)))].sort();
    let acc = 'fecha', fn = fs.length === 1 ? fs[0] : hoy();
    const dib = () => {
      const va = acc === 'quitar' ? L.filter((t) => !noQ.includes(t)) : L;
      box.innerHTML = `<div class="hsh-bg"></div><div class="hsh"><div class="hsh-h"><div><b>Corregir ${qu.replace(/^la |^el /, '')}</b><span>${L.length} tracker${L.length > 1 ? 's' : ''} · registrado${L.length > 1 ? 's' : ''} el ${fs.map(dm).join(', ')}</span></div><button class="hsh-x" aria-label="Cerrar">✕</button></div>
        <div class="muted" style="margin-top:8px">${L.map((t) => `${hNum(t.id)} <small>(${dm(cReg(t, mat))})</small>`).join(' · ')}</div>
        <div class="seg2" style="margin-top:12px"><button data-ca="fecha" class="${acc === 'fecha' ? 'on' : ''}">Cambiar la fecha</button><button data-ca="quitar" class="${acc === 'quitar' ? 'on' : ''}">Quitar (no se hizo)</button></div>
        ${acc === 'fecha' ? `<label class="polab">Fecha correcta para todos<input type="date" id="cF" value="${fn}" max="${hoy()}" min="${fAdd(hoy(), -90)}"></label>`
          : `<div class="fwarn" style="margin-top:10px">Se quita ${qu} de ${va.length} tracker${va.length === 1 ? '' : 's'}: vuelve${va.length === 1 ? '' : 'n'} a figurar ${mat === 'hin' ? 'sin hincar' : 'sin distribuir'}.${mat === 'hin' ? ' La distribución queda como está.' : ''}${noQ.length ? `<br>No se quita en ${noQ.map((t) => hNum(t.id)).join(', ')}: están hincados y lo hincado siempre tiene las hincas distribuidas (si no se hincaron, corregí primero el hincado).` : ''}</div>`}
        <label class="polab">Motivo<textarea id="cO" placeholder="Por ejemplo: se cargó con la fecha equivocada, se marcaron trackers que no eran…"></textarea></label>
        <div class="hsh-b"><button class="b" id="cNo">Volver</button><button class="b pri" id="cSi" ${va.length ? '' : 'disabled'}>Enviar corrección</button></div></div>`;
      $$('[data-ca]', box).forEach((b) => { b.onclick = () => { acc = b.dataset.ca; dib(); }; });
      const iF = $('#cF', box); if (iF) iF.onchange = () => { fn = iF.value || fn; };
      const cerrar = () => { box.innerHTML = ''; document.body.classList.remove('hsh-on'); };
      $('.hsh-x', box).onclick = cerrar; $('#cNo', box).onclick = cerrar; $('.hsh-bg', box).onclick = cerrar;
      $('#cSi', box).onclick = async () => {
        let its = va; if (acc === 'fecha') { if (!fn || fn > hoy()) return toast('Elegí una fecha que no sea futura', true); its = va.filter((t) => cReg(t, mat) !== fn); if (!its.length) return toast('Todos ya tienen esa fecha', true); }
        const obs = $('#cO', box).value.trim(), p = { tipo: 'hcorr', fecha: hoy(), mat, acc, items: its.map((t) => ({ trk: t.id, fAnt: cReg(t, mat) || '' })) }; if (acc === 'fecha') p.fNueva = fn; if (obs) p.obs = obs;
        cerrar(); ui.cSel[mat] = []; await encolar(p); toast(`Corrección enviada (${its.length} tracker${its.length > 1 ? 's' : ''}): se aplica cuando la aprueben en la oficina`); render(); };
    };
    document.body.classList.add('hsh-on'); dib();
  }
  // ---------- distribución en campo: dos registros separados, hincas y tubos de torque dejados junto a cada tracker ----------
  // Se marca por tracker o el sector entero; queda en el celular hasta enviarlo y llega como parte «hdist» (solo hincas o solo tubos).
  const KDD = () => 'campo-hdi-' + ses.id.slice(0, 16);
  const dDraft = () => ls.get(KDD(), {}), dDraftSet = (d) => ls.set(KDD(), d);
  const dMats = () => (ui.hReg === 'dt' ? ['t'] : ['h']);
  const tN = (t) => (t.t === '1P26' ? 4 : 6); // tubos de torque por tracker (Trina MEC-DW-26050-3401-0A)
  function dEnv() { // enviado sin aprobar (propio y de otros): tracker → { h, t }
    const m = {}, add = (p) => (p.items || []).forEach((x) => { const o = (m[x.id] = m[x.id] || {}); if ((x.h != null || x.t != null ? x.h : p.h)) o.h = 1; if ((x.h != null || x.t != null ? x.t : p.t)) o.t = 1; });
    (S.partes || []).filter((p) => p.tipo === 'hdist' && p.estado === 'pendiente').forEach(add);
    ls.get(KH, []).filter((p) => p.tipo === 'hdist' && (est(p) === 'cola' || est(p) === 'pend')).forEach(add);
    return m;
  }
  // estado de un material en un tracker: ok (aprobado), en (enviado), dr (marcado acá), '' (falta)
  const dK = (id, k, E, D) => (((hH().dist || {})[id] || {})[k] ? 'ok' : (E[id] || {})[k] ? 'en' : (D[id] || {})[k] ? 'dr' : '');
  function dTile(t, E, D) {
    const ks = dMats().map((k) => dK(t.id, k, E, D)), cl = ks.every((x) => x === 'ok') ? 'ok' : ks.some((x) => x === 'dr') ? 'dr' : ks.every((x) => x === 'ok' || x === 'en') ? 'en' : ks.some((x) => x) ? 'par' : '';
    const x = dK(t.id, dMats()[0], E, D), u = dMats()[0] === 't' ? `${tN(t)} tubos` : `${hN(t)} hincas`;
    return `<button class="ptile htile ${cl}" data-dt="${t.id}"><b>${hNum(t.id)}</b><small>${x === 'ok' ? '✓' : x === 'en' ? '⏳' : x === 'dr' ? '•' : u}</small></button>`;
  }
  function dResumen(T, E) { const r = { n: T.length, h: 0, t: 0, nh: 0, hu: 0, nt: 0, tu: 0 }; T.forEach((t) => { r.nh += hN(t); r.nt += tN(t); if (dK(t.id, 'h', E, {}) === 'ok') { r.h++; r.hu += hN(t); } if (dK(t.id, 't', E, {}) === 'ok') { r.t++; r.tu += tN(t); } }); return r; }
  function vDistCargar(v) {
    const secs = hSecs(); if (!ui.hSec || !secs.includes(ui.hSec)) ui.hSec = secs[0];
    if (!ui.dFecha) ui.dFecha = hoy(); const tub = ui.hReg === 'dt';
    const E = dEnv(), D = dDraft(), T = hTrk(), L = T.filter((t) => t.s === ui.hSec), M = dMats();
    const nTr = Object.keys(D).filter((id) => M.some((k) => D[id][k])).length;
    const libres = L.filter((t) => M.some((k) => { const x = dK(t.id, k, E, D); return x === '' || x === 'dr'; }));
    const todoSec = libres.length && libres.every((t) => M.every((k) => { const x = dK(t.id, k, E, D); return x !== ''; }));
    const rs = dResumen(L, E), pc = (a, b) => fmt(b ? a / b * 100 : 0, 0);
    v.innerHTML = `${hRegSeg()}<div class="card hcab">${fechaSel('dFecha', `Fecha de distribución de ${tub ? 'tubos de torque' : 'hincas'}`)}
        <div class="muted">Tocá los trackers donde quedaron ${tub ? 'los <b>tubos de torque</b>' : 'las <b>hincas</b>'} al lado. Tocá de nuevo para sacarlo.${tub ? ' Los tubos van después del hincado.' : ''}</div></div>
      <div class="chips">${secs.map((x) => `<button data-hsx="${x}" class="${x === ui.hSec ? 'on' : ''}">Sector ${x}</button>`).join('')}</div>
      <div class="dsec"><div><b>Sector ${esc(ui.hSec)} · ${tub ? 'tubos de torque' : 'hincas'}</b><span>${tub ? `${fmt(rs.tu)}/${fmt(rs.nt)} tubos (${pc(rs.tu, rs.nt)} %) · ${rs.t}/${rs.n} trackers` : `${fmt(rs.hu)}/${fmt(rs.nh)} hincas (${pc(rs.hu, rs.nh)} %) · ${rs.h}/${rs.n} trackers`}</span></div><button class="b" id="dSec" ${libres.length ? '' : 'disabled'}>${todoSec ? 'Desmarcar sector' : 'Todo el sector'}</button></div>
      <div class="ptiles">${L.map((t) => dTile(t, E, D)).join('')}</div>
      <div class="hbar ${nTr ? '' : 'vacia'}"><div><b>${nTr} tracker${nTr === 1 ? '' : 's'}</b><span>marcado${nTr === 1 ? '' : 's'} sin enviar</span></div>
        <button class="b" id="dLim" ${nTr ? '' : 'disabled'}>Limpiar</button><button class="b pri" id="dEnv" ${nTr ? '' : 'disabled'}>Enviar parte</button></div>
      <p class="hint">✓ registrado (tocalo para corregir la fecha o quitarlo) · ⏳ enviado, falta aprobar · • marcado en este celular. ${tub ? 'Las hincas se registran en <b>Dist. hincas</b>.' : 'Los tubos de torque se registran en <b>Dist. tubos</b>.'}</p>`;
    hRegBind(v);
    fechaBind(v);
    $$('[data-hsx]', v).forEach((b) => { b.onclick = () => { ui.hSec = b.dataset.hsx; render(); }; });
    const marca = (ids, si) => { const d = dDraft(); ids.forEach((id) => { const o = Object.assign({}, d[id] || {}); M.forEach((k) => { const x = dK(id, k, E, {}); if (x) return; if (si) o[k] = 1; else delete o[k]; }); if (o.h || o.t) d[id] = o; else delete d[id]; }); dDraftSet(d); hRefresca(v); };
    $$('[data-dt]', v).forEach((b) => { b.onclick = () => { const id = b.dataset.dt, fal = M.filter((k) => !dK(id, k, E, {}));
      if (!fal.length) { if (M.every((k) => dK(id, k, E, {}) === 'ok')) hCorr(v, T.find((t) => t.id === id), M[0]); else toast(`${id} ya está enviado: falta aprobarlo en la oficina`); return; }
      const d = dDraft(), on = fal.every((k) => (d[id] || {})[k]); marca([id], !on); }; });
    $('#dSec', v).onclick = () => marca(libres.map((t) => t.id), !todoSec);
    $('#dLim', v).onclick = () => { if (confirm(`¿Borrar ${tub ? 'los tubos marcados' : 'las hincas marcadas'} en este celular sin enviar?`)) { const d = dDraft(); Object.keys(d).forEach((id) => { const o = Object.assign({}, d[id]); M.forEach((k) => delete o[k]); if (o.h || o.t) d[id] = o; else delete d[id]; }); dDraftSet(d); render(); } };
    $('#dEnv', v).onclick = () => dEnviar(v);
  }
  async function dEnviar(v) {
    const D = dDraft(), E = dEnv(), T = hTrk(), items = [];
    const M = dMats(); Object.entries(D).forEach(([id, o]) => { if (!T.some((t) => t.id === id)) return; const x = { id }; M.forEach((k) => { if (o[k] && !dK(id, k, E, {})) x[k] = 1; }); if (x.h || x.t) items.push(x); });
    if (!items.length) return toast(`No hay trackers marcados con ${M[0] === 't' ? 'tubos de torque' : 'hincas'}`, true);
    const nh = items.filter((x) => x.h).length, nt = items.filter((x) => x.t).length, box = hBox();
    const porS = {}; items.forEach((x) => { const t = T.find((y) => y.id === x.id); (porS[t.s] = porS[t.s] || []).push(x); });
    box.innerHTML = `<div class="hsh-bg"></div><div class="hsh"><div class="hsh-h"><div><b>Enviar parte · distribución de ${nt ? 'tubos de torque' : 'hincas'}</b><span>${new Date(ui.dFecha + 'T12:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}${ui.dFecha && ui.dFecha !== hoy() ? ' · <b style="color:#b86200">no es hoy</b>' : ''}</span></div><button class="hsh-x" aria-label="Cerrar">✕</button></div>
      <div style="margin-top:10px">${Object.keys(porS).sort((a, b) => a.localeCompare(b, 'es', { numeric: true })).map((s) => `<div class="muted" style="margin:4px 0"><b>Sector ${esc(s)}</b> · ${porS[s].length} tracker${porS[s].length > 1 ? 's' : ''}: ${porS[s].map((x) => hNum(x.id)).join(', ')}</div>`).join('')}</div>
      <div class="muted" style="margin:8px 0 4px">${nh ? `Hincas en ${nh} tracker${nh > 1 ? 's' : ''}` : ''}${nh && nt ? ' · ' : ''}${nt ? `tubos de torque en ${nt} tracker${nt > 1 ? 's' : ''}` : ''}</div>
      <textarea id="dObs" placeholder="Observación (opcional): ${nt ? 'tubo dañado, faltó un tubo, etc.' : 'faltó una hinca, hinca cambiada, etc.'}" style="font:inherit;font-size:15px;padding:9px;border:1.5px solid var(--line);border-radius:10px;min-height:60px"></textarea>
      <div class="hsh-b"><button class="b" id="dNo">Volver</button><button class="b pri" id="dSi">Enviar</button></div></div>`;
    document.body.classList.add('hsh-on');
    const cerrar = () => { box.innerHTML = ''; document.body.classList.remove('hsh-on'); };
    $('.hsh-x', box).onclick = cerrar; $('#dNo', box).onclick = cerrar; $('.hsh-bg', box).onclick = cerrar;
    $('#dSi', box).onclick = async () => { $('#dSi', box).disabled = true; const obs = $('#dObs', box).value.trim();
      const p = { tipo: 'hdist', fecha: ui.dFecha || hoy(), h: nh ? 1 : 0, t: nt ? 1 : 0, items }; if (obs) p.obs = obs;
      cerrar(); const d1 = dDraft(); items.forEach((x) => { const o = Object.assign({}, d1[x.id] || {}); M.forEach((k) => delete o[k]); if (o.h || o.t) d1[x.id] = o; else delete d1[x.id]; }); dDraftSet(d1); await encolar(p); tab = 'mios'; render(); };
  }
  // ---------- pull out test: ensayo de las hincas sorteadas, escalón por escalón (protocolo Trina) ----------
  // Llega a la oficina como parte «po»; al aprobarlo se evalúa y, si falla, el programa agrega las hincas de reemplazo.
  const KPO = () => 'campo-po-' + ses.id.slice(0, 16);
  const poDraft = () => ls.get(KPO(), {}), poDraftSet = (d) => ls.set(KPO(), d);
  const poLs = () => S.pullout || [];
  const poT = (x) => hTrk().find((t) => t.id === x.trk);
  const poPr = (x) => { const t = poT(x); return t && typeof poProtT === 'function' ? poProtT(t, hN(t), x.pos, x.cod) : null; };
  const poHin = (x) => { const t = poT(x); if (!t) return false; const P = hPos(t)[x.pos - 1]; return !!P && P.k === 'ok'; };
  function poEnv() { const m = new Set(); (S.partes || []).filter((p) => p.tipo === 'po' && p.estado === 'pendiente').forEach((p) => m.add(p.po)); ls.get(KH, []).filter((p) => p.tipo === 'po' && (est(p) === 'cola' || est(p) === 'pend')).forEach((p) => m.add(p.po)); return m; }
  function poCuenta() { const L = poLs(), E = poEnv(), pend = L.filter((x) => !x.res && !E.has(x.id)); return { n: L.length, ens: L.filter((x) => x.res).length, listas: pend.filter(poHin).length, seg: pend.filter((x) => x.seg).length }; }
  const poRefC = (id) => { const q = poLs().find((y) => y.id === id); return q ? `TR ${hNum(q.trk)} H${q.pos}` : 'otra hinca'; };
  const poSegC = (x) => (!x.seg ? '' : x.seg.rt ? '↻ Re-ensayo de hinca reparada' : `★ Reemplazo por falla de ${poRefC(x.seg.de)}`);
  const f1 = (n) => fmt(n, 1), f2 = (n) => fmt(n, 2);
  function vPoCargar(v) {
    const L = poLs(), E = poEnv(), D = poDraft();
    if (!L.length) { v.innerHTML = `${hRegSeg()}<div class="card"><b>Todavía no hay muestra sorteada</b><p class="muted">La oficina sortea las hincas a ensayar en Pull out test; cuando esté, aparecen acá.</p></div>`; hRegBind(v); return; }
    const secs = [...new Set(L.map((x) => x.sec))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true })); if (!ui.poSec || !secs.includes(ui.poSec)) ui.poSec = secs[0];
    const fil = ui.poF || 'pend', estX = (x) => (x.res === 'ok' ? 'ok' : x.res === 'no' ? 'no' : E.has(x.id) ? 'en' : poHin(x) ? 'lista' : 'sin');
    let V = L.filter((x) => x.sec === ui.poSec); V = fil === 'pend' ? V.filter((x) => !x.res && !E.has(x.id)) : V.filter((x) => x.res || E.has(x.id));
    const ord = { lista: 0, sin: 1, en: 2, no: 3, ok: 4 };
    V.sort((a, b) => (b.seg ? 1 : 0) - (a.seg ? 1 : 0) || ord[estX(a)] - ord[estX(b)] || a.trk.localeCompare(b.trk, 'es', { numeric: true }) || a.pos - b.pos);
    const c = poCuenta(), TX = { lista: 'Lista para ensayar', sin: 'Sin hincar todavía', en: 'Enviada · falta aprobar', ok: 'Aprobada', no: 'Rechazada' };
    v.innerHTML = `${hRegSeg()}<div class="card pkpi"><div><small>Pull out test</small><b>${c.listas}</b><span>lista${c.listas === 1 ? '' : 's'} para ensayar · ${c.ens} de ${c.n} ensayadas</span></div>
        ${c.seg ? `<div class="muted" style="color:#b3261e;font-weight:700">${c.seg} hinca${c.seg > 1 ? 's' : ''} de reemplazo por falla: van primero en la lista.</div>` : ''}<div class="muted">Protocolo Trina ${esc(PO_DOC)}. Tocá una hinca y cargá el desplazamiento de cada escalón.</div></div>
      <div class="chips">${secs.map((x) => { const n = L.filter((q) => q.sec === x && !q.res && !E.has(q.id)).length; return `<button data-pos="${x}" class="${x === ui.poSec ? 'on' : ''}">Sector ${x} · ${n}</button>`; }).join('')}</div>
      <div class="seg2" id="poF"><button data-f="pend" class="${fil === 'pend' ? 'on' : ''}">Para ensayar</button><button data-f="hech" class="${fil !== 'pend' ? 'on' : ''}">Ensayadas</button></div>
      <div class="polist">${V.map((x) => { const P = poPr(x) || {}, k = estX(x), dr = D[x.id];
        return `<button class="pocard ${k}${x.seg ? ' seg' : ''}" data-poid="${x.id}"><div class="poc1"><b>TR ${esc(hNum(x.trk))} · H${x.pos}</b><span class="pok ${k}">${TX[k]}${dr && k !== 'ok' && k !== 'no' && k !== 'en' ? ' · borrador' : ''}</span></div>
          <div class="poc2">${esc(String(x.cod).replace(/^26050-/, ''))} · ${esc(P.tipo || '')}</div>${x.seg ? `<div class="poc3">${esc(poSegC(x))}</div>` : ''}</button>`; }).join('') || `<div class="muted" style="padding:10px">${fil === 'pend' ? 'No quedan hincas por ensayar en este sector.' : 'Todavía no hay ensayos en este sector.'}</div>`}</div>
      <p class="hint">H1 es la hinca del extremo norte del tracker. Las que figuran «sin hincar» se pueden ensayar igual si ya están hincadas en el terreno.</p>`;
    hRegBind(v);
    $$('[data-pos]', v).forEach((b) => { b.onclick = () => { ui.poSec = b.dataset.pos; render(); }; });
    $$('[data-f]', v).forEach((b) => { b.onclick = () => { ui.poF = b.dataset.f; render(); }; });
    $$('[data-poid]', v).forEach((b) => { b.onclick = () => { const x = L.find((q) => q.id === b.dataset.poid); if (!x) return; if (E.has(x.id)) { toast('Ya está enviada: falta aprobarla en la oficina'); return; } poHoja(v, x); }; });
  }
  // hoja de carga de un ensayo: datos, horizontal (4 escalones + permanente), vertical (4 escalones), resultado en vivo
  function poHoja(v, x) {
    const box = hBox(), P = poPr(x); if (!P) { toast('No encontré las cargas del protocolo para esta hinca', true); return; }
    const t = poT(x), n = hN(t), pc = [25, 50, 75, 100], D0 = poDraft()[x.id] || {};
    const d = Object.assign({ f: hoy(), hi: '', lh: '', vt: 'c', h: ['', '', '', ''], hr: '', v: ['', '', '', ''], equipo: ls.get('campo-po-eq', ''), obs: '' }, x.res ? { f: x.f || hoy(), hi: x.hi || '', lh: x.lh ?? '', vt: x.vt || 'c', h: (x.h || []).map((q) => q ?? ''), hr: x.hr ?? '', v: (x.v || []).map((q) => q ?? ''), equipo: x.equipo || '', obs: x.obs || '' } : {}, D0);
    const guarda = () => { const all = poDraft(); all[x.id] = d; poDraftSet(all); };
    const inp = (k, val, ph) => `<input class="poin" data-k="${k}" type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" placeholder="${ph || 'mm'}" value="${esc(val ?? '')}">`;
    const tira = Array.from({ length: n }, (_, i) => `<i class="${i + 1 === x.pos ? 'on' : ''}">${i + 1}</i>`).join('');
    box.innerHTML = `<div class="hsh-bg"></div><div class="hsh posh"><div class="hsh-h"><div><b>TR ${esc(hNum(x.trk))} · hinca ${x.pos}</b><span>Sector ${esc(x.sec)} · ${esc(String(x.cod).replace(/^26050-/, ''))} · ${esc(P.tipo)} · §${esc(P.sec)}</span></div><button class="hsh-x" aria-label="Cerrar">✕</button></div>
      ${x.seg ? `<div class="poseg">${esc(poSegC(x))}</div>` : ''}
      <div class="potira"><small>N</small>${tira}<small>S</small></div>
      <div class="pogrid"><label>Fecha<input type="date" data-k="f" value="${esc(d.f)}"></label><label>Hora de inicio<input type="time" data-k="hi" value="${esc(d.hi)}"></label>
        <label class="full">Largo hincado (m) <small>MRL ${f2(P.mrl)} · ARL ${f2(P.arl)}${P.blando ? ' · suelo blando' : ''}</small>${inp('lh', d.lh, 'm')}</label></div>
      <h4>1 · Horizontal <small>F1 a 0,10 m y F2 a 1,10 m · 60 s por escalón · desplazamiento a 5 cm del suelo · descargar entre escalones</small></h4>
      ${pc.map((p, i) => `<div class="porow"><div class="pol"><b>${p} %</b><span>F1 ${poKgTxt(P.F1[i])} · F2 ${poKgTxt(P.F2[i])} kgf</span></div>${inp('h' + i, d.h[i])}<i class="poind" data-ind="h${i}"></i></div>`).join('')}
      <div class="porow"><div class="pol"><b>Al descargar</b><span>permanente</span></div>${inp('hr', d.hr)}<i class="poind" data-ind="hr"></i></div>
      <h4>2 · Vertical <small>60 s por escalón</small></h4>
      <div class="seg2" id="poVt"><button data-vt="c" class="${d.vt !== 't' ? 'on' : ''}">Compresión</button><button data-vt="t" class="${d.vt === 't' ? 'on' : ''}">Tracción 70 %</button></div>
      <div id="poVr"></div>
      <div class="pores" id="poRes"></div>
      <label class="polab">Equipo (gato, celda, comparador)<input type="text" data-k="equipo" value="${esc(d.equipo)}"></label>
      <label class="polab">Observación<textarea data-k="obs" placeholder="Operador, condición del suelo, lluvia…">${esc(d.obs)}</textarea></label>
      <div class="hsh-b"><button class="b" id="poG">Guardar y cerrar</button><button class="b pri" id="poE">Enviar ensayo</button></div></div>`;
    document.body.classList.add('hsh-on');
    const vrows = () => { $('#poVr', box).innerHTML = pc.map((p, i) => `<div class="porow"><div class="pol"><b>${p} %</b><span>${d.vt === 't' ? 'T' : 'Fc'} ${poKgTxt((d.vt === 't' ? 0.7 : 1) * P.Fc[i])} kgf${P.sec === '8.2.1' && i === 3 && d.vt !== 't' ? ' ⚠' : ''}</span></div>${inp('v' + i, d.v[i])}<i class="poind" data-ind="v${i}"></i></div>`).join('') + (P.sec === '8.2.1' ? '<div class="muted" style="font-size:12px">⚠ El 100 % de este poste (533 kgf) no sigue la escala del protocolo: confirmar con la oficina.</div>' : ''); bind(); calc(); };
    const lim = (k) => (k === 'hr' ? PO_LIM.hr : k[0] === 'h' ? PO_LIM.h : PO_LIM.v);
    const calc = () => {
      $$('[data-ind]', box).forEach((i) => { const k = i.dataset.ind, val = k === 'hr' ? d.hr : d[k[0]][+k[1]], nv = poNum(val); i.className = 'poind' + (nv == null || !Number.isFinite(nv) ? '' : nv > lim(k) ? ' bad' : ' ok'); i.textContent = nv == null || !Number.isFinite(nv) ? '' : nv > lim(k) ? '✘' : '✔'; });
      const e = poEval(d), av = poAvisoLargo(d.lh, P), r = $('#poRes', box);
      r.className = 'pores ' + (!e ? '' : e.res === 'ok' ? 'ok' : e.res === 'no' ? 'no' : 'mid');
      r.innerHTML = (!e ? 'Cargá los desplazamientos: el resultado sale solo.' : e.res === 'ok' ? '✔ Cumple el protocolo' : e.res === 'no' ? `✘ No cumple: ${esc(e.mot.join(' · '))}<small>Se informa a la oficina: hay que reparar esta hinca y ensayar las de reemplazo que indica el protocolo.</small>` : `Hasta ahora cumple · faltan ${[...d.h, d.hr, ...d.v].filter((q) => !poOkN(q)).length} lecturas`) + (av ? `<small class="poav">⚠ ${esc(av)}</small>` : '');
      $('#poE', box).disabled = !(e && (e.res === 'ok' || e.res === 'no'));
    };
    const bind = () => $$('[data-k]', box).forEach((q) => { q.oninput = () => { const k = q.dataset.k; if (/^[hv]\d$/.test(k)) d[k[0]][+k[1]] = q.value.trim(); else d[k] = q.type === 'text' || q.tagName === 'TEXTAREA' ? q.value : q.value; guarda(); calc(); };
      q.onkeydown = (ev) => { if (ev.key !== 'Enter' || q.tagName === 'TEXTAREA') return; ev.preventDefault(); const l = $$('.poin', box), j = l.indexOf(q); if (l[j + 1]) l[j + 1].focus(); else q.blur(); }; });
    $$('[data-vt]', box).forEach((b) => { b.onclick = () => { d.vt = b.dataset.vt; $$('[data-vt]', box).forEach((q) => q.classList.toggle('on', q === b)); guarda(); vrows(); }; });
    const cerrar = () => { box.innerHTML = ''; document.body.classList.remove('hsh-on'); hRefresca(v); };
    $('.hsh-x', box).onclick = cerrar; $('.hsh-bg', box).onclick = cerrar; $('#poG', box).onclick = cerrar;
    $('#poE', box).onclick = async () => { const e = poEval(d); if (!e || !e.res) return;
      if (!confirm(`¿Enviar el ensayo de TR ${hNum(x.trk)} H${x.pos}? Resultado: ${e.res === 'ok' ? 'CUMPLE' : 'NO CUMPLE'}`)) return;
      if (d.equipo) ls.set('campo-po-eq', d.equipo);
      const p = { tipo: 'po', fecha: d.f || hoy(), po: x.id, trk: x.trk, pos: x.pos, cod: x.cod, lh: d.lh, vt: d.vt, h: d.h, hr: d.hr, v: d.v, hi: d.hi, equipo: d.equipo }; if (d.obs.trim()) p.obs = d.obs.trim();
      const all = poDraft(); delete all[x.id]; poDraftSet(all); box.innerHTML = ''; document.body.classList.remove('hsh-on'); await encolar(p); tab = 'mios'; render(); };
    vrows();
  }
  // ---------- trazabilidad de paneles: N.º de serie por tracker y posición, con el lector Bluetooth (modo teclado) ----------
  const PEST = ['OK', 'Observado', 'Dañado', 'Reemplazado'];
  const pTrk = () => (window.PLANO ? window.PLANO.trk : []);
  const pNP = (t) => (t.t === '1P26' ? 26 : 52), pNum = (id) => String(id).replace('TRK-', '');
  const pRec = (id) => ((S.trzPan || {}).t || {})[id] || null;
  const pNorm = (x) => String(x || '').trim().toUpperCase().replace(/\s+/g, '');
  const KD = () => 'campo-pan-' + ses.id.slice(0, 16);
  const pDraft = () => ls.get(KD(), {}), pDraftSet = (d) => ls.set(KD(), d);
  // lo enviado y todavía sin aprobar, por tracker y posición
  const pEnv = () => { const m = {}; ls.get(KH, []).filter((p) => p.tipo === 'pan' && (est(p) === 'cola' || est(p) === 'pend')).forEach((p) => (p.items || []).forEach((x) => { (m[p.trk] = m[p.trk] || {})[x.p] = x; })); return m; };
  // estado de cada posición: aprobado (servidor), enviado, en este celular
  function pPos(t) {
    const r = pRec(t.id), E = pEnv()[t.id] || {}, Dr = pDraft()[t.id] || {}, n = pNP(t), out = [];
    for (let p = 1; p <= n; p++) { const ok = r && r.s ? r.s[p - 1] : null, en = E[p], dr = Dr[p]; out.push({ p, ok, en, dr, sn: dr ? dr.sn : en ? en.sn : ok, k: dr ? 'dr' : en ? 'en' : ok ? 'ok' : 'vac' }); }
    return out;
  }
  function pIdx() {
    const m = new Map(), add = (sn, id, p) => { if (sn) { const k = pNorm(sn); (m.get(k) || m.set(k, []).get(k)).push({ id, p }); } };
    Object.entries((S.trzPan || {}).t || {}).forEach(([id, r]) => (r.s || []).forEach((sn, i) => add(sn, id, i + 1)));
    Object.entries(pEnv()).forEach(([id, o]) => Object.values(o).forEach((x) => add(x.sn, id, x.p)));
    Object.entries(pDraft()).forEach(([id, o]) => Object.values(o).forEach((x) => add(x.sn, id, x.p)));
    return m;
  }
  const pCnt = (t) => { const P = pPos(t); return { ok: P.filter((x) => x.ok && !x.dr && !x.en).length, en: P.filter((x) => x.en && !x.dr).length, dr: P.filter((x) => x.dr).length, n: P.length, lleno: P.filter((x) => x.sn).length }; };
  let pAudio = null;
  const pSon = (ok) => { try { pAudio = pAudio || new (window.AudioContext || window.webkitAudioContext)(); const o = pAudio.createOscillator(), g = pAudio.createGain(); o.frequency.value = ok ? 1650 : 220; o.type = ok ? 'sine' : 'square'; g.gain.value = 0.08; o.connect(g); g.connect(pAudio.destination); o.start(); o.stop(pAudio.currentTime + (ok ? 0.07 : 0.3)); } catch (_) { /* nada */ } try { navigator.vibrate && navigator.vibrate(ok ? 35 : [80, 60, 80]); } catch (_) { /* nada */ } };
  const pSecs = () => [...new Set(pTrk().map((t) => t.s))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  const pTiles = (sec) => pTrk().filter((t) => t.s === sec).map((t) => { const c = pCnt(t), k = c.dr ? 'dr' : c.lleno >= c.n ? 'ok' : c.lleno ? 'par' : '';
    return `<button class="ptile ${k}" data-pt="${t.id}"><b>${pNum(t.id)}</b><small>${c.lleno}/${c.n}</small></button>`; }).join('');
  const trzSeg = () => `<div class="seg2 trzk"><button data-tk="pan" class="${ui.trzK !== 'inv' ? 'on' : ''}">Paneles</button><button data-tk="inv" class="${ui.trzK === 'inv' ? 'on' : ''}">Inversores</button></div>${btChip()}`;
  const trzBind = (v) => { $$('[data-tk]', v).forEach((b) => { b.onclick = () => { ui.trzK = b.dataset.tk; ls.set('campo-trzk', ui.trzK); render(); }; }); btBind(v); };
  function vPanPlan(v) {
    if (ui.trzK === 'inv') { vInvPlan(v); v.insertAdjacentHTML('afterbegin', trzSeg()); trzBind(v); return; }
    vPanPlan0(v); v.insertAdjacentHTML('afterbegin', trzSeg()); trzBind(v);
  }
  function vPanCargar(v) {
    if (ui.trzK === 'inv') { vInvCargar(v); v.insertAdjacentHTML('afterbegin', trzSeg()); trzBind(v); return; }
    vPanCargar0(v); v.insertAdjacentHTML('afterbegin', trzSeg()); trzBind(v);
  }
  function vPanPlan0(v) {
    const secs = pSecs(); if (!ui.panSec || !secs.includes(ui.panSec)) ui.panSec = secs[0];
    let tot = 0, ok = 0; pTrk().forEach((t) => { tot += pNP(t); const r = pRec(t.id); ok += r && r.s ? r.s.filter(Boolean).length : 0; });
    const Dr = pDraft(), nDr = Object.values(Dr).reduce((a, o) => a + Object.keys(o).length, 0), E = pEnv(), nEn = Object.values(E).reduce((a, o) => a + Object.keys(o).length, 0);
    v.innerHTML = `<div class="card pkpi"><div><small>Paneles registrados</small><b>${fmt(ok)}</b><span>de ${fmt(tot)} · ${fmt(tot ? (ok / tot) * 100 : 0, 1)} %</span></div><div class="pbar"><i style="width:${tot ? ((ok / tot) * 100).toFixed(1) : 0}%"></i></div>
      ${nDr || nEn ? `<div class="muted">${nDr ? `<b style="color:#b7791f">${nDr} en este celular sin enviar</b>` : ''}${nDr && nEn ? ' · ' : ''}${nEn ? `${nEn} enviados esperando aprobación` : ''}</div>` : ''}</div>
      <input class="pbus" id="pBus" placeholder="Buscar un N.º de serie…" autocomplete="off"><div id="pBusR" class="muted"></div>
      <div class="chips">${secs.map((s2) => `<button data-ps="${s2}" class="${s2 === ui.panSec ? 'on' : ''}">Sector ${s2}</button>`).join('')}</div>
      <div class="ptiles">${pTiles(ui.panSec)}</div>
      <p class="hint">Tocá un tracker para escanear sus paneles. Verde: completo · azul: en curso · ámbar: con escaneos sin enviar.</p>`;
    $$('[data-ps]', v).forEach((b) => { b.onclick = () => { ui.panSec = b.dataset.ps; render(); }; });
    $$('[data-pt]', v).forEach((b) => { b.onclick = () => { ui.panTrk = b.dataset.pt; ui.panPos = null; tab = 'cargar'; render(); }; });
    const bu = $('#pBus', v); bu.onkeydown = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const q = pNorm(bu.value), l = pIdx().get(q); $('#pBusR', v).innerHTML = !q ? '' : l ? `<b>${esc(q)}</b>: ${l.map((x) => `TR ${pNum(x.id)} posición ${x.p}`).join(' · ')}` : `<b>${esc(q)}</b> no está registrado`; bu.value = ''; };
  }
  function vPanCargar0(v) {
    const t = pTrk().find((x) => x.id === ui.panTrk);
    if (!t) { const secs = pSecs(); if (!ui.panSec || !secs.includes(ui.panSec)) ui.panSec = secs[0];
      v.innerHTML = `<div class="card"><label>N.º de tracker<input id="pTn" inputmode="numeric" placeholder="Ej.: 68" autocomplete="off"></label></div><div class="chips">${secs.map((s2) => `<button data-ps="${s2}" class="${s2 === ui.panSec ? 'on' : ''}">Sector ${s2}</button>`).join('')}</div><div class="ptiles">${pTiles(ui.panSec)}</div>`;
      $$('[data-ps]', v).forEach((b) => { b.onclick = () => { ui.panSec = b.dataset.ps; render(); }; });
      $$('[data-pt]', v).forEach((b) => { b.onclick = () => { ui.panTrk = b.dataset.pt; ui.panPos = null; render(); }; });
      const tn = $('#pTn', v); tn.onkeydown = (e) => { if (e.key !== 'Enter') return; const n = String(tn.value).replace(/\D/g, '').padStart(3, '0'), x = pTrk().find((y) => y.id === 'TRK-' + n); if (x) { ui.panTrk = x.id; ui.panPos = null; render(); } else toast('No existe el tracker ' + tn.value, true); };
      return; }
    v.innerHTML = `<div id="panBox"></div>`; panUpd();
  }
  function panUpd(msg) {
    const box = $('#panBox'); if (!box) return;
    const t = pTrk().find((x) => x.id === ui.panTrk), P = pPos(t), c = pCnt(t), libre = P.find((x) => !x.sn), act = ui.panPos || (libre ? libre.p : null), A = act ? P[act - 1] : null;
    const wp = ui.panW || (S.trzPan && S.trzPan.cfg && S.trzPan.cfg.wp) || 630, kb = !!ui.panKb;
    if (msg) ui.panMsg = msg;
    box.innerHTML = `<div class="card phd"><div><b>TR ${pNum(t.id)}</b> <span class="muted">Sector ${t.s} · ${t.t}</span></div><button class="b sm" id="pCam">Cambiar</button>
        <div class="pcnt"><span class="ok">✓ ${c.ok} aprobados</span>${c.en ? `<span class="en">⏳ ${c.en} enviados</span>` : ''}${c.dr ? `<span class="dr">✎ ${c.dr} sin enviar</span>` : ''}<span class="muted">${c.lleno}/${c.n}</span></div></div>
      <div class="card psc"><div class="ppos"><small>Posición</small><b>${act || '✓'}</b></div><input id="pS" ${kb ? 'inputmode="text"' : 'inputmode="none"'} autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${act ? 'Escaneá el código del panel' : 'Tracker completo'}">
        <button class="pkb ${kb ? 'on' : ''}" id="pKb" title="Escribir a mano">⌨</button>${camOk() ? '<button class="pkb pcam" id="pCamB" title="Leer con la cámara">📷</button>' : ''}
        <div class="pwp">${[625, 630, 635].map((w) => `<button data-w="${w}" class="${w === wp ? 'on' : ''}">${w} Wp</button>`).join('')}</div>
        <div class="pmsg ${ui.panMsg ? ui.panMsg[0] : ''}">${ui.panMsg ? esc(ui.panMsg[1]) : 'Con el lector conectado por Bluetooth, cada escaneo carga la posición y pasa a la siguiente.'}</div></div>
      <div class="pgrid">${P.map((x) => `<button class="pc ${x.k} ${x.p === act ? 'act' : ''}" data-p="${x.p}">${x.p}</button>`).join('')}</div>
      ${A ? `<div class="card pdet"><div><b>Posición ${A.p}</b> <span class="muted">${A.sn ? esc(A.sn) : 'vacía'}${A.k === 'ok' ? ' · aprobado' : A.k === 'en' ? ' · enviado' : A.k === 'dr' ? ' · sin enviar' : ''}</span></div>
        ${A.sn ? `<div class="pest">${PEST.map((e) => `<button data-e="${e}" class="${((A.dr || A.en || {}).e || (A.k === 'ok' ? ((pRec(t.id) || {}).e || {})[A.p] : '') || 'OK') === e ? 'on' : ''}">${e}</button>`).join('')}</div>
          <input id="pObs" placeholder="Observación (opcional)" value="${esc((A.dr && A.dr.o) || '')}">${A.dr ? '<button class="b sm" id="pDel">Quitar este escaneo</button>' : ''}` : ''}</div>` : ''}
      <div class="pact">${c.dr ? `<button class="b pri" id="pEnv">Enviar ${c.dr} panel${c.dr > 1 ? 'es' : ''}</button><button class="b" id="pDesc">Descartar</button>` : '<span class="muted">Escaneá para empezar. Los escaneos quedan guardados en el celular hasta enviarlos.</span>'}</div>`;
    const Dr = () => pDraft(), setDr = (p, val) => { const d = Dr(); d[t.id] = d[t.id] || {}; if (val) d[t.id][p] = val; else delete d[t.id][p]; if (!Object.keys(d[t.id]).length) delete d[t.id]; pDraftSet(d); };
    $('#pCam', box).onclick = () => { ui.panTrk = null; ui.panMsg = null; render(); };
    $('#pKb', box).onclick = () => { ui.panKb = !ui.panKb; panUpd(); panFoco(); };
    { const cb = $('#pCamB', box); if (cb) cb.onclick = camAbrir; }
    $$('[data-w]', box).forEach((b) => { b.onclick = () => { ui.panW = Number(b.dataset.w); panUpd(); panFoco(); }; });
    $$('[data-p]', box).forEach((b) => { b.onclick = () => { const p = Number(b.dataset.p); ui.panPos = ui.panPos === p ? null : p; ui.panMsg = null; panUpd(); panFoco(); }; });
    const si = $('#pS', box);
    si.onkeydown = (e) => { if (e.key !== 'Enter' && e.key !== 'Tab') return; e.preventDefault(); const sn = pNorm(si.value); si.value = ''; if (!sn) return;
      if (!act) { pSon(false); return panUpd(['bad', 'El tracker ya tiene todas las posiciones']); }
      if (sn.length < 6 || !/^[A-Z0-9\-_.\/]+$/.test(sn)) { pSon(false); return panUpd(['bad', `«${sn}» no parece un N.º de serie`]); }
      const ya = (pIdx().get(sn) || []).find((x) => !(x.id === t.id && x.p === act));
      if (ya) { pSon(false); return panUpd(['bad', `${sn} ya está en TR ${pNum(ya.id)} posición ${ya.p}`]); }
      setDr(act, { p: act, sn, w: ui.panW || wp }); pSon(true); ui.panPos = null; panUpd(['ok', `✓ Posición ${act}: ${sn}`]); panFoco(); };
    $$('[data-e]', box).forEach((b) => { b.onclick = () => { const d = Object.assign({ p: A.p, sn: A.sn, w: (A.dr || A.en || {}).w || wp }, A.dr || {}); d.e = b.dataset.e; setDr(A.p, d); panUpd(); }; });
    const ob = $('#pObs', box); if (ob) ob.onchange = () => { const d = Object.assign({ p: A.p, sn: A.sn, w: (A.dr || A.en || {}).w || wp }, A.dr || {}); d.o = ob.value.trim(); setDr(A.p, d); panUpd(); };
    const de = $('#pDel', box); if (de) de.onclick = () => { setDr(A.p, null); ui.panPos = null; panUpd(['', `Se quitó el escaneo de la posición ${A.p}`]); panFoco(); };
    const ds = $('#pDesc', box); if (ds) ds.onclick = () => { if (!confirm(`¿Descartar los ${c.dr} escaneos sin enviar de TR ${pNum(t.id)}?`)) return; const d = Dr(); delete d[t.id]; pDraftSet(d); ui.panPos = null; panUpd(['', 'Escaneos descartados']); };
    const en = $('#pEnv', box); if (en) en.onclick = async () => {
      const items = Object.values(Dr()[t.id] || {}).sort((a, b) => a.p - b.p).map((x) => Object.assign({ p: x.p, sn: x.sn, w: x.w }, x.e && x.e !== 'OK' ? { e: x.e } : {}, x.o ? { o: x.o } : {}));
      if (!items.length) return; en.disabled = true;
      const d = Dr(); delete d[t.id]; pDraftSet(d);
      await encolar({ tipo: 'pan', trk: t.id, s: t.s, tt: t.t, items, fecha: hoy() });
      ui.panPos = null; ui.panMsg = ['ok', `Enviados ${items.length} paneles de TR ${pNum(t.id)} ✓`]; render(); };
  }
  // ---------- trazabilidad de inversores ----------
  const iInv = () => (window.PLANO ? window.PLANO.inv : []).slice().sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true }));
  const iSts = (id) => { const m = /^TX(\d+)/i.exec(id); return m ? 'STS ' + m[1] : '–'; };
  const iRec = (id) => ((S.trzInv || {}).t || {})[id] || null;
  const KI = () => 'campo-inv-' + ses.id.slice(0, 16);
  const iDraft = () => ls.get(KI(), {}), iDraftSet = (d) => ls.set(KI(), d);
  const iEnv = () => { const m = {}; ls.get(KH, []).filter((p) => p.tipo === 'inv' && (est(p) === 'cola' || est(p) === 'pend')).forEach((p) => (p.items || []).forEach((x) => { m[x.id] = x; })); return m; };
  const iEst = (id) => { const d = iDraft()[id], e = iEnv()[id], r = iRec(id); return d ? { k: 'dr', sn: d.sn, x: d } : e ? { k: 'en', sn: e.sn, x: e } : r && r.sn ? { k: 'ok', sn: r.sn, x: r } : { k: 'vac', sn: '' }; };
  function iDup(sn, id) {
    const out = []; Object.entries((S.trzInv || {}).t || {}).forEach(([k, r]) => { if (r && pNorm(r.sn) === sn && k !== id) out.push(k); });
    Object.entries(iEnv()).forEach(([k, x]) => { if (pNorm(x.sn) === sn && k !== id) out.push(k); }); Object.entries(iDraft()).forEach(([k, x]) => { if (pNorm(x.sn) === sn && k !== id) out.push(k); });
    return out;
  }
  const iStsL = () => [...new Set(iInv().map((x) => iSts(x.id)))].sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  function vInvPlan(v) {
    const L = iInv(), ok = L.filter((x) => (iRec(x.id) || {}).sn).length, nDr = Object.keys(iDraft()).length;
    v.innerHTML = `<div class="card pkpi"><div><small>Inversores registrados</small><b>${ok}</b><span>de ${L.length}</span></div><div class="pbar"><i style="width:${L.length ? ((ok / L.length) * 100).toFixed(1) : 0}%"></i></div>${nDr ? `<div class="muted"><b style="color:#b7791f">${nDr} en este celular sin enviar</b></div>` : ''}</div>
      ${iStsL().map((st) => { const l = L.filter((x) => iSts(x.id) === st), c = l.filter((x) => iEst(x.id).sn).length; return `<button class="card ists" data-is="${st}"><b>${st}</b><span class="muted">${c}/${l.length} inversores</span><div class="pbar"><i style="width:${((c / l.length) * 100).toFixed(1)}%"></i></div></button>`; }).join('')}`;
    $$('[data-is]', v).forEach((b) => { b.onclick = () => { ui.invSts = b.dataset.is; ui.invSel = null; tab = 'cargar'; render(); }; });
  }
  function vInvCargar(v) { v.innerHTML = '<div id="panBox"></div>'; invUpd(); }
  function invUpd(msg) {
    const box = $('#panBox'); if (!box) return;
    const stsL = iStsL(); if (!ui.invSts || !stsL.includes(ui.invSts)) ui.invSts = stsL[0];
    const L = iInv().filter((x) => iSts(x.id) === ui.invSts); if (!ui.invSel || !L.some((x) => x.id === ui.invSel)) ui.invSel = (L.find((x) => !iEst(x.id).sn) || L[0] || {}).id;
    if (msg) ui.invMsg = msg;
    const A = ui.invSel ? iEst(ui.invSel) : null, nDr = Object.keys(iDraft()).length, kb = !!ui.panKb;
    box.innerHTML = `<div class="chips">${stsL.map((st) => `<button data-st="${st}" class="${st === ui.invSts ? 'on' : ''}">${st}</button>`).join('')}</div>
      <div class="card psc"><div class="ppos iposb"><small>Inversor</small><b>${esc(String(ui.invSel || '—').replace(/^TX\d+-/, ''))}</b></div><input id="pS" ${kb ? 'inputmode="text"' : 'inputmode="none"'} autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Escaneá la etiqueta de ${esc(ui.invSel || '')}">
        <button class="pkb ${kb ? 'on' : ''}" id="pKb">⌨</button>${camOk() ? '<button class="pkb pcam" id="pCamB" title="Leer con la cámara">📷</button>' : ''}
        <div class="pmsg ${ui.invMsg ? ui.invMsg[0] : ''}">${ui.invMsg ? esc(ui.invMsg[1]) : 'Después de cada escaneo pasa al siguiente inversor sin serie.'}</div></div>
      <div class="card ilist">${L.map((x) => { const e = iEst(x.id); return `<button class="irow ${e.k} ${x.id === ui.invSel ? 'act' : ''}" data-iv="${x.id}"><b>${esc(x.id)}</b><span>${e.sn ? esc(e.sn) : '—'}</span><i>${{ ok: '✓', en: '⏳', dr: '✎', vac: '' }[e.k]}</i></button>`; }).join('')}</div>
      ${A && A.sn ? `<div class="card pdet"><div><b>${esc(ui.invSel)}</b> <span class="muted">${esc(A.sn)}</span></div><div class="pest">${PEST.map((e) => `<button data-e="${e}" class="${((A.x && A.x.e) || 'OK') === e ? 'on' : ''}">${e}</button>`).join('')}</div>
        <input id="pObs" placeholder="Observación (opcional)" value="${esc((A.k === 'dr' && A.x.o) || '')}">${A.k === 'dr' ? '<button class="b sm" id="pDel">Quitar este escaneo</button>' : ''}</div>` : ''}
      <div class="pact">${nDr ? `<button class="b pri" id="pEnv">Enviar ${nDr} inversor${nDr > 1 ? 'es' : ''}</button><button class="b" id="pDesc">Descartar</button>` : '<span class="muted">Los escaneos quedan guardados en el celular hasta enviarlos.</span>'}</div>`;
    const setDr = (id, val) => { const d = iDraft(); if (val) d[id] = val; else delete d[id]; iDraftSet(d); };
    $$('[data-st]', box).forEach((b) => { b.onclick = () => { ui.invSts = b.dataset.st; ui.invSel = null; ui.invMsg = null; invUpd(); panFoco(); }; });
    $$('[data-iv]', box).forEach((b) => { b.onclick = () => { ui.invSel = b.dataset.iv; ui.invMsg = null; invUpd(); panFoco(); }; });
    $('#pKb', box).onclick = () => { ui.panKb = !ui.panKb; invUpd(); panFoco(); };
    { const cb = $('#pCamB', box); if (cb) cb.onclick = camAbrir; }
    const si = $('#pS', box);
    si.onkeydown = (e) => { if (e.key !== 'Enter' && e.key !== 'Tab') return; e.preventDefault(); const sn = pNorm(si.value); si.value = ''; if (!sn || !ui.invSel) return;
      if (sn.length < 6 || !/^[A-Z0-9\-_.\/]+$/.test(sn)) { pSon(false); return invUpd(['bad', `«${sn}» no parece un N.º de serie`]); }
      const d2 = iDup(sn, ui.invSel); if (d2.length) { pSon(false); return invUpd(['bad', `${sn} ya está en ${d2[0]}`]); }
      const id = ui.invSel; setDr(id, { id, sn }); pSon(true);
      const i0 = L.findIndex((x) => x.id === id), sig = L.slice(i0 + 1).concat(L.slice(0, i0)).find((x) => !iEst(x.id).sn); ui.invSel = sig ? sig.id : id;
      invUpd(['ok', `✓ ${id}: ${sn}`]); panFoco(); };
    $$('[data-e]', box).forEach((b) => { b.onclick = () => { setDr(ui.invSel, Object.assign({ id: ui.invSel, sn: A.sn }, A.k === 'dr' ? A.x : {}, { e: b.dataset.e })); invUpd(); }; });
    const ob = $('#pObs', box); if (ob) ob.onchange = () => { setDr(ui.invSel, Object.assign({ id: ui.invSel, sn: A.sn }, A.k === 'dr' ? A.x : {}, { o: ob.value.trim() })); invUpd(); };
    const de = $('#pDel', box); if (de) de.onclick = () => { setDr(ui.invSel, null); invUpd(['', 'Escaneo quitado']); panFoco(); };
    const ds = $('#pDesc', box); if (ds) ds.onclick = () => { if (!confirm(`¿Descartar los ${nDr} escaneos sin enviar?`)) return; iDraftSet({}); invUpd(['', 'Escaneos descartados']); };
    const en = $('#pEnv', box); if (en) en.onclick = async () => {
      const items = Object.values(iDraft()).sort((a, b) => a.id.localeCompare(b.id, 'es', { numeric: true })).map((x) => Object.assign({ id: x.id, sn: x.sn }, x.e && x.e !== 'OK' ? { e: x.e } : {}, x.o ? { o: x.o } : {}));
      if (!items.length) return; en.disabled = true; iDraftSet({});
      await encolar({ tipo: 'inv', items, fecha: hoy() }); ui.invMsg = ['ok', `Enviados ${items.length} inversores ✓`]; render(); };
  }
  // ---------- lector de códigos por Bluetooth (app Android 1.4 o posterior, modo SPP) ----------
  const btOk = () => !!(window.AndroidApp && window.AndroidApp.btEstado);
  const btE = () => { try { return JSON.parse(window.AndroidApp.btEstado()); } catch (_) { return {}; } };
  const btChip = () => { if (!btOk()) return ''; const e = btE(); return `<button class="btchip ${e.conectado ? 'on' : e.conectando ? 'cur' : ''}" id="btC">${e.conectado ? '● Lector: ' + esc(e.nombre || 'conectado') : e.conectando ? '◌ Conectando lector…' : '○ Conectar lector Bluetooth'}</button>`; };
  const btBind = (v) => { const b = $('#btC', v); if (b) b.onclick = btPanel; };
  function btPanel() {
    let L = []; try { L = JSON.parse(window.AndroidApp.btLista() || '[]'); } catch (_) { L = []; }
    const e = btE(), ov = document.createElement('div'); ov.className = 'btov';
    ov.innerHTML = `<div class="btbox"><button type="button" class="btx" aria-label="Cerrar">✕</button><h3>Lector de códigos</h3>
      ${!e.activo ? '<p class="muted">El Bluetooth del celular está apagado.</p>' : !e.permiso ? '<p class="muted">Falta el permiso de Bluetooth: aceptalo en el aviso del celular y volvé a abrir este panel.</p>' : ''}
      ${e.conectado ? `<p><b>● Conectado a ${esc(e.nombre)}</b></p><button class="b" id="btX">Desconectar</button>` : ''}
      ${L.length ? `<p class="muted">Equipos emparejados: tocá el lector para conectarlo.</p>${L.map((d) => `<button class="btdev" data-a="${esc(d.a)}"><b>${esc(d.n || d.a)}</b><small>${esc(d.a)}</small></button>`).join('')}` : e.permiso && e.activo ? '<p class="muted">No hay equipos emparejados.</p>' : ''}
      <button class="b" id="btAj">Emparejar un lector nuevo</button>
      <p class="hint">Modo SPP (puerto serie): emparejalo en Ajustes y conectalo acá; la app recuerda el último lector y lo reconecta sola. Si el lector está en modo teclado (HID) no hace falta conectarlo acá: ya escribe en el campo de escaneo.</p>
      <button class="b pri" id="btOk">Cerrar</button></div>`;
    document.body.appendChild(ov);
    const cerrar = () => ov.remove();
    $('.btx', ov).onclick = cerrar;
    $('#btOk', ov).onclick = cerrar;
    $('#btAj', ov).onclick = () => { window.AndroidApp.btAjustes(); cerrar(); };
    const bx = $('#btX', ov); if (bx) bx.onclick = () => { window.AndroidApp.btDesconectar(); cerrar(); setTimeout(render, 300); };
    $$('[data-a]', ov).forEach((b) => { b.onclick = () => { window.AndroidApp.btConectar(b.dataset.a); cerrar(); toast('Conectando el lector…'); setTimeout(render, 400); }; });
  }
  // la app Android llama a estas funciones: un código leído por el lector y los cambios de conexión
  window.__btScan = (code) => { const i = $('#pS'); if (i && !i.disabled) { i.value = code; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); } else toast(`Código leído: ${code} · abrí Trazabilidad › Escanear para cargarlo`); };
  window.__btEstado = (j) => { let e = {}; try { e = typeof j === 'string' ? JSON.parse(j) : j || {}; } catch (_) { e = {}; } if (e.msg) toast(e.msg, !!e.err); const c = $('#btC'); if (c) { const t = document.createElement('div'); t.innerHTML = btChip(); c.replaceWith(t.firstChild); btBind(document); } };
  // ---------- lectura con la cámara del celular (códigos de barras y QR de las etiquetas) ----------
  // BarcodeDetector del sistema cuando existe (Android) y ZXing como respaldo; se analiza solo el recuadro central, a resolución completa
  let CAM = null;
  const camOk = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const camLib = () => new Promise((ok, no) => { if (window.ZXing) return ok(); const s2 = document.createElement('script'); s2.src = 'vendor/zxing.min.js'; s2.onload = () => ok(); s2.onerror = () => no(new Error('lib')); document.head.appendChild(s2); });
  function camZx() {
    const Z = window.ZXing, h = new Map(), F = Z.BarcodeFormat;
    h.set(Z.DecodeHintType.POSSIBLE_FORMATS, [F.CODE_128, F.CODE_39, F.CODE_93, F.ITF, F.EAN_13, F.QR_CODE, F.DATA_MATRIX]); h.set(Z.DecodeHintType.TRY_HARDER, true);
    const r = new Z.MultiFormatReader(); r.setHints(h); return r;
  }
  async function camDecode(cv, par) {
    if (par && CAM.bd) { try { const r = await CAM.bd.detect(cv); return r.length ? r[0].rawValue : null; } catch (_) { CAM.bd = null; } }
    if (!window.ZXing) return null;
    try { const Z = window.ZXing; return CAM.zx.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)))).getText(); } catch (_) { return null; } finally { try { CAM.zx.reset(); } catch (_) { /* nada */ } }
  }
  function camCerrar() { if (!CAM) return; CAM.vivo = false; try { CAM.st.getTracks().forEach((t) => t.stop()); } catch (_) { /* nada */ } CAM.ov.remove(); CAM = null; panFoco(); }
  async function camAbrir() {
    if (CAM) return;
    const ov = document.createElement('div'); ov.className = 'camov';
    ov.innerHTML = `<video playsinline muted autoplay></video><div class="camg"><i><u></u></i></div><div class="camtop"><b id="camPos"></b><span id="camMsg">Código horizontal dentro del recuadro · acercá con el zoom hasta que las barras se vean nítidas</span></div>
      <div class="cambar"><button id="camT" disabled>🔦</button><label class="camz">Zoom<input type="range" id="camZ" min="1" max="1" step="0.1" value="1" disabled></label><button id="camX">Cerrar</button></div>`;
    document.body.appendChild(ov);
    CAM = { ov, vivo: true, ult: '', ultT: 0, pausa: 0, n: 0 };
    $('#camX', ov).onclick = camCerrar;
    const info = () => { const p = $('.ppos b'), m = $('.pmsg'); $('#camPos', ov).textContent = p ? ($('.ppos small') ? $('.ppos small').textContent + ' ' : '') + p.textContent : ''; if (m && m.textContent) { $('#camMsg', ov).textContent = m.textContent; $('#camMsg', ov).className = m.classList.contains('bad') ? 'bad' : m.classList.contains('ok') ? 'ok' : ''; } };
    info();
    let st;
    try { st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
    catch (e) { camCerrar(); const vieja = window.AndroidApp && window.AndroidApp.versionCode && window.AndroidApp.versionCode() < 6; return toast(vieja || (window.AndroidApp && !window.AndroidApp.versionCode) ? 'Para usar la cámara actualizá la app a la versión 1.5 (sale el aviso al abrirla)' : 'No se pudo abrir la cámara: permití el acceso a la cámara para esta app', true); }
    if (!CAM) { st.getTracks().forEach((t) => t.stop()); return; }
    CAM.st = st; const v = $('video', ov); v.srcObject = st; try { await v.play(); } catch (_) { /* nada */ }
    const tr = st.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : {};
    try { if (cap.focusMode && cap.focusMode.includes('continuous')) await tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (_) { /* nada */ }
    if (cap.zoom && cap.zoom.max > 1) { const z = $('#camZ', ov); z.min = cap.zoom.min || 1; z.max = Math.min(cap.zoom.max, 8); z.step = cap.zoom.step || 0.1; z.value = Math.min(2, z.max); z.disabled = false; const ap = () => tr.applyConstraints({ advanced: [{ zoom: Number(z.value) }] }).catch(() => {}); z.oninput = ap; ap(); }
    if (cap.torch) { const t = $('#camT', ov); t.disabled = false; let on = false; t.onclick = () => { on = !on; t.classList.toggle('on', on); tr.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {}); }; }
    if (window.BarcodeDetector) { try { const sup = await BarcodeDetector.getSupportedFormats(); const f = ['code_128', 'code_39', 'code_93', 'itf', 'ean_13', 'qr_code', 'data_matrix'].filter((x) => sup.includes(x)); if (f.length) CAM.bd = new BarcodeDetector({ formats: f }); } catch (_) { CAM.bd = null; } }
    camLib().then(() => { if (CAM) CAM.zx = camZx(); }).catch(() => { if (CAM && !CAM.bd) { $('#camMsg', ov).textContent = 'No se pudo cargar el lector de códigos (revisá la señal)'; } });
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    const ciclo = async () => {
      if (!CAM || !CAM.vivo) return;
      const W = v.videoWidth, H = v.videoHeight;
      if (W && H && Date.now() > CAM.pausa && (CAM.bd || CAM.zx)) {
        // recuadro central (el mismo que se ve en pantalla): 84 % del ancho y 34 % del alto
        // el recuadro que se ve en pantalla, pasado a píxeles del video (el video se muestra recortado para llenar la pantalla)
        const vr = v.getBoundingClientRect(), gr = $('.camg i', ov).getBoundingClientRect(), es = Math.max(vr.width / W, vr.height / H), ox = (vr.width - W * es) / 2, oy = (vr.height - H * es) / 2;
        const sx = Math.max(0, Math.round((gr.left - vr.left - ox) / es)), sy = Math.max(0, Math.round((gr.top - vr.top - oy) / es)), cw = Math.min(W - sx, Math.round(gr.width / es)), ch = Math.min(H - sy, Math.round(gr.height / es));
        CAM.dbg = [W, H, sx, sy, cw, ch];
        // a resolución completa: achicar la imagen borra las barras finas de las etiquetas chicas
        cv.width = cw; cv.height = ch; cx.drawImage(v, sx, sy, cw, ch, 0, 0, cw, ch);
        CAM.n++; const t = await camDecode(cv, CAM.n % 2 === 0 || !CAM.zx);
        if (t && CAM) { const c = String(t).trim(), now = Date.now();
          if (c && !(c === CAM.ult && now - CAM.ultT < 3000)) { CAM.ult = c; CAM.ultT = now; CAM.pausa = now + 1100; ov.classList.add('hit'); setTimeout(() => ov.classList.remove('hit'), 300); window.__btScan(c); setTimeout(info, 60); } }
      }
      setTimeout(ciclo, 90);
    };
    ciclo();
  }
  function panFoco() { const i = $('#pS'); if (i && !i.disabled) setTimeout(() => { try { i.focus({ preventScroll: true }); } catch (_) { i.focus(); } }, 30); }
  function vMios(v) {
    const h0 = ls.get(KH, []);
    if (!h0.length) { v.innerHTML = '<div class="card empty"><b>Todavía no enviaste partes</b></div>'; return; }
    const ST = { cola: ['cola', 'en cola'], pend: ['pend', 'pendiente de aprobación'], ok: ['ok', 'aprobado'], no: ['no', 'rechazado'] };
    const desc = (p) => p.tipo === 'hcorr' ? `Corrección · ${(p.items || [{ trk: p.trk }]).length > 1 ? (p.items.length + ' trackers') : esc(String((p.items || [{ trk: p.trk }])[0].trk).replace('TRK-', 'TR '))} · ${p.mat === 'hin' ? 'hincado' : p.mat === 't' ? 'dist. tubos' : 'dist. hincas'} · ${p.acc === 'quitar' ? 'quitar' : 'fecha ' + String(p.fNueva || '').slice(8, 10) + '/' + String(p.fNueva || '').slice(5, 7)}` : p.tipo === 'po' ? `Pull out test · TR ${esc(String(p.trk).replace('TRK-', ''))} H${p.pos} · ${(() => { const e = typeof poEval === 'function' ? poEval(p) : null; return e && e.res === 'ok' ? 'cumple' : e && e.res === 'no' ? 'no cumple' : ''; })()}` : p.tipo === 'hdist' ? `Distribución · ${(p.items || []).length} tracker${(p.items || []).length > 1 ? 's' : ''} · ${p.h && p.t ? 'hincas y tubos' : p.h ? 'hincas' : 'tubos de torque'}` : p.tipo === 'htrk' ? `Hincado · ${(p.items || []).map((x) => esc(x.id.replace('TRK-', 'TR ')) + (x.todas ? '' : ` (${x.p.length} hinca${x.p.length > 1 ? 's' : ''})`)).join(', ')}` : p.tipo === 'hinv' ? `Hincado de inversores · ${(p.items || []).map((x) => esc(x.id)).join(', ')}` : p.tipo === 'str' ? `Cable solar · ${esc(p.inv || '')} · ${(p.items || []).length} strings` : p.tipo === 'inv' ? `Inversores · ${(p.items || []).map((x) => esc(x.id)).join(', ')}` : p.tipo === 'pan' ? `Paneles · TR ${esc(String(p.trk).replace('TRK-', ''))} · ${(p.items || []).length} escaneados` : p.tipo === 'patbt' ? `PAT de BT · ${esc(p.desc)}${p.metros ? ' · ' + fm(p.metros) + ' m' : ''}${p.saltos ? ' · ' + p.saltos + ' saltos' : ''}${p.jab ? ' · ' + p.jab + ' jabalinas' : ''}` : p.tipo === 'fund' ? `${esc(p.sts)} · ${esc(p.n)} · ${p.accion === 'fin' ? 'terminada' : 'iniciada'}` : p.tipo === 'sala' ? `Edificio O&M · ${esc(p.n)}${p.els && p.els[0] !== 'G' ? ' · ' + p.els.map(esc).join(', ') : ''} · ${p.accion === 'fin' ? 'terminada' : 'iniciada'}${p.pct ? ' (' + p.pct + ' %)' : ''}` : p.tipo === 'tendido' ? `${esc(p.designacion)} · ${p.fases.map((f) => `${lbl(f.f)} ${fm(f.metros)} m (${esc(f.bobina)})`).join(' · ')}` : p.tipo === 'pat' ? `PAT · ${esc(p.titulo)} · ${fm(p.metros)} m` : p.tipo === 'zanja' ? `Zanja ${esc(p.titulo)} · largo real ${fm(p.largo)} m` : `Observación${p.titulo ? ' · ' + esc(p.titulo) : ''}`;
    v.innerHTML = h0.map((p) => { const e = est(p), r = (S.partes || []).find((x) => x.id === p.id); return `<div class="card parte"><b>${desc(p)}</b><span class="st ${ST[e][0]}">${ST[e][1]}</span><span class="muted" style="grid-column:1/-1">${new Date(p.fecha + 'T12:00').toLocaleDateString('es-AR')}${p.obs ? ' · «' + esc(p.obs) + '»' : ''}${r && r.motivo ? ' · Oficina: ' + esc(r.motivo) : ''}</span></div>`; }).join('') + '<p class="hint">El estado se actualiza solo cuando la oficina aprueba o rechaza cada parte.</p>';
  }
  $$('#tabs button').forEach((b) => { b.onclick = () => { tab = b.dataset.t; render(); }; });
  $('#lgForm').onsubmit = async (e) => {
    e.preventDefault(); $('#lgE').textContent = ''; $('#lgB').disabled = true; $('#lgB').textContent = 'Ingresando…';
    try { await entrar($('#lgU').value, $('#lgP').value, $('#lgR').checked); }
    catch (er) { $('#lgE').textContent = er.message === 'perm' ? 'Tu usuario no tiene permiso de carga de campo' : /usuario|clave/.test(er.message) ? 'Usuario o contraseña incorrectos' : er.message; }
    finally { $('#lgB').disabled = false; $('#lgB').textContent = 'Ingresar'; }
  };
  auto();
  window.__campo = { get S() { return S; }, get R() { return R; }, vaciarCola };
})();
