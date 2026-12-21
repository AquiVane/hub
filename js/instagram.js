// Sección "Instagram" del admin: automatizaciones, panel de control, actividad y configuración.
import { getInstagram, setInstagramConfig, desconectarInstagram, getInstagramPosts, saveInstagramRegla, deleteInstagramRegla, repararSuscripcionInstagram, recuperarInstagram, getContactosInstagram, descargarContactosInstagram, conectarFacebook, desconectarFacebook, getFacebookPosts, getFacebookOAuth } from './data.js?v=60';

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = d => new Date(d).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' });
let estado = null;
let reglaEditando = null;
let tabActual = null;
const F = { auto: { estado: 'todas', q: '', modo: '' }, panel: 'total', act: { regla: '', res: '', per: '7', q: '', vista: 'evento' } };
let pagAct = 1;
const recAbiertos = new Set();
const recMsg = {};
let recTimer = null;
const POR_PAG = 25;
const PLANTILLAS = { 'kit-capcut-ig': {"nombre": "Kit edición Claude + CapCut · Instagram", "modo": "dos-pasos", "mediaId": "", "mediaInfo": "Elegí el reel puntual de esta regla", "palabras": "vaneh, vane, vane h, van eh", "respuestasPublicas": ["¡Hola! Ya te estoy enviando el paso a paso a tu mensaje privado 🧭", "¡Un gusto! Revisá tus mensajes que ahí te dejé el kit 🧲", "¡Gracias por comentar! Te mandé todo por mensaje privado ⚓"], "dmTexto": "Hola {nombre}! 🧲 Te doy la bienvenida a mi cuenta. Soy Vaneh, estratega de marketing digital y 🧭 te ayudo a darle estructura a tu negocio y a usar la IA para simplificarte el día a día.\nArmé un kit gratuito para que Claude edite tus videos hablados en CapCut con tu estilo: cortes sin silencios, subtítulos, gancho y más.\nTe mando el paso a paso para empezar. Tocá el botón si lo querés.", "confirmarBoton": "🧭 Sí, quiero el kit", "exigirSeguir": true, "seguirTexto": "Fantástico, estoy haciendo esto exclusivo para mis seguidores y suscriptores.\nSeguime para que puedas crecer tu negocio o emprendimientos", "seguirBoton": "Ya te sigo ✅", "entregaTexto": "Gracias por seguirme y bienvenido/a a la comunidad! 🧲\nAhora sí: tocá el botón, completá tus datos y descargá el kit con el paso a paso para que Claude edite tus videos en CapCut ⚓", "botonTexto": "⚓ Quiero el kit", "botonUrl": "https://training.cosmart.com.ar/descargas/guiagratuita-kit-capcut", "seguimientoDemoraMin": 60, "unaVezPorPersona": true}, 'kit-capcut-fb': {"nombre": "Kit edición Claude + CapCut · Facebook", "modo": "directo", "canal": "facebook", "palabras": "vaneh, vane, vane h, van eh", "respuestasPublicas": ["¡Hola! Ya te estoy enviando el paso a paso a tu mensaje privado 🧭", "¡Un gusto! Revisá tus mensajes que ahí te dejé el kit 🧲", "¡Gracias por comentar! Te mandé todo por mensaje privado ⚓"], "dmTexto": "Hola {nombre}! 🧲 Soy Vaneh, estratega de marketing digital y 🧭 te ayudo a darle estructura a tu negocio y a usar la IA para simplificarte el día a día.\nTe dejo el kit gratuito para que Claude edite tus videos hablados en CapCut con tu estilo. Tocá el botón, completá tus datos y descargalo ⚓", "botonTexto": "⚓ Quiero el kit", "botonUrl": "https://training.cosmart.com.ar/descargas/guiagratuita-kit-capcut", "unaVezPorPersona": true}, 'sistema-ig': {"nombre": "Sistema IA · Instagram", "modo": "dos-pasos", "mediaId": "", "mediaInfo": "", "palabras": "sistema", "respuestasPublicas": ["¡Genial! Te acabo de escribir por mensaje privado 📩", "¡Listo! Revisá tus mensajes y mirá lo que te dejé ahí 🙌", "¡Gracias por comentar! Ya te mandé un mensaje privado 💌"], "dmTexto": "Gracias por comentar 🙌 Soy Vaneh. Detecté que la inteligencia artificial suele responder de forma demasiado genérica, y tengo una solución para que hable en primera persona, como si fueras vos, y puedas configurarla bien. ¿Te la mando?", "confirmarBoton": "Sí, quiero la guía", "exigirSeguir": true, "seguirTexto": "¡Espectacular! Esta guía es un regalo para las personas que me siguen, así que una vez que me sigas, te llega 🎁", "seguirBoton": "Ya te sigo", "entregaTexto": "Acá está tu guía gratuita: «Hacé que la IA escriba más parecido a vos» 📘", "botonTexto": "🎁 Descargar guía", "botonUrl": "https://training.cosmart.com.ar/descargas/guiagratuita-voz-de-marca", "seguimiento1Texto": "¿Pudiste probarla? Ese documento es una primera parte. Para hacer uno más específico, necesitás armar tu System Operating IA. ¿Te gustaría que te comparta cómo se hace?", "seguimiento1BotonTexto": "Quiero saber cómo", "seguimiento1BotonUrl": "https://training.cosmart.com.ar/hace-que-la-ia-escriba-como-tu-marca", "seguimientoDemoraMin": 60, "unaVezPorPersona": true}, 'sistema-fb': {"nombre": "Sistema IA · Facebook", "modo": "directo", "canal": "facebook", "palabras": "sistema", "respuestasPublicas": ["¡Genial! Te acabo de escribir por mensaje privado 📩", "¡Listo! Revisá tus mensajes y mirá lo que te dejé ahí 🙌", "¡Gracias por comentar! Ya te mandé un mensaje privado 💌"], "dmTexto": "Gracias por comentar 🙌 Soy Vaneh. Detecté que la inteligencia artificial suele responder de forma demasiado genérica, y tengo una solución para que hable en primera persona, como si fueras vos, y puedas configurarla bien. Acá te dejo la guía gratuita 👇", "botonTexto": "🎁 Descargar guía", "botonUrl": "https://training.cosmart.com.ar/descargas/guiagratuita-voz-de-marca", "unaVezPorPersona": true}, libro: {"nombre": "Libro: La P de precio", "modo": "dos-pasos", "mediaId": "4020982225636735346", "mediaInfo": "Reel del libro (elegí la publicación para confirmar)", "palabras": "Libro", "respuestasPublicas": ["Un gusto conocerte {nombre}, ya te estoy enviando el link a tu DM 🧲", "Hola {nombre}, encantada de tenerte por acá, te estoy mandando la info por mensaje privado🧭. Revisalo", "Claro {nombre}, un placer. Te envío por Mensaje privado la info. ⚓Miralo."], "dmTexto": "Hola {nombre}! Cómo estás? 🧲 Te doy la bienvenida a mi cuenta. Soy Vaneh, estratega de marketing digital y 🧭 te ayudo a darle estructura a tu negocio o servicio, un gusto que estés por acá.\nPreparé la info sobre negociación y fijación de precios para que puedas tener todo a mano.\nTocá el botón para obtenerla.", "confirmarBoton": "⚓Conocer + del libro", "exigirSeguir": true, "seguirTexto": "Fantástico, estoy haciendo esto exclusivo para mis seguidores y suscriptores.\nSeguime para que puedas crecer tu negocio o emprendimientos", "seguirBoton": "Ya te sigo ✅", "entregaTexto": "Gracias por seguirme y bienvenido/a a la comunidad!\nAhora sí, tocá el botón y descubrí cómo fijar y negociar precios de manera SMART y efectiva.\nTe regalo el 🧲 de la suerte para que atraigas todo lo que te merecés.\nTocá el botón", "botonTexto": "⚓Ver info Libro", "botonUrl": "https://training.cosmart.com.ar/precio", "seguimiento1Texto": "¿Pudiste acceder al link sin problema? 😊 Si necesitás algo, escribime por acá y te ayudo.", "seguimientoDemoraMin": 60, "encuestaTexto": "Aprovecho que te tengo por acá 🙌 Estoy pensando en abrir una suscripción muy económica dentro de Instagram para emprendedores y dueños de negocio como vos: contenido todos los días para aumentar tus ventas, de una profesional con más de 10 años de trayectoria en marketing digital, y con todos los videos grabados para verlos cuando quieras.\n\n¿Serías tan amable de contestarme estas dos preguntas? Tus respuestas me sirven mucho para evaluar si este esfuerzo tendría buena recepción.\n\n1️⃣ ¿Te interesaría estar en esa comunidad?\n2️⃣ ¿Te suscribirías por u$s 2 por mes?\n\nEmpecemos por la primera 👇", "encuesta2Texto": "¡Genial! 🙌 Y la segunda: ¿te suscribirías por u$s 2 por mes?", "encuestaGraciasTexto": "¡Gracias por tus respuestas! 💛 Y de paso ya aprendiste algo más: preguntarle a tu público antes de lanzar algo es una excelente manera de optimizar tu negocio. ¡Nos leemos!", "unaVezPorPersona": true}, 'libro-directo': {"nombre": "Libro: La P de precio (directo)", "modo": "directo", "mediaId": "4020982225636735346", "mediaInfo": "Reel del libro (elegí la publicación para confirmar)", "palabras": "Libro", "respuestasPublicas": ["Un gusto conocerte {nombre}, ya te estoy enviando el link a tu DM 🧲", "Hola {nombre}, encantada de tenerte por acá, te estoy mandando la info por mensaje privado🧭. Revisalo", "Claro {nombre}, un placer. Te envío por Mensaje privado la info. ⚓Miralo."], "dmTexto": "Hola {nombre}! Cómo estás? \n\n🧲 Te doy la bienvenida a mi cuenta. Soy Vaneh, estratega de marketing digital y 🧭 te ayudo a darle estructura a tu negocio o servicio, un gusto que estés por acá.\n\nPreparé la info sobre negociación y fijación de precios para que puedas tener todo a mano.\nTocá el botón para obtenerla.", "botonTexto": "⚓Ver info Libro", "botonUrl": "https://training.cosmart.com.ar/precio", "unaVezPorPersona": true} };

