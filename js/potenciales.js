// "Potenciales redes sociales" dentro del CRM: lista de quienes comentaron o escribieron por privado (Instagram/Facebook),
// con etiqueta "Potencial cliente", seguimiento, Excel y los Excel semanales que genera el sistema solo.
import { reconciliar, leerConfirmados, guardarConfirmados, anotarConfirmado, anotarPendiente, quitarPendiente, leerPendientes, pendientesParaReenviar, anotarNotaConfirmada, leerNotasConfirmadas, limpiarNotasConfirmadas, notaVisible } from './potenciales-sync.js?v=3';
import { getPotenciales, getPotencialSemana, sincronizarPotenciales, actualizarPotencial, potencialAlCrm, conversacionPotencial, mensajePotencial, completarEtapasPotenciales } from './data.js?v=67';

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = id => document.getElementById(id);
let items = [], semanas = [], pag = 1, cargado = false;
// Cambios en vuelo o que fallaron, por persona y campo ('usuario|es'). Un cambio solo cuenta como GUARDADO cuando el servidor lo confirma:
// hasta entonces la fila dice «sin confirmar» y, si falla, vuelve al valor confirmado con un botón para reintentar.
const ops = new Map(); let seq = 0;
const opDe = (u, c) => ops.get(u + '|' + c);
const opsDe = u => [...ops].filter(([k]) => k.startsWith(u + '|')).map(([, v]) => v);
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
  return items.filter(f => (!q || [f.usuario, ...(f.claves || []), f.nombre, f.automatizacion, f.nota, f.email].join(' ').toLowerCase().includes(q)) && (!canal || (f.canal || '').includes(canal)) && (!auto || f.automatizacion === auto) && (!seg || f.seguimiento === seg) && (!et || (et === 'mitad' ? f.cortada : et === 'termino' ? f.termino === 'Sí' : et === 'sinchat' ? f.sinChat : et === 'sinmsg' ? (f.primerDm || '').startsWith('No') || f.etapa === 'Sin mensaje automático' : true)));
}
const valorMostrado = (f, campo) => { const o = opDe(f.usuario, campo); if (o) return o.valor; return campo === 'es' ? f.seguimiento : notaVisible(f, leerNotasConfirmadas()[f.usuario]); };
const NOMBRE_CAMPO = { es: 'seguimiento', nt: 'nota' };
function origenesHtml(f) {
  const o = f.origenes || [];
  if (o.length < 2) return '';
  return `<div class="pot-orig" title="La misma persona aparece por más de un origen: el seguimiento es uno solo para todos.">↔ Misma persona: ${o.map(x => `@${esc(x.usuario)} (${esc(x.canal || '—')})`).join(' · ')}</div>`;
}
function estadoHtml(f) {
  const l = opsDe(f.usuario), pend = l.find(x => x.estado === 'pend'), fallo = l.find(x => x.estado === 'fallo');
  const rotulo = o => o.campo === 'es' ? '«' + segTxt(o.valor) + '»' : 'la nota';
  const partes = [];
  if (pend) partes.push(`<span class="pot-est pot-est-pend">⏳ Guardando ${esc(rotulo(pend))}… sin confirmar</span>`);
  if (fallo) partes.push(`<span class="pot-est pot-est-fallo">✗ No se guardó ${esc(rotulo(fallo))}: ${esc(fallo.error)}</span> <button class="btn btn-secondary btn-sm" onclick="potReintentar('${esc(f.usuario)}','${fallo.campo}')">Reintentar</button>`);
  if (!partes.length && f.confirmadoEn) partes.push(`<span class="pot-est pot-est-ok">✓ Confirmado ${esc(hora(f.confirmadoEn))}</span>`);
  if (f.dmHub) partes.push(`<span class="pot-est pot-est-dm">✉ DM enviado desde el Hub ${esc(hora(f.dmHub))}</span>`);
  return partes.join('<br>');
}
// Repinta SOLO el estado de una fila (no toca el resto, así no se pierde lo que se está escribiendo en otra).
function pintarFila(usuario) {
  const f = items.find(x => x.usuario === usuario); if (!f) return;
  const td = document.querySelector(`#potTabla td[data-pu="${CSS.escape(usuario)}"]`); if (!td) return;
  const sel = td.querySelector('select'); if (sel) sel.value = valorMostrado(f, 'es');
  const inp = td.parentElement.querySelector('input'); if (inp && document.activeElement !== inp) inp.value = valorMostrado(f, 'nt');
  td.querySelector('.pot-est-caja').innerHTML = estadoHtml(f);
}
function pintar() {
  const l = filtrados();
  const autos = [...new Set(items.map(f => f.automatizacion).filter(Boolean))].sort();
  const selA = $('potAuto'); if (selA && selA.options.length <= 1) autos.forEach(a => selA.add(new Option(a, a)));
  $('potConteo').textContent = `${l.length} de ${items.length} personas`;
  $('potTabla').innerHTML = l.length ? `<table class="data-table pot-tabla"><thead><tr><th>Usuario</th><th>Nombre</th><th>Canal</th><th>Automatización</th><th>¿Hasta dónde llegó?</th><th>Último contacto</th><th>Seguimiento</th><th>Nota</th><th></th></tr></thead><tbody>
    ${l.slice(0, pag * POR_PAG).map(f => `<tr><td data-l="Usuario"><a href="${esc(f.instagram)}" target="_blank" rel="noopener" style="font-weight:600;">@${esc(f.usuario)}</a><div><span class="pot-chip">${esc(f.etiqueta)}</span></div>${origenesHtml(f)}</td>
      <td data-l="Nombre">${esc(f.nombre) || '<span class="text-muted">—</span>'}</td><td data-l="Canal" style="font-size:12px;">${esc(f.canal)}</td><td data-l="Automatización" style="font-size:12px;">${esc(f.automatizacion) || '—'}${f.publicacion ? `<div class="text-muted" style="font-size:11px;">${esc(f.publicacion)}</div>` : ''}</td>
      <td data-l="Etapa" style="font-size:12px;"><span style="font-weight:700;color:${f.cortada ? '#f59e0b' : f.termino === 'Sí' ? '#22c55e' : 'inherit'};">${esc(f.etapa) || '—'}</span><div class="text-muted" style="font-size:11px;">1er mensaje: ${esc(f.primerDm) || '—'} · Contestó: ${esc(f.contesto) || '—'} · Chat abierto: ${esc(f.chatAbierto) || '—'}</div>${f.sinChat ? `<div style="font-size:11px;font-weight:700;color:#ef4444;">⚠ ${esc(f.motivoSinChat)}</div>` : ''}</td>
      <td data-l="Último contacto" style="font-size:12px;white-space:nowrap;">${esc(f.ultimoContacto)}</td>
      <td data-l="Seguimiento" data-pu="${esc(f.usuario)}"><select class="form-control" style="font-size:12px;padding:4px 6px;" onchange="potCambiar('${esc(f.usuario)}','es',this.value)">${SEGUIMIENTO.map(([v, t]) => `<option value="${v}"${valorMostrado(f, 'es') === v ? ' selected' : ''}>${t}</option>`).join('')}</select><div class="pot-est-caja">${estadoHtml(f)}</div></td>
      <td data-l="Nota"><input class="form-control" style="font-size:12px;padding:4px 6px;min-width:150px;" value="${esc(valorMostrado(f, 'nt'))}" placeholder="Nota…" maxlength="120" onchange="potCambiar('${esc(f.usuario)}','nt',this.value)"></td>
      <td data-l=""><button class="btn btn-primary btn-sm" style="margin-bottom:4px;" onclick="potChat('${esc(f.usuario)}')">💬 Escribir</button><br>${f.alCrm ? `<span class="text-muted" style="font-size:12px;">✓ En el CRM${f.crmNumero ? ' · #' + esc(f.crmNumero) : ''}</span>` : `<button class="btn btn-secondary btn-sm" onclick="potAlCrm('${esc(f.usuario)}', this)">Pasar al CRM</button>`}</td></tr>`).join('')}</tbody></table>` : '<div class="empty-state"><p>No hay personas con estos filtros.</p></div>';
  $('potMas').style.display = l.length > pag * POR_PAG ? '' : 'none';
}
window.potFiltrar = function () { pag = 1; pintar(); };
window.potMas = function () { pag++; pintar(); };
// Un cambio por campo y persona viaja de a UNO: si se edita mientras el anterior sigue en camino, no se manda en paralelo (el servidor podía recibir
// primero el nuevo y después el viejo, y quedaba el viejo): se espera a que termine y se manda solo lo último escrito.
async function guardarOp(usuario, campo) {
  const o = opDe(usuario, campo); if (!o) return;
  if (o.enVuelo) { o.sucio = true; o.estado = 'pend'; o.error = ''; pintarFila(usuario); return; }
  o.enVuelo = true; o.sucio = false; o.estado = 'pend'; o.error = '';
  const enviado = o.valor, mi = o.seq = ++seq; pintarFila(usuario);
  anotarPendiente(usuario, campo, enviado);   // por si la página se recarga o se corta la conexión antes de la respuesta (las NOTAS no se reenvían solas: ver reenviarPendientes)
  try {
    const r = await actualizarPotencial({ usuario, [campo]: enviado, ...(o.desde ? { desde: o.desde } : {}) });
    o.enVuelo = false;
    if (opDe(usuario, campo) !== o) return;
    if (o.sucio || o.valor !== enviado) return guardarOp(usuario, campo);   // se editó mientras viajaba: ahora sale lo último, después de esta respuesta
    // «Guardado» solo si el servidor confirma EXACTAMENTE lo enviado; si devolvió otra cosa, no se da por guardado y el borrador queda.
    if (campo === 'nt' && r?.item && String(r.item.nota || '') !== String(enviado)) { o.estado = 'fallo'; o.error = 'el servidor guardó otra versión de la nota (' + String(r.item.nota || '').slice(0, 40) + '…). Tu texto sigue acá: tocá «Reintentar».'; quitarPendiente(usuario, campo); pintarFila(usuario); aviso('La nota NO quedó confirmada tal cual la escribiste. Tu texto sigue en la fila.', true); return; }
    ops.delete(usuario + '|' + campo); quitarPendiente(usuario, campo);
    // Se anota lo confirmado en este dispositivo: si la lista, al recargar, no lo muestra, se repara solo (ver potenciales-sync.js).
    if (campo === 'es' && r?.item) { if (r.item.seguimiento === enviado) anotarConfirmado(usuario, enviado, r.item.confirmadoEn); else { const c = leerConfirmados(); delete c[usuario]; guardarConfirmados(c); } }
    if (campo === 'nt' && r?.item) anotarNotaConfirmada(usuario, r.item.nota, r.item.notaEn);
    const i = items.findIndex(x => x.usuario === usuario);
    if (i >= 0 && r?.item) items[i] = { ...items[i], ...r.item };   // lo que vale es lo que confirmó el servidor (aplica a TODOS los orígenes de la persona)
    pintarFila(usuario); aviso('Guardado y confirmado.');
  } catch (e) {
    o.enVuelo = false;
    if (opDe(usuario, campo) !== o) return;
    if (e && e.status) quitarPendiente(usuario, campo);   // el servidor RESPONDIÓ con un error: se le muestra a la persona, no se reenvía solo
    o.estado = 'fallo'; o.error = (e && e.message) || 'sin conexión';   // el borrador queda en la fila (valorMostrado lo sigue mostrando)
    pintarFila(usuario); aviso('No se pudo guardar: ese cambio NO quedó registrado. Tu texto sigue en la fila: usá «Reintentar».', true);
  }
}
window.potCambiar = function (usuario, campo, valor) {
  const f = items.find(x => x.usuario === usuario); if (!f) return;
  const k = usuario + '|' + campo, ex = ops.get(k);
  if (ex) { ex.valor = valor; ex.estado = 'pend'; ex.error = ''; }   // hay un cambio en vuelo o con error: se actualiza el MISMO borrador (no se pierde el estado de envío)
  else ops.set(k, { campo, valor, previo: campo === 'es' ? f.seguimiento : f.nota, estado: 'pend', error: '', seq: 0 });
  guardarOp(usuario, campo);
};
window.potReintentar = function (usuario, campo) { guardarOp(usuario, campo); };
window.potAlCrm = async function (usuario, btn) {
  btn.disabled = true;
  // El estado anterior se conserva hasta que el servidor confirme: «✓ En el CRM» aparece SOLO con la ficha real que devuelve el servidor (id y número);
  // si falla, el botón vuelve a estar disponible y no se marca nada.
  try {
    const r = await potencialAlCrm(usuario); const fi = r && r.ficha;
    if (!fi || !fi.id) throw new Error('El servidor no devolvió la ficha del CRM: no se marcó como pasada.');
    const f = items.find(x => x.usuario === usuario); if (f) { f.alCrm = true; f.crmId = fi.id; f.crmNumero = fi.numero; }
    if (window.leadsInvalidarCache) window.leadsInvalidarCache();   // el tablero del CRM vuelve a leer la lista (si no, seguía mostrando la copia de antes)
    aviso((r.yaEstaba ? 'Ya existía en el CRM' : 'Listo: quedó en el CRM') + ` como lead ${fi.numero ? '#' + fi.numero + ' ' : ''}«${fi.nombre || usuario}» (columna ${fi.columna || 'potencial'}). Buscala en CRM Leads por ${fi.numero ? '#' + fi.numero + ', ' : ''}nombre o @${fi.instagram || usuario}.`);
    pintar();
  }
  catch (e) { btn.disabled = false; aviso(e.message || 'No se pudo pasar al CRM.', true); }
};

