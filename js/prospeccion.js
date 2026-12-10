// «Prospección» dentro del CRM: negocios a los que se les va a proponer algo (separado de Potenciales redes sociales y del email marketing).
// REGLA: nada de acá contacta a nadie. «Enviado» es un dato que se anota a mano; el envío real lo hace una persona por fuera del Hub.
import { getProspectos, crearProspecto, guardarProspecto, borrarProspecto, notaProspecto, importarProspectos, convertirProspecto, getAllClients } from './data.js?v=50';

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = id => document.getElementById(id);
const urlOk = u => /^https?:\/\//i.test(u || '') ? u : '';
const ESTADOS = [['por_verificar', 'Por verificar'], ['analizado', 'Analizado'], ['propuesta_preparada', 'Propuesta preparada'], ['demo_lista', 'Demo lista'], ['enviado', 'Enviado'], ['respondio', 'Respondió'], ['en_conversacion', 'En conversación'], ['ganado', 'Ganado'], ['perdido', 'Perdido'], ['no_contactar', 'No contactar']];
const COLOR = { por_verificar: '#94a3b8', analizado: '#38bdf8', propuesta_preparada: '#a78bfa', demo_lista: '#2dd4bf', enviado: '#f59e0b', respondio: '#fb923c', en_conversacion: '#60a5fa', ganado: '#22c55e', perdido: '#ef4444', no_contactar: '#f87171' };
const DEMO = [['sin_demo', 'Sin demo'], ['encargada', 'Demo encargada'], ['lista', 'Demo lista']];
const PREP = [['sin_empezar', 'Sin empezar'], ['en_curso', 'En curso'], ['lista', 'Lista']];
const PRIO = [['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']];
const CANAL = [['', '—'], ['whatsapp', 'WhatsApp'], ['email', 'Email'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['llamada', 'Llamada'], ['presencial', 'Presencial'], ['otro', 'Otro']];
const nom = (lista, v) => (lista.find(x => x[0] === v) || [0, v || '—'])[1];
let items = [], resumen = {}, total = 0, cargado = false, actual = null, filtroEstado = '', timer = null, importPlan = null, importItems = null;

function toast(t, err) { const d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:'+(err?'#dc2626':'#16a34a')+';color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600;z-index:100000;box-shadow:0 4px 16px rgba(0,0,0,.3);max-width:90vw;text-align:center;'; document.body.appendChild(d); setTimeout(() => d.remove(), 3000); }
function aviso(t, err) { const el = $('proMsg'); if (!el) return; el.textContent = t || ''; el.style.color = err ? '#ef4444' : 'var(--text-muted)'; }
const opciones = (lista, sel) => lista.map(([v, t]) => `<option value="${v}"${v === sel ? ' selected' : ''}>${t}</option>`).join('');

function consulta() {
  return { estado: filtroEstado, q: $('proQ')?.value.trim(), pais: $('proPais')?.value, vertical: $('proVert')?.value, prioridad: $('proPrio')?.value, demo: $('proDemo')?.value, envio: $('proEnvio')?.value };
}
async function traer() {
  try {
    const d = await getProspectos(consulta());
    items = d.items || []; resumen = d.resumen || {}; total = d.total || 0; cargado = true;
    const n = $('crmProspConteo'); if (n) n.textContent = ` (${total})`;
    pintarChips(); pintar();
  } catch (e) { $('proTabla').innerHTML = `<p style="color:#ef4444;padding:14px;">${esc(e.message || 'No se pudo cargar.')}</p>`; }
}
window.cargarProspeccion = function (forzar) { if (cargado && !forzar) { pintarChips(); pintar(); return; } $('proTabla').innerHTML = '<p class="text-muted text-sm" style="padding:14px;">Cargando…</p>'; traer(); };
window.proFiltrar = function (inmediato) { clearTimeout(timer); timer = setTimeout(traer, inmediato ? 0 : 300); };
window.proEstadoFiltro = function (v) { filtroEstado = filtroEstado === v ? '' : v; traer(); };

function pintarChips() {
  $('proChips').innerHTML = `<button type="button" class="pro-chip${filtroEstado ? '' : ' on'}" onclick="proEstadoFiltro('')">Todos <b>${total}</b></button>` +
    ESTADOS.map(([v, t]) => `<button type="button" class="pro-chip${filtroEstado === v ? ' on' : ''}" style="--c:${COLOR[v]}" onclick="proEstadoFiltro('${v}')"><i></i>${t} <b>${resumen[v] || 0}</b></button>`).join('');
}
function pintar() {
  $('proConteo').textContent = items.length === total ? `${total} negocios` : `${items.length} de ${total} negocios`;
  $('proTabla').innerHTML = items.length ? `<table class="data-table pro-tabla"><thead><tr><th>Negocio</th><th>Estado</th><th>Demo</th><th>Envío</th><th>Respuesta</th><th>Próxima acción</th><th></th></tr></thead><tbody>
    ${items.map(p => `<tr>
      <td class="pro-c-neg" data-l="Negocio"><a href="#" class="pro-link" title="Abrir ficha" onclick="proAbrir('${esc(p.id)}');return false;">${esc(p.negocio)}</a> <button type="button" class="pro-edit" title="Cambiar nombre" onclick="proNombre('${esc(p.id)}')">✎</button>${p.clienteId ? ' <span class="pro-tag" style="--c:#22c55e">Cliente</span>' : ''}${p.prioridad === 'alta' ? ' <span class="pro-tag" style="--c:#ef4444">Prioridad alta</span>' : p.prioridad === 'baja' ? ' <span class="pro-tag" style="--c:#94a3b8">Baja</span>' : ''}
        <div class="text-muted" style="font-size:12px;">${esc([p.rubro, p.ciudad, p.pais].filter(Boolean).join(' · ')) || '—'}${p.vertical ? ` · <b>${esc(p.vertical)}</b>` : ''}</div></td>
      <td class="pro-c-est" data-l="Estado"><select class="form-control pro-estado" style="--c:${COLOR[p.estado]}" onchange="proEstado('${esc(p.id)}',this.value)">${opciones(ESTADOS, p.estado)}</select></td>
      <td class="pro-c" data-l="Demo"><select class="form-control pro-ed" onchange="proCampo('${esc(p.id)}','demoEstado',this.value)">${opciones(DEMO, p.demoEstado)}</select>${p.demoEstado !== 'sin_demo' ? `<label class="pro-chk-l"><input type="checkbox" ${p.demoVerificada ? 'checked' : ''} onchange="proCampo('${esc(p.id)}','demoVerificada',this.checked)"> verificada</label>` : ''}</td>
      <td class="pro-c" data-l="Envío"><input type="date" class="form-control pro-ed" value="${esc(p.envioFecha || '')}" onchange="proCampo('${esc(p.id)}','envioFecha',this.value)"><select class="form-control pro-ed" onchange="proCampo('${esc(p.id)}','envioCanal',this.value)">${opciones(CANAL, p.envioCanal || '')}</select></td>
      <td class="pro-c" data-l="Respuesta"><input type="date" class="form-control pro-ed" value="${esc(p.respuestaFecha || '')}" onchange="proCampo('${esc(p.id)}','respuestaFecha',this.value)"><input type="text" class="form-control pro-ed" placeholder="Sin respuesta" value="${esc(p.respuestaTexto || '')}" onchange="proCampo('${esc(p.id)}','respuestaTexto',this.value)"></td>
      <td class="pro-c" data-l="Próxima acción"><input type="text" class="form-control pro-ed" placeholder="—" value="${esc(p.proximaAccion || '')}" onchange="proCampo('${esc(p.id)}','proximaAccion',this.value)"><input type="date" class="form-control pro-ed" value="${esc(p.proximaAccionFecha || '')}" onchange="proCampo('${esc(p.id)}','proximaAccionFecha',this.value)"></td>
      <td class="pro-c-btn" data-l=""><button class="btn btn-secondary btn-sm" onclick="proAbrir('${esc(p.id)}')">Ficha</button></td></tr>`).join('')}</tbody></table>` : '<p class="text-muted text-sm" style="padding:14px;">No hay negocios con esos filtros. Usá «Importar» para cargar la lista inicial o «+ Nuevo negocio».</p>';
  // filtros dinámicos
  const paises = [...new Set(items.map(p => p.pais).filter(Boolean))].sort(), verts = [...new Set(items.map(p => p.vertical).filter(Boolean))].sort();
  const sp = $('proPais'); if (sp && sp.options.length <= 1) paises.forEach(x => sp.add(new Option(x, x)));
  const sv = $('proVert'); if (sv && sv.options.length <= 1) verts.forEach(x => sv.add(new Option(x, x)));
}

window.proCampo = async function (id, campo, valor) {
  const i = items.findIndex(x => x.id === id); if (i < 0) return;
  try { const r = await guardarProspecto(id, { [campo]: valor }); items[i] = r.item; aviso('Guardado.'); if (campo === 'demoEstado') pintar(); }
  catch (e) { aviso(e.message || 'No se pudo guardar.', true); traer(); }
};
window.proNombre = function (id) {
  const p = items.find(x => x.id === id); if (!p) return;
  const n = prompt('Nombre del negocio:', p.negocio || ''); if (n == null || !n.trim() || n.trim() === p.negocio) return;
  window.proCampo(id, 'negocio', n.trim()).then(pintar);
};
window.proEstado = async function (id, valor) {
  try { const r = await guardarProspecto(id, { estado: valor }); const i = items.findIndex(x => x.id === id); if (i >= 0) items[i] = r.item; aviso('Estado guardado. (No se envió nada a nadie: es solo un dato.)'); await traer(); }
  catch (e) { aviso(e.message || 'No se pudo guardar.', true); traer(); }
};

// ── Ficha ──────────────────────────────────────────────────────────────
const CAMPOS_TXT = ['negocio', 'rubro', 'ciudad', 'pais', 'sitio', 'instagram', 'facebook', 'tiktok', 'otrasRedes', 'whatsapp', 'emailComercial', 'fuente', 'fuenteFecha', 'tiene', 'oportunidad', 'evidencia', 'vertical', 'oferta', 'demoUrl', 'envioFecha', 'respuestaTexto', 'respuestaFecha', 'ultimaFecha', 'proximaAccion', 'proximaAccionFecha', 'notas'];
const CAMPOS_SEL = ['estado', 'prioridad', 'preparacion', 'demoEstado', 'envioCanal'];
const CAMPOS_CHK = ['whatsappVerificado', 'emailVerificado', 'demoVerificada'];
function llenarFicha(p) {
  CAMPOS_TXT.forEach(c => { const el = $('pf_' + c); if (el) el.value = p[c] || ''; });
  $('pf_estado').innerHTML = opciones(ESTADOS, p.estado || 'por_verificar'); $('pf_prioridad').innerHTML = opciones(PRIO, p.prioridad || 'media');
  $('pf_preparacion').innerHTML = opciones(PREP, p.preparacion || 'sin_empezar'); $('pf_demoEstado').innerHTML = opciones(DEMO, p.demoEstado || 'sin_demo'); $('pf_envioCanal').innerHTML = opciones(CANAL, p.envioCanal || '');
  CAMPOS_CHK.forEach(c => { $('pf_' + c).checked = !!p[c]; });
  $('proFichaTitulo').textContent = p.id ? p.negocio : 'Nuevo negocio';
  const sitio = urlOk(p.sitio), demo = urlOk(p.demoUrl), wa = /wa\.me\//.test(p.whatsapp || '') ? urlOk(p.whatsapp.match(/https?:\/\/\S+/)?.[0]) : '';
  $('proFichaLinks').innerHTML = [sitio && `<a href="${esc(sitio)}" target="_blank" rel="noopener">Abrir sitio</a>`, demo && `<a href="${esc(demo)}" target="_blank" rel="noopener">Abrir demo privada</a>`, wa && `<a href="${esc(wa)}" target="_blank" rel="noopener">Abrir WhatsApp</a>`].filter(Boolean).join(' · ');
  const hist = (p.historial || []).slice().reverse();
  $('proHistorial').innerHTML = hist.length ? hist.map(h => `<div class="pro-h"><span>${esc(String(h.fecha || '').replace('T', ' ').slice(0, 16))} · ${esc(h.tipo)}</span><div>${esc(h.texto)}</div></div>`).join('') : '<p class="text-muted text-sm" style="margin:0;">Sin movimientos todavía.</p>';
  $('proConvBox').style.display = p.id ? '' : 'none';
  $('proConvEstado').innerHTML = p.clienteId ? `<span style="color:#22c55e;font-weight:700;">✓ Ya es cliente del Hub</span> <span class="text-muted">(id: ${esc(p.clienteId)})</span>` : 'Cuando el cierre esté confirmado, convertilo en cliente del Hub (queda el vínculo y todo el historial).';
  $('proConvBtn').style.display = p.clienteId ? 'none' : ''; $('proBorrarBtn').style.display = p.id && !p.clienteId ? '' : 'none';
  $('proFichaErr').textContent = '';
}
window.proAbrir = function (id) { actual = items.find(x => x.id === id) || { id: '' }; llenarFicha(actual); $('proFichaModal').classList.remove('hidden'); };
window.proNuevo = function () { actual = { id: '' }; llenarFicha({ id: '', prioridad: 'media', estado: 'por_verificar' }); $('proFichaModal').classList.remove('hidden'); };
window.proCerrarFicha = function () { $('proFichaModal').classList.add('hidden'); actual = null; };
function leerFicha() {
  const o = {}; CAMPOS_TXT.forEach(c => { const el = $('pf_' + c); if (el) o[c] = el.value.trim(); }); CAMPOS_SEL.forEach(c => { o[c] = $('pf_' + c).value; }); CAMPOS_CHK.forEach(c => { o[c] = $('pf_' + c).checked; }); return o;
}
window.proGuardar = async function () {
  const btn = $('proGuardarBtn'), datos = leerFicha(); $('proFichaErr').textContent = '';
  if (!datos.negocio) { $('proFichaErr').textContent = 'Poné el nombre del negocio.'; return; }
  btn.disabled = true;
  try {
    const r = actual && actual.id ? await guardarProspecto(actual.id, datos) : await crearProspecto(datos);
    aviso(r.ignorados && r.ignorados.length ? 'Guardado. Se ignoraron por inválidos: ' + r.ignorados.join(', ') : 'Ficha guardada. (No se envió nada a nadie.)');
    const msg = r.ignorados && r.ignorados.length ? 'Guardado. Se ignoraron por inválidos: ' + r.ignorados.join(', ') : '✓ Ficha guardada';
    proCerrarFicha(); toast(msg); await traer();
  } catch (e) { $('proFichaErr').textContent = e.message || 'No se pudo guardar.'; toast('✗ No se guardó: ' + (e.message || 'error'), true); }
  btn.disabled = false;
};
window.proNota = async function () {
  const t = $('proNotaTxt').value.trim(); if (!t || !actual?.id) return;
  try { const r = await notaProspecto(actual.id, t); $('proNotaTxt').value = ''; actual = r.item; llenarFicha(r.item); await traer(); } catch (e) { $('proFichaErr').textContent = e.message || 'No se pudo guardar la nota.'; }
};
window.proBorrar = async function () {
  if (!actual?.id || !confirm('¿Borrar esta ficha? No se puede deshacer.')) return;
  try { await borrarProspecto(actual.id); proCerrarFicha(); await traer(); aviso('Ficha borrada.'); } catch (e) { $('proFichaErr').textContent = e.message || 'No se pudo borrar.'; }
};

// ── Convertir a cliente ────────────────────────────────────────────────
window.proConvertir = async function () {
  if (!actual?.id) return;
  $('proConvErr').textContent = ''; $('proConvPass').value = ''; $('proConvEmail').value = actual.emailComercial || '';
  $('proConvSel').innerHTML = '<option value="">Cargando…</option>';
  $('proConvModal').classList.remove('hidden');
  try { const cl = await getAllClients(); $('proConvSel').innerHTML = '<option value="">— Elegí un cliente existente —</option>' + (cl || []).map(c => `<option value="${esc(c.id)}">${esc(c.nombre)}${c.email ? ' · ' + esc(c.email) : ''}</option>`).join(''); }
  catch { $('proConvSel').innerHTML = '<option value="">No se pudo cargar la lista</option>'; }
};
window.proConvCerrar = function () { $('proConvModal').classList.add('hidden'); };
async function convertir(body) {
  $('proConvErr').textContent = '';
  try {
    const r = await convertirProspecto(actual.id, body);
    proConvCerrar(); actual = r.item; llenarFicha(r.item); await traer();
    aviso(r.yaConvertido ? 'Ya estaba convertido: no se creó nada nuevo.' : 'Listo: quedó como cliente del Hub y la ficha pasó a Ganado.');
  } catch (e) { $('proConvErr').textContent = e.message || 'No se pudo convertir.'; }
}
window.proConvCrear = async function () {
  if (!confirm('Esto crea el cliente en el Hub y, como en cualquier alta, le llega el mail de bienvenida con su acceso. ¿Confirmás que el cierre está hecho?')) return;
  await convertir({ modo: 'crear', email: $('proConvEmail').value.trim(), password: $('proConvPass').value });
};
window.proConvVincular = async function () { const id = $('proConvSel').value; if (!id) { $('proConvErr').textContent = 'Elegí el cliente.'; return; } await convertir({ modo: 'vincular', clientId: id }); };

// ── Importar (vista previa → aplicar) ──────────────────────────────────
function csvAFilas(txt) {
  const filas = []; let f = [], c = '', q = false;
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) { if (ch === '"' && txt[i + 1] === '"') { c += '"'; i++; } else if (ch === '"') q = false; else c += ch; }
    else if (ch === '"') q = true; else if (ch === ',' || ch === ';') { f.push(c); c = ''; } else if (ch === '\n') { f.push(c); filas.push(f); f = []; c = ''; } else if (ch !== '\r') c += ch;
  }
  if (c || f.length) { f.push(c); filas.push(f); }
  const [cab, ...resto] = filas.filter(r => r.some(x => x.trim())); if (!cab) return [];
  return resto.map(r => Object.fromEntries(cab.map((h, i) => [h.trim(), (r[i] || '').trim()])));
}
window.proImportar = function () { importPlan = null; importItems = null; $('proImpPrev').innerHTML = ''; $('proImpAplicar').style.display = 'none'; $('proImpErr').textContent = ''; $('proImpFile').value = ''; $('proImpModal').classList.remove('hidden'); };
window.proImpCerrar = function () { $('proImpModal').classList.add('hidden'); };
async function vistaPrevia(filas) {
  importItems = filas; $('proImpErr').textContent = ''; $('proImpPrev').innerHTML = '<p class="text-muted text-sm">Calculando…</p>';
  try {
    const r = await importarProspectos(filas, false); importPlan = r;
    const s = r.resumen, ETQ = { nueva: ['Nueva', '#22c55e'], actualiza: ['Actualiza', '#f59e0b'], sin_cambios: ['Sin cambios', '#94a3b8'], omitida: ['Omitida', '#ef4444'] };
    $('proImpPrev').innerHTML = `<p style="font-size:13px;margin:0 0 8px;"><b>${s.nuevas}</b> nuevas · <b>${s.actualizadas}</b> se actualizan · <b>${s.sinCambios}</b> sin cambios · <b>${s.omitidas}</b> omitidas. <span class="text-muted">Esto es solo una vista previa: todavía no se guardó nada.</span></p>
      <div style="max-height:34vh;overflow:auto;border:1px solid var(--border);border-radius:8px;">${r.plan.map(x => { const [t, c] = ETQ[x.accion] || ['', '#94a3b8']; return `<div class="pro-h"><span class="pro-tag" style="--c:${c}">${t}</span> <b>${esc(x.negocio || 'Fila ' + x.fila)}</b>${x.motivo ? ' · ' + esc(x.motivo) : ''}${x.cambios ? `<div class="text-muted" style="font-size:12px;">${x.cambios.map(k => esc(k.campo)).join(', ')}</div>` : ''}${x.protegidos && x.protegidos.length ? `<div class="text-muted" style="font-size:12px;">Se respetan tus ediciones en: ${x.protegidos.map(esc).join(', ')}</div>` : ''}</div>`; }).join('')}</div>`;
    $('proImpAplicar').style.display = (s.nuevas || s.actualizadas) ? '' : 'none';
  } catch (e) { $('proImpPrev').innerHTML = ''; $('proImpErr').textContent = e.message || 'No se pudo calcular la vista previa.'; }
}
window.proImpArchivo = async function (inp) {
  const f = inp.files && inp.files[0]; if (!f) return;
  try {
    const txt = await f.text(); let filas;
    if (/\.json$/i.test(f.name)) { const j = JSON.parse(txt); filas = Array.isArray(j) ? j : j.items; } else filas = csvAFilas(txt);
    if (!Array.isArray(filas) || !filas.length) throw new Error('El archivo no tiene filas. Usá .json o .csv con la primera fila de encabezados (negocio, rubro, ciudad, pais, sitio, whatsapp, …).');
    await vistaPrevia(filas);
  } catch (e) { $('proImpErr').textContent = e.message || 'No se pudo leer el archivo.'; }
};
window.proImpSemilla = async function () {
  try { const r = await fetch('../data/prospeccion-inicial.json?v=1'); if (!r.ok) throw new Error('No se encontró la lista inicial.'); const j = await r.json(); await vistaPrevia(j.items || []); }
  catch (e) { $('proImpErr').textContent = e.message || 'No se pudo cargar la lista inicial.'; }
};
window.proImpAplicar = async function () {
  if (!importItems) return; const b = $('proImpAplicar'); b.disabled = true;
  try { const r = await importarProspectos(importItems, true); proImpCerrar(); aviso(`Importado: ${r.resumen.nuevas} nuevas, ${r.resumen.actualizadas} actualizadas. No se contactó a nadie.`); await traer(); }
  catch (e) { $('proImpErr').textContent = e.message || 'No se pudo importar.'; }
  b.disabled = false;
};