function aviso(msg, error) { const el = $('igAviso'); if (!el) return; el.textContent = msg; el.style.color = error ? '#fca5a5' : '#86efac'; el.style.display = msg ? 'block' : 'none'; if (msg && !error) setTimeout(() => { if (el.textContent === msg) el.style.display = 'none'; }, 3500); }
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const hoyAR = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

window.cargarInstagram = async function () {
  try { estado = await getInstagram(); } catch (e) { aviso(e.message, true); return; }
  pintarFb();
  pintarTodo();
};

function conectada() { return !!(estado && estado.conectada && estado.appSecretCargado); }

function pintarTodo() {
  const e = estado;
  $('igEstadoCuenta').innerHTML = e.conectada
    ? `<strong>@${esc(e.username)}</strong> conectada${e.tokenFecha ? ` · token del ${new Date(e.tokenFecha).toLocaleDateString('es-AR')}` : ''}`
    : 'Todavía no hay una cuenta conectada.';
  $('igWebhookUrl').value = e.webhookUrl || '';
  $('igVerifyToken').value = e.verifyToken || '(se genera al guardar)';
  $('igAppSecretEstado').textContent = e.appSecretCargado ? '✅ App Secret cargado' : '⚠️ Falta el App Secret';
  $('igBtnDesconectar').style.display = e.conectada ? '' : 'none';
  $('igPasos').open = !conectada();
  document.querySelectorAll('#igTabs .ig-tab').forEach(b => { b.style.display = (!conectada() && b.dataset.tab !== 'conf') ? 'none' : ''; });
  const guardada = lsGet('igTab');
  igTab(!conectada() ? 'conf' : (tabActual || (['auto', 'panel', 'act', 'ct', 'conf'].includes(guardada) ? guardada : 'auto')));
  const sel = $('igActRegla'); const v = F.act.regla;
  sel.innerHTML = '<option value="">Todas las reglas</option>' + (e.reglas || []).map(r => `<option value="${esc(r.id)}">${esc(r.nombre)}</option>`).join('');
  sel.value = v;
  const rsel = $('igCtRegla'); const rv = rsel.value;
  rsel.innerHTML = '<option value="">Todas las reglas</option>' + [...new Set((e.reglas || []).map(r => r.nombre))].map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join(''); rsel.value = rv;
  pintarReglas(); pintarPanel(); pintarAct(); pintarDiag();
}

window.igTab = function (t) {
  tabActual = t; lsSet('igTab', t);
  document.querySelectorAll('#igTabs .ig-tab').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  ['auto', 'panel', 'act', 'ct', 'conf'].forEach(x => { const el = $('igPane' + { auto: 'Auto', panel: 'Panel', act: 'Act', ct: 'Ct', conf: 'Conf' }[x]); if (el) el.classList.toggle('hidden', x !== t); });
  if (t === 'ct') igCtCargar(true);
};