function pintarSemanas() {
  $('potSemanas').innerHTML = semanas.length ? semanas.map(s => `<div class="pot-sem"><div><strong>Semana ${esc(s.desde)} → ${esc(s.hasta)}</strong><div class="text-muted" style="font-size:12px;">${s.total} personas · ${s.nuevos} nuevas</div></div><button class="btn btn-secondary btn-sm" onclick="potSemanaExcel('${esc(s.id)}')">⬇ Excel</button></div>`).join('') : '<p class="text-muted text-sm" style="margin:0;">Todavía no hay Excel semanales. Se generan solos todos los lunes; si querés ver uno ahora, tocá "Generar el de esta semana".</p>';
}

// Cambios que el servidor YA había confirmado pero la lista no muestra (copia vieja o escritura pisada): se vuelven a aplicar una vez por carga.
const sanados = new Set();
// Cambios que se mandaron y nunca llegaron a confirmarse (recarga a mitad de camino, corte de conexión): se reenvían al abrir la lista.
function reenviarPendientes() {
  const lista = pendientesParaReenviar(leerPendientes(), Date.now(), (u, c) => !!opDe(u, c));
  let n = 0, nNotas = 0;
  for (const p of lista) {
    if (!items.some(f => f.usuario === p.usuario)) { quitarPendiente(p.usuario, p.campo); continue; }
    if (p.campo === 'nt') {   // una NOTA que no llegó a confirmarse NO se vuelve a mandar sola (podría pisar una edición más nueva): queda como borrador para decidir
      const f = items.find(x => x.usuario === p.usuario);
      if ((f.nota || '') === p.valor) { quitarPendiente(p.usuario, p.campo); continue; }
      const mas = (Number(f.notaEn) || 0) > p.t;
      ops.set(p.usuario + '|nt', { campo: 'nt', valor: p.valor, previo: f.nota, estado: 'fallo', seq: 0, error: mas ? 'hay una nota más nueva guardada; este borrador anterior NO se envió. Tocá «Reintentar» solo si querés reemplazarla.' : 'no llegó a confirmarse antes de recargar. Revisá el texto y tocá «Reintentar».' });
      nNotas++; continue;
    }
    n++; ops.set(p.usuario + '|' + p.campo, { campo: p.campo, valor: p.valor, previo: null, estado: 'pend', error: '', seq: 0 });
    guardarOp(p.usuario, p.campo);
  }
  if (n) aviso(`${n} cambio${n > 1 ? 's' : ''} no llegó${n > 1 ? 'ron' : ''} a confirmarse antes de recargar: se está${n > 1 ? 'n' : ''} reenviando…`, true);
  if (nNotas) { aviso(`${nNotas} nota${nNotas > 1 ? 's' : ''} no llegó${nNotas > 1 ? 'ron' : ''} a confirmarse antes de recargar: quedó${nNotas > 1 ? 'ron' : ''} como borrador en la fila (con «Reintentar»). No se reenvía sola.`, true); pintar(); }
}

