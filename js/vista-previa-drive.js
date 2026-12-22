// Vista previa (miniatura del primer cuadro) de los links de Google Drive en «Material de referencia / bruto» y «Pieza terminada».
// Puro, sin DOM: se prueba con Node (test/vista-previa-drive.test.js). El mismo archivo vive en AquiVane/apps-cosmart (calendario/js).
const HOSTS = ['drive.google.com', 'docs.google.com'];
const ID = /^[\w-]{10,}$/;

// Id del archivo de Drive, o '' si el link no es de un archivo de Drive (otro sitio, carpeta, vacío, roto).
export function driveId(url) {
  let u; try { u = new URL(String(url || '').trim()); } catch (e) { return ''; }
  if (!/^https?:$/.test(u.protocol) || !HOSTS.includes(u.hostname.toLowerCase())) return '';
  if (/\/folders\//.test(u.pathname) || /\/drive\/(u\/\d+\/)?folders\//.test(u.pathname)) return '';
  const m = u.pathname.match(/\/d\/([^/]+)/); if (m && ID.test(m[1])) return m[1];
  const q = u.searchParams.get('id'); return q && ID.test(q) ? q : '';
}
export const esCarpetaDrive = url => { try { const u = new URL(String(url || '').trim()); return HOSTS.includes(u.hostname.toLowerCase()) && /\/folders\//.test(u.pathname); } catch (e) { return false; } };
// Id de una carpeta de Drive (un carrusel suele ser una carpeta con las imágenes/videos de cada lámina), o ''.
export function carpetaId(url) {
  let u; try { u = new URL(String(url || '').trim()); } catch (e) { return ''; }
  if (!/^https?:$/.test(u.protocol) || u.hostname.toLowerCase() !== 'drive.google.com') return '';
  const m = u.pathname.match(/\/folders\/([^/?]+)/); return m && ID.test(m[1]) ? m[1] : '';
}
export const miniaturaDrive = (url, ancho = 480) => { const id = driveId(url); return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w${Math.max(100, Math.min(1000, ancho | 0))}` : ''; };

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// HTML de la vista previa de UN link ('' si no hay nada que mostrar). El <img> avisa con vpDriveError si Drive no la entrega.
export function vistaPreviaHtml(url) {
  const t = String(url || '').trim(); if (!t) return '';
  const mini = miniaturaDrive(t);
  if (mini) return `<a href="${esc(t)}" target="_blank" rel="noopener" class="dl-vp-a" title="Abrir en Drive"><img src="${esc(mini)}" alt="Vista previa" loading="lazy" referrerpolicy="no-referrer" onerror="vpDriveError(this)"></a>`;
  const car = carpetaId(t);   // carrusel: la carpeta con todas las láminas se muestra como grilla de miniaturas (Drive la ofrece para incrustar)
  if (car) return `<div class="dl-vp-car"><iframe src="https://drive.google.com/embeddedfolderview?id=${car}#grid" loading="lazy" referrerpolicy="no-referrer" title="Vista previa de la carpeta"></iframe></div><a href="${esc(t)}" target="_blank" rel="noopener" class="dl-vp-msg">Carpeta de Drive (carrusel): si no se ven las láminas, compartila como «Cualquiera con el enlace». Abrir ↗</a>`;
  if (esCarpetaDrive(t)) return '<span class="dl-vp-msg">Es una carpeta de Drive: pegá el link del archivo para ver su vista previa.</span>';
  return '';
}
export const MENSAJE_SIN_VISTA = 'Sin vista previa: el archivo de Drive tiene que estar compartido como «Cualquiera con el enlace», o todavía se está procesando.';
