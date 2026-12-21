// «WhatsApp» dentro del CRM del admin: los mensajes que entran al WhatsApp Business de COSMART llegan acá y se contestan desde acá.
// REGLA: nada se envía solo. Un mensaje sale únicamente cuando una persona lo escribe y aprieta «Enviar». WhatsApp solo permite texto libre dentro de
// las 24 h siguientes al último mensaje de la persona; fuera de esa ventana el cuadro de escritura se bloquea y se explica por qué.
import { waEstado, waGuardarConfig, waBorrarConfig, waConversaciones, waConversacion, waLeido, waEnviar, waArchivo } from './data.js?v=62';

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = id => document.getElementById(id);
let cfg = null, convs = [], abierta = '', msgs = [], conv = null, timerLista = null, timerChat = null, cargado = false, enviando = false, busq = '';

function toast(t, err) { const d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:' + (err ? '#dc2626' : '#16a34a') + ';color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600;z-index:100000;box-shadow:0 4px 16px rgba(0,0,0,.3);max-width:90vw;text-align:center;'; document.body.appendChild(d); setTimeout(() => d.remove(), 3500); }
const hora = iso => { const t = Date.parse(iso); return isNaN(t) ? '' : new Date(t).toLocaleTimeString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', minute: '2-digit' }); };
const fechaCorta = iso => { const t = Date.parse(iso); if (isNaN(t)) return ''; const hoy = new Date().toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' }), d = new Date(t).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' }); return d === hoy ? hora(iso) : d.slice(0, 5); };
const fechaLarga = iso => { const t = Date.parse(iso); if (isNaN(t)) return ''; const x = new Date(t).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'long', day: '2-digit', month: 'long' }); return x.charAt(0).toUpperCase() + x.slice(1); };
const tel = id => '+' + String(id || '');
const TICKS = { enviado: '✓', entregado: '✓✓', leido: '✓✓', fallo: '⚠' };

window.cargarWhatsapp = async function (forzar) {
  if (cargado && !forzar) { pintarTodo(); return; }
  $('waRoot').innerHTML = '<p class="text-muted text-sm" style="padding:14px;">Cargando…</p>';
  try { cfg = await waEstado(); cargado = true; } catch (e) { $('waRoot').innerHTML = `<p style="color:#ef4444;padding:14px;">${esc(e.message || 'No se pudo cargar.')} <button class="btn btn-secondary btn-sm" onclick="cargarWhatsapp(true)">Reintentar</button></p>`; return; }
  pintarTodo(); if (cfg.conectada) { await traerLista(); arrancarTimers(); }
};
function arrancarTimers() {
  clearInterval(timerLista); clearInterval(timerChat);
  timerLista = setInterval(() => { const v = $('crmWhatsapp'); if (!v || v.classList.contains('hidden') || document.hidden) return; traerLista(); }, 15000);
  timerChat = setInterval(() => { const v = $('crmWhatsapp'); if (!v || v.classList.contains('hidden') || document.hidden || !abierta) return; traerChat(true); }, 8000);
}
window.waDetener = () => { clearInterval(timerLista); clearInterval(timerChat); };

