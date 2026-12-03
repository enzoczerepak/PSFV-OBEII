/* Instalar el visor / la app de campo en el celular: APK en Android, "Agregar a inicio" en iPhone */
(function () {
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const instalada = window.AndroidApp || window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  const apk = document.getElementById('lgApk');
  if (apk) apk.style.display = android && !instalada ? '' : 'none';
  const btn = document.getElementById('lgIos');
  if (!btn) return;
  btn.style.display = ios && !instalada ? '' : 'none';
  const campo = /campo\.html/.test(location.pathname);
  btn.onclick = (e) => {
    e.preventDefault();
    const ov = document.createElement('div'); ov.className = 'iosov';
    const comp = '<svg viewBox="0 0 24 24" class="iosi"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
    const mas = '<svg viewBox="0 0 24 24" class="iosi"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
    ov.innerHTML = `<div class="iosbox"><img src="apple-touch-icon.png" alt=""><h3>Instalar en el iPhone</h3>
      <p class="iossub">Queda como una app más, con su ícono, a pantalla completa y siempre actualizada.</p>
      <ol><li>Abrí esta página en <b>Safari</b> (no funciona desde Chrome ni desde WhatsApp).</li>
        <li>Tocá <b>Compartir</b> ${comp} en la barra de abajo (en iPad, arriba a la derecha).</li>
        <li>Deslizá y elegí <b>Agregar a pantalla de inicio</b> ${mas}.</li>
        <li>Tocá <b>Agregar</b>. Abrí <b>${campo ? 'Campo OBEII' : 'OBE II'}</b> desde el ícono e ingresá con tu usuario.</li></ol>
      <button type="button" class="iosok">Entendido</button></div><div class="iosflecha">▼</div>`;
    document.body.appendChild(ov);
    ov.onclick = (ev) => { if (ev.target === ov || ev.target.classList.contains('iosok')) ov.remove(); };
  };
})();

/* Visor y app de campo siempre al día: al abrir (y cada 5 minutos o al volver a la app) compara su versión con version.json;
   si hay una nueva avisa y recarga pidiendo los archivos nuevos (sin pisar algo que se esté escribiendo) */
(function () {
  const m = document.querySelector('meta[name="visor-v"]'), mia = m ? m.content : '';
  let visto = false;
  function aviso(v) {
    visto = true;
    const u = new URL(location.href), ya = u.searchParams.get('v') === v; u.searchParams.set('v', v);
    const a = document.activeElement, escribiendo = a && /INPUT|TEXTAREA/.test(a.tagName) && a.value && a.type !== 'password' && !/lgU|lgP/.test(a.id);
    const d = document.createElement('div'); d.className = 'updweb';
    d.style.cssText = 'position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top));transform:translateX(-50%);z-index:99999;background:#142033;color:#fff;padding:10px 14px;border-radius:12px;box-shadow:0 8px 24px rgba(0,0,0,.3);font:600 14px system-ui,sans-serif;display:flex;gap:10px;align-items:center;max-width:92vw';
    d.innerHTML = ya ? '<span>Hay una versión nueva. Si no se actualiza, cerrá y volvé a abrir la app.</span>' : `<span>Hay una versión nueva disponible${escribiendo ? '' : '. Actualizando…'}</span><button style="border:0;border-radius:8px;padding:6px 10px;font:inherit;background:#00939a;color:#fff">Actualizar</button>`;
    document.body.appendChild(d);
    if (ya) { setTimeout(() => d.remove(), 12000); return; }
    const ir = () => location.replace(u.toString());
    d.querySelector('button').onclick = ir;
    if (!escribiendo) setTimeout(ir, 2500);
  }
  // app Android anterior a la 1.4 (no se actualiza sola): ofrecer bajar la nueva; la 1.4 en adelante lo hace por su cuenta
  let apkAvisada = false;
  function apkVieja(apk) {
    const m2 = /OBEII-Android\/([\d.]+)/.exec(navigator.userAgent || ''); if (!m2 || apkAvisada || (window.AndroidApp && window.AndroidApp.actualizarApp)) return;
    const vv = (x) => String(x).split('.').map((n) => parseInt(n, 10) || 0), a = vv(m2[1]), b = vv(apk.v); let vieja = false;
    for (let i = 0; i < Math.max(a.length, b.length); i++) { if ((a[i] || 0) !== (b[i] || 0)) { vieja = (a[i] || 0) < (b[i] || 0); break; } }
    if (!vieja) return; apkAvisada = true;
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:10px;right:10px;bottom:calc(76px + env(safe-area-inset-bottom));z-index:99999;background:#142033;color:#fff;padding:12px 14px;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.35);font:14px system-ui,sans-serif';
    d.innerHTML = `<b>Hay una versión nueva de la app (${apk.v})</b><div style="opacity:.8;margin:4px 0 8px">Tenés la ${m2[1]}. La nueva conecta el lector Bluetooth y se actualiza sola. Tocá Descargar y, cuando termine, abrí la notificación para instalarla encima.</div><div style="display:flex;gap:8px"><a href="OBE-II.apk?v=${apk.code}" download="OBE-II.apk" style="flex:1;text-align:center;background:#00939a;color:#fff;border-radius:9px;padding:9px;text-decoration:none;font-weight:700">Descargar</a><button style="border:0;border-radius:9px;padding:9px 14px;font:inherit;background:#33445e;color:#fff">Después</button></div>`;
    d.querySelector('button').onclick = () => d.remove(); d.querySelector('a').onclick = () => setTimeout(() => d.remove(), 800);
    document.body.appendChild(d);
  }
  async function chequear() {
    if (visto || !/^https?:/.test(location.protocol)) return;
    try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; const j = await r.json(); if (j && j.v && j.v !== mia) aviso(j.v); else if (j && j.apk) apkVieja(j.apk); } catch (_) { /* sin red */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', chequear); else chequear();
  setInterval(chequear, 5 * 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') chequear(); });
})();
