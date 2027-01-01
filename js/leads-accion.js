// CRM Leads → «Próxima acción», cola ampliada de «A quién le escribo hoy» y embudo medible (29/12/2026, pedido de Vaneh: que no se pierda ninguna oportunidad).
// Extiende lo que ya existía (mismo modal, mismos eventos, mismas rutas). NADA de acá envía mensajes: todo es un dato que se anota a mano.
import { getLeadsCola, getEmbudoCompleto, getLeadsConfig, setLeadsConfig, eventoLead } from './data.js?v=67';

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = id => document.getElementById(id);
const TIPOS = [['responder_consulta', 'Responder consulta'], ['responder_precio', 'Responder precio'], ['enviar_presupuesto', 'Enviar presupuesto'], ['coordinar_llamada', 'Coordinar llamada o meet'], ['confirmar_reserva', 'Confirmar reserva'], ['seguimiento', 'Seguimiento'], ['seguimiento_presupuesto', 'Seguimiento del presupuesto'], ['cobro', 'Confirmar pago'], ['otra', 'Otra']];
const hoyAR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const sumar = n => new Date(Date.now() - 3 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
const fdia = d => { const [y, m, dd] = String(d || '').split('-'); return dd ? `${dd}/${m}/${y.slice(2)}` : 'sin fecha'; };
const hs = h => h == null ? '' : h < 1 ? 'hace menos de 1 h' : h < 48 ? `hace ${Math.round(h)} h` : `hace ${Math.round(h / 24)} días`;
const toast = (t, err) => { const d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:' + (err ? '#dc2626' : '#16a34a') + ';color:#fff;padding:12px 20px;border-radius:10px;z-index:100000;font-size:13px;max-width:92vw;'; document.body.appendChild(d); setTimeout(() => d.remove(), 3500); };

// El script del admin define estas funciones más tarde (tiene awaits al inicio): se fijan para que su asignación no pise las nuevas.
function fijar(nombre, fn) { Object.defineProperty(window, nombre, { configurable: true, get: () => fn, set: () => {} }); }

// Mini formulario modal propio (los campos se arman acá y se validan en el servidor).
function formulario(titulo, campos, ayuda, onOk) {
  let m = $('lacModal'); if (m) m.remove();
  m = document.createElement('div'); m.id = 'lacModal'; m.className = 'modal-overlay'; m.style.zIndex = 20000;
  const cam = campos.map(c => `<label class="lac-f"><span>${esc(c.l)}</span>${c.t === 'select' ? `<select id="lac_${c.k}" class="form-control">${c.o.map(([v, t]) => `<option value="${esc(v)}"${v === c.v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>` : c.t === 'area' ? `<textarea id="lac_${c.k}" class="form-control" rows="2">${esc(c.v || '')}</textarea>` : c.t === 'check' ? `<span style="display:flex;gap:6px;align-items:flex-start;"><input type="checkbox" id="lac_${c.k}"> <small>${esc(c.h || '')}</small></span>` : `<input id="lac_${c.k}" class="form-control" type="${c.t || 'text'}" value="${esc(c.v || '')}" ${c.p ? `placeholder="${esc(c.p)}"` : ''}>`}</label>`).join('');
  m.innerHTML = `<div class="modal" style="max-width:460px;width:94vw;max-height:94vh;overflow:auto;"><div class="modal-header"><h3>${esc(titulo)}</h3><button class="modal-close" id="lacX">×</button></div><div class="modal-body">${ayuda ? `<p class="text-muted" style="font-size:12px;margin:0 0 8px;">${esc(ayuda)}</p>` : ''}${cam}<p id="lacErr" role="alert" style="color:#ef4444;font-size:12px;min-height:16px;margin:6px 0;"></p><div style="display:flex;gap:8px;"><button class="btn btn-primary" id="lacOk">Guardar</button><button class="btn btn-secondary" id="lacNo">Cancelar</button></div></div></div>`;
  document.body.appendChild(m); const cerrar = () => m.remove(); $('lacX').onclick = $('lacNo').onclick = cerrar;
  $('lacOk').onclick = async () => { const v = {}; campos.forEach(c => { const e = $('lac_' + c.k); v[c.k] = c.t === 'check' ? e.checked : e.value; }); $('lacErr').textContent = ''; try { await onOk(v); cerrar(); } catch (e) { $('lacErr').textContent = e.message || 'No se pudo guardar'; } };
}
async function evento(leadId, body, okMsg) {
  const r = await eventoLead(leadId, body); const info = window._leadsInfo && window._leadsInfo(); const i = info ? info.cache.findIndex(x => x.id === leadId) : -1; if (i >= 0 && r.lead) info.cache[i] = r.lead;
  toast('✓ ' + (okMsg || 'Guardado')); return r;
}

// ── Ficha del lead: bloque «Próxima acción» ──────────────────────────────────────────────────────────────────────────────────
const cerrada = l => ['nuevo-cliente', 'seguimiento'].includes(l.columna) || l.baja || l.noSeguimiento || l.perdida;
window.leadAccionPintar = function (l) {
  const seg = $('lead-seg'); if (!seg || !l) return; let box = $('lead-accion'); if (!box) { box = document.createElement('div'); box.id = 'lead-accion'; box.style.cssText = 'margin:8px 0;padding:10px 12px;border:1px solid var(--border-strong);border-radius:10px;'; seg.insertBefore(box, $('lead-seg-pend')); }
  const a = l.proximaAccion, tipo = a && (TIPOS.find(t => t[0] === a.tipo) || [0, a.tipo])[1], venc = a && a.fecha < hoyAR();
  const m = l.mensajes || {}, pagos = l.pagos || [];
  box.innerHTML = `<div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--text-muted);margin-bottom:6px;">Próxima acción</div>
    ${cerrada(l) ? `<div class="text-muted" style="font-size:12px;">${l.perdida ? 'Perdida: ' + esc(l.perdida.motivo) : 'Ficha cerrada (cliente, baja o sin seguimiento): fuera del recontacto.'}</div>`
      : a ? `<div style="font-size:13px;${venc ? 'color:#ef4444;font-weight:700;' : ''}">${esc(tipo)} · ${fdia(a.fecha)}${venc ? ' (vencida)' : ''}${a.texto ? ' · ' + esc(a.texto) : ''}</div>`
      : `<div style="font-size:13px;color:#d97706;font-weight:700;">⚠ Sin próxima acción ni fecha: elegí qué sigue.</div>`}
    ${cerrada(l) ? '' : `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;"><button type="button" class="btn btn-primary btn-sm" onclick="lacFijar()">${a ? 'Cambiar acción' : 'Fijar próxima acción'}</button>${a ? '<button type="button" class="btn btn-secondary btn-sm" onclick="lacPosponer()">Posponer</button><button type="button" class="btn btn-secondary btn-sm" onclick="lacCompletar()">Completar</button>' : ''}</div>`}
    <div class="text-muted" style="font-size:11.5px;margin-top:8px;line-height:1.5;">${m.ultimoEntrante ? `Último mensaje suyo: ${fdia(m.ultimoEntrante.en.slice(0, 10))} por ${esc(m.ultimoEntrante.canal)}` : 'Último mensaje suyo: dato desconocido'} · ${m.ultimoSaliente ? `Última respuesta nuestra: ${fdia(m.ultimoSaliente.en.slice(0, 10))} por ${esc(m.ultimoSaliente.canal)}` : 'Última respuesta nuestra: dato desconocido'}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;"><button type="button" class="btn btn-secondary btn-sm" onclick="lacMensaje('mensaje_entrante')">Anotar que escribió</button><button type="button" class="btn btn-secondary btn-sm" onclick="lacMensaje('mensaje_saliente')">Anotar mi respuesta</button>${cerrada(l) ? '' : '<button type="button" class="btn btn-secondary btn-sm" onclick="lacPago()">Pago confirmado</button><button type="button" class="btn btn-secondary btn-sm" onclick="lacPerdida()">Marcar perdida</button>'}${l.perdida ? '<button type="button" class="btn btn-secondary btn-sm" onclick="lacReabrir()">Reabrir</button>' : ''}</div>
    ${pagos.length ? `<div style="font-size:12px;margin-top:6px;">💰 ${pagos.map(p => `${esc(p.divisa)} ${Number(p.importe).toLocaleString('es-AR')} · ${fdia(p.fecha)}${p.referencia ? ' · ' + esc(p.referencia) : ''}`).join(' | ')} <span class="text-muted">(registro manual de la ficha: no crea una venta)</span></div>` : ''}
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;align-items:center;font-size:12px;"><label>Prioridad <select id="lac_prio" class="form-control" style="display:inline-block;width:auto;font-size:12px;padding:3px 6px;" onchange="lacDatos()"><option value="">—</option><option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option></select></label><label>Responsable <input id="lac_resp" class="form-control" style="display:inline-block;width:170px;font-size:12px;padding:3px 6px;" placeholder="email" value="${esc(l.responsable || '')}" onchange="lacDatos()"></label></div>`;
  const pr = $('lac_prio'); if (pr) pr.value = l.prioridad || '';
};
const actual = () => { const i = window._leadsInfo(); const l = i.cache.find(x => x.id === i.id); return { id: i.id, l, enviar: i.enviar }; };
const repintar = r => { if (r && r.lead && window.leadAccionPintar) window.leadAccionPintar(r.lead); window.actualizarLeadsHoyN && 0; actualizarBadge(); };
window.lacFijar = function () { const { id, l } = actual(); const a = l.proximaAccion || {};
  formulario('Próxima acción', [{ k: 'tipo', l: 'Qué sigue', t: 'select', o: TIPOS, v: a.tipo || 'seguimiento' }, { k: 'fecha', l: 'Fecha objetivo', t: 'date', v: a.fecha || sumar(1) }, { k: 'texto', l: 'Detalle (opcional)', v: a.texto || '' }], 'Todo contacto abierto tiene que tener una acción y una fecha.',
    async v => repintar(await evento(id, { tipo: 'accion_fijar', accion: { tipoAccion: v.tipo, fecha: v.fecha, texto: v.texto } }, 'Acción guardada'))); };
window.lacPosponer = function () { const { id } = actual(); formulario('Posponer', [{ k: 'fecha', l: 'Nueva fecha', t: 'date', v: sumar(3) }, { k: 'motivo', l: 'Motivo', t: 'area' }], 'Queda anotado en el historial.', async v => repintar(await evento(id, { tipo: 'accion_posponer', fecha: v.fecha, motivo: v.motivo }, 'Acción pospuesta'))); };
window.lacCompletar = function () { const { id } = actual(); formulario('Completar acción', [{ k: 'resultado', l: 'Resultado', t: 'area' }, { k: 'evidencia', l: 'Evidencia (opcional: mail, captura, nota)' }], 'Se completa solo con resultado. Después te pido la acción que sigue.',
  async v => { const r = await evento(id, { tipo: 'accion_completar', resultado: v.resultado, evidencia: v.evidencia }, 'Acción completada'); repintar(r); if (r.requiereNuevaAccion) setTimeout(window.lacFijar, 150); }); };
window.lacMensaje = function (tipo) { const { id } = actual(), sal = tipo === 'mensaje_saliente'; const canales = ['WhatsApp', 'Instagram', 'Mail', 'Llamada', 'Otro'].map(c => [c, c]);
  formulario(sal ? 'Anotar mi respuesta' : 'Anotar que escribió', [{ k: 'canal', l: 'Canal', t: 'select', o: canales }, { k: 'fecha', l: 'Cuándo (vacío = ahora)', t: 'datetime-local' }, { k: 'evidencia', l: 'Evidencia (opcional)', p: 'captura, link, nota' }, ...(sal ? [{ k: 'enviado', l: 'Confirmación', t: 'check', h: 'Confirmo que el mensaje se envió de verdad (un borrador o un envío automático no cuenta).' }] : [])],
    'Es un registro manual: no afirma que se haya visto ni enviado nada más que lo que anotás.', async v => repintar(await evento(id, { tipo, canal: v.canal, ...(v.fecha ? { fecha: new Date(v.fecha + '-03:00').toISOString() } : {}), evidencia: v.evidencia, ...(sal ? { enviado: v.enviado } : {}) }, 'Mensaje anotado'))); };
window.lacPago = function () { const { id } = actual(); formulario('Pago confirmado', [{ k: 'importe', l: 'Importe', t: 'number' }, { k: 'divisa', l: 'Divisa', t: 'select', o: ['ARS', 'USD', 'EUR'].map(x => [x, x]) }, { k: 'fecha', l: 'Fecha del pago', t: 'date', v: hoyAR() }, { k: 'referencia', l: 'Referencia (id de Mercado Pago, comprobante…)' }, { k: 'sin', l: 'Sin referencia', t: 'check', h: 'Este pago no tiene referencia.' }],
  'Se registra en la ficha. No crea una venta en el registro de ventas.', async v => repintar(await evento(id, { tipo: 'pago_confirmado', importe: Number(v.importe), divisa: v.divisa, fecha: v.fecha, referencia: v.referencia, sinReferencia: v.sin }, 'Pago registrado'))); };
window.lacPerdida = function () { const { id } = actual(); formulario('Marcar como perdida', [{ k: 'motivo', l: 'Motivo (si no se sabe: «no informó»)', t: 'area' }], 'Sale del recontacto. Se puede reabrir.', async v => repintar(await evento(id, { tipo: 'perdida', motivo: v.motivo }, 'Marcada como perdida'))); };
window.lacReabrir = async function () { const { id } = actual(); try { repintar(await evento(id, { tipo: 'reabrir' }, 'Reabierta')); } catch (e) { toast('✗ ' + e.message, true); } };
window.lacDatos = async function () { const { id } = actual(); try { repintar(await evento(id, { tipo: 'ficha_datos', prioridad: $('lac_prio').value, responsable: $('lac_resp').value }, 'Guardado')); } catch (e) { toast('✗ ' + e.message, true); } };

// ── «A quién le escribo hoy» ampliada (reemplaza el modal anterior: mismos pendientes, más cosas) ─────────────────────────────────────────────
let filtro = { canal: '', vertical: '', prioridad: '', responsable: '' };
async function actualizarBadge() { try { const r = await getLeadsCola(filtro); const n = $('leadsHoyN'); if (n) n.textContent = r.totales.aAtender ? ` (${r.totales.aAtender})` : ''; } catch { /* no molesta */ } }
const BUCKETS = [['vencido', 'Vencidos', '#ef4444'], ['hoy', 'Hoy', '#16a34a'], ['proximo', 'Próximos', '#2563eb'], ['sin_fecha', 'Sin fecha', '#d97706']];
function msgTxt(m) {
  if (!m || m.dato === 'desconocido') return '<span class="text-muted">Mensajes: dato desconocido (no hay historial ni registro manual)</span>';
  const e = m.ultimoEntrante ? `Escribió ${hs(m.horasDesdeEntrante)} por ${esc(m.ultimoEntrante.canal)}${m.ultimoEntrante.fuente === 'whatsapp' ? ' (WhatsApp)' : ''}` : 'Último mensaje suyo: desconocido';
  const s = m.ultimoSaliente ? `Le respondimos ${hs(m.horasDesdeSaliente)} por ${esc(m.ultimoSaliente.canal)}` : 'Respuesta nuestra: sin registro';
  return `${e} · ${s}`;
}
function tarjeta(x) {
  const ins = [x.rojo ? '<span class="lac-tag lac-rojo">🔴 +24 h sin responder</span>' : (x.mensajes && x.mensajes.entranteSinResponder ? '<span class="lac-tag lac-amar">Respuesta pendiente nuestra</span>' : ''), x.precio ? '<span class="lac-tag lac-azul">Precio</span>' : '', x.meetPorCoordinar ? '<span class="lac-tag lac-azul">Meet por coordinar</span>' : '', x.prioridad ? `<span class="lac-tag">${esc(x.prioridad)}</span>` : ''].join('');
  const col = ((window._leadsInfo().cols || []).find(c => c.key === x.columna) || {}).label || x.columna;
  const acc = x.accion ? `<div style="font-size:12.5px;margin-top:4px;"><b>${esc(x.accion)}</b>${x.motivo ? ' · ' + esc(x.motivo) : ''} <span class="text-muted">· ${fdia(x.fecha)}</span></div>` : `<div style="font-size:12.5px;margin-top:4px;color:#d97706;font-weight:600;">⚠ ${esc(x.motivo)}</div>`;
  const btn = x.fuente === 'pendiente' ? `<button type="button" class="btn btn-secondary btn-sm" onclick="lacHechoPend('${esc(x.leadId)}','${esc(x.pendienteId)}')">Hecho…</button>` : x.fuente === 'accion' ? `<button type="button" class="btn btn-secondary btn-sm" onclick="lacHoy('${esc(x.leadId)}','completar')">Completar…</button><button type="button" class="btn btn-secondary btn-sm" onclick="lacHoy('${esc(x.leadId)}','posponer')">Posponer…</button>` : `<button type="button" class="btn btn-primary btn-sm" onclick="lacHoy('${esc(x.leadId)}','fijar')">Fijar acción…</button>`;
  return `<div class="lac-card${x.rojo ? ' lac-roja' : ''}"><div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;"><a href="#" onclick="document.getElementById('leadsHoyModal').classList.add('hidden');openLeadModal('${esc(x.leadId)}');return false;" style="font-weight:700;">${x.numero ? '#' + x.numero + ' ' : ''}${esc(x.nombre)}</a><span>${ins}</span></div>${acc}<div class="text-muted" style="font-size:11px;margin-top:2px;">${esc(col)}${x.vertical ? ' · ' + esc(x.vertical) : ''}${x.canal ? ' · ' + esc(x.canal) : ''}</div><div style="font-size:11.5px;margin-top:2px;">${msgTxt(x.mensajes)}</div><div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">${btn}</div></div>`;
}
fijar('abrirLeadsHoy', async function () {
  let m = $('leadsHoyModal'); if (!m) { m = document.createElement('div'); m.id = 'leadsHoyModal'; m.className = 'modal-overlay'; document.body.appendChild(m); }
  m.classList.remove('hidden'); m.innerHTML = `<div class="modal" style="max-width:760px;width:96vw;max-height:94vh;overflow:auto;"><div class="modal-header"><h3>📋 A quién le escribo hoy</h3><button class="modal-close" onclick="document.getElementById('leadsHoyModal').classList.add('hidden')">×</button></div><div class="modal-body" id="lacCuerpo"><p class="text-muted text-sm">Cargando…</p></div></div>`;
  await pintarCola();
});
let secuencia = 0;
async function pintarCola() {
  const cuerpo = $('lacCuerpo'); if (!cuerpo) return; const mi = ++secuencia; try {
    const r = await getLeadsCola(filtro); if (mi !== secuencia) return;   // si se tocó otro filtro mientras tanto, esta respuesta vieja no pisa la nueva
    const t = r.totales, sel = (k, ph, op) => `<select class="form-control" style="width:auto;font-size:12px;padding:4px 8px;" onchange="lacFiltro('${k}',this.value)"><option value="">${ph}</option>${op.map(([v, n]) => `<option value="${esc(v)}"${filtro[k] === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
    const todos = [...r.items, ...r.sinAccion], uniq = k => [...new Set(todos.map(x => x[k]).filter(Boolean))].sort().map(v => [v, v]);
    cuerpo.innerHTML = `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">${sel('canal', 'Todo canal', uniq('canal'))}${sel('vertical', 'Toda vertical', uniq('vertical'))}${sel('prioridad', 'Toda prioridad', [['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']])}${sel('responsable', 'Todo responsable', uniq('responsable'))}</div>
      <div class="lac-resumen"><b style="color:#ef4444;">${t.vencidos}</b> vencidos · <b>${t.hoy}</b> hoy · ${t.proximos} próximos · ${t.sinFecha} sin fecha · <b style="color:#d97706;">${t.sinAccion}</b> sin acción a revisar${t.rojos ? ` · <b style="color:#ef4444;">🔴 ${t.rojos}</b> con +24 h sin responder` : ''}</div>
      ${BUCKETS.map(([k, n, c]) => { const l = r.items.filter(x => x.bucket === k); return l.length ? `<h4 class="lac-h" style="border-color:${c};">${n} (${l.length})</h4>${l.map(tarjeta).join('')}` : ''; }).join('')}
      ${r.sinAccion.length ? `<h4 class="lac-h" style="border-color:#d97706;">Pendientes de revisar: sin próxima acción ni fecha (${t.sinAccion}${t.sinAccion > r.sinAccion.length ? ', se muestran las ' + r.sinAccion.length + ' más importantes' : ''})</h4><p class="text-muted" style="font-size:11.5px;margin:0 0 6px;">Fichas anteriores a este control. No se les inventó nada: elegí qué sigue en cada una.</p>${r.sinAccion.map(tarjeta).join('')}` : ''}
      ${!r.items.length && !r.sinAccion.length ? '<p class="text-muted">No hay nada pendiente. 🎉</p>' : ''}
      <p class="text-muted" style="font-size:11px;margin-top:10px;">Quedan afuera clientes cerrados, bajas, perdidos y quienes pidieron no recibir seguimiento. Nada se envía solo: «Hecho», «Completar» y «Posponer» solo anotan.</p>`;
    const n = $('leadsHoyN'); if (n) n.textContent = t.aAtender ? ` (${t.aAtender})` : '';
  } catch (e) {
    if (mi !== secuencia) return;
    // Un error NO se muestra como «no hay pendientes»: se dice que no se pudo leer y se ofrece reintentar. El número del botón no se toca.
    cuerpo.innerHTML = `<div class="lac-error" role="alert"><b>No se pudo cargar la lista.</b><div style="margin:4px 0 8px;">${esc(e.message || 'Error desconocido')}</div><div>Esto no significa que no haya pendientes: solo que no se pudieron leer ahora. No se marcó ni se envió nada.</div><button type="button" class="btn btn-primary btn-sm" style="margin-top:8px;" onclick="lacReintentar()">Reintentar</button></div>`;
  }
}
window.lacReintentar = () => { const c = $('lacCuerpo'); if (c) c.innerHTML = '<p class="text-muted text-sm">Cargando…</p>'; pintarCola(); };
window.lacFiltro = (k, v) => { filtro[k] = v; pintarCola(); };
const infoLead = id => window._leadsInfo().cache.find(x => x.id === id);
window.lacHechoPend = id2 => 0;
window.lacHechoPend = function (leadId, pendienteId) { formulario('Pendiente hecho', [{ k: 'resultado', l: 'Resultado', t: 'area' }, { k: 'evidencia', l: 'Evidencia (opcional)' }], 'Se cierra solo con resultado.', async v => { await evento(leadId, { tipo: 'accion_completar', pendienteId, resultado: v.resultado, evidencia: v.evidencia }, 'Pendiente hecho'); pintarCola(); }); };
window.lacHoy = function (leadId, que) {
  const l = infoLead(leadId) || { proximaAccion: null }; const a = l.proximaAccion || {};
  if (que === 'fijar') return formulario('Próxima acción', [{ k: 'tipo', l: 'Qué sigue', t: 'select', o: TIPOS, v: 'seguimiento' }, { k: 'fecha', l: 'Fecha objetivo', t: 'date', v: sumar(1) }, { k: 'texto', l: 'Detalle (opcional)' }], '', async v => { await evento(leadId, { tipo: 'accion_fijar', accion: { tipoAccion: v.tipo, fecha: v.fecha, texto: v.texto } }, 'Acción guardada'); pintarCola(); });
  if (que === 'posponer') return formulario('Posponer', [{ k: 'fecha', l: 'Nueva fecha', t: 'date', v: sumar(3) }, { k: 'motivo', l: 'Motivo', t: 'area' }], '', async v => { await evento(leadId, { tipo: 'accion_posponer', fecha: v.fecha, motivo: v.motivo }, 'Pospuesta'); pintarCola(); });
  formulario('Completar acción', [{ k: 'resultado', l: 'Resultado', t: 'area' }, { k: 'evidencia', l: 'Evidencia (opcional)' }], '', async v => { await evento(leadId, { tipo: 'accion_completar', resultado: v.resultado, evidencia: v.evidencia }, 'Completada'); pintarCola(); setTimeout(() => window.lacHoy(leadId, 'fijar'), 200); });
};

// ── Embudo comercial medible ─────────────────────────────────────────────────────────────────────────────────────────────────────
fijar('abrirEmbudoLeads', function () {
  let m = $('embudoLeadsModal'); if (!m) { m = document.createElement('div'); m.id = 'embudoLeadsModal'; m.className = 'modal-overlay'; document.body.appendChild(m); } m.classList.remove('hidden');
  const hoy = hoyAR(); m.innerHTML = `<div class="modal" style="max-width:760px;width:96vw;max-height:94vh;overflow:auto;"><div class="modal-header"><h3>📊 Resumen del embudo</h3><button class="modal-close" onclick="document.getElementById('embudoLeadsModal').classList.add('hidden')">×</button></div><div class="modal-body">
    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px;"><input type="date" id="embDesde" class="form-control" style="width:auto;font-size:12px;padding:4px 8px;" value="${hoy.slice(0, 8)}01" onchange="embudoCargar()"><span>→</span><input type="date" id="embHasta" class="form-control" style="width:auto;font-size:12px;padding:4px 8px;" value="${hoy}" onchange="embudoCargar()">
    <input id="embCanal" class="form-control" placeholder="Canal" style="width:110px;font-size:12px;padding:4px 8px;" onchange="embudoCargar()"><input id="embVert" class="form-control" placeholder="Vertical" style="width:110px;font-size:12px;padding:4px 8px;" onchange="embudoCargar()"><select id="embPrio" class="form-control" style="width:auto;font-size:12px;padding:4px 8px;" onchange="embudoCargar()"><option value="">Toda prioridad</option><option value="alta">Alta</option><option value="media">Media</option><option value="baja">Baja</option></select><input id="embResp" class="form-control" placeholder="Responsable (email)" style="width:170px;font-size:12px;padding:4px 8px;" onchange="embudoCargar()"></div>
    <div id="embRes"></div><div style="margin-top:12px;"><button type="button" class="btn btn-secondary btn-sm" onclick="lacConfig()">⚙ Días de revisión del presupuesto</button></div></div></div>`; window.embudoCargar();
});
fijar('embudoCargar', async function () {
  const res = $('embRes'); if (!res) return; res.innerHTML = '<p class="text-muted text-sm">Calculando…</p>';
  try {
    const r = await getEmbudoCompleto({ desde: $('embDesde').value, hasta: $('embHasta').value, canal: $('embCanal').value.trim(), vertical: $('embVert').value.trim(), prioridad: $('embPrio').value, responsable: $('embResp').value.trim().toLowerCase() });
    const hs2 = Object.values(r.hitos), max = Math.max(1, ...hs2.map(h => h.fichas)), pc = v => v == null ? '—' : v + '%';
    res.innerHTML = hs2.map(h => `<div class="lac-barra"><span>${esc(h.nombre)}</span><div><i style="width:${Math.round(h.fichas / max * 100)}%"></i></div><b>${h.fichas}</b></div>`).join('')
      + `<div class="lac-resumen" style="margin-top:10px;">Conversión: contacto → interés <b>${pc(r.conversion.contactoAInteres)}</b> · interés → presupuesto <b>${pc(r.conversion.interesAPresupuesto)}</b> · agendada → realizada <b>${pc(r.conversion.agendadaARealizada)}</b> · realizada → pago <b>${pc(r.conversion.realizadaAPago)}</b></div>
      <div class="lac-resumen">Nuevos registros: <b>${r.eventos.nuevosRegistros}</b> · acciones vencidas ahora: <b>${r.eventos.accionesVencidas}</b> · perdidas en el período: <b>${r.eventos.perdidas}</b> · pagos confirmados: <b>${r.eventos.pagosConfirmados}</b></div>
      <div class="lac-brechas"><b>Brechas de datos</b> (para completar, no son errores): ${r.brechas.fichasSinAccion} fichas sin próxima acción · ${r.brechas.registradasSinContactoReal} registradas sin contacto real · ${r.brechas.agendadaSinCoordinar} agendadas sin «meet coordinada» · ${r.brechas.pagoSinPresupuesto} pagos sin presupuesto registrado · ${r.brechas.sinContactoPrevio} pagos sin contacto previo registrado</div>
      <p class="text-muted" style="font-size:11px;">${esc(r.nota)}</p>`;
  } catch (e) { res.innerHTML = `<p style="color:#ef4444;">${esc(e.message || 'No se pudo calcular.')}</p>`; }
});
window.lacConfig = async function () { let c = { revisionPresupuestoDias: [2, 7] }; try { c = await getLeadsConfig(); } catch { /* usa los de siempre */ }
  formulario('Revisión del presupuesto', [{ k: 'dias', l: 'Días después de enviarlo (separados por coma)', v: c.revisionPresupuestoDias.join(', ') }], 'Se crea una tarea de revisión a cada plazo. Se cancelan si responde, rechaza, pide baja o paga. Rige para los presupuestos que se envíen desde ahora.',
    async v => { const d = v.dias.split(/[ ,;]+/).filter(Boolean).map(Number); await setLeadsConfig({ revisionPresupuestoDias: d }); toast('✓ Guardado'); }); };
setTimeout(actualizarBadge, 4000);
