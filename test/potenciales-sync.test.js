// Reparación de cambios de seguimiento confirmados que la lista no muestra (19/12/2026). Datos ficticios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reconciliar, anotarConfirmado, leerConfirmados, VIGENCIA_MS } from '../js/potenciales-sync.js';

const memoria = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const T0 = Date.parse('2026-12-19T15:00:00.000Z');
const fila = (usuario, seguimiento, confirmadoEn = '') => ({ usuario, seguimiento, confirmadoEn });

test('cinco cambios confirmados que la lista muestra como Nuevo se piden de nuevo, con la hora que dio el servidor', () => {
  const ls = memoria();
  const us = ['ana_demo', 'beto_demo', 'cami_demo', 'dani_demo', 'eli_demo'];
  us.forEach((u, i) => anotarConfirmado(u, 'contactado', `2026-12-19T14:5${i}:00.000Z`, T0, ls));
  const { reparar } = reconciliar(us.map(u => fila(u, 'nuevo')), leerConfirmados(ls), T0 + 5000);
  assert.deepEqual(reparar.map(r => r.usuario), us);
  assert.ok(reparar.every(r => r.valor === 'contactado' && r.desde.startsWith('2026-12-19T14:5')));
});

test('si la lista ya lo muestra, se descarta la anotación y no se repara nada', () => {
  const ls = memoria(); anotarConfirmado('ana_demo', 'contactado', '2026-12-19T14:50:00.000Z', T0, ls);
  const r = reconciliar([fila('ana_demo', 'contactado', '2026-12-19T14:50:00.000Z')], leerConfirmados(ls), T0 + 1000);
  assert.deepEqual(r.reparar, []); assert.deepEqual(r.vigentes, {});
});

test('si otra persona lo cambió DESPUÉS, gana lo más nuevo y no se pisa', () => {
  const ls = memoria(); anotarConfirmado('ana_demo', 'contactado', '2026-12-19T14:50:00.000Z', T0, ls);
  const r = reconciliar([fila('ana_demo', 'descartado', '2026-12-19T14:58:00.000Z')], leerConfirmados(ls), T0 + 1000);
  assert.deepEqual(r.reparar, []);
});

test('si el servidor muestra un cambio MÁS VIEJO (o ninguno), se repara', () => {
  const ls = memoria(); anotarConfirmado('ana_demo', 'interesado', '2026-12-19T14:50:00.000Z', T0, ls);
  const r = reconciliar([fila('ana_demo', 'contactado', '2026-12-19T14:10:00.000Z')], leerConfirmados(ls), T0 + 1000);
  assert.deepEqual(r.reparar, [{ usuario: 'ana_demo', valor: 'interesado', desde: '2026-12-19T14:50:00.000Z' }]);
});

test('las anotaciones vencen a las 24 h y una fila que no vino en la carga se conserva', () => {
  const ls = memoria(); anotarConfirmado('vieja_demo', 'contactado', '2026-12-18T10:00:00.000Z', T0 - VIGENCIA_MS - 1, ls); anotarConfirmado('ausente_demo', 'contactado', '2026-12-19T14:00:00.000Z', T0, ls);
  const r = reconciliar([fila('vieja_demo', 'nuevo')], leerConfirmados(ls), T0 + 1000);
  assert.deepEqual(r.reparar, []); assert.deepEqual(Object.keys(r.vigentes), ['ausente_demo']);
});

test('sin almacenamiento disponible no se rompe nada', () => {
  const roto = { getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('bloqueado'); } };
  anotarConfirmado('ana_demo', 'contactado', '', T0, roto);
  assert.deepEqual(leerConfirmados(roto), {});
});

import { anotarPendiente, quitarPendiente, leerPendientes, pendientesParaReenviar, ESPERA_REENVIO_MS } from '../js/potenciales-sync.js';

test('cola de salida: una nota anotada y no confirmada (página recargada a mitad de camino) se vuelve a mandar', () => {
  const ls = memoria(); anotarPendiente('ana_demo', 'nt', 'nota breve demo', T0, ls);
  assert.deepEqual(pendientesParaReenviar(leerPendientes(ls), T0 + 1000), []);   // recién anotada: todavía puede estar enviándose
  const r = pendientesParaReenviar(leerPendientes(ls), T0 + ESPERA_REENVIO_MS + 1);
  assert.deepEqual(r.map(p => [p.usuario, p.campo, p.valor]), [['ana_demo', 'nt', 'nota breve demo']]);
});
test('cola de salida: lo confirmado se borra y no se reenvía; lo que ya está en vuelo en esta página tampoco', () => {
  const ls = memoria(); anotarPendiente('ana_demo', 'nt', 'x', T0, ls); anotarPendiente('beto_demo', 'es', 'contactado', T0, ls); anotarPendiente('cami_demo', 'nt', 'y', T0, ls);
  quitarPendiente('ana_demo', 'nt', ls);
  const r = pendientesParaReenviar(leerPendientes(ls), T0 + 10000, (u, c) => u === 'beto_demo' && c === 'es');
  assert.deepEqual(r.map(p => p.usuario), ['cami_demo']);
});
test('cola de salida: lo anotado hace más de 24 h se descarta', () => {
  const ls = memoria(); anotarPendiente('vieja_demo', 'nt', 'z', T0 - VIGENCIA_MS - 1, ls);
  assert.deepEqual(pendientesParaReenviar(leerPendientes(ls), T0), []);
});

// ── Notas confirmadas (29/12/2026) ──
import { anotarNotaConfirmada, leerNotasConfirmadas, notaVisible, limpiarNotasConfirmadas } from '../js/potenciales-sync.js';
const memLS = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
test('notaVisible: la lista atrasada (vacía o con la versión anterior) no tapa una nota ya confirmada; una edición más nueva sí gana; sin anotación, lo de la lista', () => {
  const ls = memLS(), T = 1_000_000;
  anotarNotaConfirmada('ana', 'segunda', 5000, T, ls); const c = leerNotasConfirmadas(ls).ana;
  assert.equal(notaVisible({ nota: '', notaEn: 0 }, c, T), 'segunda', 'lista vacía por demora');
  assert.equal(notaVisible({ nota: 'primera', notaEn: 3000 }, c, T), 'segunda', 'lista con la versión anterior');
  assert.equal(notaVisible({ nota: 'segunda', notaEn: 5000 }, c, T), 'segunda');
  assert.equal(notaVisible({ nota: 'otra persona la editó', notaEn: 9000 }, c, T), 'otra persona la editó', 'lo más nuevo gana');
  assert.equal(notaVisible({ nota: 'x', notaEn: 0 }, undefined, T), 'x'); assert.equal(notaVisible({ nota: 'viejo', notaEn: 0 }, c, T + VIGENCIA_MS + 1), 'viejo', 'vencida: ya no se insiste');
  anotarNotaConfirmada('beto', '', 6000, T, ls); assert.equal(notaVisible({ nota: 'borrada hace un rato', notaEn: 2000 }, leerNotasConfirmadas(ls).beto, T), '', 'una nota borrada también se respeta');
  const quedan = limpiarNotasConfirmadas([{ usuario: 'ana', nota: 'segunda', notaEn: 5000 }, { usuario: 'beto', nota: 'borrada hace un rato', notaEn: 2000 }], T, ls); assert.deepEqual(Object.keys(quedan), ['beto'], 'ya reflejada → se descarta; atrasada → se conserva');
});
