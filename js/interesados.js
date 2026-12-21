// «Interesados Apps» dentro del CRM: gente que quiere aprender a crear y vender apps y a la que se le escribe DE A POCO, a mano.
// REGLA: nada de acá contacta a nadie. «Mensaje enviado» es un dato que se anota a mano. El texto del mensaje lo redacta Dot/ChatGPT (o
// una persona) y queda en la ficha; el botón de WhatsApp solo ABRE el chat con ese texto cargado en otra pestaña y el envío lo hace una
// persona tocando «enviar». Los recordatorios («Ya toca») son avisos en pantalla: no mandan nada. El diagnóstico puede venir de una IA y no siempre acierta:
// queda «sin revisar» hasta que se tilda «Lo revisé».
import { getInteresados, crearInteresado, guardarInteresado, borrarInteresado, notaInteresado, importarInteresados } from './data.js?v=62';

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = id => document.getElementById(id);
const ESTADOS = [['sin_contactar', 'Sin contactar'], ['mensaje_enviado', 'Mensaje enviado'], ['respondio', 'Respondió'], ['recontactar', 'Recontactar'], ['compra', 'Compra'], ['descartado', 'Descartado']];
const COLOR = { sin_contactar: '#94a3b8', mensaje_enviado: '#f59e0b', respondio: '#60a5fa', recontactar: '#fb923c', compra: '#22c55e', descartado: '#ef4444' };
const FUENTE = [['', '—'], ['chatgpt', 'ChatGPT / IA'], ['manual', 'Yo']];
const nom = (lista, v) => (lista.find(x => x[0] === v) || [0, v || '—'])[1];
const opciones = (lista, sel) => lista.map(([v, t]) => `<option value="${v}"${v === sel ? ' selected' : ''}>${t}</option>`).join('');
const hoy = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
let items = [], resumen = {}, total = 0, coinciden = 0, hayMas = false, cargado = false, actual = null, filtroEstado = '', timer = null, importItems = null;

function aviso(t, err) { const el = $('intrMsg'); if (!el) return; el.textContent = t || ''; el.style.color = err ? '#ef4444' : 'var(--text-muted)'; }
function consulta(desde) {
  return { estado: filtroEstado, q: $('intrQ')?.value.trim(), pais: $('intrPais')?.value, contacto: $('intrContacto')?.value, revision: $('intrRev')?.value, recontactar: $('intrRecon')?.value, limite: 100, desde: desde || 0 };
}
async function traer(mas) {
  try {
    const d = await getInteresados(consulta(mas ? items.length : 0));
    items = mas ? items.concat(d.items || []) : (d.items || []);
    resumen = d.resumen || {}; total = d.total || 0; coinciden = d.coinciden || 0; hayMas = !!d.hayMas; cargado = true;
    const n = $('crmIntConteo'); if (n) n.textContent = ` (${total})`;
    const sp = $('intrPais'); if (sp) { const sel = sp.value; sp.innerHTML = '<option value="">Todos los países</option>' + (d.paises || []).map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join(''); sp.value = sel; }
    pintarAviso(d.recontactarHoy || 0); pintarChips(); pintar();
  } catch (e) { $('intrTabla').innerHTML = `<p style="color:#ef4444;padding:14px;">${esc(e.message || 'No se pudo cargar.')}</p>`; }
}
window.cargarInteresados = function (forzar) { if (cargado && !forzar) { pintarChips(); pintar(); return; } $('intrTabla').innerHTML = '<p class="text-muted text-sm" style="padding:14px;">Cargando…</p>'; traer(); };
window.intrFiltrar = function (inmediato) { clearTimeout(timer); timer = setTimeout(() => traer(), inmediato ? 0 : 300); };
window.intrEstadoFiltro = function (v) { filtroEstado = filtroEstado === v ? '' : v; traer(); };
window.intrMas = function () { traer(true); };

function pintarAviso(n) {
  const el = $('intrAviso'); if (!el) return;
  const filtrando = $('intrRecon')?.value === 'vencidos';
  el.innerHTML = n || filtrando ? `<div class="pro-aviso"><span>🔔 <b>${n}</b> ${n === 1 ? 'persona para recontactar hoy' : 'personas para recontactar hoy'}</span>${filtrando ? '<button type="button" class="btn btn-secondary btn-sm" onclick="intrVerRecontactos(false)">Ver todas</button>' : '<button type="button" class="btn btn-primary btn-sm" onclick="intrVerRecontactos(true)">Verlas</button>'}</div>` : '';
}
window.intrVerRecontactos = function (si) { const s = $('intrRecon'); if (s) s.value = si ? 'vencidos' : ''; filtroEstado = ''; traer(); };

