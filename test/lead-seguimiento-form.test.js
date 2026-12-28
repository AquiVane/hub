// Regresión (22/12/2026): al abrir otra ficha, los controles de «Seguimiento comercial» mostraban el presupuesto de la ficha anterior. Datos ficticios.
import test from 'node:test';
import assert from 'node:assert/strict';
import { valoresControles, VALORES_VACIOS } from '../js/lead-seguimiento-form.js';

const A = { id: 'a', presupuesto: { enviadoEn: '2026-12-22T15:00:00.000Z', canal: 'mail', monto: 1500, moneda: 'USD' } };
const B = { id: 'b', nombre: 'Sin presupuesto' };

test('ficha A con presupuesto: carga SOLO sus datos (canal, monto, moneda y fecha de Argentina)', () => {
  assert.deepEqual(valoresControles(A), { canal: 'Mail', monto: '1500', moneda: 'USD', fecha: '2026-12-22', meetInicio: '', meetConfirmada: false });
});

test('ficha B sin presupuesto: todo vacío y moneda predeterminada, sin importar lo que se abrió antes (ida y vuelta A → B → A → B)', () => {
  const secuencia = [A, B, A, B, B, A].map(l => valoresControles(l));
  assert.deepEqual(secuencia.map(v => v.monto), ['1500', '', '1500', '', '', '1500']);
  assert.deepEqual(secuencia.map(v => v.moneda), ['USD', 'ARS', 'USD', 'ARS', 'ARS', 'USD']);
  for (const i of [1, 3, 4]) assert.deepEqual(secuencia[i], { ...VALORES_VACIOS });
});

test('casos límite: presupuesto sin monto (ni moneda), fechas rotas, datos raros y fichas nulas no arrastran nada', () => {
  assert.deepEqual(valoresControles({ presupuesto: { enviadoEn: '2026-12-22T01:00:00.000Z', canal: 'WhatsApp', monto: null, moneda: '' } }), { canal: 'WhatsApp', monto: '', moneda: 'ARS', fecha: '2026-12-21', meetInicio: '', meetConfirmada: false });   // 01:00 UTC = 22:00 del día anterior en Argentina
  assert.deepEqual(valoresControles({ presupuesto: { enviadoEn: 'no es fecha', canal: 'x', monto: 'abc', moneda: 'EUR' } }), { ...VALORES_VACIOS, fecha: '' });
  for (const l of [null, undefined, {}, { presupuesto: null }, { presupuesto: {} }, { presupuesto: 'texto' }]) assert.deepEqual(valoresControles(l), { ...VALORES_VACIOS });
  assert.notEqual(valoresControles(B), VALORES_VACIOS, 'devuelve una copia: nadie puede modificar los valores vacíos compartidos');
});
