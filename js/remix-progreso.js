// Contenidos con VARIOS remix en una sola tarjeta (24/12/2026, pedido de Vaneh): barra de progreso (publicados / total) y, al llegar al 100 %, se puede marcar
// la tarjeta como terminada (pasa a «Publicados», que ya no aparece en la pantalla principal del banco). Sin DOM: se prueba con Node.
export function remixProgreso(c, estadoDe = r => (r && r.estado) || 'Idea') {
  const l = Array.isArray(c && c.remixes) ? c.remixes.filter(Boolean) : [];
  if (!l.length) return null;
  const publicados = l.filter(r => estadoDe(r) === 'Publicado').length;
  const pct = Math.round((publicados / l.length) * 100);
  return { total: l.length, publicados, pendientes: l.length - publicados, pct, completo: publicados === l.length, terminado: !!c && c.estado === 'Publicado' };
}
// Filtro de la pantalla principal del banco: por defecto SOLO lo pendiente (todo menos publicado).
export function pasaFiltroEstado(c, filtro) {
  const e = c && c.estado;
  if (filtro === 'publicados') return e === 'Publicado';
  if (filtro === 'curso') return !['Sin empezar', 'Aprobado', 'Programado', 'Publicado'].includes(e);
  if (filtro === 'pendientes' || filtro === 'todos' || !filtro) return true;   // «pendientes» oculta lo publicado solo en el banco (ver bancoOculta)
  return e === filtro;
}
export const bancoOculta = (c, filtro) => filtro === 'pendientes' && !!c && c.estado === 'Publicado';