function pintarTodo() {
  const raiz = $('waRoot'); if (!raiz) return;
  if (!cfg || !cfg.conectada) { raiz.innerHTML = vistaConfig(); return; }
  raiz.innerHTML = `<div class="wa-wrap${abierta ? ' wa-chat-abierto' : ''}">
    <div class="wa-lista"><div class="wa-lista-top"><input id="waBusq" class="form-control" placeholder="🔎 Buscar nombre o número…" value="${esc(busq)}" oninput="waBuscar(this.value)" style="font-size:13px;"><button class="btn btn-secondary btn-sm" onclick="waRefrescar()" title="Actualizar">⟳</button></div><div id="waItems" class="wa-items"></div>
      <div class="wa-pie"><span class="text-muted" style="font-size:11px;">Número conectado: <b>${esc(cfg.numero || cfg.phoneNumberId)}</b></span> <a href="#" onclick="waAjustes();return false;" style="font-size:11px;">Ajustes</a></div></div>
    <div class="wa-chat" id="waChat"></div></div>`;
  pintarLista(); pintarChat();
}
function vistaConfig() {
  const url = (cfg && cfg.webhookUrl) || '';
  return `<div class="card" style="max-width:760px;"><div class="card-body" style="padding:18px;">
    <h3 style="margin:0 0 6px;">Conectar el WhatsApp Business de COSMART</h3>
    <p class="text-muted" style="font-size:13px;margin:0 0 12px;">Los mensajes que entren a ese número van a llegar acá y los vas a poder contestar desde el Hub. Nada se envía solo. El token se guarda en el Hub y <b>no vuelve a mostrarse</b>.</p>
    <ol style="font-size:13px;line-height:1.7;padding-left:18px;margin:0 0 12px;">
      <li>En <b>developers.facebook.com</b> → tu app → <b>WhatsApp → Configuración de la API</b>: copiá el <b>ID del número de teléfono</b>.</li>
      <li>Creá un <b>token permanente</b> (usuario del sistema con permiso <i>whatsapp_business_messaging</i>) y pegalo abajo. <i>El token de prueba de 24 h no sirve.</i></li>
      <li>En <b>Configuración → Básica</b> de la app copiá la <b>clave secreta de la app</b> (sirve para validar que los avisos vienen de Meta).</li>
      <li>Apretá <b>Conectar</b>. Después te muestro la URL y el token de verificación para pegar en <b>WhatsApp → Configuración → Webhook</b> (y suscribirte a <i>messages</i>).</li></ol>
    <div class="pro-grid"><label class="pro-f"><span>ID del número de teléfono</span><input id="waPnid" class="form-control" value="${esc(cfg && cfg.phoneNumberId || '')}" inputmode="numeric" autocomplete="off"></label>
      <label class="pro-f"><span>Token permanente</span><input id="waToken" type="password" class="form-control" autocomplete="off" placeholder="${cfg && cfg.tokenFecha ? '(ya cargado: dejalo vacío para no cambiarlo)' : 'EAAG…'}"></label>
      <label class="pro-f pro-full"><span>Clave secreta de la app</span><input id="waSecret" type="password" class="form-control" autocomplete="off" placeholder="${cfg && cfg.appSecretCargado ? '(ya cargada: dejala vacía para no cambiarla)' : ''}"></label></div>
    <p id="waErr" role="alert" style="color:#ef4444;font-size:12px;min-height:16px;margin:8px 0;"></p>
    <button class="btn btn-primary btn-sm" id="waConectarBtn" onclick="waConectar()">Conectar</button>
    ${cfg && cfg.verifyToken ? vistaWebhook(url) : ''}</div></div>`;
}
function vistaWebhook(url) {
  return `<div style="border-top:1px solid var(--border);margin-top:14px;padding-top:12px;"><div style="font-size:12px;font-weight:700;margin-bottom:6px;">Para pegar en Meta (WhatsApp → Configuración → Webhook)</div>
    <div class="pro-grid"><label class="pro-f"><span>URL de devolución de llamada</span><div style="display:flex;gap:6px;"><input class="form-control" readonly value="${esc(url)}" id="waUrl" style="flex:1;min-width:0;"><button class="btn btn-secondary btn-sm" onclick="waCopiar('waUrl')">Copiar</button></div></label>
    <label class="pro-f"><span>Token de verificación</span><div style="display:flex;gap:6px;"><input class="form-control" readonly value="${esc(cfg.verifyToken)}" id="waVt" style="flex:1;min-width:0;"><button class="btn btn-secondary btn-sm" onclick="waCopiar('waVt')">Copiar</button></div></label></div>
    <p class="text-muted" style="font-size:12px;margin:8px 0 0;">Después de verificar, suscribite al campo <b>messages</b>. Si el número también se usa en la app WhatsApp Business del celular, activá la <b>coexistencia</b> en Meta: los mensajes que escribas desde el celular también van a aparecer acá.</p></div>`;
}
window.waCopiar = id => { const el = $(id); el.select(); try { navigator.clipboard.writeText(el.value); toast('✓ Copiado'); } catch { document.execCommand('copy'); toast('✓ Copiado'); } };
window.waConectar = async function () {
  const err = $('waErr'), btn = $('waConectarBtn'); err.textContent = '';
  const body = { phoneNumberId: $('waPnid').value.trim() }; const t = $('waToken').value.trim(), s = $('waSecret').value.trim(); if (t) body.token = t; if (s) body.appSecret = s;
  if (!body.phoneNumberId) { err.textContent = 'Falta el ID del número de teléfono.'; return; }
  btn.disabled = true;
  try { await waGuardarConfig(body); cfg = await waEstado(); toast('✓ Conectado: ' + (cfg.numero || cfg.phoneNumberId)); pintarTodo(); if (cfg.conectada) { await traerLista(); arrancarTimers(); } }
  catch (e) { err.textContent = e.message || 'No se pudo conectar.'; }
  btn.disabled = false;
};
window.waAjustes = function () { cfg = { ...cfg, conectada: false }; $('waRoot').innerHTML = vistaConfig() + `<div style="margin-top:10px;display:flex;gap:8px;"><button class="btn btn-secondary btn-sm" onclick="cargarWhatsapp(true)">Volver a los chats</button><button class="btn btn-secondary btn-sm" style="color:#ef4444;" onclick="waDesconectar()">Desconectar WhatsApp</button></div>`; };
window.waDesconectar = async function () { if (!confirm('¿Desconectar WhatsApp? Se deja de recibir y de poder contestar desde el Hub (los chats guardados no se borran).')) return; try { await waBorrarConfig(); cfg = await waEstado(); abierta = ''; convs = []; pintarTodo(); } catch (e) { toast('✗ ' + (e.message || 'No se pudo desconectar'), true); } };