function repararNoReflejados() {
  const { reparar, vigentes } = reconciliar(items, leerConfirmados());
  guardarConfirmados(vigentes);
  let n = 0;
  for (const r of reparar) {
    const k = r.usuario + '|' + r.valor;
    if (sanados.has(k) || opDe(r.usuario, 'es')) continue;
    sanados.add(k); n++;
    ops.set(r.usuario + '|es', { campo: 'es', valor: r.valor, previo: null, estado: 'pend', error: '', seq: 0, desde: r.desde });
    guardarOp(r.usuario, 'es');
  }
  if (n) aviso(`La lista no mostraba ${n} cambio${n > 1 ? 's' : ''} que ya habías confirmado: se está${n > 1 ? 'n' : ''} reaplicando…`, true);
}

window.cargarPotenciales = async function (forzar) {
  if (cargado && !forzar) { pintar(); return; }
  if (!cargado) $('potTabla').innerHTML = '<p class="text-muted text-sm">Cargando…</p>';
  try { const d = await getPotenciales(); items = d.items || []; limpiarNotasConfirmadas(items); semanas = d.semanas || []; cargado = true; if (!forzar) pag = 1; pintar(); pintarSemanas(); aviso(''); const n = $('crmRedesConteo'); if (n) n.textContent = ` (${d.personas || items.length})`; reenviarPendientes(); repararNoReflejados(); if (d.sinEtapa > 0) completarEnSegundoPlano(); }
  catch (e) {
    // Sin conexión (o error): NO se muestra una copia vieja como si estuviera al día. Si ya había una lista en pantalla, se la deja marcada como no confirmada.
    if (cargado) aviso('Sin conexión: lo que ves puede estar desactualizado y los cambios sin confirmar no se guardaron. Se actualiza solo al volver la conexión.', true);
    else $('potTabla').innerHTML = `<p style="color:#ef4444;">${esc(e.message || 'No se pudo cargar.')}</p>`;
  }
};