function pintarChips() {
  $('intrChips').innerHTML = `<button type="button" class="pro-chip${filtroEstado ? '' : ' on'}" onclick="intrEstadoFiltro('')">Todos <b>${total}</b></button>` +
    ESTADOS.map(([v, t]) => `<button type="button" class="pro-chip${filtroEstado === v ? ' on' : ''}" style="--c:${COLOR[v]}" onclick="intrEstadoFiltro('${v}')"><i></i>${t} <b>${resumen[v] || 0}</b></button>`).join('');
}
const linkWA = (p, texto) => { const t = texto === undefined ? (p.mensaje || '') : texto; return p.wa ? `https://wa.me/${encodeURIComponent(p.wa)}${t ? '?text=' + encodeURIComponent(t) : ''}` : ''; };
const linkIG = p => p.usuario ? `https://www.instagram.com/${encodeURIComponent(p.usuario)}/` : '';
function pintar() {
  $('intrConteo').textContent = items.length === coinciden && coinciden === total ? `${total} personas` : `${items.length} de ${coinciden} personas`;
  $('intrMas').style.display = hayMas ? '' : 'none';
  const hoyS = hoy();
  $('intrTabla').innerHTML = items.length ? `<table class="data-table pro-tabla"><thead><tr><th>Persona</th><th>Estado</th><th>Mensaje enviado</th><th>Respuesta</th><th>Recontactar</th><th></th></tr></thead><tbody>
    ${items.map(p => { const wa = linkWA(p), ig = linkIG(p), toca = !!p.toca, puedeEnviar = p.mensaje && (p.estado === 'sin_contactar' || p.estado === 'recontactar');
      return `<tr>
      <td class="pro-c-neg" data-l="Persona"><a href="#" class="pro-link" title="Abrir ficha" onclick="intrAbrir('${esc(p.id)}');return false;">${esc(p.nombre)}</a>${p.diagnostico && !p.diagnosticoRevisado ? ' <span class="pro-tag" style="--c:#f59e0b" title="El diagnóstico todavía no lo revisaste">Sin revisar</span>' : ''}${toca ? ' <span class="pro-tag" style="--c:#fb923c" title="Ya pasó la fecha de recontacto, o van más de 3 días sin respuesta">Ya toca</span>' : ''}
        <div class="text-muted" style="font-size:12px;">${esc([p.pais, p.telefono, p.usuario ? '@' + p.usuario : ''].filter(Boolean).join(' · ')) || '—'}</div></td>
      <td class="pro-c-est" data-l="Estado"><select class="form-control pro-estado" style="--c:${COLOR[p.estado]}" onchange="intrEstado('${esc(p.id)}',this.value)">${opciones(ESTADOS, p.estado)}</select></td>
      <td class="pro-c" data-l="Mensaje enviado"><input type="date" class="form-control pro-ed" value="${esc(p.mensajeFecha || '')}" onchange="intrCampo('${esc(p.id)}','mensajeFecha',this.value)"></td>
      <td class="pro-c" data-l="Respuesta"><input type="date" class="form-control pro-ed" value="${esc(p.respuestaFecha || '')}" onchange="intrCampo('${esc(p.id)}','respuestaFecha',this.value)"><input type="text" class="form-control pro-ed" placeholder="Sin respuesta" value="${esc(p.respuestaTexto || '')}" onchange="intrCampo('${esc(p.id)}','respuestaTexto',this.value)"></td>
      <td class="pro-c" data-l="Recontactar"><input type="date" class="form-control pro-ed" value="${esc(p.recontactarFecha || '')}" onchange="intrCampo('${esc(p.id)}','recontactarFecha',this.value)"></td>
      <td class="pro-c-btn" data-l="">${wa ? `<a class="btn btn-secondary btn-sm" href="${esc(wa)}" target="_blank" rel="noopener" title="${p.mensaje ? 'Abre WhatsApp con el mensaje ya cargado: lo enviás vos con el botón de enviar' : 'Todavía no hay mensaje: abre el chat vacío'}">${p.mensaje ? 'WhatsApp con mensaje' : 'WhatsApp'}</a> ${puedeEnviar ? `<button class="btn btn-secondary btn-sm" title="Anota «Mensaje enviado» con la fecha de hoy" onclick="intrEstado('${esc(p.id)}','mensaje_enviado')">Ya lo envié</button> ` : ''}` : ig ? `<a class="btn btn-secondary btn-sm" href="${esc(ig)}" target="_blank" rel="noopener">Instagram</a> ` : ''}<button class="btn btn-secondary btn-sm" onclick="intrAbrir('${esc(p.id)}')">Ficha</button></td></tr>`; }).join('')}</tbody></table>` : '<p class="text-muted text-sm" style="padding:14px;">No hay personas con esos filtros. Usá «Importar» para cargar la lista o «+ Nueva persona».</p>';
}

