// Barra de desplazamiento horizontal flotante (22/12/2026, pedido de Vaneh: notebook táctil, con el mouse no podía correr tablas anchas).
// Script común (no módulo). Cuando una tabla/tablero ancho se sale de la pantalla Y su propia barra horizontal quedó más abajo del borde
// de la ventana (tabla larga), se muestra una barra fija abajo de la pantalla, alineada con la tabla y sincronizada: se arrastra con el
// mouse y corre la tabla. No cambia nada si la tabla entra en pantalla o si su barra ya se ve.
(function () {
  var SEL = '.kanban-board, .pro-card, .table-wrapper, .card[style*="overflow-x"], .card-body[style*="overflow-x"]';
  var proxy = null, inner = null, objetivo = null, sincronizando = false, pendiente = false;
  function crear() {
    proxy = document.createElement('div'); proxy.id = 'hubBarraH'; proxy.setAttribute('aria-hidden', 'true');
    proxy.style.cssText = 'position:fixed;bottom:0;height:16px;overflow-x:auto;overflow-y:hidden;z-index:90;display:none;background:rgba(148,163,184,.25);';
    inner = document.createElement('div'); inner.style.cssText = 'height:1px;'; proxy.appendChild(inner); document.body.appendChild(proxy);
    proxy.addEventListener('scroll', function () { if (sincronizando || !objetivo) return; sincronizando = true; objetivo.scrollLeft = proxy.scrollLeft; sincronizando = false; });
  }
  function actualizar() {
    pendiente = false;
    var vh = window.innerHeight, elegido = null, mejor = 0, lista = document.querySelectorAll(SEL), i;
    for (i = 0; i < lista.length; i++) {
      var el = lista[i];
      if (!el.offsetParent || el.scrollWidth - el.clientWidth < 8) continue;          // no se sale de la pantalla
      var r = el.getBoundingClientRect();
      if (r.width < 200 || r.top > vh - 40) continue;                                  // no se ve
      if (r.bottom <= vh + 2) continue;                                                // su propia barra ya está a la vista
      var visible = Math.min(r.bottom, vh) - Math.max(r.top, 0);
      if (visible > mejor) { mejor = visible; elegido = el; }
    }
    if (!elegido) { if (proxy) proxy.style.display = 'none'; objetivo = null; return; }
    if (!proxy) crear();
    if (objetivo !== elegido) { if (objetivo) objetivo.removeEventListener('scroll', alMover); objetivo = elegido; objetivo.addEventListener('scroll', alMover, { passive: true }); }
    var rr = elegido.getBoundingClientRect();
    proxy.style.left = Math.max(rr.left, 0) + 'px'; proxy.style.width = Math.min(rr.width, window.innerWidth - Math.max(rr.left, 0)) + 'px';
    inner.style.width = (elegido.scrollWidth * (proxy.clientWidth / Math.max(elegido.clientWidth, 1))) + 'px';
    proxy.style.display = 'block';
    if (!sincronizando) { sincronizando = true; proxy.scrollLeft = elegido.scrollLeft * (proxy.clientWidth / Math.max(elegido.clientWidth, 1)); sincronizando = false; }
  }
  function alMover() { if (sincronizando || !proxy) return; sincronizando = true; proxy.scrollLeft = objetivo.scrollLeft * (proxy.clientWidth / Math.max(objetivo.clientWidth, 1)); sincronizando = false; }
  function pedir() { if (pendiente) return; pendiente = true; requestAnimationFrame(actualizar); }
  window.addEventListener('scroll', pedir, { passive: true, capture: true });
  window.addEventListener('resize', pedir);
  document.addEventListener('DOMContentLoaded', pedir);
  new MutationObserver(pedir).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
  setInterval(pedir, 1500);
})();