// Los contactos viejos todavía sin etapa se completan de a tandas, sin frenar la lista; al terminar se refresca sola.
let completando = false;
async function completarEnSegundoPlano() {
  if (completando) return; completando = true;
  try {
    for (let i = 0; i < 8; i++) { const r = await completarEtapasPotenciales(); if (!r.hechos || !r.quedan) break; }
    const d = await getPotenciales(); items = d.items || items; pintar(); repararNoReflejados();   // lectura en vivo; los cambios en vuelo siguen marcados (ops)
  } catch { /* si falla, se reintenta la próxima vez que se abra */ }
  completando = false;
}

// Pestañas arriba del CRM: tablero principal (email marketing y demás) | Potenciales redes sociales | Prospección
window.crmVista = function (v) {
  const vistas = { principal: 'crmPrincipal', redes: 'crmRedes', prospeccion: 'crmProspeccion', pymes: 'crmPymes', interesados: 'crmInteresados', euforia: 'crmEuforia', whatsapp: 'crmWhatsapp', seguidores: 'crmSeguidores', temperatura: 'crmTemperatura' }, tabs = { principal: 'crmTabPrincipal', redes: 'crmTabRedes', prospeccion: 'crmTabProsp', pymes: 'crmTabPymes', interesados: 'crmTabInt', euforia: 'crmTabEu', whatsapp: 'crmTabWa', seguidores: 'crmTabSeg', temperatura: 'crmTabTemp' };
  Object.keys(vistas).forEach(k => { $(vistas[k]).classList.toggle('hidden', k !== v); $(tabs[k]).classList.toggle('active', k === v); });
  if (v === 'redes') window.cargarPotenciales();
  if (v === 'prospeccion' && window.cargarProspeccion) window.cargarProspeccion();
  if (v === 'pymes' && window.cargarPymes) window.cargarPymes();
  if (v === 'interesados' && window.cargarInteresados) window.cargarInteresados();
  if (v === 'euforia' && window.cargarEuforiaUgc) window.cargarEuforiaUgc();
  if (v === 'whatsapp' && window.cargarWhatsapp) window.cargarWhatsapp();
  if (v === 'seguidores' && window.cargarSeguidores) window.cargarSeguidores();
  if (v === 'temperatura' && window.cargarTemperatura) window.cargarTemperatura();
};

