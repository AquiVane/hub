// Número de contenido (29/12/2026, pedido de Vaneh): cada contenido tiene un número propio y permanente (#1, #2…) que se genera solo.
// Los que todavía no lo tienen lo reciben en orden de creación (el más viejo, primero), continuando desde el más alto que exista; los que ya tienen
// número NO se tocan. Idempotente y sin dependencias (se prueba con Node). Se aplica al leer la lista (para mostrarlo) y al guardarla (queda fijo),
// así cubre contenidos nuevos, importados desde Excel, creados desde una idea o por una integración.
const esNum = n => Number.isInteger(n) && n > 0;
// Momento de creación: sale del id («c1767000000000» o «c1767000000000_3»); si no, de creadoEn; si no se sabe, se considera anterior (queda primero, en el orden en que estaba).
export function creacionDe(c) {
  const m = /^c(\d{10,})/.exec(String(c && c.id)); if (m) return Number(m[1]);
  const t = Date.parse(c && (c.creadoEn || c.creado || '')); return Number.isNaN(t) ? 0 : t;   // sin fecha conocida: se considera anterior (los ids viejos no tienen fecha)
}
// Los contenidos de un mismo lote comparten el instante y se distinguen por el sufijo («c1767000000000_3»).
const sufijoDe = c => { const m = /^c\d{10,}_(\d+)/.exec(String(c && c.id)); return m ? Number(m[1]) : 0; };
export function asegurarNumerosContenidos(lista) {
  if (!Array.isArray(lista)) return 0;
  const items = lista.filter(c => c && typeof c === 'object');
  let ultimo = Math.max(0, ...items.map(c => (esNum(c.numero) ? c.numero : 0)));
  const sin = items.map((c, i) => [c, i]).filter(([c]) => !esNum(c.numero)).sort((a, b) => (creacionDe(a[0]) - creacionDe(b[0])) || (sufijoDe(a[0]) - sufijoDe(b[0])) || (a[1] - b[1]));
  for (const [c] of sin) c.numero = ++ultimo;
  return sin.length;
}
