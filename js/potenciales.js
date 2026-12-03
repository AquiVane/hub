// "Potenciales redes sociales" dentro del CRM: lista de quienes comentaron o escribieron por privado (Instagram/Facebook),
// con etiqueta "Potencial cliente", seguimiento, Excel y los Excel semanales que genera el sistema solo.
import { getPotenciales, getPotencialSemana, sincronizarPotenciales, actualizarPotencial, potencialAlCrm, conversacionPotencial, mensajePotencial, completarEtapasPotenciales } from './data.js?v=44';

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = id => document.getElementById(id);
let items = [], semanas = [], pag = 1, cargado = false;
const POR_PAG = 100;
const SEGUIMIENTO = [['nuevo', 'Nuevo'], ['contactado', 'Contactado'], ['interesado', 'Interesado'], ['cliente', 'Ya es cliente'], ['descartado', 'Descartado']];

function cargarXLSX() {
  if (window.XLSX) return Promise.resolve();
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = res; s.onerror = () => rej(new Error('No se pudo cargar el generador de Excel.')); document.head.appendChild(s); });
}
const CAB = ['Usuario', 'Nombre', 'Canal', 'Automatización (producto de interés)', 'Publicación', 'Primer contacto', 'Último contacto', 'Interacciones', 'Último texto', 'Estado del mensaje', '¿Se le envió el 1er mensaje?', '¿Contestó?', '¿Terminó la automatización?', 'Etapa', '¿Chat abierto?', 'Revisar (comentó y no hay chat)', 'Seguimiento', 'Etiqueta', 'Email', 'Nota', 'Perfil'];
const segTxt = v => (SEGUIMIENTO.find(x => x[0] === v) || [0, 'Nuevo'])[1];
const fila = f => [f.usuario ? '@' + f.usuario : '', f.nombre, f.canal, f.automatizacion, f.publicacion, f.primerContacto, f.ultimoContacto, f.interacciones, f.texto, f.estadoMensaje, f.primerDm || '', f.contesto || '', f.termino || '', f.etapa || '', f.chatAbierto || '', f.motivoSinChat || '', segTxt(f.seguimiento), f.etiqueta, f.email, f.nota, f.instagram];
async function bajarExcel(filas, nombre, hoja) {
  await cargarXLSX();
  const ws = XLSX.utils.aoa_to_sheet([CAB, ...filas.map(fila)]);
  ws['!cols'] = [20, 24, 20, 30, 28, 17, 17, 12, 40, 26, 18, 12, 16, 40, 12, 42, 14, 18, 26, 30, 36].map(w => ({ wch: w }));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, hoja.slice(0, 31));
  XLSX.writeFile(wb, nombre);
}
const hoy = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
function aviso(t, err) { const el = $('potMsg'); if (!el) return; el.textContent = t || ''; el.style.color = err ? '#ef4444' : 'var(--text-muted)'; }

window.potExportar = async function () {
  aviso('Preparando el Excel…');
  try { const d = await getPotenciales(); await bajarExcel(d.items, `potenciales-redes-sociales-${hoy()}.xlsx`, 'Potenciales redes sociales'); aviso(`Listo: ${d.items.length} personas.`); }
  catch (e) { aviso(e.message || 'No se pudo exportar.', true); }
};
window.potSemanaExcel = async function (id) {
  aviso('Preparando el Excel de la semana…');
  try { const sem = await getPotencialSemana(id); await bajarExcel(sem.filas || [], `potenciales-redes-sociales-semana-${sem.desde}-a-${sem.hasta}.xlsx`, 'Semana ' + sem.hasta); aviso(`Listo: ${(sem.filas || []).length} personas.`); }
  catch (e) { aviso(e.message || 'No se pudo bajar esa semana.', true); }
};
window.potGenerarSemana = async function () {
  aviso('Generando el Excel de los últimos 7 días…');
  try { await sincronizarPotenciales(); await window.cargarPotenciales(true); aviso('Listo: el Excel de la semana quedó guardado abajo.'); }
  catch (e) { aviso(e.message || 'No se pudo generar.', true); }
};

