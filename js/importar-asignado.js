// Importar Excel de Contenidos: encabezados de la columna del responsable y resolución de la persona. Sin DOM (se prueba con Node).
// Bug 22/12/2026: la plantilla trae «Asignado a» pero el importador solo conocía «Asignar a» (encabezado del exportador): el responsable se ignoraba
// y quedaba el cliente por defecto. Ahora se aceptan ambos (y variantes) y la persona se busca por nombre o por email sin importar tildes ni mayúsculas.
export const ENCABEZADOS_ASIGNADO = ['asignar a', 'asignado a', 'asignada a', 'asignar', 'asignado', 'asignada', 'responsable', 'responsable sugerido'];   // ya normalizados (minúscula, sin tildes)
const limpio = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const EMAIL = /[^\s<>,;()"']+@[^\s<>,;()"']+\.[^\s<>,;()"']+/;

// val: lo que dice la celda (nombre, email o «Nombre <email>»). candidatos: [{nombre,email}] (cliente, usuarios del cliente, equipo).
// porDefecto: a quién se asigna si la celda está vacía (el cliente). Devuelve {email,nombre} o null si no se reconoce (la pantalla avisa).
export function resolverAsignado(val, candidatos, porDefecto = null) {
  const n = limpio(val);
  if (!n) return porDefecto ? { email: porDefecto.email, nombre: porDefecto.nombre } : null;
  const lista = (candidatos || []).filter(c => c && (c.email || c.nombre));
  const quien = c => ({ email: c.email, nombre: c.nombre });
  const mail = (n.match(EMAIL) || [])[0];
  if (mail) { const m = lista.find(c => limpio(c.email) === mail); if (m) return quien(m); }
  const porNombre = lista.filter(c => limpio(c.nombre) === n || limpio(c.email) === n);
  const distintos = new Set(porNombre.map(c => limpio(c.email) || limpio(c.nombre)));
  return distintos.size === 1 ? quien(porNombre[0]) : null;   // si dos personas distintas se llaman igual, no se adivina
}
