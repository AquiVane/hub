// «Postulaciones» del panel de CLIENTE (módulo por categoría: artista). Búsquedas YA ACTIVAS (avisos, castings, convocatorias,
// productoras que piden artista) a las que el cliente se postula. Nada de acá envía mensajes: «Postulada» es un dato que se anota a mano.
// Datos de cada cliente: /data/<clientId>/postulaciones.
import { getLeadsCliente, saveLeadsCliente, getPostulacionesCliente, savePostulacionesCliente } from './data.js?v=52';

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = id => document.getElementById(id);
const urlOk = u => /^https?:\/\//i.test(u || '') ? u : '';
const ESTADOS = [['para_evaluar', 'Para evaluar'], ['aprobada', 'Aprobada para enviar'], ['falta_info', 'Falta información'], ['postulada', 'Postulada'], ['respondio', 'Respondió'], ['seleccionado', 'Seleccionado'], ['cerrada', 'Cerrada'], ['descartada', 'Descartada']];
const COLOR = { para_evaluar: '#94a3b8', aprobada: '#2dd4bf', falta_info: '#a78bfa', postulada: '#f59e0b', respondio: '#fb923c', seleccionado: '#22c55e', cerrada: '#64748b', descartada: '#f87171' };
const PRIO = [['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']];
const TIPOS = ['Show / Evento', 'Casting', 'Convocatoria', 'Festival', 'Contratación fija', 'Proyecto', 'Otro'];
const TXT = ['empresa', 'oportunidad', 'tipo', 'modalidad', 'publicacion', 'cachet', 'material', 'proximoPaso', 'enviadaEl', 'respuesta', 'aviso', 'canal', 'notas'];
const SEL = ['estado', 'prioridad'];
const opciones = (lista, sel) => lista.map(([v, t]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`).join('');

let cid = '', lista = [], actual = null, filtroEstado = '', nota = '';

function toast(t, err) { const d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:' + (err ? '#dc2626' : '#16a34a') + ';color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600;z-index:100000;box-shadow:0 4px 16px rgba(0,0,0,.3);max-width:90vw;text-align:center;'; document.body.appendChild(d); setTimeout(() => d.remove(), 3000); }
const nuevoId = () => 'po' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const ev = (texto) => ({ fecha: new Date().toISOString(), texto });

async function guardarLista(msg) {
  await savePostulacionesCliente(cid, lista);
  if (msg) toast(msg);
}

export async function montarPostulaciones(container, clientId) {
  cid = clientId;
  container.innerHTML = `<div id="poRoot">
    <div class="mb-20 flex items-center gap-8 pro-head" style="flex-wrap:wrap;">
      <h2 style="font-size:18px;font-weight:700;">Postulaciones</h2>
      <span class="text-muted text-sm">Búsquedas que ya están activas (avisos, castings, convocatorias, productoras que piden artista) y a las que te postulás. Nada de acá envía mensajes: «Postulada» es un dato que anotás vos.</span>
      <div style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap;"><button class="btn btn-primary btn-sm" onclick="poNueva()">+ Nueva postulación</button></div>
    </div>
    <div id="poChips" class="pro-chips"></div>
    <div class="flex items-center gap-8 pro-filtros" style="flex-wrap:wrap;margin:10px 0 12px;">
      <input id="poQ" class="form-control" placeholder="🔎 Buscar empresa, oportunidad, canal…" style="width:230px;max-width:100%;font-size:12px;padding:4px 8px;" oninput="poPintar()">
      <select id="poTipo" class="form-control" style="width:auto;font-size:12px;padding:4px 8px;" onchange="poPintar()"><option value="">Todo tipo</option>${TIPOS.map(t => `<option>${esc(t)}</option>`).join('')}</select>
      <select id="poPrio" class="form-control" style="width:auto;font-size:12px;padding:4px 8px;" onchange="poPintar()"><option value="">Toda prioridad</option>${opciones(PRIO, '')}</select>
      <span id="poConteo" style="font-size:12px;font-weight:700;"></span>
    </div>
    <div class="card pro-card" style="padding:0;overflow-x:auto;"><div id="poTabla"><p class="text-muted text-sm" style="padding:14px;">Cargando…</p></div></div>
  </div>`;
  crearModal();
  try {
    const d = await getPostulacionesCliente(clientId);
    lista = Array.isArray(d) ? d : [];
  } catch (e) { $('poTabla').innerHTML = `<p style="color:#ef4444;padding:14px;">${esc(e.message || 'No se pudo cargar.')} <button class="btn btn-secondary btn-sm" onclick="poReintentar()">Reintentar</button></p>`; return; }
  pintar();
}

function filtradas() {
  const q = ($('poQ')?.value || '').trim().toLowerCase(), tipo = $('poTipo')?.value || '', prio = $('poPrio')?.value || '';
  return lista.filter(p => (!filtroEstado || p.estado === filtroEstado) && (!tipo || p.tipo === tipo) && (!prio || p.prioridad === prio) &&
    (!q || [p.empresa, p.oportunidad, p.tipo, p.modalidad, p.canal, p.proximoPaso, p.notas].join(' ').toLowerCase().includes(q)));
}
function pintar() {
  if (!$('poTabla')) return;
  const cuenta = {}; lista.forEach(p => { cuenta[p.estado] = (cuenta[p.estado] || 0) + 1; });
  $('poChips').innerHTML = `<button type="button" class="pro-chip${filtroEstado ? '' : ' on'}" onclick="poEstadoFiltro('')">Todas <b>${lista.length}</b></button>` +
    ESTADOS.map(([v, t]) => `<button type="button" class="pro-chip${filtroEstado === v ? ' on' : ''}" style="--c:${COLOR[v]}" onclick="poEstadoFiltro('${v}')"><i></i>${t} <b>${cuenta[v] || 0}</b></button>`).join('');
  const items = filtradas();
  $('poConteo').textContent = items.length === lista.length ? `${lista.length} postulaciones` : `${items.length} de ${lista.length} postulaciones`;
  $('poTabla').innerHTML = items.length ? `<table class="data-table pro-tabla"><thead><tr><th>Empresa / oportunidad</th><th>Estado</th><th>Modalidad</th><th>Publicación</th><th>Próximo paso</th><th>Enviada / canal</th><th></th></tr></thead><tbody>
    ${items.map(p => `<tr>
      <td class="pro-c-neg" data-l="Empresa"><a href="#" class="pro-link" onclick="poAbrir('${esc(p.id)}');return false;">${esc(p.empresa)}</a>${p.prioridad === 'alta' ? ' <span class="pro-tag" style="--c:#e11d48">Alta</span>' : ''}
        <div class="text-muted" style="font-size:12px;">${esc([p.oportunidad, p.tipo].filter(Boolean).join(' · ')) || '—'}</div></td>
      <td class="pro-c-est" data-l="Estado"><select class="form-control pro-estado" style="--c:${COLOR[p.estado] || '#64748b'}" onchange="poEstado('${esc(p.id)}',this.value)">${opciones(ESTADOS, p.estado)}</select></td>
      <td class="pro-c" data-l="Modalidad" style="font-size:12px;">${esc(p.modalidad || '—')}</td>
      <td class="pro-c" data-l="Publicación" style="font-size:12px;">${esc(p.publicacion || '—')}</td>
      <td class="pro-c" data-l="Próximo paso" style="font-size:12px;">${esc(p.proximoPaso || '—')}</td>
      <td class="pro-c" data-l="Enviada / canal" style="font-size:12px;">${esc([p.enviadaEl, p.canal].filter(Boolean).join(' · ') || '—')}${urlOk(p.aviso) ? ` <a href="${esc(p.aviso)}" target="_blank" rel="noopener">Abrir aviso</a>` : ''}</td>
      <td class="pro-c-btn" data-l="">${p.crmId ? '<span class="pro-tag" style="--c:#22c55e">✓ En Contactos</span> ' : `<button class="btn btn-primary btn-sm" onclick="poPasarCrm('${esc(p.id)}')">→ Contactos</button> `}<button class="btn btn-secondary btn-sm" onclick="poAbrir('${esc(p.id)}')">Ficha</button></td></tr>`).join('')}</tbody></table>`
    : `<p class="text-muted text-sm" style="padding:14px;">${lista.length ? 'No hay postulaciones con esos filtros.' : 'Todavía no cargaste postulaciones. Tocá «+ Nueva postulación» para empezar.'}</p>`;
}
window.poPintar = pintar;
window.poReintentar = () => montarPostulaciones($('poRoot').parentElement, cid);
window.poEstadoFiltro = v => { filtroEstado = filtroEstado === v ? '' : v; pintar(); };
window.poEstado = async function (id, v) {
  const p = lista.find(x => x.id === id); if (!p || p.estado === v) return;
  const antes = p.estado; p.estado = v; p.actualizadoEn = new Date().toISOString();
  p.historial = [...(p.historial || []), ev(`Estado: ${(ESTADOS.find(e => e[0] === antes) || [0, antes])[1]} → ${(ESTADOS.find(e => e[0] === v) || [0, v])[1]}`)].slice(-100);
  try { await guardarLista('✓ Estado guardado'); } catch (e) { p.estado = antes; toast('✗ No se guardó: ' + (e.message || 'error'), true); }
  pintar();
};

// ── Ficha ──
function crearModal() {
  if ($('poModal')) return;
  const f = (id, label, extra = '') => `<label class="pro-f"><span>${label}</span><input id="po_${id}" class="form-control" ${extra}></label>`;
  const m = document.createElement('div'); m.id = 'poModal'; m.className = 'modal-overlay hidden';
  m.innerHTML = `<div class="modal" style="max-width:760px;"><div class="modal-header"><h3 id="poTitulo">Búsqueda</h3><button class="modal-close" onclick="poCerrar()">×</button></div>
  <div class="modal-body">
    <p id="poLinks" style="font-size:12px;margin:0 0 10px;"></p>
    <div class="pro-sec">La oportunidad</div>
    <div class="pro-grid">${f('empresa', 'Empresa / productora / organizador *')}${f('oportunidad', 'Oportunidad (qué piden)')}<label class="pro-f"><span>Tipo</span><select id="po_tipo" class="form-control"><option value="">—</option>${TIPOS.map(t => `<option>${esc(t)}</option>`).join('')}</select></label>${f('modalidad', 'Modalidad / lugar / fecha')}${f('publicacion', 'Publicación (fecha del aviso)')}${f('cachet', 'Cachet / remuneración')}${f('aviso', 'Link del aviso (https)')}<label class="pro-f"><span>Prioridad</span><select id="po_prioridad" class="form-control">${opciones(PRIO, 'media')}</select></label></div>
    <div class="pro-sec">Postulación</div>
    <div class="pro-grid"><label class="pro-f"><span>Estado</span><select id="po_estado" class="form-control">${opciones(ESTADOS, 'para_evaluar')}</select></label>${f('material', 'Qué se envía (propuesta, press kit, video…)')}${f('canal', 'Canal (mail, formulario, WhatsApp…)')}${f('enviadaEl', 'Enviada el', 'type="date"')}<label class="pro-f pro-full"><span>Respuesta</span><textarea id="po_respuesta" class="form-control" rows="2"></textarea></label><label class="pro-f pro-full"><span>Próximo paso</span><textarea id="po_proximoPaso" class="form-control" rows="2"></textarea></label><label class="pro-f pro-full"><span>Notas</span><textarea id="po_notas" class="form-control" rows="2"></textarea></label></div>
    <div id="poPasarBox" class="pro-box" style="margin-bottom:14px;"><div class="pro-sec" style="margin-top:0;">Contactos (CRM)</div><p id="poPasarTxt" style="font-size:13px;margin:0 0 8px;">Pasala a tus Contactos para seguirla por etapas (Nuevo, Contactado, En conversación…). Queda copiada en el CRM y esta ficha se mantiene.</p><button class="btn btn-primary btn-sm" id="poPasarBtn" onclick="poPasarCrm()">Pasar a Contactos (CRM)</button></div>
    <p id="poErr" style="color:#ef4444;font-size:12px;margin:8px 0 0;min-height:16px;"></p>
    <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin:6px 0 14px;"><button class="btn btn-secondary btn-sm" id="poBorrarBtn" style="margin-right:auto;" onclick="poBorrar()">Borrar</button><button class="btn btn-secondary btn-sm" onclick="poCerrar()">Cerrar</button><button class="btn btn-primary btn-sm" id="poGuardarBtn" onclick="poGuardar()">Guardar</button></div>
    <div class="pro-sec">Notas e historial</div>
    <div style="display:flex;gap:6px;margin-bottom:8px;"><input id="poNotaTxt" class="form-control" placeholder="Agregar una nota al historial…" style="flex:1;min-width:0;"><button class="btn btn-secondary btn-sm" onclick="poNota()">Agregar</button></div>
    <div id="poHist" style="max-height:220px;overflow:auto;border:1px solid var(--border);border-radius:8px;"></div>
  </div></div>`;
  document.body.appendChild(m);
}
function llenar(p) {
  TXT.forEach(c => { const el = $('po_' + c); if (el) el.value = p[c] || ''; });
  SEL.forEach(c => { const el = $('po_' + c); if (el) el.value = p[c] || (c === 'estado' ? 'para_evaluar' : c === 'prioridad' ? 'media' : ''); });
  $('poTitulo').textContent = p.id ? p.empresa : 'Nueva postulación';
  const sitio = urlOk(p.aviso), wa = '';
  $('poLinks').innerHTML = [sitio && `<a href="${esc(sitio)}" target="_blank" rel="noopener">Abrir aviso</a>`, wa && `<a href="${esc(wa)}" target="_blank" rel="noopener">Abrir WhatsApp</a>`].filter(Boolean).join(' · ');
  const h = (p.historial || []).slice().reverse();
  $('poHist').innerHTML = h.length ? h.map(x => `<div class="pro-h"><span>${esc(String(x.fecha || '').replace('T', ' ').slice(0, 16))}</span><div>${esc(x.texto)}</div></div>`).join('') : '<p class="text-muted text-sm" style="margin:0;padding:10px;">Sin movimientos todavía.</p>';
  $('poBorrarBtn').style.display = p.id ? '' : 'none';
  { const en = !!p.crmId; $('poPasarBox').style.display = p.id ? '' : 'none'; $('poPasarBtn').style.display = en ? 'none' : ''; $('poPasarTxt').innerHTML = en ? '<b style="color:#16a34a;">✓ Ya está en tus Contactos</b> (pasada el ' + esc(String(p.crmEn || '').slice(0, 10)) + '). Seguila desde la pestaña Contactos.' : 'Pasala a tus Contactos para seguirla por etapas (Nuevo, Contactado, En conversación…). Queda copiada en el CRM y esta ficha se mantiene.'; } $('poErr').textContent = '';
}
window.poAbrir = id => { actual = lista.find(x => x.id === id) || null; if (!actual) return; llenar(actual); $('poModal').classList.remove('hidden'); };
window.poNueva = () => { actual = null; llenar({}); $('poModal').classList.remove('hidden'); };
window.poCerrar = () => { $('poModal').classList.add('hidden'); actual = null; };
window.poGuardar = async function () {
  const datos = {}; TXT.concat(SEL).forEach(c => { const el = $('po_' + c); if (el) datos[c] = el.value.trim(); });
  $('poErr').textContent = '';
  if (!datos.empresa) { $('poErr').textContent = 'Poné el nombre de la empresa u organizador.'; return; }
  const btn = $('poGuardarBtn'); btn.disabled = true;
  const ahora = new Date().toISOString(); let nueva = false, previo = null;
  try {
    if (actual) { previo = JSON.parse(JSON.stringify(actual)); const cambios = TXT.concat(SEL).filter(c => (actual[c] || '') !== datos[c]); Object.assign(actual, datos, { actualizadoEn: ahora });
      if (cambios.length) actual.historial = [...(actual.historial || []), ev('Editó: ' + cambios.join(', '))].slice(-100); }
    else { nueva = true; const p = { id: nuevoId(), ...datos, creadoEn: ahora, actualizadoEn: ahora, historial: [ev('Postulación creada')] }; lista.push(p); actual = p; }
    await guardarLista();
    poCerrar(); toast('✓ Postulación guardada'); pintar();
  } catch (e) {
    if (nueva) lista = lista.filter(x => x !== actual); else if (actual && previo) Object.assign(actual, previo);
    $('poErr').textContent = e.message || 'No se pudo guardar.'; toast('✗ No se guardó: ' + (e.message || 'error'), true);
  }
  btn.disabled = false;
};

window.poPasarCrm = async function (id) {
  const p = id ? lista.find(x => x.id === id) : actual; if (!p || p.crmId) return;
  const btn = id ? null : $('poPasarBtn'); if (btn) btn.disabled = true; if (!id) $('poErr').textContent = '';
  if (id) pintar();
  try {
    const leads = await getLeadsCliente(cid); const arr = Array.isArray(leads) ? leads : [];
    const ahora = new Date().toISOString();
    const lead = { id: 'l' + Date.now() + Math.random().toString(36).slice(2, 6), creadoEn: ahora, actualizadoEn: ahora, nombre: p.empresa, empresa: p.oportunidad || '', email: (/@/.test(p.canal || '') ? p.canal : ''), telefono: '', origen: 'Postulación', etapa: 'Nuevo', monto: 0, proximoContacto: '', etiquetas: ['Postulación'], notas: [p.proximoPaso, p.notas, p.aviso].filter(Boolean).join(' · ') };
    arr.push(lead); await saveLeadsCliente(cid, arr);
    p.crmId = lead.id; p.crmEn = ahora; p.historial = [...(p.historial || []), ev('Pasada a Contactos (CRM)')].slice(-100);
    try { await guardarLista(); } catch (e) { /* el contacto ya quedó creado; la marca se reintenta al guardar */ }
    if (window.STATE) window.STATE.leads = null;
    if (!id) llenar(p); pintar(); toast('✓ Pasada a Contactos');
  } catch (e) { if (!id) $('poErr').textContent = e.message || 'No se pudo pasar a Contactos.'; toast('✗ No se pasó: ' + (e.message || 'error'), true); }
  if (btn) btn.disabled = false;
};
window.poNota = async function () {
  const t = $('poNotaTxt').value.trim(); if (!t || !actual) return;
  const antes = actual.historial; actual.historial = [...(actual.historial || []), ev(t)].slice(-100);
  try { await guardarLista(); $('poNotaTxt').value = ''; llenar(actual); } catch (e) { actual.historial = antes; $('poErr').textContent = e.message || 'No se pudo guardar la nota.'; }
};
window.poBorrar = async function () {
  if (!actual || !confirm('¿Borrar esta postulación? No se puede deshacer.')) return;
  const copia = lista.slice(); lista = lista.filter(x => x !== actual);
  try { await guardarLista(); poCerrar(); toast('Postulación borrada.'); pintar(); } catch (e) { lista = copia; $('poErr').textContent = e.message || 'No se pudo borrar.'; }
};
