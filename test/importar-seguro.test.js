// Regresión: CRM → Prospección «No se pudo cargar la Prospección.» intermitente (02/01/2027). Solo se prueba la carga del módulo: no hay escrituras.
import test from 'node:test';
import assert from 'node:assert/strict';
import { importarSeguro } from '../js/importar-seguro.js';

const sinEspera = { dormir: async () => {} };
test('un corte de red pasajero al bajar el módulo se recupera solo (2.º intento, con sufijo distinto para no reusar el fallo)', async () => {
  const pedidos = []; let falla = 1;
  const r = await importarSeguro(async q => { pedidos.push(q); if (falla-- > 0) throw new TypeError('Failed to fetch dynamically imported module'); return { montarBusquedas: () => 'ok' }; }, sinEspera);
  assert.equal(r.montarBusquedas(), 'ok'); assert.equal(pedidos.length, 2); assert.equal(pedidos[0], ''); assert.match(pedidos[1], /^&r=1/);
});
test('si falla siempre, se rinde después de 3 intentos (1 + 2 reintentos) y devuelve el ÚLTIMO error real, sin colgarse', async () => {
  let n = 0; await assert.rejects(() => importarSeguro(async () => { n++; throw new TypeError('sin red ' + n); }, sinEspera), /sin red 3/); assert.equal(n, 3);
});
test('si anda a la primera no repite nada, y la espera crece entre intentos', async () => {
  let n = 0; await importarSeguro(async () => { n++; return {}; }, sinEspera); assert.equal(n, 1);
  const esperas = []; await assert.rejects(() => importarSeguro(async () => { throw new Error('x'); }, { dormir: async ms => { esperas.push(ms); } }));
  assert.deepEqual(esperas, [700, 1400]);
});
test('no traga errores de la pantalla: cada intento ejecuta SOLO el import que se le pasó', async () => {
  const llamadas = []; await importarSeguro(async q => { llamadas.push('import' + q); return {}; }, sinEspera); assert.deepEqual(llamadas, ['import']);
});