function filtrados() {
  const q = ($('potQ')?.value || '').toLowerCase().trim(), canal = $('potCanal')?.value || '', auto = $('potAuto')?.value || '', seg = $('potSeg')?.value || '', et = $('potEtapa')?.value || '';
  return items.filter(f => (!q || [f.usuario, f.nombre, f.automatizacion, f.nota, f.email].join(' ').toLowerCase().includes(q)) && (!canal || (f.canal || '').includes(canal)) && (!auto || f.automatizacion === auto) && (!seg || f.seguimiento === seg) && (!et || (et === 'mitad' ? f.cortada : et === 'termino' ? f.termino === 'Sí' : et === 'sinchat' ? f.sinChat : et === 'sinmsg' ? (f.primerDm || '').startsWith('No') || f.etapa === 'Sin mensaje automático' : true)));
}
function pintar() {
  const l = filtrados();
  const autos = [...new Set(items.map(f => f.automatizacion).filter(Boolean))].sort();
  const selA = $('potAuto'); if (selA && selA.options.length <= 1) autos.forEach(a => selA.add(new Option(a, a)));
  $('potConteo').textContent = `${l.length} de ${items.length} personas`;
  $('potTabla').innerHTML = l.length ? `<table class="data-table pot-tabla"><thead><tr><th>Usuario</th><th>Nombre</th><th>Canal</th><th>Automatización</th><th>¿Hasta dónde llegó?</th><th>Último contacto</th><th>Seguimiento</th><th>Nota</th><th></th></tr></thead><tbody>
    ${l.slice(0, pag * POR_PAG).map(f => `<tr><td data-l="Usuario"><a href="${esc(f.instagram)}" target="_blank" rel="noopener" style="font-weight:600;">@${esc(f.usuario)}</a><div><span class="pot-chip">${esc(f.etiqueta)}</span></div></td>
      <td data-l="Nombre">${esc(f.nombre) || '<span class="text-muted">—</span>'}</td><td data-l="Canal" style="font-size:12px;">${esc(f.canal)}</td><td data-l="Automatización" style="font-size:12px;">${esc(f.automatizacion) || '—'}${f.publicacion ? `<div class="text-muted" style="font-size:11px;">${esc(f.publicacion)}</div>` : ''}</td>
      <td data-l="Etapa" style="font-size:12px;"><span style="font-weight:700;color:${f.cortada ? '#f59e0b' : f.termino === 'Sí' ? '#22c55e' : 'inherit'};">${esc(f.etapa) || '—'}</span><div class="text-muted" style="font-size:11px;">1er mensaje: ${esc(f.primerDm) || '—'} · Contestó: ${esc(f.contesto) || '—'} · Chat abierto: ${esc(f.chatAbierto) || '—'}</div>${f.sinChat ? `<div style="font-size:11px;font-weight:700;color:#ef4444;">⚠ ${esc(f.motivoSinChat)}</div>` : ''}</td>
      <td data-l="Último contacto" style="font-size:12px;white-space:nowrap;">${esc(f.ultimoContacto)}</td>
      <td data-l="Seguimiento"><select class="form-control" style="font-size:12px;padding:4px 6px;" onchange="potCambiar('${esc(f.usuario)}','es',this.value)">${SEGUIMIENTO.map(([v, t]) => `<option value="${v}"${f.seguimiento === v ? ' selected' : ''}>${t}</option>`).join('')}</select></td>
      <td data-l="Nota"><input class="form-control" style="font-size:12px;padding:4px 6px;min-width:150px;" value="${esc(f.nota)}" placeholder="Nota…" onchange="potCambiar('${esc(f.usuario)}','nt',this.value)"></td>
      <td data-l=""><button class="btn btn-primary btn-sm" style="margin-bottom:4px;" onclick="potChat('${esc(f.usuario)}')">💬 Escribir</button><br>${f.alCrm ? '<span class="text-muted" style="font-size:12px;">✓ En el CRM</span>' : `<button class="btn btn-secondary btn-sm" onclick="potAlCrm('${esc(f.usuario)}', this)">Pasar al CRM</button>`}</td></tr>`).join('')}</tbody></table>` : '<div class="empty-state"><p>No hay personas con estos filtros.</p></div>';
  $('potMas').style.display = l.length > pag * POR_PAG ? '' : 'none';
}
window.potFiltrar = function () { pag = 1; pintar(); };
window.potMas = function () { pag++; pintar(); };
window.potCambiar = async function (usuario, campo, valor) {
  const f = items.find(x => x.usuario === usuario); if (f) { if (campo === 'es') f.seguimiento = valor; else f.nota = valor; }
  try { await actualizarPotencial({ usuario, [campo]: valor }); aviso('Guardado.'); } catch (e) { aviso(e.message || 'No se pudo guardar.', true); }
};
window.potAlCrm = async function (usuario, btn) {
  btn.disabled = true;
  try { const r = await potencialAlCrm(usuario); const f = items.find(x => x.usuario === usuario); if (f) f.alCrm = true; aviso(r.yaEstaba ? 'Ya estaba en el CRM.' : 'Listo: quedó en el tablero principal del CRM (columna "potencial") con la etiqueta Potencial cliente.'); pintar(); }
  catch (e) { btn.disabled = false; aviso(e.message || 'No se pudo pasar al CRM.', true); }
};