async function traerLista() {
  try { const d = await waConversaciones(); convs = d.conversaciones || []; actualizarConteo(d.noLeidas || 0); pintarLista(); }
  catch (e) { const el = $('waItems'); if (el && !convs.length) el.innerHTML = `<p style="color:#ef4444;padding:12px;font-size:13px;">${esc(e.message || 'No se pudo cargar')} <a href="#" onclick="waRefrescar();return false;">Reintentar</a></p>`; }
}
function actualizarConteo(n) { const el = $('crmWaConteo'); if (el) el.textContent = n ? ` (${n})` : ''; }
window.waRefrescar = () => { traerLista(); if (abierta) traerChat(true); };
window.waBuscar = v => { busq = v; pintarLista(); };
function pintarLista() {
  const el = $('waItems'); if (!el) return;
  const q = busq.trim().toLowerCase(), l = convs.filter(c => !q || (c.nombre || '').toLowerCase().includes(q) || String(c.id).includes(q.replace(/\D/g, '') || '§'));
  el.innerHTML = l.length ? l.map(c => `<button type="button" class="wa-item${c.id === abierta ? ' on' : ''}" onclick="waAbrir('${esc(c.id)}')">
    <span class="wa-av">${esc((c.nombre || '#').trim().charAt(0).toUpperCase())}</span><span class="wa-it-t"><b>${esc(c.nombre || tel(c.id))}</b><span class="wa-prev">${c.dir === 'out' ? '✓ ' : ''}${esc(c.preview || '')}</span></span>
    <span class="wa-it-d">${esc(fechaCorta(c.ultimo))}${c.nolei ? `<i class="wa-nl">${c.nolei}</i>` : ''}</span></button>`).join('')
    : `<p class="text-muted" style="padding:14px;font-size:13px;">${convs.length ? 'Nada con esa búsqueda.' : 'Todavía no entró ningún mensaje. Cuando alguien le escriba al número, aparece acá.'}</p>`;
}

