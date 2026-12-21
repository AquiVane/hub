// Regresión (21/12/2026): el tablero de CRM Leads no se dibujaba porque ordenar por «actualizadoEn» asumía siempre texto. Datos ficticios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tsLead, masRecientePrimero } from '../js/leads-orden.js';

const L = (id, actualizadoEn) => ({ id, actualizadoEn });

test('ordena sin romperse con fechas en texto ISO, en milisegundos (número), vacías, nulas y rotas', () => {
  const leads = [L('sin', undefined), L('iso-viejo', '2026-12-01T10:00:00.000Z'), L('ms-nuevo', Date.parse('2026-12-20T10:00:00Z')), L('nulo', null), L('rota', 'no es fecha'), L('iso-medio', '2026-12-10T10:00:00.000Z'), L('ms-texto', String(Date.parse('2026-12-15T10:00:00Z'))), L('obj', { x: 1 })];
  assert.doesNotThrow(() => leads.slice().sort(masRecientePrimero));
  const orden = leads.slice().sort(masRecientePrimero).map(l => l.id);
  assert.deepEqual(orden.slice(0, 4), ['ms-nuevo', 'ms-texto', 'iso-medio', 'iso-viejo']);   // con fecha, de más nueva a más vieja
  assert.deepEqual(new Set(orden.slice(4)), new Set(['sin', 'nulo', 'rota', 'obj']));          // sin fecha válida, al final
});

test('tsLead entiende cada formato y devuelve 0 si no puede', () => {
  assert.equal(tsLead('2026-12-20T10:00:00.000Z'), Date.parse('2026-12-20T10:00:00Z'));
  assert.equal(tsLead(1797760800000), 1797760800000); assert.equal(tsLead('1797760800000'), 1797760800000);
  assert.equal(tsLead(new Date('2026-12-20T10:00:00Z')), Date.parse('2026-12-20T10:00:00Z'));
  for (const v of [null, undefined, '', '   ', 'xx', NaN, Infinity, {}, [], true, new Date('x')]) assert.equal(tsLead(v), 0);
});

test('un lead nulo dentro de la lista tampoco rompe el orden', () => {
  assert.doesNotThrow(() => [L('a', 1), null, L('b', 2)].sort(masRecientePrimero));
});
