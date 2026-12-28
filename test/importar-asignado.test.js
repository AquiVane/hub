// Importar Contenidos: encabezados y resolución del responsable (22/12/2026). Datos ficticios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENCABEZADOS_ASIGNADO, resolverAsignado } from '../js/importar-asignado.js';

const cliente = { nombre: 'Cliente Demo', email: 'cli@demo.test' };
const lista = [cliente, { nombre: 'Lucía Pérez', email: 'lucia@demo.test' }, { nombre: 'Marcos Ruiz', email: 'MARCOS@demo.test' }];

test('se aceptan «Asignar a» (exportador) y «Asignado a» (plantilla) y variantes', () => {
  for (const h of ['asignar a', 'asignado a', 'asignada a', 'asignado', 'responsable', 'responsable sugerido']) assert.ok(ENCABEZADOS_ASIGNADO.includes(h), h);
});
test('resuelve por nombre o por email, sin importar tildes, mayúsculas ni espacios', () => {
  for (const v of ['Lucía Pérez', 'lucia perez', '  LUCÍA   PÉREZ ', 'lucia@demo.test', 'LUCIA@Demo.test', 'Lucía Pérez <lucia@demo.test>']) assert.deepEqual(resolverAsignado(v, lista, cliente), { email: 'lucia@demo.test', nombre: 'Lucía Pérez' }, v);
  assert.equal(resolverAsignado('marcos@demo.test', lista, cliente).nombre, 'Marcos Ruiz');
});
test('celda vacía → el cliente (comportamiento de siempre); persona desconocida → null (la pantalla avisa); sin cliente → null', () => {
  assert.deepEqual(resolverAsignado('', lista, cliente), cliente); assert.deepEqual(resolverAsignado(null, lista, cliente), cliente);
  assert.equal(resolverAsignado('Nadie Existe', lista, cliente), null); assert.equal(resolverAsignado('', lista, null), null);
});
test('dos personas distintas con el mismo nombre: no adivina; la misma persona repetida sí se resuelve', () => {
  const dup = [{ nombre: 'Ana', email: 'a1@demo.test' }, { nombre: 'Ana', email: 'a2@demo.test' }];
  assert.equal(resolverAsignado('Ana', dup, cliente), null); assert.equal(resolverAsignado('a2@demo.test', dup, cliente).email, 'a2@demo.test');
  assert.equal(resolverAsignado('Ana', [dup[0], { ...dup[0] }], cliente).email, 'a1@demo.test');
});
