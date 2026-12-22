// «Presupuestos» (Clientes → Presupuestos, 09/12/2026, pedido de Vaneh): potenciales clientes uno bajo otro, cada uno con su estado
// (Pendiente / Enviado / Aprobado) y, al tocar el nombre, los planes que se le cargan. Los datos viven en `/data/_cosmart/presupuestos`
// (mismo mecanismo que Proveedores y Administración): no hace falta tocar el backend.
import { getListaTipo, saveListaTipo, createClient, getAllClients } from './data.js?v=63';
import { WORKER_URL } from './firebase.js';
import { getSessionToken } from './auth.js';

const TIPO = 'presupuestos', CLIENTE = '_cosmart';
const ESTADOS = ['Pendiente', 'Enviado', 'Aprobado'];
const COLOR = { Pendiente: '#f59e0b', Enviado: '#3b82f6', Aprobado: '#22c55e' };
const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = id => document.getElementById(id);
const nuevoId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
let lista = [], editando = null, cargadoUnaVez = false;

// Llamadas propias de Presupuestos al backend (HTML y link público).
async function pedir(metodo, ruta, cuerpo) {
  const r = await fetch(WORKER_URL + ruta, { method: metodo, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + getSessionToken() }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'No se pudo (' + r.status + ').');
  return d;
}
const urlPublica = t => `${location.origin}/presupuesto.html?t=${t}`;
const idsSeguros = id => /^[a-zA-Z0-9]{3,40}$/.test(id || '');
async function linkDe(id) { return (await pedir('POST', `/presupuestos/${id}/link`, {})).token; }   // si ya había, devuelve el mismo (el que ya se mandó)

// Lee la lista real antes de cambiar UN ítem y guarda: así no se pisan cambios ajenos con una copia vieja.
async function persistir(id, mutar) {
  let fresca = lista;
  try { fresca = await getListaTipo(CLIENTE, TIPO); } catch (e) { /* si no se puede leer, se usa lo que hay en pantalla */ }
  const i = fresca.findIndex(x => x.id === id);
  const sal = mutar(i >= 0 ? fresca[i] : null);
  if (sal === null && i >= 0) fresca.splice(i, 1);
  else if (sal) { if (i >= 0) fresca[i] = sal; else fresca.push(sal); }
  await saveListaTipo(CLIENTE, TIPO, fresca);
  lista = fresca;
}

function armarEsqueleto(el) {
  el.innerHTML = `<div class="mb-20 flex items-center gap-8" style="flex-wrap:wrap;"><h2 style="font-size:18px;font-weight:700;">Presupuestos</h2><span class="text-muted text-sm" id="presRes"></span>
    <div style="margin-left:auto;"><button class="btn btn-primary btn-sm" onclick="presAbrir(null)">+ Agregar potencial cliente</button></div></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;"><input type="search" id="presQ" class="form-control" placeholder="Buscar…" style="flex:1 1 200px;max-width:320px;" oninput="presPintar()">
      <select id="presF" class="form-control" style="width:auto;" onchange="presPintar()"><option value="">Todos los estados</option>${ESTADOS.map(e => `<option>${e}</option>`).join('')}</select></div>
    <div id="presLista" class="pres-lista"></div>
    <div id="presVacio" class="empty-state hidden"><h3>Sin presupuestos todavía</h3><p>Sumá a cada potencial cliente, cargale los planes que le vas a ofrecer y marcá en qué estado está.</p></div>
    <p id="presMsg" style="font-size:12px;min-height:16px;margin:8px 0 0;"></p>`;
}
const aviso = (t, err) => { const m = $('presMsg'); if (m) { m.textContent = t || ''; m.style.color = err ? '#ef4444' : 'var(--text-muted)'; } };
const estadoBadge = e => `<span class="pres-estado" style="background:${COLOR[e] || '#888'}22;color:${COLOR[e] || '#888'};">${esc(e)}</span>`;