window.intrCampo = async function (id, campo, valor) {
  const i = items.findIndex(x => x.id === id); if (i < 0) return;
  try { const r = await guardarInteresado(id, { [campo]: valor }); items[i] = r.item; aviso('Guardado.'); }
  catch (e) { aviso(e.message || 'No se pudo guardar.', true); traer(); }
};
window.intrEstado = async function (id, valor) {
  try { await guardarInteresado(id, { estado: valor }); aviso('Estado guardado. (No se envió nada a nadie: es solo un dato.)'); const y = window.scrollY; await traer(); window.scrollTo(0, y); }
  catch (e) { aviso(e.message || 'No se pudo guardar.', true); traer(); }
};

// ── Ficha ──────────────────────────────────────────────────────────────
const CAMPOS_TXT = ['nombre', 'telefono', 'usuario', 'pais', 'origen', 'interes', 'diagnostico', 'mensaje', 'mensajeFecha', 'respuestaFecha', 'recontactarFecha', 'respuestaTexto', 'proximaAccion', 'compraFecha', 'compraDetalle', 'notas'];
function llenarFicha(p) {
  CAMPOS_TXT.forEach(c => { const el = $('inf_' + c); if (el) el.value = p[c] || ''; });
  $('inf_estado').innerHTML = opciones(ESTADOS, p.estado || 'sin_contactar');
  $('inf_diagnosticoFuente').innerHTML = opciones(FUENTE, p.diagnosticoFuente || '');
  $('inf_diagnosticoRevisado').checked = !!p.diagnosticoRevisado;
  $('intrFichaTitulo').textContent = p.id ? p.nombre : 'Nueva persona';
  const ig = linkIG(p);
  $('intrFichaLinks').innerHTML = ig ? `<a href="${esc(ig)}" target="_blank" rel="noopener">Abrir Instagram</a>` : '';
  $('intrMsgAviso').textContent = ''; $('intrMsgWABtn').style.display = p.wa ? '' : 'none';
  const hist = (p.historial || []).slice().reverse();
  $('intrHistorial').innerHTML = hist.length ? hist.map(h => `<div class="pro-h"><span>${esc(String(h.fecha || '').replace('T', ' ').slice(0, 16))} · ${esc(h.tipo)}</span><div>${esc(h.texto)}</div></div>`).join('') : '<p class="text-muted text-sm" style="margin:0;padding:8px 10px;">Sin movimientos todavía.</p>';
  $('intrBorrarBtn').style.display = p.id ? '' : 'none';
  $('intrFichaErr').textContent = '';
}
window.intrAbrir = function (id) { actual = items.find(x => x.id === id) || { id: '' }; llenarFicha(actual); $('intrFichaModal').classList.remove('hidden'); };
window.intrNuevo = function () { actual = { id: '' }; llenarFicha({ id: '', estado: 'sin_contactar' }); $('intrFichaModal').classList.remove('hidden'); };
window.intrCerrarFicha = function () { $('intrFichaModal').classList.add('hidden'); actual = null; };
function leerFicha() {
  const o = {}; CAMPOS_TXT.forEach(c => { const el = $('inf_' + c); if (el) o[c] = el.value.trim(); });
  o.estado = $('inf_estado').value; o.diagnosticoFuente = $('inf_diagnosticoFuente').value; o.diagnosticoRevisado = $('inf_diagnosticoRevisado').checked;
  return o;
}
window.intrGuardar = async function () {
  const btn = $('intrGuardarBtn'), datos = leerFicha(); $('intrFichaErr').textContent = '';
  if (!datos.telefono && !datos.usuario) { $('intrFichaErr').textContent = 'Poné el teléfono o el usuario de Instagram.'; return; }
  btn.disabled = true;
  try {
    const r = actual && actual.id ? await guardarInteresado(actual.id, datos) : await crearInteresado(datos);
    aviso(r.ignorados && r.ignorados.length ? 'Guardado. Se ignoraron por inválidos: ' + r.ignorados.join(', ') : 'Ficha guardada. (No se envió nada a nadie.)');
    actual = r.item; llenarFicha(r.item); await traer();
  } catch (e) { $('intrFichaErr').textContent = e.message || 'No se pudo guardar.'; }
  btn.disabled = false;
};
// Mensaje listo para enviar: usa lo que está escrito en la ficha (aunque todavía no se haya guardado). NO envía: solo abre/copia.
window.intrMsgWA = function () {
  const t = $('inf_mensaje').value.trim(), tel = (actual?.wa || '') || String($('inf_telefono').value || '').replace(/\D/g, '');
  if (tel.length < 8) { $('intrMsgAviso').textContent = 'Esta persona no tiene teléfono: cargalo arriba para usar WhatsApp.'; return; }
  if (!t) { $('intrMsgAviso').textContent = 'Todavía no hay mensaje: pegá abajo el texto que redactó Dot.'; return; }
  window.open(linkWA({ wa: tel }, t), '_blank', 'noopener');
  $('intrMsgAviso').textContent = 'Se abrió WhatsApp con el mensaje cargado. Tocá «enviar» allá y después «Ya lo envié».';
};
window.intrMsgCopiar = async function () {
  const t = $('inf_mensaje').value.trim(); if (!t) { $('intrMsgAviso').textContent = 'Todavía no hay mensaje para copiar.'; return; }
  try { await navigator.clipboard.writeText(t); $('intrMsgAviso').textContent = 'Mensaje copiado.'; }
  catch { $('inf_mensaje').select(); $('intrMsgAviso').textContent = 'Seleccionado: copialo con Ctrl+C.'; }
};
window.intrYaEnvie = function () { $('inf_estado').value = 'mensaje_enviado'; intrGuardar(); };
window.intrRecontactoEn = function (dias) { $('inf_recontactarFecha').value = new Date(Date.now() - 3 * 3600e3 + dias * 86400e3).toISOString().slice(0, 10); if ($('inf_estado').value === 'mensaje_enviado' || $('inf_estado').value === 'respondio') $('inf_estado').value = 'recontactar'; };
window.intrNota = async function () {
  const t = $('intrNotaTxt').value.trim(); if (!t || !actual?.id) return;
  try { const r = await notaInteresado(actual.id, t); $('intrNotaTxt').value = ''; actual = r.item; llenarFicha(r.item); await traer(); } catch (e) { $('intrFichaErr').textContent = e.message || 'No se pudo guardar la nota.'; }
};
window.intrBorrar = async function () {
  if (!actual?.id || !confirm('¿Borrar a esta persona? No se puede deshacer.')) return;
  try { await borrarInteresado(actual.id); intrCerrarFicha(); await traer(); aviso('Borrada.'); } catch (e) { $('intrFichaErr').textContent = e.message || 'No se pudo borrar.'; }
};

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
// Reconoce los encabezados de la Sheet («Nombre», «Teléfono», «Teléfono solo con números», «País», «Usuario (@)», «Nota») y los del propio Hub.
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function campoDe(h) {
  const n = norm(h);
  if (n === 'n' || n === 'no' || n === 'numero' || n === 'nro') return '';
  if (n.startsWith('telefono') && /solo|numeros|digitos/.test(n)) return 'wa';
  if (n.startsWith('telefono') || n === 'celular' || n === 'whatsapp') return 'telefono';
  if (n === 'nombre') return 'nombre';
  if (n === 'pais') return 'pais';
  if (n.startsWith('usuario') || n === 'instagram') return 'usuario';
  if (n === 'nota' || n === 'notas') return 'notas';
  if (n === 'origen') return 'origen';
  if (n.startsWith('que quiere') || n === 'interes') return 'interes';
  if (n === 'diagnostico') return 'diagnostico';
  return '';
}
function mapear(filas) {
  const origen = $('intrImpOrigen').value.trim();
  return filas.map(f => {
    const o = {};
    for (const [h, v] of Object.entries(f)) { const c = campoDe(h) || (['nombre', 'telefono', 'wa', 'pais', 'usuario', 'notas', 'origen', 'interes', 'diagnostico', 'diagnosticoFuente'].includes(h) ? h : ''); if (c && v !== '' && v != null) o[c] = v; }
    if (/^\(?sin nombre\)?$/i.test(o.nombre || '')) delete o.nombre;
    if (!o.origen && origen) o.origen = origen;
    return o;
  });
}
window.intrImportar = function () { importItems = null; $('intrImpPrev').innerHTML = ''; $('intrImpAplicar').style.display = 'none'; $('intrImpErr').textContent = ''; $('intrImpFile').value = ''; $('intrImpModal').classList.remove('hidden'); };
window.intrImpCerrar = function () { $('intrImpModal').classList.add('hidden'); };
async function vistaPrevia(filas) {
  importItems = filas; $('intrImpErr').textContent = ''; $('intrImpPrev').innerHTML = '<p class="text-muted text-sm">Calculando…</p>';
  try {
    const r = await importarInteresados(filas, false), s = r.resumen, ETQ = { nueva: ['Nueva', '#22c55e'], actualiza: ['Actualiza', '#f59e0b'], sin_cambios: ['Sin cambios', '#94a3b8'], omitida: ['Omitida', '#ef4444'] };
    $('intrImpPrev').innerHTML = `<p style="font-size:13px;margin:0 0 8px;"><b>${s.nuevas}</b> nuevas · <b>${s.actualizadas}</b> se actualizan · <b>${s.sinCambios}</b> sin cambios · <b>${s.omitidas}</b> omitidas. <span class="text-muted">Esto es solo una vista previa: todavía no se guardó nada.</span></p>
      <div style="max-height:34vh;overflow:auto;border:1px solid var(--border);border-radius:8px;">${r.plan.slice(0, 120).map(x => { const [t, c] = ETQ[x.accion] || ['', '#94a3b8']; return `<div class="pro-h"><span class="pro-tag" style="--c:${c}">${t}</span> <b>${esc(x.nombre || 'Fila ' + x.fila)}</b>${x.motivo ? ' · ' + esc(x.motivo) : ''}</div>`; }).join('')}${r.plan.length > 120 ? '<div class="pro-h text-muted">…y más filas (se muestran las primeras 120).</div>' : ''}</div>`;
    $('intrImpAplicar').style.display = (s.nuevas || s.actualizadas) ? '' : 'none';
  } catch (e) { $('intrImpPrev').innerHTML = ''; $('intrImpErr').textContent = e.message || 'No se pudo calcular la vista previa.'; }
}
window.intrImpArchivo = async function (inp) {
  const f = inp.files && inp.files[0]; if (!f) return;
  try {
    const txt = await f.text(); let filas;
    if (/\.json$/i.test(f.name)) { const j = JSON.parse(txt); filas = Array.isArray(j) ? j : j.items; } else filas = csvAFilas(txt);
    if (!Array.isArray(filas) || !filas.length) throw new Error('El archivo no tiene filas. Usá .csv o .json con la primera fila de encabezados (Nombre, Teléfono, País, Usuario, Nota).');
    await vistaPrevia(mapear(filas));
  } catch (e) { $('intrImpErr').textContent = e.message || 'No se pudo leer el archivo.'; }
};
window.intrImpAplicar = async function () {
  if (!importItems) return; const b = $('intrImpAplicar'); b.disabled = true;
  try { const r = await importarInteresados(importItems, true); intrImpCerrar(); aviso(`Importado: ${r.resumen.nuevas} nuevas, ${r.resumen.actualizadas} actualizadas. No se contactó a nadie.`); await traer(); }
  catch (e) { $('intrImpErr').textContent = e.message || 'No se pudo importar.'; }
  b.disabled = false;
};

