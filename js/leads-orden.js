// Orden y fechas de los leads del CRM. Sin dependencias del DOM (se prueba con Node).
// Las fechas de los leads vienen en distintos formatos según quién los creó: texto ISO («2026-12-21T10:00:00Z»), número en milisegundos
// (los pasados desde Potenciales redes sociales guardaban Date.now()), vacío o nulo. Ordenar con localeCompare rompía con los números
// («localeCompare is not a function») y el tablero quedaba sin dibujar (21/12/2026).
export function tsLead(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (v instanceof Date) { const t = v.getTime(); return Number.isFinite(t) ? t : 0; }
  if (typeof v === 'string' && v.trim()) { const s = v.trim(); if (/^\d{10,}$/.test(s)) return Number(s); const t = Date.parse(s); return Number.isNaN(t) ? 0 : t; }
  return 0;
}
// Más recientemente actualizado primero; los que no tienen fecha, al final.
export const masRecientePrimero = (a, b) => tsLead(b && b.actualizadoEn) - tsLead(a && a.actualizadoEn);