// ── Excel ──────────────────────────────────────────────────────────────
window.proExcel = async function () {
  aviso('Preparando el Excel…');
  try {
    const d = await getProspectos({});
    if (!window.XLSX) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = res; s.onerror = () => rej(new Error('No se pudo cargar el generador de Excel.')); document.head.appendChild(s); });
    const cab = ['Negocio', 'Rubro', 'Ciudad', 'País', 'Sitio', 'Instagram', 'WhatsApp', 'WhatsApp verificado', 'Email comercial', 'Email verificado', 'Fuente', 'Fecha fuente', 'Ya tiene', 'Oportunidad', 'Evidencia', 'Vertical', 'Oferta', 'Prioridad', 'Estado', 'Preparación', 'Demo', 'Demo verificada', 'Demo (link privado)', 'Fecha de envío', 'Canal de envío', 'Respuesta', 'Fecha de respuesta', 'Última fecha', 'Próxima acción', 'Fecha próxima acción', 'Notas', 'Cliente (id)'];
    const filas = d.items.map(p => [p.negocio, p.rubro, p.ciudad, p.pais, p.sitio, p.instagram, p.whatsapp, p.whatsappVerificado ? 'Sí' : 'No', p.emailComercial, p.emailVerificado ? 'Sí' : 'No', p.fuente, p.fuenteFecha, p.tiene, p.oportunidad, p.evidencia, p.vertical, p.oferta, nom(PRIO, p.prioridad), nom(ESTADOS, p.estado), nom(PREP, p.preparacion), nom(DEMO, p.demoEstado), p.demoVerificada ? 'Sí' : 'No', p.demoUrl, p.envioFecha, nom(CANAL, p.envioCanal), p.respuestaTexto, p.respuestaFecha, p.ultimaFecha, p.proximaAccion, p.proximaAccionFecha, p.notas, p.clienteId]);
    const ws = XLSX.utils.aoa_to_sheet([cab, ...filas]); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Prospección');
    XLSX.writeFile(wb, `prospeccion-${new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10)}.xlsx`); aviso(`Listo: ${filas.length} negocios.`);
  } catch (e) { aviso(e.message || 'No se pudo exportar.', true); }
};