// ── Excel ──────────────────────────────────────────────────────────────
window.intrExcel = async function () {
  aviso('Preparando el Excel…');
  try {
    let todos = [], desde = 0;
    for (let i = 0; i < 20; i++) { const d = await getInteresados({ limite: 200, desde }); todos = todos.concat(d.items || []); if (!d.hayMas) break; desde = todos.length; }
    if (!window.XLSX) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = res; s.onerror = () => rej(new Error('No se pudo cargar el generador de Excel.')); document.head.appendChild(s); });
    const cab = ['Nombre', 'Teléfono', 'Usuario', 'País', 'Origen', 'Qué quiere', 'Diagnóstico', 'Diagnóstico revisado', 'Mensaje', 'Estado', 'Mensaje enviado', 'Respuesta (fecha)', 'Respuesta', 'Recontactar', 'Próxima acción', 'Compra (fecha)', 'Compra', 'Notas'];
    const filas = todos.map(p => [p.nombre, p.telefono, p.usuario, p.pais, p.origen, p.interes, p.diagnostico, p.diagnosticoRevisado ? 'Sí' : 'No', p.mensaje, nom(ESTADOS, p.estado), p.mensajeFecha, p.respuestaFecha, p.respuestaTexto, p.recontactarFecha, p.proximaAccion, p.compraFecha, p.compraDetalle, p.notas]);
    const ws = XLSX.utils.aoa_to_sheet([cab, ...filas]), wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Interesados Apps');
    XLSX.writeFile(wb, `interesados-apps-${hoy()}.xlsx`); aviso(`Listo: ${filas.length} personas.`);
  } catch (e) { aviso(e.message || 'No se pudo exportar.', true); }
};
