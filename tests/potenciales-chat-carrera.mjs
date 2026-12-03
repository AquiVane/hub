// Prueba de la carrera del modal «Escribir» (CRM → Potenciales redes sociales). Usa datos ficticios y simula las respuestas del worker con retrasos.
// Correr: levantar el Hub (python3 -m http.server 8080) y un worker local en :8799; luego `NODE_PATH=<ruta a playwright> node tests/potenciales-chat-carrera.mjs`.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
import assert from 'node:assert/strict';

const PERSONAS = { ana: 'ANA', bea: 'BEA', cami: 'CAMI', dani: 'DANI' };
const items = Object.keys(PERSONAS).map(u => ({ usuario: u, nombre: PERSONAS[u], canal: 'Mensaje privado', seguimiento: 'nuevo', etiqueta: 'Potencial cliente' }));
const conv = (u) => ({ usuario: u, uid: 'id-' + u, canal: 'instagram', mensajes: [{ t: '2026-12-03T10:00:00Z', yo: false, texto: 'Mensaje de ' + PERSONAS[u] }] });

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const p = await ctx.newPage();
const errores = []; p.on('pageerror', e => errores.push(e.message));
let plan = {};          // usuario -> { demora, estado, cuerpo }
const envios = [];      // POST /mensaje recibidos
await p.route('**/firebase.js*', async r => { const res = await r.fetch(); let t = await res.text(); t = t.replace(/WORKER_URL\s*=\s*['"][^'"]+['"]/, "WORKER_URL='http://localhost:8799'"); r.fulfill({ response: res, body: t, contentType: 'application/javascript' }); });
await p.route(/localhost:8799\/admin\/potenciales/, async r => {
  const u = new URL(r.request().url()), m = r.request().method();
  const j = (o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
  if (m === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
  if (u.pathname === '/admin/potenciales' && m === 'GET') return j({ total: items.length, items, semanas: [] });
  if (u.pathname.endsWith('/conversacion')) { const q = u.searchParams.get('usuario'), c = plan[q] || {}; await new Promise(x => setTimeout(x, c.demora || 0)); return j(c.cuerpo || conv(q), c.estado || 200); }
  if (u.pathname.endsWith('/mensaje')) { const body = JSON.parse(r.request().postData() || '{}'); envios.push(body); await new Promise(x => setTimeout(x, (plan.envio || {}).demora || 0)); return j({ ok: true, mensaje: { t: new Date().toISOString(), yo: true, texto: body.texto }, seguimiento: 'contactado' }); }
  return j({});
});
await p.addInitScript(() => { localStorage.setItem('mh_session_token', 'tokadmin'); localStorage.setItem('mh_user', JSON.stringify({ email: 'vaneh@test.com', role: 'admin', name: 'X' })); });
await p.goto('http://localhost:8080/admin/index.html'); await p.waitForTimeout(2500);
await p.addStyleTag({ content: '#tour-overlay{display:none!important}' });
await p.evaluate(() => window.irGrupo('crm')); await p.waitForTimeout(500);
await p.click('#crmTabRedes'); await p.waitForTimeout(1200);

const hilo = () => p.textContent('#potChatHilo'), titulo = () => p.textContent('#potChatTitulo');
const bloqueado = () => p.evaluate(() => document.getElementById('potChatTexto').disabled && document.getElementById('potChatBtn').disabled);
const cerrar = () => p.evaluate(() => window.potChatCerrar());
const listo = () => p.waitForFunction(() => { const t = document.getElementById('potChatHilo').textContent; return t && !/Cargando/.test(t); }, null, { timeout: 6000 });
const abrir = (u) => p.evaluate(x => { window.potChat(x); }, u);
let n = 0; const ok = (t) => console.log('✓', ++n, t);

// 1) Carrera: abrir A, cerrar, abrir B, cerrar, abrir C mientras A y B todavía cargan.
plan = { ana: { demora: 900 }, bea: { demora: 600 }, cami: { demora: 150 } };
await abrir('ana'); await cerrar(); await abrir('bea'); await cerrar(); await abrir('cami');
assert.ok(await bloqueado(), 'el compositor tiene que estar bloqueado mientras carga'); assert.match(await hilo(), /Cargando/); ok('mientras carga: historial vacío y compositor bloqueado');
await p.waitForTimeout(1400);      // llegan las respuestas tardías de A y B
assert.match(await titulo(), /@cami/); assert.match(await hilo(), /Mensaje de CAMI/);
assert.doesNotMatch(await hilo(), /ANA|BEA/); assert.ok(!(await bloqueado())); ok('las respuestas tardías de A y B no escriben en el chat de C; C se habilita al validar');

// 2) Orden inverso: la respuesta del último llega ANTES y la vieja después (la peor carrera).
plan = { ana: { demora: 800 }, bea: { demora: 100 } };
await cerrar(); await abrir('ana'); await abrir('bea');      // sin cerrar entre medio
await p.waitForTimeout(1100);
assert.match(await hilo(), /Mensaje de BEA/); assert.doesNotMatch(await hilo(), /ANA/); ok('abrir B sin cerrar A: gana B aunque A llegue después');

// 3) Si la carga falla: no hay historial previo ni envío.
plan = { dani: { estado: 400, cuerpo: { error: 'Instagram no responde' } } };
await cerrar(); await abrir('cami'); await listo(); await cerrar(); envios.length = 0;
await abrir('dani'); await listo();
assert.doesNotMatch(await hilo(), /CAMI|BEA|ANA/); assert.match(await hilo(), /No se puede escribir/); assert.ok(await bloqueado());
await p.evaluate(() => { document.getElementById('potChatTexto').disabled = false; document.getElementById('potChatTexto').value = 'hola'; window.potChatEnviar(); }); await p.waitForTimeout(300);
assert.equal(envios.length, 0); ok('si falla la carga: sin historial previo, compositor bloqueado y el envío forzado no sale');

// 4) La respuesta no corresponde al contacto pedido -> se descarta.
plan = { dani: { cuerpo: { ...conv('bea') } } };
await cerrar(); await abrir('dani'); await listo();
assert.doesNotMatch(await hilo(), /BEA/); assert.match(await hilo(), /No pude confirmar/); assert.ok(await bloqueado()); ok('historial de otro contacto: se rechaza y no se puede escribir');

// 5) Envío: lleva destino y canal validados; si cambio de chat mientras se envía, no toca el chat nuevo.
plan = { cami: { demora: 0 }, ana: { demora: 0 }, envio: { demora: 700 } };
await cerrar(); await abrir('cami'); await listo(); envios.length = 0;
await p.fill('#potChatTexto', 'Hola Cami'); await p.evaluate(() => window.potChatEnviar()); await p.waitForTimeout(100);
assert.equal(envios.length, 1); assert.equal(envios[0].usuario, 'cami'); assert.equal(envios[0].uid, 'id-cami'); assert.equal(envios[0].canal, 'instagram');
await cerrar(); await abrir('ana'); await p.waitForTimeout(1000);          // la respuesta del envío a Cami llega con Ana abierta
assert.match(await hilo(), /Mensaje de ANA/); assert.doesNotMatch(await hilo(), /Hola Cami/); assert.ok(!(await bloqueado())); ok('el envío trae uid/canal y su respuesta tardía no ensucia el chat actual');
// 6) Reenvío sin validar (modal cerrado)
await cerrar(); envios.length = 0;
await p.evaluate(() => { document.getElementById('potChatTexto').value = 'x'; window.potChatEnviar(); }); await p.waitForTimeout(200);
assert.equal(envios.length, 0); ok('con el chat cerrado/sin validar no se envía nada');
assert.deepEqual(errores, []); ok('sin errores de JS');
await p.screenshot({ path: '/tmp/chat-carrera.png' });
await b.close(); console.log('OK:', n, 'comprobaciones');
