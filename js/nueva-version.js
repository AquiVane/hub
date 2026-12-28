// Aviso de «hay una versión nueva del Hub». Script común (no módulo). Una pestaña que quedó abierta durante una actualización sigue
// corriendo el código VIEJO hasta que se recarga (21-22/12/2026: «no me carga el CRM» era una pestaña abierta antes del arreglo).
// Cada 5 minutos y al volver a la pestaña se mira si la página cambió en el servidor; si cambió, aparece una franja con «Actualizar».
// No recarga sola (para no perder lo que se está escribiendo) y no toca datos.
(function () {
  var url = location.pathname, base = null, avisado = false;
  function firma() {
    return fetch(url, { method: 'HEAD', cache: 'no-store' }).then(function (r) {
      var f = r.headers.get('etag') || r.headers.get('last-modified');
      if (f) return f;
      return fetch(url, { cache: 'no-store' }).then(function (g) { return g.text(); }).then(function (t) { var h = 5381, i; for (i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return 'h' + h + ':' + t.length; });
    });
  }
  function mostrar() {
    if (avisado || document.getElementById('hubNuevaVersion')) return; avisado = true;
    var d = document.createElement('div'); d.id = 'hubNuevaVersion'; d.setAttribute('role', 'status');
    d.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:100001;background:#0d2b6b;color:#fff;padding:10px 16px;display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap;font:600 14px system-ui,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.3);';
    d.innerHTML = '<span>Hay una versi\u00f3n nueva del Hub. Actualiz\u00e1 para ver los \u00faltimos cambios.</span>';
    var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Actualizar'; b.style.cssText = 'background:#e02020;color:#fff;border:0;border-radius:8px;padding:6px 14px;font-weight:700;cursor:pointer;';
    b.onclick = function () { location.reload(); }; d.appendChild(b);
    var x = document.createElement('button'); x.type = 'button'; x.textContent = 'Despu\u00e9s'; x.style.cssText = 'background:transparent;color:#fff;border:1px solid rgba(255,255,255,.6);border-radius:8px;padding:6px 12px;cursor:pointer;';
    x.onclick = function () { d.remove(); avisado = false; base = 'ignorada'; }; d.appendChild(x);
    document.body.appendChild(d);
  }
  function revisar() {
    if (document.hidden && base) return;
    firma().then(function (f) { if (!f) return; if (base === null) { base = f; return; } if (base !== f && base !== 'ignorada') mostrar(); else if (base === 'ignorada') base = f; }).catch(function () { /* sin red: no molesta */ });
  }
  window.__hubRevisarVersion = revisar;
  revisar();
  setInterval(revisar, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) revisar(); });
})();