function pintarSemanas() {
  $('potSemanas').innerHTML = semanas.length ? semanas.map(s => `<div class="pot-sem"><div><strong>Semana ${esc(s.desde)} → ${esc(s.hasta)}</strong><div class="text-muted" style="font-size:12px;">${s.total} personas · ${s.nuevos} nuevas</div></div><button class="btn btn-secondary btn-sm" onclick="potSemanaExcel('${esc(s.id)}')">⬇ Excel</button></div>`).join('') : '<p class="text-muted text-sm" style="margin:0;">Todavía no hay Excel semanales. Se generan solos todos los lunes; si querés ver uno ahora, tocá "Generar el de esta semana".</p>';
}

window.cargarPotenciales = async function (forzar) {
  if (cargado && !forzar) { pintar(); return; }
  $('potTabla').innerHTML = '<p class="text-muted text-sm">Cargando…</p>';
  try { const d = await getPotenciales(); items = d.items || []; semanas = d.semanas || []; cargado = true; pag = 1; pintar(); pintarSemanas(); const n = $('crmRedesConteo'); if (n) n.textContent = ` (${d.total || items.length})`; if (d.sinEtapa > 0) completarEnSegundoPlano(); }
  catch (e) { $('potTabla').innerHTML = `<p style="color:#ef4444;">${esc(e.message || 'No se pudo cargar.')}</p>`; }
};

// Los contactos viejos todavía sin etapa se completan de a tandas, sin frenar la lista; al terminar se refresca sola.
let completando = false;
async function completarEnSegundoPlano() {
  if (completando) return; completando = true;
  try {
    for (let i = 0; i < 8; i++) { const r = await completarEtapasPotenciales(); if (!r.hechos || !r.quedan) break; }
    const d = await getPotenciales(); items = d.items || items; pintar();
  } catch { /* si falla, se reintenta la próxima vez que se abra */ }
  completando = false;
}

// Pestañas arriba del CRM: tablero principal (email marketing y demás) | Potenciales redes sociales | Prospección
window.crmVista = function (v) {
  const vistas = { principal: 'crmPrincipal', redes: 'crmRedes', prospeccion: 'crmProspeccion' }, tabs = { principal: 'crmTabPrincipal', redes: 'crmTabRedes', prospeccion: 'crmTabProsp' };
  Object.keys(vistas).forEach(k => { $(vistas[k]).classList.toggle('hidden', k !== v); $(tabs[k]).classList.toggle('active', k === v); });
  if (v === 'redes') window.cargarPotenciales();
  if (v === 'prospeccion' && window.cargarProspeccion) window.cargarProspeccion();
};