// ── Automatizaciones ──────────────────────────────────────────
window.igFiltroAuto = function (k, v) {
  F.auto[k] = v;
  if (k === 'estado') document.querySelectorAll('#igSegEstado button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  pintarReglas();
};

function pintarReglas() {
  const f = F.auto, q = f.q.trim().toLowerCase();
  const todas = estado.reglas || [];
  const l = todas.filter(r => (f.estado === 'todas' || (f.estado === 'activas' ? r.activa : !r.activa))
    && (!f.modo || (r.modo || 'directo') === f.modo)
    && (!q || (r.nombre || '').toLowerCase().includes(q) || (r.palabras || []).join(' ').toLowerCase().includes(q)));
  $('igReglasLista').innerHTML = !todas.length ? '<p class="text-muted text-sm">Todavía no creaste ninguna regla. Tocá “+ Nueva regla”.</p>'
    : !l.length ? '<p class="text-muted text-sm">Ninguna regla coincide con el filtro.</p>'
    : l.map(r => { const fb = r.canal === 'facebook', amb = r.canal === 'ambos'; const kw = r.palabras?.length ? esc(r.palabras.join(', ')) : (r.disparador === 'historia' ? 'cualquier respuesta' : 'cualquier comentario'); return `
    <div class="ig-canal ${fb ? 'ig-canal-fb' : 'ig-canal-ig'}">${fb ? '📘 Facebook' : amb ? '📸 Instagram + 📘 Facebook' : r.disparador === 'historia' ? '📸 Instagram · Historias' : '📸 Instagram'}</div>
    <div class="ig-card ${fb ? 'ig-card-fb' : 'ig-card-ig'}">
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
        <strong style="flex:1 1 160px;min-width:0;font-size:16px;word-break:break-word;">${esc(r.nombre)}</strong>
        <span style="font-size:12px;color:#fff;background:#00000040;padding:3px 9px;border-radius:999px;word-break:break-word;">Palabra clave: <b>${kw}</b></span>
        <span style="font-size:12px;color:#fff;">${r.activa ? 'Activa' : 'Pausada'}</span>
        <label class="ig-sw" title="Prender / apagar"><input type="checkbox" ${r.activa ? 'checked' : ''} onchange="igAlternar('${esc(r.id)}', this)"><span></span></label>
      </div>
      <div class="ig-sub">${r.canal === 'facebook' ? '📘 Facebook · ' + (r.fbPostId ? esc(r.fbPostInfo || r.fbPostId) : 'todas las publicaciones') : r.disparador === 'historia' ? '📲 Respuesta a historias' : (r.canal === 'ambos' ? '📘 Facebook + ' : '') + '📌 ' + (r.mediaId ? esc(r.mediaInfo || r.mediaId) : 'Todos los posts y reels')} · ${r.palabras?.length ? 'Palabras: ' + esc(r.palabras.join(', ')) : (r.disparador === 'historia' ? 'Cualquier respuesta' : 'Cualquier comentario')}</div>
      <div class="ig-sub">${r.modo === 'dos-pasos' ? 'En dos pasos' + (r.exigirSeguir ? ' (exige seguir)' : '') + ' · botón "' + esc(r.confirmarBoton) + '" → ' : 'Directo · '}${r.botonUrl ? esc(r.botonTexto) + ' → ' + esc(r.botonUrl) : 'sin botón'}</div>
      <div class="ig-sub">Coincidencias ${r.stats?.coincidencias || 0} · Mensajes ${r.stats?.dms || 0}${r.modo === 'dos-pasos' ? ' · Recursos entregados ' + (r.stats?.confirmaciones || 0) : ''} · Fallos ${r.stats?.fallos || 0}</div>
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
        <button class="btn btn-sm btn-secondary" onclick="igEditar('${esc(r.id)}')">Editar</button>
        <button class="btn btn-sm btn-secondary" onclick="igDuplicar('${esc(r.id)}')">Duplicar</button>
        ${r.disparador !== 'historia' ? `<button class="btn btn-sm btn-secondary" onclick="igRecToggle('${esc(r.id)}')">Recuperar comentarios</button>` : ''}
        <button class="btn btn-sm btn-secondary" onclick="igEliminar('${esc(r.id)}')">Eliminar</button>
      </div>
      <div id="igRec-${esc(r.id)}" style="display:${recAbiertos.has(r.id) ? '' : 'none'};margin-top:12px;border-top:1px solid #1A4DAA;padding-top:12px;"></div>
    </div>`; }).join('');
  l.forEach(r => { if (recAbiertos.has(r.id)) pintarRec(r.id); });
  clearTimeout(recTimer);
  const _rec = Object.values(estado.recuperaciones || {});
  if (_rec.some(x => x && (x.estado === 'buscando' || x.estado === 'corriendo'))) recTimer = setTimeout(() => { if (tabActual === 'auto') window.cargarInstagram(); }, _rec.some(x => x && x.estado === 'buscando') ? 4000 : 30000);
}

window.igAlternar = async function (id, input) {
  const r = (estado.reglas || []).find(x => x.id === id); if (!r) return;
  const nuevo = input.checked; input.disabled = true;
  try { await saveInstagramRegla({ ...r, activa: nuevo }); r.activa = nuevo; aviso(nuevo ? 'Regla activada.' : 'Regla pausada.'); }
  catch (e) { input.checked = !nuevo; aviso(e.message, true); }
  input.disabled = false; pintarReglas();
};
window.igEliminar = async function (id) {
  if (!confirm('¿Eliminar esta regla?')) return;
  try { await deleteInstagramRegla(id); await window.cargarInstagram(); } catch (e) { aviso(e.message, true); }
};
window.igDuplicar = function (id) {
  const r = (estado.reglas || []).find(x => x.id === id); if (!r) return;
  reglaEditando = { ...r, id: undefined, nombre: (r.nombre || 'Regla') + ' (copia)', activa: false, stats: undefined, encuesta: undefined };
  abrirForm();
};
window.igNuevaRegla = function () { reglaEditando = {}; abrirForm(); };
window.igEditar = function (id) { reglaEditando = (estado.reglas || []).find(r => r.id === id) || {}; abrirForm(); };

function abrirForm() {
  const r = reglaEditando;
  $('igFormWrap').style.display = '';
  $('igFNombre').value = r.nombre || '';
  $('igFDisp').value = r.disparador === 'historia' ? 'historia' : 'comentario';
  $('igFCanal').value = ['facebook', 'ambos'].includes(r.canal) ? r.canal : 'instagram';
  $('igFFbId').value = r.fbPostId || ''; $('igFFbInfo').value = r.fbPostInfo || '';
  $('igFFbTxt').textContent = r.fbPostId ? '📌 ' + (r.fbPostInfo || r.fbPostId) : '📌 Todas las publicaciones de la página';
  $('igFbGrid').innerHTML = '';
  $('igFMediaId').value = r.mediaId || '';
  $('igFMediaInfo').value = r.mediaInfo || '';
  $('igFMediaTxt').textContent = r.mediaId ? '📌 ' + (r.mediaInfo || r.mediaId) : '📌 Todos los posts y reels';
  $('igFPalabras').value = (r.palabras || []).join(', ');
  $('igFPublicas').value = (r.respuestasPublicas || []).join('\n');
  $('igFDm').value = r.dmTexto || '';
  $('igFBotonTxt').value = r.botonTexto || '';
  $('igFBotonUrl').value = r.botonUrl || '';
  $('igFUnaVez').checked = r.unaVezPorPersona !== false;
  $('igFModo').value = r.modo === 'dos-pasos' ? 'dos-pasos' : 'directo';
  $('igFConfirmar').value = r.confirmarBoton || '';
  $('igFEntrega').value = r.entregaTexto || '';
  $('igFSeguimiento').value = r.seguimientoTexto || '';
  $('igFExigir').checked = !!r.exigirSeguir;
  $('igFSeguirTxt').value = r.seguirTexto || '';
  $('igFSeguirBtn').value = r.seguirBoton || '';
  $('igFSeg1').value = r.seguimiento1Texto || '';
  $('igFSegBtn').value = r.seguimiento1BotonTexto || ''; $('igFSegUrl').value = r.seguimiento1BotonUrl || '';
  $('igFDemora').value = r.seguimientoDemoraMin || '';
  $('igFEnc1').value = r.encuestaTexto || '';
  $('igFEnc2').value = r.encuesta2Texto || '';
  $('igFGracias').value = r.encuestaGraciasTexto || '';
  $('igFPlantilla').value = '';
  window.igCambiarModo();
  $('igPostsGrid').innerHTML = '';
  $('igFormWrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
window.igCambiarModo = function () {
  const hist = $('igFDisp').value === 'historia';
  const canal = hist ? 'instagram' : $('igFCanal').value;
  $('igFCanalWrap').style.display = hist ? 'none' : '';
  $('igFPostWrap').style.display = hist || canal === 'facebook' ? 'none' : '';
  $('igFFbWrap').style.display = !hist && canal !== 'instagram' ? '' : 'none';
  $('igFCanalAviso').style.display = canal !== 'instagram' ? '' : 'none';
  if (canal === 'facebook' && $('igFModo').value === 'dos-pasos') { $('igFModo').value = 'directo'; }
  $('igFPostLabel').textContent = canal === 'ambos' ? '¿En qué publicación de Instagram?' : '¿En qué publicación?';
  $('igFPubWrap').style.display = hist ? 'none' : '';
  $('igFPalLabel').textContent = hist ? 'Palabra que tienen que escribir al responder la historia (separadas por coma; vacío = cualquier respuesta)' : 'Palabras clave (separadas por coma; vacío = responde a cualquier comentario)';
  const dos = $('igFModo').value === 'dos-pasos';
  $('igFPaso2').style.display = dos ? '' : 'none';
  $('igFSeguirWrap').style.display = dos && $('igFExigir').checked ? '' : 'none';
  $('igFDmLabel').textContent = dos ? 'Primer mensaje (SIN link; lleva el botón de confirmación). Podés usar {nombre}' : 'Mensaje privado (DM). Podés usar {nombre}';
  $('igFBotonLabel').textContent = dos ? 'Texto del botón final con el link (máx. 20)' : 'Texto del botón (máx. 20)';
};
window.igUsarPlantilla = function () {
  const t = PLANTILLAS[$('igFPlantilla').value]; if (!t) return;
  reglaEditando = { ...t, palabras: [t.palabras], id: undefined };
  abrirForm(); $('igFPlantilla').value = '';
};
window.igCrearSistemaIA = async function () {
  const ya = (estado.reglas || []).map(r => (r.nombre || '').toLowerCase());
  const faltan = ['sistema-ig', 'sistema-fb'].filter(k => !ya.includes(PLANTILLAS[k].nombre.toLowerCase()));
  if (!faltan.length) { aviso('Las dos reglas «Sistema IA» ya existen.'); return; }
  if (!confirm('Se van a crear y ACTIVAR ' + faltan.length + ' regla(s) con la palabra «sistema» para todas las publicaciones (' + faltan.map(k => PLANTILLAS[k].nombre).join(' y ') + '). ¿Seguimos?')) return;
  try {
    for (const k of faltan) { const t = PLANTILLAS[k]; await saveInstagramRegla({ ...t, id: undefined, activa: true, palabras: t.palabras, respuestasPublicas: (t.respuestasPublicas || []).join('\n'), seguimientoDemoraMin: t.seguimientoDemoraMin || 60, unaVezPorPersona: true }); }
    aviso('Listo: reglas creadas y activas.'); await window.cargarInstagram();
  } catch (e) { aviso(e.message, true); }
};
window.igCerrarForm = function () { $('igFormWrap').style.display = 'none'; reglaEditando = null; };
window.igGuardarRegla = async function () {
  const regla = {
    id: reglaEditando?.id, nombre: $('igFNombre').value, activa: reglaEditando ? reglaEditando.activa !== false : true,
    disparador: $('igFDisp').value, canal: $('igFCanal').value, fbPostId: $('igFFbId').value, fbPostInfo: $('igFFbInfo').value,
    mediaId: $('igFMediaId').value, mediaInfo: $('igFMediaInfo').value, palabras: $('igFPalabras').value,
    respuestasPublicas: $('igFPublicas').value, dmTexto: $('igFDm').value,
    modo: $('igFModo').value, confirmarBoton: $('igFConfirmar').value, entregaTexto: $('igFEntrega').value, seguimientoTexto: $('igFSeguimiento').value,
    seguimiento1Texto: $('igFSeg1').value, seguimiento1BotonTexto: $('igFSegBtn').value, seguimiento1BotonUrl: $('igFSegUrl').value, seguimientoDemoraMin: $('igFDemora').value, encuestaTexto: $('igFEnc1').value, encuesta2Texto: $('igFEnc2').value, encuestaGraciasTexto: $('igFGracias').value,
    exigirSeguir: $('igFExigir').checked, seguirTexto: $('igFSeguirTxt').value, seguirBoton: $('igFSeguirBtn').value,
    botonTexto: $('igFBotonTxt').value, botonUrl: $('igFBotonUrl').value, unaVezPorPersona: $('igFUnaVez').checked,
  };
  try { await saveInstagramRegla(regla); aviso('Regla guardada.'); window.igCerrarForm(); await window.cargarInstagram(); } catch (e) { aviso(e.message, true); }
};


// ── Recuperar comentarios sin respuesta ───────────────────────
window.igRecToggle = function (id) {
  const el = $('igRec-' + id); if (!el) return;
  const rg = (estado.reglas || []).find(x => x.id === id);
  if (rg && rg.canal !== 'facebook' && !rg.mediaId) { aviso('Para recuperar comentarios de Instagram la regla tiene que estar atada a un reel o publicación puntual. Tocá «Editar», elegí la publicación y guardá.', true); return; }
  if (recAbiertos.has(id)) { recAbiertos.delete(id); el.style.display = 'none'; return; }
  recAbiertos.add(id); el.style.display = ''; pintarRec(id); el.scrollIntoView({ behavior: 'smooth', block: 'center' });
};
function fallidosDe(id) {
  const logs = estado.logs || []; const ok = new Set(logs.filter(x => x.dm === 'enviado' && x.comentarioId).map(x => x.comentarioId)); const v = new Set();
  logs.forEach(x => { if (x.reglaId === id && x.dm === 'falló' && x.comentarioId && !ok.has(x.comentarioId)) v.add(x.comentarioId); });
  return v.size;
}
function btnReintentar(id, st) {
  const n = fallidosDe(id);
  if (!n || (st && st.estado === 'listo' && st.total > (st.pos || 0))) return '';
  return `<div style="margin:8px 0 0;"><button class="btn btn-primary btn-sm" onclick="igRecAccion('${esc(id)}','reintentar',this)">Reintentar los ${n} mensajes que fallaron</button><div class="ig-sub" style="margin-top:4px;">Reenvía solo el mensaje privado (la respuesta pública no se repite). Si Meta sigue limitando, espera y vuelve a intentar sola.</div></div>`;
}
function pintarRec(id) {
  const el = $('igRec-' + id); if (!el) return;
  const st = (estado.recuperaciones || {})[id];
  const m = recMsg[id];
  const msgHtml = m ? `<div style="margin:0 0 10px;padding:10px;border-radius:8px;font-weight:700;font-size:13px;background:${m.error ? '#7f1d1d' : '#14532d'};color:#fff;">${m.cargando ? '⏳ ' : ''}${esc(m.txt)}</div>` : '';
  if (!st) {
    el.innerHTML = msgHtml + `<div class="ig-sub" style="margin:0 0 8px;">Busca en tu publicación los comentarios que tienen la palabra de esta regla y <b>todavía no recibieron respuesta tuya</b>, para mandarles el mensaje de a poco.</div>
      <button class="btn btn-primary btn-sm" onclick="igRecAccion('${esc(id)}','escanear',this)">Buscar comentarios sin respuesta</button>` + btnReintentar(id, st);
    return;
  }
  if (st.estado === 'buscando') {
    el.innerHTML = msgHtml + `<div style="padding:10px;border-radius:8px;font-weight:700;font-size:13px;background:#14532d;color:#fff;">⏳ Buscando comentarios en tu publicación… sigue en segundo plano, podés dejar esta pantalla abierta: se actualiza sola.</div>`;
    return;
  }
  if (st.estado === 'error') {
    el.innerHTML = msgHtml + `<div style="padding:10px;border-radius:8px;font-weight:700;font-size:13px;background:#7f1d1d;color:#fff;word-break:break-word;">No se pudo buscar: ${esc(st.motivo || 'error desconocido')}</div>
      <div style="margin-top:8px;"><button class="btn btn-primary btn-sm" onclick="igRecAccion('${esc(id)}','escanear',this)">Volver a buscar</button> <button class="btn btn-secondary btn-sm" onclick="igRecAccion('${esc(id)}','cancelar',this)">Descartar</button></div>`;
    return;
  }
  const r = st.resumen || {};
  const hechos = (st.enviados || 0) + (st.fallos || 0) + (st.saltados || 0) + (st.vencidos || 0);
  const pct = st.total ? Math.round(hechos * 100 / st.total) : 100;
  const nombres = { listo: 'Listo para empezar', corriendo: 'Enviando…', pausada: 'En pausa', terminada: 'Terminado' };
  el.innerHTML = msgHtml + `
    <div class="ig-sub" style="margin:0 0 6px;color:#fff;font-size:13px;">Encontré <b>${r.conPalabra || 0}</b> comentarios con la palabra en esta publicación: <b>${r.yaRespondidos || 0}</b> ya tenían respuesta tuya, <b>${r.yaAtendidos || 0}</b> ya los atendió el sistema y <b>${r.fueraDeVentana || 0}</b> son de hace más de 7 días (no se les puede mandar mensaje privado). Quedan <b>${st.total || 0}</b> para enviar.</div>
    <div class="ig-sub" style="margin:0 0 4px;color:#fff;"><b>${nombres[st.estado] || st.estado}</b> · enviados ${st.enviados || 0} de ${st.total || 0}${st.fallos ? ' · fallos ' + st.fallos : ''}${st.saltados ? ' · saltados ' + st.saltados : ''}${st.vencidos ? ' · vencidos ' + st.vencidos : ''}</div>
    <div style="background:#060F22;border-radius:999px;height:10px;overflow:hidden;margin-bottom:8px;"><div style="width:${pct}%;height:100%;background:#22c55e;"></div></div>
    ${st.motivo ? `<div class="ig-sub" style="color:#fca5a5;">${esc(st.motivo)}</div>` : ''}
    <div class="ig-fil" style="margin:8px 0 0;">
      ${st.estado !== 'corriendo' && st.estado !== 'terminada' && st.total > (st.pos || 0) ? `
        <select id="igRecRitmo-${esc(id)}" class="form-control">${[10, 20, 40, 60, 120].map(n => `<option value="${n}" ${n === (st.porHora || 20) ? 'selected' : ''}>${n} por hora</option>`).join('')}</select>
        <button class="btn btn-primary btn-sm" onclick="igRecIniciar('${esc(id)}',this)">${st.estado === 'pausada' ? 'Reanudar' : 'Empezar a enviar'}</button>` : ''}
      ${st.estado === 'corriendo' ? `<button class="btn btn-primary btn-sm" onclick="igRecAccion('${esc(id)}','lote',this)">Enviar ahora 1 mensaje</button> <button class="btn btn-secondary btn-sm" onclick="igRecAccion('${esc(id)}','pausar',this)">Pausar</button>` : ''}
      ${st.estado !== 'corriendo' ? `<button class="btn btn-secondary btn-sm" onclick="igRecAccion('${esc(id)}','escanear',this)">Volver a buscar</button>
        <button class="btn btn-secondary btn-sm" onclick="igRecAccion('${esc(id)}','cancelar',this)">Descartar</button>` : ''}
    </div>` + btnReintentar(id, st);
}
window.igRecAccion = async function (id, accion, btn) {
  if (accion === 'cancelar' && !confirm('¿Descartar esta búsqueda? Lo ya enviado no se deshace.')) return;
  if (btn) btn.disabled = true;
  recMsg[id] = { cargando: true, txt: accion === 'escanear' ? 'Iniciando la búsqueda…' : accion === 'reintentar' ? 'Preparando el reintento…' : 'Procesando…' };
  pintarRec(id);
  try {
    const rr = await recuperarInstagram(id, accion);
    const detalle = accion === 'lote' && rr && Array.isArray(rr.ultimos) ? 'Listo en ' + (rr.segundos || 0) + ' s. ' + (rr.ultimos.length ? rr.ultimos.map(u => (u.dm || '') + (u.usuario ? ' @' + u.usuario : '') + (u.motivo ? ' (' + u.motivo + ')' : '')).join(' · ') : 'No se registró ningún envío: revisá Actividad.') : '';
    recMsg[id] = accion === 'escanear' ? null : { txt: accion === 'lote' ? detalle : accion === 'lote_' ? '' : accion === 'pausar' ? 'Envío pausado.' : accion === 'reintentar' ? 'Listo: se reenvían de a poco, solos. Podés cerrar esta pantalla.' : 'Listo.' };
    if (!recMsg[id]) delete recMsg[id];
    await window.cargarInstagram();
  } catch (e) { recMsg[id] = { error: true, txt: 'No se pudo: ' + e.message }; pintarRec(id); }
  if (btn) btn.disabled = false;
};
window.igRecIniciar = async function (id, btn) {
  const sel = $('igRecRitmo-' + id); btn.disabled = true;
  recMsg[id] = { cargando: true, txt: 'Empezando el envío…' }; pintarRec(id);
  try {
    await recuperarInstagram(id, 'iniciar', { porHora: sel ? sel.value : 20 });
    recMsg[id] = { txt: 'Empezó el envío. Podés cerrar esta pantalla: sigue solo.' };
    await window.cargarInstagram();
  } catch (e) { recMsg[id] = { error: true, txt: 'No se pudo: ' + e.message }; pintarRec(id); btn.disabled = false; }
};

// ── Panel de control ──────────────────────────────────────────
window.igFiltroPanel = function (v) {
  F.panel = v;
  document.querySelectorAll('#igSegPanel button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  pintarPanel();
};
function sumaPeriodo(per) {
  const st = estado.stats || { total: {}, dias: {} };
  if (per === 'total') return { ...st.total };
  const dias = Object.keys(st.dias).sort();
  const hoy = hoyAR();
  const desde = per === 'hoy' ? hoy : new Date(Date.now() - 3 * 3600000 - (Number(per) - 1) * 86400000).toISOString().slice(0, 10);
  const r = {};
  dias.filter(d => d >= desde && d <= hoy).forEach(d => Object.entries(st.dias[d]).forEach(([k, n]) => { r[k] = (r[k] || 0) + n; }));
  return r;
}
const pct = (a, b) => (a + b) ? Math.round(a * 100 / (a + b)) + '%' : '—';
function pintarPanel() {
  const t = sumaPeriodo(F.panel); const g = k => t[k] || 0;
  const toques = g('entregas') + g('pidieronSeguir');
  const k = (n, l) => `<div class="ig-kpi"><b>${n}</b><span>${l}</span></div>`;
  $('igKpis').innerHTML = k(g('comentarios'), 'Comentarios atendidos') + k(g('dmEnviados'), 'Mensajes privados enviados') + k(g('respuestasPublicas'), 'Respuestas públicas')
    + k(toques, 'Tocaron el botón') + k(g('entregas'), 'Recursos entregados') + k(g('pidieronSeguir'), 'Se les pidió seguirte')
    + k(g('seguimientos'), 'Mensajes “a la hora”') + k(g('saltados'), 'Saltados (ya lo habían recibido)') + k(g('fallos'), 'Fallos');
  $('igPanelNota').textContent = 'Los números cuentan desde que se activó el panel (7/11/2026).';
  $('igEncuesta').innerHTML = (g('encuestas') || g('p1si') || g('p1no')) ? `
    <div class="ig-kpis" style="margin:0;">
      ${k(g('encuestas'), 'Encuestas enviadas')}${k(g('p1si') + g('p1no'), 'Respondieron la pregunta 1')}
      ${k(g('p1si') + ' (' + pct(g('p1si'), g('p1no')) + ')', 'Pregunta 1: Sí')}${k(g('p1no'), 'Pregunta 1: No')}
      ${k(g('p2si') + ' (' + pct(g('p2si'), g('p2no')) + ')', 'Pregunta 2: Sí')}${k(g('p2no'), 'Pregunta 2: No')}
    </div>` : '<p class="ig-sub">Todavía no hay respuestas de encuesta en este período.</p>';
  // barras de los últimos 14 días
  const st = estado.stats || { dias: {} }; const dias = [];
  for (let i = 13; i >= 0; i--) dias.push(new Date(Date.now() - 3 * 3600000 - i * 86400000).toISOString().slice(0, 10));
  const max = Math.max(1, ...dias.map(d => (st.dias[d]?.comentarios || 0)));
  $('igBars').innerHTML = dias.map(d => `<div class="${d === hoyAR() ? 'hoy' : ''}" style="height:${Math.max(2, Math.round((st.dias[d]?.comentarios || 0) * 100 / max))}%" title="${d}: ${st.dias[d]?.comentarios || 0}"></div>`).join('');
  $('igBarLbl').innerHTML = dias.map(d => `<span>${d.slice(8)}</span>`).join('');
  const rs = estado.reglas || [];
  // Totales por canal (Instagram / Facebook / ambos), sumando las reglas.
  const canales = [['instagram', '📸 Instagram'], ['facebook', '📘 Facebook'], ['ambos', '📸📘 Instagram + Facebook']];
  const filasCanal = canales.map(([c, nom]) => { const l = rs.filter(r => (['facebook', 'ambos'].includes(r.canal) ? r.canal : 'instagram') === c); const sm = f => l.reduce((n, r) => n + (f(r) || 0), 0);
    return { nom, n: l.length, coinc: sm(r => r.stats?.coincidencias), dms: sm(r => r.stats?.dms), ent: sm(r => r.stats?.confirmaciones), fal: sm(r => r.stats?.fallos), enc: sm(r => (r.encuesta?.p1?.si || 0) + (r.encuesta?.p1?.no || 0)), reg: l.map(r => r.nombre + ' (' + (r.activa ? 'activa' : 'pausada') + ')').join(', ') }; }).filter(f => f.n);
  $('igPorCanal').innerHTML = filasCanal.length ? `<table class="ig-tbl"><thead><tr><th>Canal</th><th>Reglas</th><th>Comentarios con la palabra</th><th>Mensajes privados enviados</th><th>Recursos entregados</th><th>Respondieron la encuesta</th><th>Fallos</th></tr></thead><tbody>` + filasCanal.map(f => `<tr><td>${f.nom}</td><td>${f.n}</td><td>${f.coinc}</td><td>${f.dms}</td><td>${f.ent}</td><td>${f.enc}</td><td>${f.fal}</td></tr>`).join('') + '</tbody></table>' : '<p class="ig-sub">Sin reglas todavía.</p>';
  window.igCopiarCanales = async function () {
    const txt = 'Datos de automatizaciones de comentarios (totales desde que se activó cada regla, por canal):\n' + filasCanal.map(f => `- ${f.nom}: ${f.n} regla(s) [${f.reg}]. Comentarios con la palabra clave: ${f.coinc}. Mensajes privados enviados: ${f.dms}. Recursos entregados (tocaron el botón y lo recibieron): ${f.ent}. Respondieron la encuesta: ${f.enc}. Fallos: ${f.fal}.`).join('\n');
    try { await navigator.clipboard.writeText(txt); alert('Resumen copiado. Pegalo donde lo necesites.'); } catch { prompt('Copiá este resumen:', txt); }
  };
  $('igPorRegla').innerHTML = rs.length ? `<table class="ig-tbl"><thead><tr><th>Regla</th><th>Coinc.</th><th>Mensajes</th><th>Entregas</th><th>Fallos</th><th>P1 Sí/No</th><th>P2 Sí/No</th></tr></thead><tbody>` + rs.map(r => `<tr><td>${esc(r.nombre)}${r.activa ? '' : ' <span class="ig-tag">pausada</span>'}</td><td>${r.stats?.coincidencias || 0}</td><td>${r.stats?.dms || 0}</td><td>${r.stats?.confirmaciones || 0}</td><td>${r.stats?.fallos || 0}</td><td>${r.encuesta?.p1?.si || 0}/${r.encuesta?.p1?.no || 0}</td><td>${r.encuesta?.p2?.si || 0}/${r.encuesta?.p2?.no || 0}</td></tr>`).join('') + '</tbody></table>' : '<p class="ig-sub">Sin reglas todavía.</p>';
}

// ── Actividad ─────────────────────────────────────────────────
window.igFiltroAct = function (k, v) {
  F.act[k] = v; pagAct = 1;
  if (k === 'vista') document.querySelectorAll('#igSegVista button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  pintarAct();
};
window.igVerMas = function () { pagAct++; pintarAct(); };
function logsFiltrados() {
  const f = F.act, q = f.q.trim().toLowerCase();
  const desde = f.per === 'todo' ? 0 : (f.per === 'hoy' ? new Date(hoyAR() + 'T03:00:00Z').getTime() : Date.now() - Number(f.per) * 86400000);
  return (estado.logs || []).filter(x => new Date(x.t).getTime() >= desde
    && (!f.regla || x.reglaId === f.regla) && (!f.res || x.dm === f.res)
    && (!q || (x.usuario || '').toLowerCase().includes(q) || (x.texto || '').toLowerCase().includes(q)));
}
const colorDe = dm => (dm === 'enviado' || dm === 'entregado' || dm === 'respuesta') ? '#86efac' : (dm === 'saltado' || dm === 'aviso' || dm === 'pidió seguir') ? '#cbd5e1' : '#fca5a5';
const lineaLog = x => `<div class="ig-log"><span style="color:${colorDe(x.dm)};font-weight:700;">${esc(x.dm)}</span> · ${fmt(x.t)}${x.usuario ? ' · @' + esc(x.usuario) : ''}${x.regla ? ' · ' + esc(x.regla) : ''}
  ${x.texto ? `<div class="ig-sub">"${esc(x.texto)}"</div>` : ''}${x.motivo ? `<div class="ig-sub" style="color:#fca5a5;">${esc(x.motivo)}</div>` : ''}${x.publico ? `<div class="ig-sub">${esc(x.publico)}</div>` : ''}</div>`;
function pintarAct() {
  const l = logsFiltrados();
  $('igActCuenta').textContent = `${l.length} evento${l.length === 1 ? '' : 's'} con estos filtros`;
  let html = '', total = 0;
  if (F.act.vista === 'persona') {
    const m = new Map();
    l.forEach(x => { const k = x.uid || x.usuario || '—'; if (!m.has(k)) m.set(k, { usuario: x.usuario, ev: [] }); const g = m.get(k); if (!g.usuario && x.usuario) g.usuario = x.usuario; g.ev.push(x); });
    const gs = [...m.values()]; total = gs.length;
    html = gs.slice(0, pagAct * POR_PAG).map(g => `<details class="ig-user"><summary>${g.usuario ? '@' + esc(g.usuario) : 'Usuario sin nombre'} · ${g.ev.length} evento${g.ev.length === 1 ? '' : 's'} · último ${fmt(g.ev[0].t)}</summary><div style="margin-top:8px;">${g.ev.map(lineaLog).join('')}</div></details>`).join('');
  } else { total = l.length; html = l.slice(0, pagAct * POR_PAG).map(lineaLog).join(''); }
  $('igLogs').innerHTML = html || '<p class="text-muted text-sm">No hay actividad con estos filtros.</p>';
  $('igMas').style.display = total > pagAct * POR_PAG ? '' : 'none';
  if (total > pagAct * POR_PAG) $('igMas').textContent = `Ver más (${total - pagAct * POR_PAG} restantes)`;
}


// ── Contactos ─────────────────────────────────────────────────
let ctItems = [], ctCursor = null, ctTimer = null, ctCargando = false;
const ST = { enviado: ['Mensaje enviado', '#86efac'], pendiente: ['Pendiente de envío', '#fde68a'], 'respondido-previo': ['Ya respondido antes', '#cbd5e1'], vencido: ['Más de 7 días', '#cbd5e1'], privado: ['Escribió por privado', '#93c5fd'], 'falló': ['Falló el envío', '#fca5a5'] };
window.igCtFiltro = function () { clearTimeout(ctTimer); ctTimer = setTimeout(() => igCtCargar(true), 350); };
window.igCtMas = function () { igCtCargar(false); };
async function igCtCargar(reiniciar) {
  if (ctCargando) return; ctCargando = true;
  if (reiniciar) { ctItems = []; ctCursor = null; $('igCtTabla').innerHTML = '<p class="ig-sub" style="color:#fff;">Cargando contactos…</p>'; }
  try {
    const r = await getContactosInstagram({ q: $('igCtQ').value.trim(), estado: $('igCtEstado').value, regla: $('igCtRegla').value, cursor: reiniciar ? '' : (ctCursor || '') });
    ctItems = ctItems.concat(r.items || []); ctCursor = r.cursor;
    pintarCt(r.total);
  } catch (e) { $('igCtTabla').innerHTML = `<p class="ig-sub" style="color:#fca5a5;">${esc(e.message)}</p>`; }
  ctCargando = false;
}
function pintarCt(total) {
  const fila = m => { const [txt, col] = ST[m.st] || [m.st, '#cbd5e1']; return `<tr>
    <td><a href="https://www.instagram.com/${esc(m.u)}/" target="_blank" rel="noopener" style="color:#8DB4FF;">@${esc(m.u)}</a></td>
    <td>${m.t1 ? fmt(m.t1) : ''}</td><td>${m.n || 1}</td><td style="color:${col};font-weight:700;">${esc(txt)}${m.mo ? '<div class="ig-sub" style="color:#fca5a5;">' + esc(m.mo) + '</div>' : ''}</td>
    <td style="text-align:left;">${esc(m.rg)}</td><td>${esc(m.p1 || '—')}</td><td>${esc(m.p2 || '—')}</td>
    <td><button class="btn btn-primary btn-sm" style="white-space:nowrap;" onclick="window.potChat && window.potChat('${esc(m.u)}')">💬 Escribir</button></td></tr>`; };
  $('igCtTabla').innerHTML = ctItems.length ? `<table class="ig-tbl"><thead><tr><th>Usuario</th><th>Último comentario</th><th>Coment.</th><th style="text-align:left;">Mensaje</th><th style="text-align:left;">Regla</th><th>P1</th><th>P2</th><th></th></tr></thead><tbody>${ctItems.map(fila).join('')}</tbody></table>` : '<p class="ig-sub" style="color:#fff;">Todavía no hay contactos con estos filtros. Se arma sola cuando alguien comenta o cuando usás “Recuperar comentarios”.</p>';
  $('igCtCuenta').textContent = `${total || 0} contactos en total · mostrando ${ctItems.length}`;
  $('igCtMas').style.display = ctCursor ? '' : 'none';
}
window.igCtDescargar = async function () {
  const b = $('igCtDescargar'); b.disabled = true; const t = b.textContent; b.textContent = 'Preparando…';
  try { await descargarContactosInstagram(); aviso('Descarga lista: contactos al día de este momento.'); }
  catch (e) { aviso(e.message, true); }
  b.disabled = false; b.textContent = t;
};

// ── Configuración ─────────────────────────────────────────────
function pintarDiag() {
  const l = estado.diagnostico || [];
  $('igDiag').innerHTML = l.length ? l.map(d => d.sondeo ? `<div class="ig-log">${new Date(d.t).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'medium' })} · lectura de la conversación (respaldo del botón)<div class="ig-sub"><b style="color:#fca5a5;">${esc(d.sondeo)}: ${esc(d.error || '')}</b></div></div>` : `<div class="ig-log">${new Date(d.t).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'medium' })} · ${esc((d.campos || []).join(', ') || 'sin campos')}
      <div class="ig-sub">cuenta ${d.cuentaMapeada ? 'reconocida' : '<b style="color:#fca5a5;">NO reconocida (' + esc(d.entryId) + ')</b>'} · firma ${d.firmaValida ? 'válida' : '<b style="color:#fca5a5;">inválida</b>'}</div></div>`).join('') : '<p class="text-muted text-sm">Todavía no llegó ningún aviso de Instagram.</p>';
}
window.igGuardarConexion = async function () {
  const token = $('igToken').value.trim(), appSecret = $('igAppSecret').value.trim(), igUserId = $('igIgId').value.trim();
  if (!token && !appSecret) { aviso('Pegá el token y/o el App Secret.', true); return; }
  aviso('Verificando con Instagram…');
  try {
    await setInstagramConfig({ token, appSecret, igUserId });
    $('igToken').value = ''; $('igAppSecret').value = ''; $('igIgId').value = '';
    aviso('Guardado.'); await window.cargarInstagram();
  } catch (e) { aviso(e.message, true); }
};

window.igDesconectar = async function () {
  if (!confirm('¿Desconectar la cuenta? Las reglas se conservan pero dejan de responder.')) return;
  try { await desconectarInstagram(); aviso('Cuenta desconectada.'); await window.cargarInstagram(); } catch (e) { aviso(e.message, true); }
};

window.igCopiar = function (id) { const el = $(id); el.select(); try { navigator.clipboard.writeText(el.value); aviso('Copiado.'); } catch { document.execCommand('copy'); } };

window.igNuevaRegla = function () { reglaEditando = {}; abrirForm(); };
window.igEditar = function (id) { reglaEditando = (estado.reglas || []).find(r => r.id === id) || {}; abrirForm(); };
window.igAlternar = async function (id) {
  const r = (estado.reglas || []).find(x => x.id === id); if (!r) return;
  try { await saveInstagramRegla({ ...r, activa: !r.activa }); await window.cargarInstagram(); } catch (e) { aviso(e.message, true); }
};

window.igElegirPost = async function () {
  $('igPostsGrid').innerHTML = '<p class="text-muted text-sm">Cargando tus últimas publicaciones…</p>';
  try {
    const { posts } = await getInstagramPosts();
    $('igPostsGrid').innerHTML = `<div class="ig-post" onclick="igUsarPost('','')"><div class="ig-post-img" style="display:flex;align-items:center;justify-content:center;font-size:24px;">∞</div><div class="ig-sub">Todos</div></div>` +
      posts.map(p => `<div class="ig-post" onclick="igUsarPost('${esc(p.id)}','${esc((p.caption || p.tipo || 'Post').replace(/['\n]/g, ' ').slice(0, 60))}')">
        <div class="ig-post-img">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : ''}</div><div class="ig-sub">${esc(p.caption || p.tipo)}</div></div>`).join('');
  } catch (e) { $('igPostsGrid').innerHTML = ''; aviso(e.message, true); }
};

window.igUsarPost = function (id, info) {
  $('igFMediaId').value = id; $('igFMediaInfo').value = info;
  $('igFMediaTxt').textContent = id ? '📌 ' + info : '📌 Todos los posts y reels';
  $('igPostsGrid').innerHTML = '';
};

window.igReparar = async function () {
  const el = $('igReparoRes'); el.textContent = 'Consultando a Instagram…';
  try {
    const r = await repararSuscripcionInstagram();
    const f = a => (a && a.length ? a.join(', ') : 'ninguno');
    const ap = r.app || {};
    const appHtml = ap.ok ? `<br><b>Avisos de la app (Meta):</b> estaban <b>${esc(f(ap.camposAntes))}</b>` + (ap.faltaban && ap.faltaban.length ? ` · faltaban <b>${esc(ap.faltaban.join(', '))}</b> → ${ap.reparado ? '<b style="color:#86efac;">agregados</b>' : '<b style="color:#fca5a5;">no se pudo: ' + esc(ap.error) + '</b>'}` : ' · <b style="color:#86efac;">completos</b>') : `<br><b style="color:#fca5a5;">Avisos de la app: ${esc(ap.error || 'sin dato')}</b>`;
    const fb = r.facebook || {};
    const fbHtml = fb.conectada ? `<br><b>Facebook (página ${esc(fb.pageId)}):</b> ` + (fb.consultaOk ? `suscripta a <b>${esc(f(fb.campos))}</b>` + (['feed', 'messages', 'messaging_postbacks'].filter(c => !(fb.campos || []).includes(c)).length ? ` · faltan <b>${esc(['feed', 'messages', 'messaging_postbacks'].filter(c => !(fb.campos || []).includes(c)).join(', '))}</b> (activalos con "Añadir suscripciones" en Meta)` : ' · <b style="color:#86efac;">completos</b>') : `<b style="color:#fca5a5;">no pude consultar: ${esc(fb.error)}</b>`) + (fb.ultimoAviso ? ` · último aviso recibido: <b>${esc(new Date(fb.ultimoAviso.t).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'medium' }))}</b>` : ' · <b style="color:#fca5a5;">todavía no llegó ningún aviso de Facebook</b>') : '<br><b>Facebook:</b> sin página conectada.';
    const tk = fb.token;
    const tkHtml = !fb.conectada ? '' : !tk ? '' : tk.ok
      ? `<br><b>Token de la página (lo informa Facebook):</b> ${tk.valido ? 'válido' : '<b style="color:#fca5a5;">INVÁLIDO</b>'} · tipo <b>${esc(tk.tipo || '?')}</b> · vence: <b>${tk.expira ? esc(new Date(tk.expira * 1000).toLocaleString('es-AR')) : 'no vence'}</b><br>Permisos que trae: <b>${esc(f(tk.scopes))}</b><br>` + (tk.faltan && tk.faltan.length ? `<b style="color:#fca5a5;">Le faltan: ${esc(tk.faltan.join(', '))}</b>` : '<b style="color:#86efac;">Trae todos los permisos necesarios.</b>')
      : `<br><b style="color:#fca5a5;">Token de la página: ${esc(tk.error)}</b>`;
    el.innerHTML = `${r.consultaOk ? '' : '<b style="color:#fca5a5;">No pude consultar: ' + esc(r.errorConsulta) + '</b><br>'}Estaba suscripta a: <b>${esc(f(r.camposAntes))}</b><br>` +
      (r.faltaban && r.faltaban.length ? `Faltaban: <b>${esc(r.faltaban.join(', '))}</b> → ${r.reparoOk ? '<b style="color:#86efac;">reparado</b>' : '<b style="color:#fca5a5;">no se pudo: ' + esc(r.errorReparo) + '</b>'}<br>Ahora: <b>${esc(f(r.camposDespues))}</b>` : '<b style="color:#86efac;">No faltaba ninguno.</b>') + appHtml + fbHtml + tkHtml;
  } catch (e) { el.innerHTML = '<b style="color:#fca5a5;">' + esc(e.message) + '</b>'; }
};


// ── Facebook ──────────────────────────────────────────────────
function pintarFb() {
  const f = (estado && estado.facebook) || {};
  const el = $('igFbEstado'); if (!el) return;
  const ua = f.ultimoAviso;
  const avisoHtml = ua ? `<br>Último aviso de Facebook recibido: <b>${esc(new Date(ua.t).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'medium' }))}</b> (${esc((ua.campos || []).join(', '))})${ua.reconocida ? '' : ' · <i>de prueba o de otra página</i>'}` : '<br><b style="color:#fca5a5;">Todavía no llegó ningún aviso de Facebook.</b> Si ya activaste feed en Meta, comentá o usá el botón Test y recargá esta pantalla.';
  el.innerHTML = (f.conectada ? `<b style="color:#86efac;">Conectada:</b> ${esc(f.pageName || f.pageId)}` : 'Todavía no está conectada la página de Facebook.') + avisoHtml;
  $('igFbBtnDesconectar').style.display = f.conectada ? '' : 'none';
}
window.igConectarFb = async function () {
  const el = $('igFbRes'); el.textContent = 'Conectando con Facebook…';
  try {
    const r = await conectarFacebook($('igFbPageId').value.trim(), $('igFbPageToken').value.trim(), $('igFbAppId').value.trim()); $('igFbPageToken').value = '';
    const tk = r.token;
    const f2 = a => (a && a.length ? a.join(', ') : 'ninguno');
    const susHtml = r.suscripcion === 'ok' ? '<b style="color:#86efac;">suscripta desde acá</b>' : (String(r.suscripcion).startsWith('pendiente') ? 'se suscribió desde Meta (con "Añadir suscripciones"); desde acá no se puede porque el token no trae <b>pages_manage_metadata</b>' : '<b style="color:#fca5a5;">' + esc(r.suscripcion) + '</b>');
    const tkHtml = !tk ? '' : tk.ok
      ? `<br>Permisos que trae el token (lo informa Facebook): <b>${esc(f2(tk.scopes))}</b><br>` + (tk.faltan && tk.faltan.length ? `<b style="color:#fca5a5;">Le faltan: ${esc(tk.faltan.join(', '))}</b>` : '<b style="color:#86efac;">Trae todos los permisos necesarios.</b>') + `<br>Prueba real de lectura de publicaciones: ` + (tk.lecturaOk === true ? '<b style="color:#86efac;">funciona</b>' : tk.lecturaOk === false ? `<b style="color:#fca5a5;">falla</b> (${esc(tk.lecturaError)})` : 'sin datos') + `<br>Prueba real de lectura de comentarios: ` + (tk.comentariosOk === true ? '<b style="color:#86efac;">funciona</b>' : tk.comentariosOk === false ? `<b style="color:#fca5a5;">falla</b> (${esc(tk.comentariosError)})` : 'sin datos')
      : `<br><span style="color:#fca5a5;">${esc(tk.error)}</span>`;
    const avisoHtml = r.ultimoAviso ? ' · Los avisos de Facebook ya llegan al sistema.' : ' · Todavía no llegó ningún aviso de Facebook (probá el botón Test de Meta).';
    el.innerHTML = `<b style="color:#86efac;">Página conectada: ${esc(r.pageName || r.pageId)}.</b> Avisos de la página: ${susHtml}.${avisoHtml}${tkHtml}`;
    await window.cargarInstagram();
  } catch (e) { el.innerHTML = '<b style="color:#fca5a5;">' + esc(e.message) + '</b>'; }
};
window.igDesconectarFb = async function () {
  if (!confirm('¿Desconectar la página de Facebook? Las reglas de Facebook dejan de responder.')) return;
  try { await desconectarFacebook(); $('igFbRes').textContent = 'Desconectada.'; await window.cargarInstagram(); } catch (e) { aviso(e.message, true); }
};
window.igElegirPostFb = async function () {
  $('igFbNota').style.display = 'none';
  $('igFbGrid').innerHTML = '<p class="text-muted text-sm">Cargando las publicaciones de la página…</p>';
  try {
    const { posts, vistos, aviso } = await getFacebookPosts();
    const todas = `<div class="ig-post" onclick="igUsarPostFb('','')"><div class="ig-post-img" style="display:flex;align-items:center;justify-content:center;font-size:24px;">∞</div><div class="ig-sub">Todas</div></div>`;
    const conImg = (posts || []).map(p => `<div class="ig-post" onclick="igUsarPostFb('${esc(p.id)}','${esc((p.caption || 'Publicación').replace(/['\n]/g, ' ').slice(0, 60))}')">
        <div class="ig-post-img">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : ''}</div><div class="ig-sub">${esc(p.caption || 'Publicación')}</div></div>`).join('');
    const vistosHtml = (vistos || []).map(p => {
      const info = `Publicación con ${p.n} comentario${p.n === 1 ? '' : 's'} · último: ${p.ult || '—'}`;
      return `<div class="ig-post" onclick="igUsarPostFb('${esc(p.id)}','${esc(info.replace(/['\n]/g, ' ').slice(0, 130))}')">
        <div class="ig-post-img" style="display:flex;align-items:center;justify-content:center;font-size:22px;">💬 ${p.n}</div><div class="ig-sub">Último: “${esc(p.ult || '—')}”<br>${esc(new Date(p.t).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }))}</div></div>`;
    }).join('');
    $('igFbGrid').innerHTML = todas + conImg + vistosHtml;
    const sinLista = !(posts || []).length;
    const causa = sinLista ? `<b style="color:#fca5a5;">Facebook no deja leer las publicaciones de la página con el token que está cargado.</b>${aviso ? ' (' + esc(aviso) + ')' : ''} Falta el permiso <b>pages_read_engagement</b> en el <b>token de la página</b> (agregarlo a la app no alcanza: el token tiene que generarse de nuevo aceptándolo). Mientras tanto la regla funciona con <b>"Todas las publicaciones"</b> y la palabra clave.` : '';
    const sugeridas = sinLista && vistosHtml ? ' Debajo podés elegir una publicación donde ya llegaron comentarios.' : '';
    const nota = causa + sugeridas;
    const n = $('igFbNota'); n.innerHTML = nota; n.style.display = nota ? '' : 'none';   // un solo cartel, se reemplaza en cada clic
  } catch (e) { $('igFbGrid').innerHTML = ''; aviso(e.message, true); }
};
window.igUsarPostFb = function (id, info) {
  $('igFFbId').value = id; $('igFFbInfo').value = info;
  $('igFFbTxt').textContent = id ? '📌 ' + info : '📌 Todas las publicaciones de la página';
  $('igFbGrid').innerHTML = ''; $('igFbNota').style.display = 'none';
};

window.igConectarFbOAuth = async function () {
  const el = $('igFbOAuthRes'); el.textContent = 'Preparando la conexión…';
  try {
    const appId = ($('igFbAppId2').value || $('igFbAppId').value || '').trim();
    const r = await getFacebookOAuth(appId);
    el.innerHTML = 'App verificada: <b>' + esc(r.appNombre || r.appId) + '</b> (' + esc(r.appId) + '). Te llevo a Facebook. Elegí la página <b>Aquí Vaneh</b> y aceptá todos los permisos. Si Facebook dice que la dirección de retorno no es válida, pegá esta en Meta → Inicio de sesión con Facebook → <i>URI de redireccionamiento de OAuth válidos</i>: <b style="word-break:break-all;">' + esc(r.redirect) + '</b>';
    setTimeout(() => { window.location.href = r.url; }, 1800);
  } catch (e) { el.innerHTML = '<b style="color:#fca5a5;">' + esc(e.message) + '</b>'; }
};