window.presPintar = function () {
  const q = ($('presQ')?.value || '').toLowerCase().trim(), f = $('presF')?.value || '';
  const l = lista.filter(x => (!q || [x.nombre, x.nota, ...(x.planes || []).map(p => p.nombre)].join(' ').toLowerCase().includes(q)) && (!f || x.estado === f));
  const cuenta = e => lista.filter(x => x.estado === e).length;
  $('presRes').textContent = lista.length ? `${lista.length} · ${ESTADOS.map(e => `${cuenta(e)} ${e.toLowerCase()}${cuenta(e) === 1 ? '' : 's'}`).join(' · ')}` : '';
  $('presVacio').classList.toggle('hidden', lista.length > 0);
  $('presLista').innerHTML = l.map(x => {
    const n = (x.planes || []).length;
    return `<div class="pres-fila" data-id="${esc(x.id)}">
      <button type="button" class="pres-nombre" onclick="presAbrir('${esc(x.id)}')" title="Tocá para ver o cargar los planes"><strong>${esc(x.nombre)}</strong><span class="text-muted" style="font-size:12px;">${n ? n + (n === 1 ? ' plan' : ' planes') : 'Sin planes cargados'}</span></button>
      ${x.estado === 'Aprobado' ? (x.clienteId ? `<span class="pres-estado" style="background:#22c55e22;color:#16a34a;" title="Cliente del Hub: ${esc(x.clienteId)}">✓ Es cliente</span>` : `<button type="button" class="btn btn-primary btn-sm" onclick="presACliente('${esc(x.id)}')" title="Crear al cliente en el Hub a partir de este presupuesto aprobado">Crear cliente</button>`) : ''}
      ${x.tieneHtml ? `<button type="button" class="btn btn-secondary btn-sm pres-ver" onclick="presVer('${esc(x.id)}', this)" title="Abrir la propuesta en otra pestaña">📄 Ver</button>` : ''}<select class="form-control pres-sel" style="border-color:${COLOR[x.estado] || 'var(--border)'};" onchange="presEstado('${esc(x.id)}', this)">${ESTADOS.map(e => `<option${x.estado === e ? ' selected' : ''}>${e}</option>`).join('')}</select></div>`;
  }).join('') || (lista.length ? '<p class="text-muted text-sm">No hay presupuestos con ese filtro.</p>' : '');
};

// Cambia el estado desde la lista: solo queda como guardado cuando el servidor lo confirma; si falla vuelve al valor anterior.
window.presEstado = async function (id, sel) {
  const previo = (lista.find(x => x.id === id) || {}).estado || ESTADOS[0], nuevo = sel.value;
  sel.disabled = true; aviso('Guardando…');
  try {
    await persistir(id, it => it && { ...it, estado: nuevo, actualizado: new Date().toISOString() });
    aviso('Guardado: ' + nuevo + '.'); window.presPintar();
    if (nuevo === 'Aprobado' && !(lista.find(x => x.id === id) || {}).clienteId) window.presACliente(id);   // aprobado → se ofrece crearlo como cliente
  } catch (e) { sel.value = previo; sel.disabled = false; aviso('No se pudo guardar el estado (queda como estaba). ' + (e.message || ''), true); }
};

