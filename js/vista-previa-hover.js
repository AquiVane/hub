// Vista previa al pasar el mouse por la flechita ↗ (Excel/Banco de contenidos): cualquier elemento con data-vp="<link>" muestra la miniatura de Drive
// o el reel/post de Instagram en un globito. Solo en pantallas con mouse (en el celular la flecha abre el link como siempre).
import { vistaPreviaHtml } from './vista-previa-drive.js?v=2';
export function montarVistaPreviaHover() {
  if (window.__vpHover || !window.matchMedia || !matchMedia('(hover: hover)').matches) return; window.__vpHover = true;
  let pop = null, timer = null, actual = null;
  const ocultar = () => { clearTimeout(timer); actual = null; if (pop) { pop.style.display = 'none'; pop.innerHTML = ''; } };
  function mostrar(a) {
    const html = vistaPreviaHtml(a.getAttribute('data-vp')); if (!html || actual !== a) return;
    if (!pop) { pop = document.createElement('div'); pop.className = 'vp-pop'; document.body.appendChild(pop); }
    pop.innerHTML = `<div class="dl-vp">${html}</div>`; pop.style.display = 'block';
    const r = a.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    let x = Math.min(r.right + 8, innerWidth - w - 8); if (x < 8) x = 8;
    let y = r.top + r.height / 2 - h / 2; y = Math.max(8, Math.min(y, innerHeight - h - 8));
    pop.style.left = x + 'px'; pop.style.top = y + 'px';
  }
  document.addEventListener('mouseover', e => { const a = e.target.closest && e.target.closest('[data-vp]'); if (!a || a === actual) return; ocultar(); actual = a; timer = setTimeout(() => mostrar(a), 250); });
  document.addEventListener('mouseout', e => { const a = e.target.closest && e.target.closest('[data-vp]'); if (a && !a.contains(e.relatedTarget)) ocultar(); });
  ['scroll', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, ocultar, true));
  if (!window.vpDriveError) window.vpDriveError = img => { const b = img.closest('.dl-vp'); if (b) b.innerHTML = '<span class="dl-vp-msg">Sin vista previa: el archivo tiene que estar compartido como «Cualquiera con el enlace».</span>'; };
}