// ── Chat: escribirle a la persona desde el Hub (le llega por DM de Instagram) ─────────────────────
// Carrera abierta/cerrada rápido: cada apertura/cierre invalida la anterior (chatSeq). Una respuesta tardía NUNCA escribe en el chat que está
// abierto ahora, y el cuadro de texto queda bloqueado hasta que el historial se valida contra el MISMO contacto y canal.
let chatSeq = 0;            // número de la apertura vigente; cerrar también lo incrementa
let chatCtx = null;         // { usuario, uid, canal, seq } solo cuando el historial ya se validó
const normU = u => String(u || '').toLowerCase().replace(/^@/, '');
const hora = t => { try { return new Date(t).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
function burbujas(lista) {
  return lista.length ? lista.map(m => `<div style="display:flex;justify-content:${m.yo ? 'flex-end' : 'flex-start'};"><div style="max-width:82%;padding:8px 11px;border-radius:12px;font-size:13px;white-space:pre-wrap;word-break:break-word;${m.yo ? 'background:#1A4DAA;color:#fff;' : 'background:rgba(127,127,127,.22);'}">${esc(m.texto)}<div style="font-size:10px;opacity:.7;margin-top:3px;">${esc(hora(m.t))}</div></div></div>`).join('') : '';
}
function bloquearChat(bloqueado) { const b = $('potChatBtn'), t = $('potChatTexto'); if (b) b.disabled = bloqueado; if (t) t.disabled = bloqueado; }
const chatVigente = seq => seq === chatSeq && !$('potChatModal').classList.contains('hidden');
function hiloMensaje(html, color) { $('potChatHilo').innerHTML = `<p style="margin:0;font-size:13px;${color ? 'color:' + color + ';' : 'color:var(--text-muted);'}">${html}</p>`; }

window.potChat = async function (usuario) {
  const seq = ++chatSeq; chatCtx = null;                       // invalida cualquier carga o envío anterior
  const u = normU(usuario);
  const f = items.find(x => normU(x.usuario) === u) || {};
  $('potChatTitulo').textContent = '@' + u + (f.nombre ? ' · ' + f.nombre : '');
  $('potChatInfo').textContent = f.etapa ? 'Etapa: ' + f.etapa : '';
  $('potChatTexto').value = ''; $('potChatErr').textContent = '';
  $('potChatHilo').dataset.usuario = u; $('potChatHilo').dataset.canal = '';
  hiloMensaje('Cargando la conversación…');                     // nunca queda el historial de otro contacto a la vista
  bloquearChat(true);
  $('potChatModal').classList.remove('hidden');
  let r;
  try { r = await conversacionPotencial(u); }
  catch (e) { if (!chatVigente(seq)) return; hiloMensaje(esc(e.message || 'No se pudo cargar la conversación.') + ' No se puede escribir hasta que cargue bien: cerrá y volvé a abrir el chat.', '#ef4444'); return; }
  if (!chatVigente(seq)) return;                                // llegó tarde: el chat ya es otro (o está cerrado) -> se descarta
  // Validación: el historial tiene que ser de ESTE contacto y de Instagram.
  if (normU(r.usuario) !== u || (r.canal && r.canal !== 'instagram')) { hiloMensaje('No pude confirmar que esta conversación sea de @' + esc(u) + '. No se muestra ni se puede escribir: cerrá y volvé a abrir el chat.', '#ef4444'); return; }
  $('potChatHilo').dataset.canal = r.canal || 'instagram';
  if (r.sinId || r.sinConversacion) { hiloMensaje(r.sinId ? 'Todavía no hay una conversación con esta persona (solo comentó y nunca se abrió un chat). Se habilita apenas escriba o toque un botón.' : 'No hay mensajes con esta persona todavía.'); if (r.sinId) return; }
  else $('potChatHilo').innerHTML = burbujas(r.mensajes || []) || '<p class="text-muted text-sm" style="margin:0;">Sin mensajes todavía.</p>';
  chatCtx = { usuario: u, uid: r.uid || '', canal: r.canal || 'instagram', seq };
  bloquearChat(false);
  const h = $('potChatHilo'); h.scrollTop = h.scrollHeight;
};
window.potChatCerrar = function () { chatSeq++; chatCtx = null; $('potChatModal').classList.add('hidden'); $('potChatHilo').innerHTML = ''; $('potChatHilo').dataset.usuario = ''; $('potChatTexto').value = ''; bloquearChat(true); };
window.potChatEnviar = async function () {
  const ctx = chatCtx, texto = $('potChatTexto').value.trim();
  // Revalida el destino: el historial en pantalla tiene que ser del mismo contacto y canal que el chat vigente.
  if (!ctx || ctx.seq !== chatSeq || $('potChatHilo').dataset.usuario !== ctx.usuario || $('potChatHilo').dataset.canal !== ctx.canal) { $('potChatErr').textContent = 'Este chat todavía no está validado. Cerralo y abrilo de nuevo.'; return; }
  if (!texto) { $('potChatErr').textContent = 'Escribí el mensaje.'; return; }
  bloquearChat(true); $('potChatErr').textContent = '';
  const seq = ctx.seq;
  try {
    const r = await mensajePotencial(ctx.usuario, texto, ctx.uid, ctx.canal);
    const f = items.find(x => normU(x.usuario) === ctx.usuario); if (f && (!f.seguimiento || f.seguimiento === 'nuevo')) { f.seguimiento = 'contactado'; pintar(); }
    if (!chatVigente(seq)) { aviso('Mensaje enviado a @' + ctx.usuario + '.'); return; }   // cambiaste de chat mientras se enviaba: no se toca el chat actual
    const h = $('potChatHilo'); if (h.querySelector('p')) h.innerHTML = '';
    h.insertAdjacentHTML('beforeend', burbujas([r.mensaje])); h.scrollTop = h.scrollHeight;
    $('potChatTexto').value = '';
    aviso('Mensaje enviado: le llegó por Instagram.');
  } catch (e) { if (chatVigente(seq)) $('potChatErr').textContent = e.message || 'No se pudo enviar.'; }
  if (chatVigente(seq)) bloquearChat(false);
};