// ── Ficha: tocás el nombre y cargás los planes ────────────────────────────────────────────────
const filaPlan = (p = {}) => `<div class="pres-plan"><input class="form-control pp-nombre" placeholder="Plan (ej. Básico)" value="${esc(p.nombre)}" maxlength="60"><input class="form-control pp-precio" placeholder="Precio (ej. $150.000/mes)" value="${esc(p.precio)}" maxlength="40"><textarea class="form-control pp-detalle" rows="2" placeholder="Qué incluye" maxlength="600">${esc(p.detalle)}</textarea><button type="button" class="btn btn-secondary btn-sm pp-quitar" title="Quitar plan" onclick="this.closest('.pres-plan').remove()">✕</button></div>`;
window.presPlanMas = function () { $('presPlanes').insertAdjacentHTML('beforeend', filaPlan()); $('presPlanes').lastElementChild.querySelector('input').focus(); };
window.presAbrir = function (id) {
  editando = id; const x = lista.find(i => i.id === id) || { estado: 'Pendiente', planes: [] };
  let m = $('presModal'); if (!m) { m = document.createElement('div'); m.id = 'presModal'; m.className = 'modal-overlay hidden'; document.body.appendChild(m); }
  m.innerHTML = `<div class="modal" style="max-width:640px;"><div class="modal-header"><h3>${id ? esc(x.nombre) : 'Nuevo potencial cliente'}</h3><button class="modal-close" onclick="presCerrar()">×</button></div>
    <div class="modal-body"><div style="display:grid;grid-template-columns:1fr auto;gap:10px;align-items:end;" class="pres-cab">
      <div class="form-group" style="margin:0;"><label>Potencial cliente <span class="req-star">*</span></label><input id="presNombre" class="form-control" value="${esc(x.nombre)}" maxlength="80"></div>
      <div class="form-group" style="margin:0;"><label>Estado</label><select id="presEstadoSel" class="form-control">${ESTADOS.map(e => `<option${x.estado === e ? ' selected' : ''}>${e}</option>`).join('')}</select></div></div>
      <h4 style="margin:16px 0 8px;font-size:14px;">Planes</h4><div id="presPlanes">${(x.planes || []).map(filaPlan).join('')}</div>
      <button type="button" class="btn btn-secondary btn-sm" onclick="presPlanMas()">+ Agregar plan</button>
      <h4 style="margin:16px 0 8px;font-size:14px;">Propuesta en HTML</h4>${id ? `<div id="presDoc"></div>` : '<p class="text-muted text-sm" style="margin:0;">Guardá el potencial cliente y después podés cargarle el HTML y copiar el link para enviarlo.</p>'}
      <div class="form-group" style="margin:14px 0 0;"><label>Nota</label><textarea id="presNota" class="form-control" rows="2" maxlength="600">${esc(x.nota)}</textarea></div>
      <p id="presModalErr" style="color:#ef4444;font-size:12px;margin:8px 0 0;min-height:16px;"></p></div>
    <div class="modal-footer">${id ? '<button class="btn btn-danger" onclick="presBorrar()">Eliminar</button>' : ''}<button class="btn btn-secondary" onclick="presCerrar()">Cancelar</button><button class="btn btn-primary" id="presGuardarBtn" onclick="presGuardar()">Guardar</button></div></div>`;
  m.classList.remove('hidden');
  if (!id) { $('presNombre').focus(); window.presPlanMas(); } else pintarDoc();
};
window.presCerrar = function () { $('presModal')?.classList.add('hidden'); };
window.presGuardar = async function () {
  const nombre = $('presNombre').value.trim(); if (!nombre) { $('presModalErr').textContent = 'Escribí el nombre del potencial cliente.'; return; }
  const planes = [...document.querySelectorAll('#presPlanes .pres-plan')].map(r => ({ id: nuevoId('p'), nombre: r.querySelector('.pp-nombre').value.trim(), precio: r.querySelector('.pp-precio').value.trim(), detalle: r.querySelector('.pp-detalle').value.trim() })).filter(p => p.nombre || p.precio || p.detalle);
  const datos = { nombre, estado: $('presEstadoSel').value, nota: $('presNota').value.trim(), planes };
  const id = editando || nuevoId('pr'), btn = $('presGuardarBtn'); btn.disabled = true; $('presModalErr').textContent = '';
  try {
    const ahora = new Date().toISOString();
    await persistir(id, it => ({ ...(it || { id, creado: ahora }), id, ...datos, actualizado: ahora }));
    presCerrar(); window.presPintar(); aviso('Guardado.');
    if (datos.estado === 'Aprobado' && !(lista.find(x => x.id === id) || {}).clienteId) window.presACliente(id);
  } catch (e) { $('presModalErr').textContent = 'No se pudo guardar: ' + (e.message || 'probá de nuevo.') + ' Lo que escribiste sigue acá.'; btn.disabled = false; }
};
window.presBorrar = async function () {
  if (!editando || !confirm('¿Eliminar este potencial cliente y sus planes?')) return;
  try { await persistir(editando, () => null); presCerrar(); window.presPintar(); aviso('Eliminado.'); }
  catch (e) { $('presModalErr').textContent = 'No se pudo eliminar: ' + (e.message || 'probá de nuevo.'); }
};