// ── Chat: escribirle a la persona desde el Hub (le llega por DM de Instagram) ─────────────────────
let chatUsuario = '', chatReenviar = false;
const hora = t => { try { return new Date(t).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
function burbujas(lista) {
  return lista.length ? lista.map(m => `<div style="display:flex;justify-content:${m.yo ? 'flex-end' : 'flex-start'};"><div style="max-width:82%;padding:8px 11px;border-radius:12px;font-size:13px;white-space:pre-wrap;word-break:break-word;${m.yo ? 'background:#1A4DAA;color:#fff;' : 'background:rgba(127,127,127,.22);'}">${esc(m.texto)}<div style="font-size:10px;opacity:.7;margin-top:3px;text-align:right;">${esc(hora(m.t))}</div></div></div>`).join('') : '<p class="text-muted text-sm" style="margin:0;text-align:center;">Todavía no hay mensajes en esta conversación.</p>';
}
// Si la persona ya figura como contactada (por CUALQUIERA de sus orígenes: Comentario o Mensaje privado) se avisa ANTES de escribir.
function avisoYaContactado(f) {
  const ya = ['contactado', 'interesado', 'cliente'].includes(f.seguimiento) || f.dmHub;
  if (!ya) return '';
  const o = (f.origenes || []).length > 1 ? ` Aparece por ${f.origenes.map(x => esc(x.canal || x.usuario)).join(' y ')}: es la misma persona.` : '';
  return `<div class="pot-aviso-ya">⚠ Ya figura como «${esc(segTxt(f.seguimiento))}»${f.dmHub ? ' y se le mandó un DM desde el Hub el ' + esc(hora(f.dmHub)) : ''}.${o} Revisá la conversación antes de mandar la misma propuesta otra vez.</div>`;
}
window.potChat = async function (usuario) {
  chatUsuario = usuario;
  const f = items.find(x => x.usuario === usuario) || {};
  $('potChatTitulo').textContent = '@' + usuario + (f.nombre ? ' · ' + f.nombre : '');
  chatReenviar = false; $('potChatBtn').textContent = 'Enviar mensaje';
  $('potChatInfo').innerHTML = (f.etapa ? 'Etapa: ' + esc(f.etapa) : '') + avisoYaContactado(f);
  $('potChatTexto').value = ''; $('potChatErr').textContent = '';
  $('potChatHilo').innerHTML = '<p class="text-muted text-sm" style="margin:0;">Cargando la conversación…</p>';
  $('potChatModal').classList.remove('hidden');
  try { const r = await conversacionPotencial(usuario); $('potChatHilo').innerHTML = (r.sinId || r.sinConversacion) ? '<p class="text-muted text-sm" style="margin:0;">Todavía no hay una conversación con esta persona (solo comentó y nunca se abrió un chat). Se habilita apenas escriba o toque un botón.</p>' : burbujas(r.mensajes || []); }
  catch (e) { $('potChatHilo').innerHTML = `<p style="color:#ef4444;font-size:13px;margin:0;">${esc(e.message || 'No se pudo cargar.')}</p>`; }
  const h = $('potChatHilo'); h.scrollTop = h.scrollHeight;
};
window.potChatCerrar = function () { $('potChatModal').classList.add('hidden'); chatUsuario = ''; };
window.potChatEnviar = async function () {
  const texto = $('potChatTexto').value.trim(), btn = $('potChatBtn');
  if (!texto) { $('potChatErr').textContent = 'Escribí el mensaje.'; return; }
  btn.disabled = true; $('potChatErr').textContent = '';
  try {
    const r = await mensajePotencial(chatUsuario, texto, chatReenviar);
    if (r.yaEnviado) {   // el servidor frenó el envío: ya se le escribió / ya figura contactada
      const f = items.find(x => x.usuario === chatUsuario); if (f && r.item) { Object.assign(f, r.item); pintarFila(f.usuario); }
      chatReenviar = true; btn.textContent = 'Enviar igual';
      $('potChatInfo').innerHTML = avisoYaContactado(r.item || f || {}) || '';
      $('potChatErr').textContent = 'No se envió: ya figura como contactada' + (r.cuando ? ' (' + hora(r.cuando) + ')' : '') + '. Si querés mandarle otro mensaje igual, tocá «Enviar igual».';
      btn.disabled = false; return;
    }
    chatReenviar = false; btn.textContent = 'Enviar mensaje';
    const h = $('potChatHilo'); if (h.querySelector('p')) h.innerHTML = '';
    h.insertAdjacentHTML('beforeend', burbujas([r.mensaje])); h.scrollTop = h.scrollHeight;
    $('potChatTexto').value = '';
    const f = items.find(x => x.usuario === chatUsuario); if (f && r.item) { Object.assign(f, r.item); pintarFila(f.usuario); }   // el estado sale de lo que confirmó el servidor
    $('potChatInfo').innerHTML = avisoYaContactado(f || {});
    aviso('Mensaje enviado: le llegó por Instagram.');
  } catch (e) { $('potChatErr').textContent = (e.message || 'No se pudo enviar.') + ' Si no estás seguro de que haya salido, reintentá: el sistema te avisa si ya se le mandó, no lo duplica.'; }
  btn.disabled = false;
};

// Al volver la conexión se vuelve a leer la lista real (nada de lo no confirmado se da por guardado).
window.addEventListener('online', () => { if (cargado) window.cargarPotenciales(true); });