window.waAbrir = async function (id) { abierta = id; msgs = []; conv = null; document.querySelector('.wa-wrap')?.classList.add('wa-chat-abierto'); pintarLista(); pintarChat(); await traerChat(false); try { await waLeido(id); const c = convs.find(x => x.id === id); if (c) { c.nolei = 0; actualizarConteo(convs.reduce((a, x) => a + (x.nolei || 0), 0)); pintarLista(); } } catch { /* no es grave */ } };
window.waVolver = () => { abierta = ''; document.querySelector('.wa-wrap')?.classList.remove('wa-chat-abierto'); pintarLista(); pintarChat(); };
async function traerChat(silencioso) {
  const id = abierta; if (!id) return;
  try { const d = await waConversacion(id); if (id !== abierta) return; const cambio = d.mensajes.length !== msgs.length || JSON.stringify(d.mensajes.slice(-3)) !== JSON.stringify(msgs.slice(-3)); msgs = d.mensajes; conv = d.conversacion; if (cambio || !silencioso) { const hilo = $('waHilo'), abajo = !hilo || hilo.scrollHeight - hilo.scrollTop - hilo.clientHeight < 80; pintarMensajes(!silencioso || abajo); } pintarComposer(); if (silencioso && d.conversacion.nolei) waLeido(id).catch(() => {}); }
  catch (e) { if (!silencioso) { const h = $('waHilo'); if (h) h.innerHTML = `<p style="color:#ef4444;padding:14px;">${esc(e.message || 'No se pudo cargar el chat.')}</p>`; } }
}
function pintarChat() {
  const el = $('waChat'); if (!el) return;
  if (!abierta) { el.innerHTML = '<div class="wa-vacio"><div style="font-size:42px;">💬</div><p>Elegí un chat de la izquierda para leerlo y contestar.</p></div>'; return; }
  const c = convs.find(x => x.id === abierta) || { id: abierta };
  el.innerHTML = `<div class="wa-head"><button class="btn btn-secondary btn-sm wa-volver" onclick="waVolver()">←</button><span class="wa-av">${esc((c.nombre || '#').trim().charAt(0).toUpperCase())}</span><span><b>${esc(c.nombre || tel(c.id))}</b><br><span class="text-muted" style="font-size:12px;">${esc(tel(c.id))}</span></span></div>
    <div id="waHilo" class="wa-hilo"></div><div id="waComp" class="wa-comp"></div>`;
  pintarMensajes(true); pintarComposer();
}
function cuerpoMsg(m) {
  let h = '';
  if (m.mediaId) h += `<div><button type="button" class="btn btn-secondary btn-sm" onclick="waVerArchivo('${esc(m.mediaId)}','${esc(m.tipo)}','${esc(m.mime || '')}','${esc(m.archivo || '')}',this)">${esc(m.rotulo || 'Archivo')} · ver</button></div><div class="wa-media"></div>`;
  else if (m.rotulo) h += `<div>${esc(m.rotulo)}${m.lat != null ? ` <a href="https://www.google.com/maps?q=${esc(m.lat)},${esc(m.lng)}" target="_blank" rel="noopener">abrir en el mapa</a>` : ''}</div>`;
  if (m.texto) h += `<div style="white-space:pre-wrap;word-break:break-word;">${esc(m.texto)}</div>`;
  return h;
}
function pintarMensajes(irAbajo) {
  const hilo = $('waHilo'); if (!hilo) return; let dia = '', h = '';
  for (const m of msgs) {
    const d = fechaLarga(m.t); if (d !== dia) { dia = d; h += `<div class="wa-dia">${esc(d)}</div>`; }
    h += `<div class="wa-msg wa-${m.dir === 'out' ? 'out' : 'in'}">${cuerpoMsg(m)}<div class="wa-meta">${esc(hora(m.t))}${m.dir === 'out' ? ` <span class="wa-tick${m.estado === 'leido' ? ' leido' : ''}${m.estado === 'fallo' ? ' fallo' : ''}" title="${esc(m.estado === 'fallo' ? (m.error || 'No se pudo entregar') : m.estado)}">${TICKS[m.estado] || ''}</span>` : ''}${m.estado === 'fallo' && m.error ? `<div class="wa-err">${esc(m.error)}</div>` : ''}</div></div>`;
  }
  hilo.innerHTML = h || '<p class="text-muted" style="padding:14px;">Sin mensajes.</p>'; if (irAbajo) hilo.scrollTop = hilo.scrollHeight;
}
function pintarComposer() {
  const el = $('waComp'); if (!el) return; const previo = $('waTxt') ? $('waTxt').value : '';
  const abierta24 = conv ? conv.ventana : true;
  if (!abierta24) { el.innerHTML = `<div class="wa-bloq">🔒 Pasaron más de 24 h desde el último mensaje de esta persona. WhatsApp solo permite escribirle con una <b>plantilla aprobada por Meta</b> (todavía no está en el Hub). Podés contestar apenas ella escriba de nuevo.</div>`; return; }
  el.innerHTML = `<textarea id="waTxt" class="form-control" rows="2" placeholder="Escribí tu respuesta… (Ctrl+Enter para enviar)" maxlength="4096" onkeydown="if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){waEnviarMsg();}">${esc(previo)}</textarea><button class="btn btn-primary" id="waBtnEnv" onclick="waEnviarMsg()">Enviar</button><div id="waEnvErr" role="alert" class="wa-err" style="grid-column:1/-1;"></div>`;
}
window.waEnviarMsg = async function () {
  if (enviando || !abierta) return; const txt = $('waTxt'), err = $('waEnvErr'), btn = $('waBtnEnv'); const texto = txt.value.trim(); if (!texto) return;
  enviando = true; btn.disabled = true; err.textContent = '';
  try { const r = await waEnviar(abierta, texto); msgs.push(r.mensaje); txt.value = ''; pintarMensajes(true); traerLista(); }
  catch (e) { err.textContent = (e.message || 'No se pudo enviar') + ' — el mensaje NO se envió; lo que escribiste sigue acá.'; toast('✗ No se envió', true); }
  enviando = false; btn.disabled = false;
};
window.waVerArchivo = async function (mediaId, tipo, mime, nombre, btn) {
  const caja = btn.closest('div').nextElementSibling; btn.disabled = true; btn.textContent = 'Cargando…';
  try {
    const blob = await waArchivo(mediaId), url = URL.createObjectURL(blob);
    if (tipo === 'image' || tipo === 'sticker') caja.innerHTML = `<img src="${url}" alt="Imagen recibida" style="max-width:100%;border-radius:8px;margin-top:6px;">`;
    else if (tipo === 'audio') caja.innerHTML = `<audio controls src="${url}" style="width:100%;margin-top:6px;"></audio>`;
    else if (tipo === 'video') caja.innerHTML = `<video controls src="${url}" style="max-width:100%;border-radius:8px;margin-top:6px;"></video>`;
    else caja.innerHTML = `<a href="${url}" download="${esc(nombre || 'archivo')}" class="btn btn-secondary btn-sm" style="margin-top:6px;">Descargar ${esc(nombre || 'archivo')}</a>`;
    btn.remove();
  } catch (e) { btn.disabled = false; btn.textContent = 'Reintentar'; caja.innerHTML = `<div class="wa-err">${esc(e.message || 'No se pudo bajar')}</div>`; }
};