window.cargarPresupuestos = async function () {
  const el = $('sec-presupuestos'); if (!el) return;
  if (!el.dataset.listo) { el.dataset.listo = '1'; armarEsqueleto(el); }
  try { lista = await getListaTipo(CLIENTE, TIPO); cargadoUnaVez = true; aviso(''); }
  catch (e) { if (!cargadoUnaVez) { $('presLista').innerHTML = `<p style="color:#ef4444;">${esc(e.message || 'No se pudo cargar.')}</p>`; return; } aviso('No pude actualizar la lista: lo que ves puede estar desactualizado.', true); }
  window.presPintar();
};

// ── Propuesta en HTML: cargar, abrir en otra pestaña y copiar el link de solo lectura (lo abre cualquiera, sin loguearse) ──
function pintarDoc() {
  const x = lista.find(i => i.id === editando), el = $('presDoc'); if (!x || !el) return;
  el.innerHTML = x.tieneHtml
    ? `<div class="pres-doc"><span class="pres-doc-ok">📄 HTML cargado${x.htmlActualizado ? ' · ' + esc(new Date(x.htmlActualizado).toLocaleDateString('es-AR')) : ''}</span>
        <button type="button" class="btn btn-primary btn-sm" onclick="presVer('${esc(x.id)}', this)">Abrir en otra pestaña</button>
        <button type="button" class="btn btn-secondary btn-sm" onclick="presCopiar('${esc(x.id)}', this)">🔗 Copiar link (solo lectura)</button>
        <label class="btn btn-secondary btn-sm" style="margin:0;cursor:pointer;">Reemplazar HTML<input type="file" accept=".html,.htm,text/html" hidden onchange="presSubir(this)"></label>
        <button type="button" class="btn btn-secondary btn-sm" onclick="presQuitarHtml()">Quitar</button></div>
        <p class="text-muted" style="font-size:11px;margin:6px 0 0;">El link lo abre cualquier persona sin loguearse y solo puede verlo. Si reemplazás el HTML, el mismo link muestra la versión nueva.</p>`
    : `<label class="btn btn-secondary btn-sm" style="margin:0;cursor:pointer;">Cargar archivo HTML<input type="file" accept=".html,.htm,text/html" hidden onchange="presSubir(this)"></label>
       <p class="text-muted" style="font-size:11px;margin:6px 0 0;">Máximo 1,5 MB. Después vas a poder abrirlo y copiar el link para enviarlo.</p>`;
}
const docMsg = (t, err) => { const m = $('presModalErr'); if (m) { m.textContent = t || ''; m.style.color = err ? '#ef4444' : '#22c55e'; } };
window.presSubir = async function (inp) {
  const f = inp.files && inp.files[0]; inp.value = ''; if (!f || !idsSeguros(editando)) return;
  if (f.size > 1500000) { docMsg('El archivo pesa más de 1,5 MB.', true); return; }
  docMsg('Subiendo el HTML…');
  try {
    const html = await f.text();
    await pedir('POST', `/presupuestos/${editando}/html`, { html });
    lista = await getListaTipo(CLIENTE, TIPO);               // el backend marcó tieneHtml en el presupuesto
    pintarDoc(); window.presPintar(); docMsg('Listo: el HTML quedó cargado.');
  } catch (e) { docMsg(e.message || 'No se pudo subir.', true); }
};
window.presQuitarHtml = async function () {
  if (!idsSeguros(editando) || !confirm('¿Quitar el HTML? El link que ya enviaste deja de funcionar.')) return;
  try { await pedir('DELETE', `/presupuestos/${editando}/html`); lista = await getListaTipo(CLIENTE, TIPO); pintarDoc(); window.presPintar(); docMsg('HTML quitado.'); }
  catch (e) { docMsg(e.message || 'No se pudo quitar.', true); }
};
// Se abre en OTRA pestaña (la pestaña se abre en el clic, antes de pedir el link, para que el navegador no la bloquee).
window.presVer = async function (id, btn) {
  const w = window.open('', '_blank'); if (btn) btn.disabled = true;
  try { const t = await linkDe(id); if (w) w.location.href = urlPublica(t); else window.location.href = urlPublica(t); }
  catch (e) { if (w) w.close(); aviso(e.message || 'No se pudo abrir.', true); docMsg(e.message || 'No se pudo abrir.', true); }
  if (btn) btn.disabled = false;
};
window.presCopiar = async function (id, btn) {
  const rot = btn.textContent; btn.disabled = true;
  try {
    const url = urlPublica(await linkDe(id));
    try { await navigator.clipboard.writeText(url); btn.textContent = '✓ Link copiado'; setTimeout(() => { btn.textContent = rot; }, 2500); }
    catch (e) { window.prompt('Copiá este link (solo lectura, lo abre cualquiera):', url); }
  } catch (e) { docMsg(e.message || 'No se pudo generar el link.', true); }
  btn.disabled = false;
};

