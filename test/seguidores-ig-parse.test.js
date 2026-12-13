// Lector de la exportación de Meta: formatos con datos FICTICIOS.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsearArchivo, agrupar, enLotes, tipoPorNombre } from '../js/seguidores-ig-parse.js';

const fila = (u, ts, extra = {}) => ({ title: '', media_list_data: [], string_list_data: [{ href: `https://www.instagram.com/${u}`, value: u, timestamp: ts }], ...extra });

test('solo se leen followers_N.json y following.json; el resto de la exportación se ignora sin abrirse', () => {
  assert.equal(tipoPorNombre('followers_1.json'), 'followers'); assert.equal(tipoPorNombre('C:\\x\\followers_12.json'), 'followers');
  assert.equal(tipoPorNombre('conexiones/followers_and_following/following.json'), 'following');
  for (const n of ['messages.json', 'liked_posts.json', 'close_friends.json', 'followers_1.json.bak', 'recently_unfollowed_profiles.json', 'followers.csv']) assert.equal(tipoPorNombre(n), '');
  const r = parsearArchivo('liked_posts.json', 'NO SE DEBE PARSEAR'); assert.equal(r.ignorado, true); assert.equal(r.errores.length, 0);
});

test('followers_N.json: arreglo, usuario en value o en title, fecha en timestamp', () => {
  const j = JSON.stringify([fila('fx_uno', 1718460000), { title: 'fx_dos', string_list_data: [{ href: 'https://www.instagram.com/fx_dos', timestamp: 1718460001 }] }, { string_list_data: [{ href: 'https://www.instagram.com/_u/fx_tres' }] }, { string_list_data: [] }]);
  const r = parsearArchivo('followers_1.json', j);
  assert.deepEqual(r.items.map(i => i.u), ['fx_uno', 'fx_dos', 'fx_tres']); assert.equal(r.items[0].ts, 1718460000); assert.equal(r.filas, 4);
  assert.match(r.errores[0].detalle, /1 fila/); assert.ok(!JSON.stringify(r.errores).includes('fx_'));   // los errores no copian datos
});

test('following.json: objeto relationships_following; ID oficial si existe', () => {
  const j = JSON.stringify({ relationships_following: [{ title: 'fx_a', string_list_data: [{ href: 'https://www.instagram.com/_u/fx_a', timestamp: 1700000000 }], id: '123456789' }] });
  const r = parsearArchivo('following.json', j); assert.equal(r.tipo, 'following'); assert.equal(r.items[0].id, '123456789'); assert.equal(r.items[0].u, 'fx_a');
  const raro = parsearArchivo('followers_1.json', j); assert.match(raro.errores[0].detalle, /no coincide/);
});

test('archivos rotos o de otro formato dan un error claro, sin tirar la importación', () => {
  assert.match(parsearArchivo('followers_1.json', '{cortado').errores[0].detalle, /JSON válido/);
  assert.match(parsearArchivo('followers_1.json', '{"otra":1}').errores[0].detalle, /No se encontró/);
  assert.equal(parsearArchivo('followers_1.json', '[]').items.length, 0);
});

test('agrupar junta todos los followers_N y separa seguidos e ignorados; lotes', () => {
  const mk = (n, a, b) => parsearArchivo(n, JSON.stringify(Array.from({ length: b - a + 1 }, (_, i) => fila('fx_' + (a + i), 1700000000))));
  const g = agrupar([mk('followers_1.json', 1, 10), mk('followers_2.json', 11, 15), parsearArchivo('following.json', JSON.stringify({ relationships_following: [] })), parsearArchivo('messages.json', 'x')]);
  assert.equal(g.followers.items.length, 15); assert.deepEqual(g.followers.archivos, ['followers_1.json', 'followers_2.json']); assert.deepEqual(g.ignorados, ['messages.json']); assert.equal(g.following.archivos.length, 1);
  assert.deepEqual(enLotes([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
});

test('volumen: 31.000 filas se leen rápido', () => {
  const j = JSON.stringify(Array.from({ length: 31000 }, (_, i) => fila('fx_' + i, 1700000000 + i))); const t = Date.now();
  assert.equal(parsearArchivo('followers_1.json', j).items.length, 31000); assert.ok(Date.now() - t < 5000);
});
