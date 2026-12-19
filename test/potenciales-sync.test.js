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