// ── Aprobado → cliente del Hub (22/12/2026, pedido de Vaneh) ─────────────────────────────────────────────────
// El presupuesto no guarda un mail ni una clave, así que se piden acá. Se puede crear el cliente (acceso al Hub con mail y clave inicial) o vincular
// uno que ya existe. Nada se crea solo: hasta que se confirma no se toca ningún dato, y una vez creado el presupuesto queda marcado «Es cliente».
const slugCli = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'cliente';
const claveAzar = () => { const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let r = ''; const b = new Uint32Array(10); crypto.getRandomValues(b); b.forEach(n => { r += a[n % a.length]; }); return r; };
function toastPres(t, err) { const d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:' + (err ? '#dc2626' : '#16a34a') + ';color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600;z-index:100000;box-shadow:0 4px 16px rgba(0,0,0,.3);max-width:90vw;text-align:center;'; document.body.appendChild(d); setTimeout(() => d.remove(), 3500); }
window.presACliente = async function (id) {
  const x = lista.find(i => i.id === id); if (!x) return;
  let m = $('presClienteModal'); if (!m) { m = document.createElement('div'); m.id = 'presClienteModal'; m.className = 'modal-overlay'; document.body.appendChild(m); }
  m.classList.remove('hidden'); m.dataset.id = id;
  m.innerHTML = `<div class="modal" style="max-width:520px;"><div class="modal-header"><h3>Crear cliente: ${esc(x.nombre)}</h3><button class="modal-close" onclick="presClienteCerrar()">×</button></div>
    <div class="modal-body">
      <p class="text-muted" style="font-size:13px;margin:0 0 10px;">El presupuesto quedó <b>aprobado</b>. Creá a esta persona como cliente del Hub (con su acceso) o vinculalo a un cliente que ya exista. No se manda ningún mail desde acá.</p>
      <div class="form-group"><label>Nombre del cliente *</label><input id="pcNombre" class="form-control" value="${esc(x.nombre)}" maxlength="80"></div>
      <div class="form-group"><label>Email de acceso *</label><input id="pcEmail" type="email" class="form-control" placeholder="cliente@email.com"></div>
      <div class="form-group"><label>Contraseña inicial * <span class="text-muted" style="font-weight:400;">(mínimo 6; la podés cambiar)</span></label><div style="display:flex;gap:6px;"><input id="pcPass" class="form-control" value="${claveAzar()}" style="flex:1;min-width:0;"></div></div>
      <p id="pcErr" role="alert" style="color:#ef4444;font-size:12px;min-height:16px;margin:4px 0;"></p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;"><button class="btn btn-secondary btn-sm" onclick="presClienteCerrar()">Ahora no</button><button class="btn btn-secondary btn-sm" onclick="presClienteVincular()">Vincular a uno existente…</button><button class="btn btn-primary btn-sm" id="pcCrearBtn" onclick="presClienteCrear()">Crear cliente en el Hub</button></div>
      <div id="pcVincular" style="margin-top:12px;"></div></div></div>`;
};
window.presClienteCerrar = () => $('presClienteModal')?.classList.add('hidden');
async function marcarCliente(id, clienteId) {
  await persistir(id, it => it && { ...it, clienteId, clienteCreadoEn: new Date().toISOString(), actualizado: new Date().toISOString() });
  presClienteCerrar(); window.presPintar();
}
window.presClienteCrear = async function () {
  const id = $('presClienteModal').dataset.id, nombre = $('pcNombre').value.trim(), email = $('pcEmail').value.trim(), password = $('pcPass').value.trim(), err = $('pcErr'), btn = $('pcCrearBtn');
  err.textContent = '';
  if (!nombre) { err.textContent = 'Poné el nombre del cliente.'; return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { err.textContent = 'Poné un email válido: es con el que va a entrar al Hub.'; return; }
  if (password.length < 6) { err.textContent = 'La contraseña tiene que tener al menos 6 caracteres.'; return; }
  btn.disabled = true;
  try {
    const clienteId = slugCli(nombre) + '-' + Math.random().toString(36).slice(2, 6);
    await createClient({ id: clienteId, nombre, email, password, notas: 'Creado desde un presupuesto aprobado', activo: true });
    // «Es cliente» solo cuando el servidor confirmó el alta.
    try { await marcarCliente(id, clienteId); toastPres('✓ Cliente creado. Usuario: ' + email); }
    catch (e2) { err.textContent = 'El cliente SÍ se creó (' + clienteId + '), pero no se pudo marcar el presupuesto: ' + (e2.message || '') + ' No lo vuelvas a crear.'; }
  } catch (e) { err.textContent = 'No se creó el cliente: ' + (e.message || 'probá de nuevo.'); }
  btn.disabled = false;
};
window.presClienteVincular = async function () {
  const box = $('pcVincular'); box.innerHTML = '<p class="text-muted text-sm">Cargando clientes…</p>';
  try {
    const cl = await getAllClients();
    box.innerHTML = `<div style="display:flex;gap:6px;"><select id="pcSel" class="form-control" style="flex:1;min-width:0;"><option value="">— Elegí un cliente existente —</option>${(cl || []).map(c => `<option value="${esc(c.id)}">${esc(c.nombre)}${c.email ? ' · ' + esc(c.email) : ''}</option>`).join('')}</select><button class="btn btn-primary btn-sm" onclick="presClienteVincularOk()">Vincular</button></div>`;
  } catch (e) { box.innerHTML = `<p style="color:#ef4444;font-size:12px;">No se pudo cargar la lista: ${esc(e.message || '')}</p>`; }
};
window.presClienteVincularOk = async function () {
  const cid = $('pcSel')?.value, id = $('presClienteModal').dataset.id; if (!cid) { $('pcErr').textContent = 'Elegí un cliente.'; return; }
  try { await marcarCliente(id, cid); toastPres('✓ Vinculado al cliente'); } catch (e) { $('pcErr').textContent = 'No se pudo vincular: ' + (e.message || ''); }
};
