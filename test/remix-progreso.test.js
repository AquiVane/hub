import test from 'node:test';
import assert from 'node:assert/strict';
import { remixProgreso, pasaFiltroEstado, bancoOculta } from '../js/remix-progreso.js';

test('progreso de una tarjeta con varios remix: 5 de 10 = 50 %; 10 de 10 = completo; sin remix = nada', () => {
  const rx = (pub, tot) => Array.from({ length: tot }, (_, i) => ({ estado: i < pub ? 'Publicado' : i % 2 ? 'En proceso' : 'Idea' }));
  assert.deepEqual(remixProgreso({ remixes: rx(5, 10) }), { total: 10, publicados: 5, pendientes: 5, pct: 50, completo: false, terminado: false });
  const c = remixProgreso({ remixes: rx(10, 10), estado: 'En proceso' }); assert.equal(c.pct, 100); assert.equal(c.completo, true); assert.equal(c.terminado, false);
  assert.equal(remixProgreso({ remixes: rx(10, 10), estado: 'Publicado' }).terminado, true);
  assert.equal(remixProgreso({ remixes: [] }), null); assert.equal(remixProgreso({}), null); assert.equal(remixProgreso(null), null);
  assert.equal(remixProgreso({ remixes: rx(1, 3) }).pct, 33);
});
test('filtro del banco: «pendientes» oculta solo lo publicado (en el banco); «publicados» solo lo publicado; «en curso» no incluye ni sin empezar ni publicado', () => {
  const pub = { estado: 'Publicado' }, nuevo = { estado: 'Sin empezar' }, grabado = { estado: 'Grabado' }, prog = { estado: 'Programado' };
  assert.deepEqual([pub, nuevo, grabado, prog].map(c => bancoOculta(c, 'pendientes')), [true, false, false, false]);
  assert.deepEqual([pub, nuevo, grabado, prog].map(c => bancoOculta(c, 'todos')), [false, false, false, false]);
  assert.deepEqual([pub, nuevo, grabado, prog].map(c => pasaFiltroEstado(c, 'publicados')), [true, false, false, false]);
  assert.deepEqual([pub, nuevo, grabado, prog].map(c => pasaFiltroEstado(c, 'curso')), [false, false, true, false]);
  assert.deepEqual([pub, nuevo, grabado, prog].map(c => pasaFiltroEstado(c, 'Grabado')), [false, false, true, false]);
  assert.deepEqual([pub, nuevo].map(c => pasaFiltroEstado(c, 'pendientes')), [true, true], 'en calendario y kanban «pendientes» no filtra');
});
