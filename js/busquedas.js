// «Prospección» del panel de CLIENTE (módulo que se habilita por categoría: hoy «artista»).
// Cada ficha es una búsqueda artística (lugar, productora, festival, casting…). Nada de acá contacta a nadie:
// «Contactado» es un dato que se anota a mano. Los datos son de cada cliente: /data/<clientId>/busquedas.
import { getLeadsCliente, saveLeadsCliente, getBusquedasCliente, saveBusquedasCliente } from './data.js?v=52';

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = id => document.getElementById(id);
const urlOk = u => /^https?:\/\//i.test(u || '') ? u : '';
const ESTADOS = [['por_contactar', 'Por contactar'], ['contactado', 'Contactado'], ['respondio', 'Respondió'], ['en_negociacion', 'En negociación'], ['confirmado', 'Confirmado'], ['descartado', 'Descartado']];
const COLOR = { por_contactar: '#94a3b8', contactado: '#f59e0b', respondio: '#fb923c', en_negociacion: '#60a5fa', confirmado: '#22c55e', descartado: '#f87171' };
const PRIO = [['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']];
const TIPOS = ['Festival', 'Sala / Teatro', 'Productora', 'Evento corporativo', 'Hotel / Casino', 'Bar / Restó', 'Municipio / Cultura', 'Agencia / Manager', 'Casting / Convocatoria', 'Otro'];
const CANAL = [['', '—'], ['whatsapp', 'WhatsApp'], ['email', 'Email'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['llamada', 'Llamada'], ['presencial', 'Presencial'], ['otro', 'Otro']];
const TXT = ['lugar', 'tipo', 'ciudad', 'pais', 'contacto', 'sitio', 'instagram', 'whatsapp', 'email', 'busqueda', 'fechaEvento', 'cachet', 'envioFecha', 'respuestaFecha', 'respuestaTexto', 'proximaAccion', 'proximaAccionFecha', 'notas'];
const SEL = ['estado', 'prioridad', 'envioCanal'];
const opciones = (lista, sel) => lista.map(([v, t]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`).join('');

let cid = '', lista = [], actual = null, filtroEstado = '', nota = '';

function toast(t, err) { const d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:' + (err ? '#dc2626' : '#16a34a') + ';color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600;z-index:100000;box-shadow:0 4px 16px rgba(0,0,0,.3);max-width:90vw;text-align:center;'; document.body.appendChild(d); setTimeout(() => d.remove(), 3000); }
const nuevoId = () => 'bq' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const ev = (texto) => ({ fecha: new Date().toISOString(), texto });

async function guardarLista(msg) {
  await saveBusquedasCliente(cid, lista);
  if (msg) toast(msg);
}

export async function montarBusquedas(container, clientId) {
  cid = clientId;
  container.innerHTML = `<div id="bqRoot">
    <div class="mb-20 flex items-center gap-8 pro-head" style="flex-wrap:wrap;">
      <h2 style="font-size:18px;font-weight:700;">Prospección</h2>
      <span class="text-muted text-sm">Búsquedas artísticas: lugares, productoras, festivales y castings a los que querés llegar. Nada de acá envía mensajes: «Contactado» es un dato que anotás vos.</span>
      <div style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap;"><button class="btn btn-primary btn-sm" onclick="bqNueva()">+ Nueva búsqueda</button></div>
    </div>
    <div id="bqChips" class="pro-chips"></div>
    <div class="flex items-center gap-8 pro-filtros" style="flex-wrap:wrap;margin:10px 0 12px;">
      <input id="bqQ" class="form-control" placeholder="🔎 Buscar lugar, ciudad, contacto…" style="width:230px;max-width:100%;font-size:12px;padding:4px 8px;" oninput="bqPintar()">
      <select id="bqTipo" class="form-control" style="width:auto;font-size:12px;padding:4px 8px;" onchange="bqPintar()"><option value="">Todo tipo</option>${TIPOS.map(t => `<option>${esc(t)}</option>`).join('')}</select>
      <select id="bqPrio" class="form-control" style="width:auto;font-size:12px;padding:4px 8px;" onchange="bqPintar()"><option value="">Toda prioridad</option>${opciones(PRIO, '')}</select>
      <span id="bqConteo" style="font-size:12px;font-weight:700;"></span>
    </div>
    <div class="card pro-card" style="padding:0;overflow-x:auto;"><div id="bqTabla"><p class="text-muted text-sm" style="padding:14px;">Cargando…</p></div></div>
  </div>`;
  crearModal();
  try {
    const d = await getBusquedasCliente(clientId);
    lista = Array.isArray(d) ? d : [];
  } catch (e) { $('bqTabla').innerHTML = `<p style="color:#ef4444;padding:14px;">${esc(e.message || 'No se pudo cargar.')} <button class="btn btn-secondary btn-sm" onclick="bqReintentar()">Reintentar</button></p>`; return; }
  pintar();
}

function filtradas() {
  const q = ($('bqQ')?.value || '').trim().toLowerCase(), tipo = $('bqTipo')?.value || '', prio = $('bqPrio')?.value || '';
  return lista.filter(p => (!filtroEstado || p.estado === filtroEstado) && (!tipo || p.tipo === tipo) && (!prio || p.prioridad === prio) &&
    (!q || [p.lugar, p.tipo, p.ciudad, p.pais, p.contacto, p.busqueda, p.notas, p.instagram, p.email].join(' ').toLowerCase().includes(q)));
}
function pintar() {
  if (!$('bqTabla')) return;
  const cuenta = {}; lista.forEach(p => { cuenta[p.estado] = (cuenta[p.estado] || 0) + 1; });
  $('bqChips').innerHTML = `<button type="button" class="pro-chip${filtroEstado ? '' : ' on'}" onclick="bqEstadoFiltro('')">Todas <b>${lista.length}</b></button>` +
    ESTADOS.map(([v, t]) => `<button type="button" class="pro-chip${filtroEstado === v ? ' on' : ''}" style="--c:${COLOR[v]}" onclick="bqEstadoFiltro('${v}')"><i></i>${t} <b>${cuenta[v] || 0}</b></button>`).join('');
  const items = filtradas();
  $('bqConteo').textContent = items.length === lista.length ? `${lista.length} búsquedas` : `${items.length} de ${lista.length} búsquedas`;
  $('bqTabla').innerHTML = items.length ? `<table class="data-table pro-tabla"><thead><tr><th>Lugar / contacto</th><th>Estado</th><th>Qué se busca</th><th>Fecha / cachet</th><th>Próxima acción</th><th></th></tr></thead><tbody>
    ${items.map(p => `<tr>
      <td class="pro-c-neg" data-l="Lugar"><a href="#" class="pro-link" onclick="bqAbrir('${esc(p.id)}');return false;">${esc(p.lugar)}</a>${p.prioridad === 'alta' ? ' <span class="pro-tag" style="--c:#e11d48">Alta</span>' : ''}
        <div class="text-muted" style="font-size:12px;">${esc([p.tipo, p.ciudad, p.pais].filter(Boolean).join(' · ')) || '—'}${p.contacto ? ' · ' + esc(p.contacto) : ''}</div></td>
      <td class="pro-c-est" data-l="Estado"><select class="form-control pro-estado" style="--c:${COLOR[p.estado] || '#64748b'}" onchange="bqEstado('${esc(p.id)}',this.value)">${opciones(ESTADOS, p.estado)}</select></td>
      <td class="pro-c" data-l="Qué se busca" style="font-size:12px;">${esc(p.busqueda || '—')}</td>
      <td class="pro-c" data-l="Fecha / cachet" style="font-size:12px;">${esc([p.fechaEvento, p.cachet].filter(Boolean).join(' · ') || '—')}</td>
      <td class="pro-c" data-l="Próxima acción" style="font-size:12px;">${esc(p.proximaAccion || '—')}${p.proximaAccionFecha ? `<div class="text-muted">${esc(p.proximaAccionFecha)}</div>` : ''}</td>
      <td class="pro-c-btn" data-l="">${p.crmId ? '<span class="pro-tag" style="--c:#22c55e">✓ En Contactos</span> ' : `<button class="btn btn-primary btn-sm" onclick="bqPasarCrm('${esc(p.id)}')">→ Contactos</button> `}<button class="btn btn-secondary btn-sm" onclick="bqAbrir('${esc(p.id)}')">Ficha</button></td></tr>`).join('')}</tbody></table>`
    : `<p class="text-muted text-sm" style="padding:14px;">${lista.length ? 'No hay búsquedas con esos filtros.' : 'Todavía no cargaste búsquedas. Tocá «+ Nueva búsqueda» para empezar.'}</p>`;
}
window.bqPintar = pintar;
window.bqReintentar = () => montarBusquedas($('bqRoot').parentElement, cid);
window.bqEstadoFiltro = v => { filtroEstado = filtroEstado === v ? '' : v; pintar(); };
window.bqEstado = async function (id, v) {
  const p = lista.find(x => x.id === id); if (!p || p.estado === v) return;
  const antes = p.estado; p.estado = v; p.actualizadoEn = new Date().toISOString();
  p.historial = [...(p.historial || []), ev(`Estado: ${(ESTADOS.find(e => e[0] === antes) || [0, antes])[1]} → ${(ESTADOS.find(e => e[0] === v) || [0, v])[1]}`)].slice(-100);
  try { await guardarLista('✓ Estado guardado'); } catch (e) { p.estado = antes; toast('✗ No se guardó: ' + (e.message || 'error'), true); }
  pintar();
};

// ── Ficha ──
function crearModal() {
  if ($('bqModal')) return;
  const f = (id, label, extra = '') => `<label class="pro-f"><span>${label}</span><input id="bq_${id}" class="form-control" ${extra}></label>`;
  const m = document.createElement('div'); m.id = 'bqModal'; m.className = 'modal-overlay hidden';
  m.innerHTML = `<div class="modal" style="max-width:760px;"><div class="modal-header"><h3 id="bqTitulo">Búsqueda</h3><button class="modal-close" onclick="bqCerrar()">×</button></div>
  <div class="modal-body">
    <p id="bqLinks" style="font-size:12px;margin:0 0 10px;"></p>
    <div class="pro-sec">Lugar y búsqueda</div>
    <div class="pro-grid">${f('lugar', 'Lugar / productora / festival *')}<label class="pro-f"><span>Tipo</span><select id="bq_tipo" class="form-control"><option value="">—</option>${TIPOS.map(t => `<option>${esc(t)}</option>`).join('')}</select></label>${f('ciudad', 'Ciudad')}${f('pais', 'País (AR, ES, CO, MX…)', 'maxlength="4"')}${f('contacto', 'Persona de contacto')}<label class="pro-f"><span>Prioridad</span><select id="bq_prioridad" class="form-control">${opciones(PRIO, 'media')}</select></label>
      <label class="pro-f pro-full"><span>Qué buscan / de qué se trata</span><textarea id="bq_busqueda" class="form-control" rows="2"></textarea></label>${f('fechaEvento', 'Fecha del evento', 'type="date"')}${f('cachet', 'Cachet / presupuesto')}</div>
    <div class="pro-sec">Sitio, redes y contacto</div>
    <div class="pro-grid">${f('sitio', 'Sitio web')}${f('instagram', 'Instagram (@usuario o link)')}${f('whatsapp', 'WhatsApp (número o link)')}${f('email', 'Email')}</div>
    <div class="pro-sec">Estado</div>
    <div class="pro-grid"><label class="pro-f"><span>Estado</span><select id="bq_estado" class="form-control">${opciones(ESTADOS, 'por_contactar')}</select></label></div>
    <div class="pro-sec">Contacto y respuesta <span class="text-muted" style="font-weight:400;">(se anotan a mano: cambiar el estado no envía nada)</span></div>
    <div class="pro-grid">${f('envioFecha', 'Fecha de contacto', 'type="date"')}<label class="pro-f"><span>Canal</span><select id="bq_envioCanal" class="form-control">${opciones(CANAL, '')}</select></label>${f('respuestaFecha', 'Fecha de respuesta', 'type="date"')}<label class="pro-f pro-full"><span>Respuesta recibida</span><textarea id="bq_respuestaTexto" class="form-control" rows="2"></textarea></label></div>
    <div class="pro-sec">Próxima acción</div>
    <div class="pro-grid">${f('proximaAccion', 'Próxima acción')}${f('proximaAccionFecha', 'Fecha', 'type="date"')}<label class="pro-f pro-full"><span>Notas</span><textarea id="bq_notas" class="form-control" rows="2"></textarea></label></div>
    <div id="bqPasarBox" class="pro-box" style="margin-bottom:14px;"><div class="pro-sec" style="margin-top:0;">Contactos (CRM)</div><p id="bqPasarTxt" style="font-size:13px;margin:0 0 8px;">Pasala a tus Contactos para seguirla por etapas (Nuevo, Contactado, En conversación…). Queda copiada en el CRM y esta ficha se mantiene.</p><button class="btn btn-primary btn-sm" id="bqPasarBtn" onclick="bqPasarCrm()">Pasar a Contactos (CRM)</button></div>
    <p id="bqErr" style="color:#ef4444;font-size:12px;margin:8px 0 0;min-height:16px;"></p>
    <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin:6px 0 14px;"><button class="btn btn-secondary btn-sm" id="bqBorrarBtn" style="margin-right:auto;" onclick="bqBorrar()">Borrar</button><button class="btn btn-secondary btn-sm" onclick="bqCerrar()">Cerrar</button><button class="btn btn-primary btn-sm" id="bqGuardarBtn" onclick="bqGuardar()">Guardar</button></div>
    <div class="pro-sec">Notas e historial</div>
    <div style="display:flex;gap:6px;margin-bottom:8px;"><input id="bqNotaTxt" class="form-control" placeholder="Agregar una nota al historial…" style="flex:1;min-width:0;"><button class="btn btn-secondary btn-sm" onclick="bqNota()">Agregar</button></div>
    <div id="bqHist" style="max-height:220px;overflow:auto;border:1px solid var(--border);border-radius:8px;"></div>
  </div></div>`;
  document.body.appendChild(m);
}
function llenar(p) {
  TXT.forEach(c => { const el = $('bq_' + c); if (el) el.value = p[c] || ''; });
  SEL.forEach(c => { const el = $('bq_' + c); if (el) el.value = p[c] || (c === 'estado' ? 'por_contactar' : c === 'prioridad' ? 'media' : ''); });
  $('bqTitulo').textContent = p.id ? p.lugar : 'Nueva búsqueda';
  const sitio = urlOk(p.sitio), wa = /^\d{8,}$/.test(String(p.whatsapp || '').replace(/\D/g, '')) ? 'https://wa.me/' + String(p.whatsapp).replace(/\D/g, '') : urlOk(p.whatsapp);
  $('bqLinks').innerHTML = [sitio && `<a href="${esc(sitio)}" target="_blank" rel="noopener">Abrir sitio</a>`, wa && `<a href="${esc(wa)}" target="_blank" rel="noopener">Abrir WhatsApp</a>`].filter(Boolean).join(' · ');
  const h = (p.historial || []).slice().reverse();
  $('bqHist').innerHTML = h.length ? h.map(x => `<div class="pro-h"><span>${esc(String(x.fecha || '').replace('T', ' ').slice(0, 16))}</span><div>${esc(x.texto)}</div></div>`).join('') : '<p class="text-muted text-sm" style="margin:0;padding:10px;">Sin movimientos todavía.</p>';
  $('bqBorrarBtn').style.display = p.id ? '' : 'none';
  { const en = !!p.crmId; $('bqPasarBox').style.display = p.id ? '' : 'none'; $('bqPasarBtn').style.display = en ? 'none' : ''; $('bqPasarTxt').innerHTML = en ? '<b style="color:#16a34a;">✓ Ya está en tus Contactos</b> (pasada el ' + esc(String(p.crmEn || '').slice(0, 10)) + '). Seguila desde la pestaña Contactos.' : 'Pasala a tus Contactos para seguirla por etapas (Nuevo, Contactado, En conversación…). Queda copiada en el CRM y esta ficha se mantiene.'; } $('bqErr').textContent = '';
}
window.bqAbrir = id => { actual = lista.find(x => x.id === id) || null; if (!actual) return; llenar(actual); $('bqModal').classList.remove('hidden'); };
window.bqNueva = () => { actual = null; llenar({}); $('bqModal').classList.remove('hidden'); };
window.bqCerrar = () => { $('bqModal').classList.add('hidden'); actual = null; };
window.bqGuardar = async function () {
  const datos = {}; TXT.concat(SEL).forEach(c => { const el = $('bq_' + c); if (el) datos[c] = el.value.trim(); });
  $('bqErr').textContent = '';
  if (!datos.lugar) { $('bqErr').textContent = 'Poné el nombre del lugar o productora.'; return; }
  const btn = $('bqGuardarBtn'); btn.disabled = true;
  const ahora = new Date().toISOString(); let nueva = false, previo = null;
  try {
    if (actual) { previo = JSON.parse(JSON.stringify(actual)); const cambios = TXT.concat(SEL).filter(c => (actual[c] || '') !== datos[c]); Object.assign(actual, datos, { actualizadoEn: ahora });
      if (cambios.length) actual.historial = [...(actual.historial || []), ev('Editó: ' + cambios.join(', '))].slice(-100); }
    else { nueva = true; const p = { id: nuevoId(), ...datos, creadoEn: ahora, actualizadoEn: ahora, historial: [ev('Búsqueda creada')] }; lista.push(p); actual = p; }
    await guardarLista();
    bqCerrar(); toast('✓ Búsqueda guardada'); pintar();
  } catch (e) {
    if (nueva) lista = lista.filter(x => x !== actual); else if (actual && previo) Object.assign(actual, previo);
    $('bqErr').textContent = e.message || 'No se pudo guardar.'; toast('✗ No se guardó: ' + (e.message || 'error'), true);
  }
  btn.disabled = false;
};

window.bqPasarCrm = async function (id) {
  const p = id ? lista.find(x => x.id === id) : actual; if (!p || p.crmId) return;
  const btn = id ? null : $('bqPasarBtn'); if (btn) btn.disabled = true; if (!id) $('bqErr').textContent = '';
  if (id) pintar();
  try {
    const leads = await getLeadsCliente(cid); const arr = Array.isArray(leads) ? leads : [];
    const ahora = new Date().toISOString();
    const lead = { id: 'l' + Date.now() + Math.random().toString(36).slice(2, 6), creadoEn: ahora, actualizadoEn: ahora, nombre: (p.contacto || p.lugar), empresa: (p.contacto ? p.lugar : ''), email: p.email || '', telefono: p.whatsapp || '', origen: 'Prospección', etapa: 'Nuevo', monto: 0, proximoContacto: '', etiquetas: [p.tipo].filter(Boolean), notas: [p.notas, p.busqueda].filter(Boolean).join(' · ') };
    arr.push(lead); await saveLeadsCliente(cid, arr);
    p.crmId = lead.id; p.crmEn = ahora; p.historial = [...(p.historial || []), ev('Pasada a Contactos (CRM)')].slice(-100);
    try { await guardarLista(); } catch (e) { /* el contacto ya quedó creado; la marca se reintenta al guardar */ }
    if (window.STATE) window.STATE.leads = null;
    if (!id) llenar(p); pintar(); toast('✓ Pasada a Contactos');
  } catch (e) { if (!id) $('bqErr').textContent = e.message || 'No se pudo pasar a Contactos.'; toast('✗ No se pasó: ' + (e.message || 'error'), true); }
  if (btn) btn.disabled = false;
};
window.bqNota = async function () {
  const t = $('bqNotaTxt').value.trim(); if (!t || !actual) return;
  const antes = actual.historial; actual.historial = [...(actual.historial || []), ev(t)].slice(-100);
  try { await guardarLista(); $('bqNotaTxt').value = ''; llenar(actual); } catch (e) { actual.historial = antes; $('bqErr').textContent = e.message || 'No se pudo guardar la nota.'; }
};
window.bqBorrar = async function () {
  if (!actual || !confirm('¿Borrar esta búsqueda? No se puede deshacer.')) return;
  const copia = lista.slice(); lista = lista.filter(x => x !== actual);
  try { await guardarLista(); bqCerrar(); toast('Búsqueda borrada.'); pintar(); } catch (e) { lista = copia; $('bqErr').textContent = e.message || 'No se pudo borrar.'; }
};
