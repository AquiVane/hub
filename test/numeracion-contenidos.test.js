import test from 'node:test';
import assert from 'node:assert/strict';
import { asegurarNumerosContenidos, creacionDe } from '../js/numeracion-contenidos.js';

test('los contenidos sin número lo reciben en orden de creación, desde el más alto; los que ya tienen no se tocan', () => {
  const l = [{ id: 'c1767000000300', titulo: 'C' }, { id: 'c1767000000100', titulo: 'A' }, { id: 'c1767000000200', titulo: 'B', numero: 7 }, { id: 'c1767000000400_2' }, { id: 'c1767000000400_1' }];
  assert.equal(asegurarNumerosContenidos(l), 4);
  assert.deepEqual(l.map(c => c.numero), [9, 8, 7, 11, 10], 'el más viejo (A) = 8, después C = 9, después los dos del mismo lote en orden _1, _2; B conserva el 7');
});
test('es idempotente, no reutiliza ni cambia números y soporta datos raros', () => {
  const l = [{ id: 'c1767000000100' }, { id: 'c1767000000200' }]; asegurarNumerosContenidos(l); const antes = JSON.stringify(l); assert.equal(asegurarNumerosContenidos(l), 0); assert.equal(JSON.stringify(l), antes);
  l.push({ id: 'c1767000000300' }); asegurarNumerosContenidos(l); assert.deepEqual(l.map(c => c.numero), [1, 2, 3]);
  l.splice(1, 1); l.push({ id: 'c1767000000400' }); asegurarNumerosContenidos(l); assert.deepEqual(l.map(c => c.numero), [1, 3, 4], 'borrar uno del medio no corre los números');
  assert.equal(asegurarNumerosContenidos(null), 0); assert.doesNotThrow(() => asegurarNumerosContenidos([null, undefined, 5, 'x', {}]));
  const raros = [{ id: 'sin-fecha-b' }, { id: 'sin-fecha-a', creadoEn: '2026-01-01T00:00:00Z' }, { id: 'c1767000000100', numero: 3 }]; asegurarNumerosContenidos(raros); assert.deepEqual(raros.map(c => c.numero), [4, 5, 3], 'sin fecha conocida = más viejo (va primero); después los que tienen fecha');
  assert.equal(creacionDe({ id: 'c1767000000100_4' }), 1767000000100); assert.equal(creacionDe({ id: 'x' }), 0);
});
