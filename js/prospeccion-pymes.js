// CRM → «Prospección Pymes» (27/12/2026, pedido de Vaneh): empresas de LatAm de ~30–70 empleados a las que se les ofrece sistemas de gestión con IA,
// automatización, capacitación y marketing digital/SEO/GEO. Independiente de «Prospección» (negocios chicos) y de Euforia. NUNCA manda mensajes: todo es dato que se anota.
import { getPymes, getPyme, crearPyme, guardarPyme, eventoPyme, contactoPyme, quitarContactoPyme, getEquipo } from './data.js?v=67';

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = id => document.getElementById(id);
const ESTADOS = [['por_investigar', 'Por investigar', '#64748b'], ['calificado', 'Calificado', '#0284c7'], ['propuesta_preparada', 'Propuesta preparada', '#8b5cf6'], ['contactado', 'Contactado', '#6366f1'], ['respondio', 'Respondió', '#0d9488'],
  ['reunion_agendada', 'Reunión agendada', '#f59e0b'], ['diagnostico_realizado', 'Diagnóstico realizado', '#f97316'], ['presupuesto_enviado', 'Presupuesto enviado', '#db2777'], ['negociacion', 'Negociación', '#dc2626'],
  ['ganado', 'Ganado', '#16a34a'], ['perdido', 'Perdido', '#94a3b8'], ['descartado', 'Descartado', '#475569']];
const SERV = { hub_ia: 'Hub + IA', marketing: 'Marketing digital', ambos: 'Ambos' }, PRIO = { alta: 'Alta', media: 'Media', baja: 'Baja' };
const CERRADOS = ['ganado', 'perdido', 'descartado'];
const nomEstado = id => (ESTADOS.find(e => e[0] === id) || [0, id])[1], colEstado = id => (ESTADOS.find(e => e[0] === id) || [0, 0, '#64748b'])[2];
const hoy = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
const fmtF = f => { const [y, m, d] = String(f || '').split('-'); return d ? `${d}/${m}/${y.slice(2)}` : ''; };
const fmtM = (n, m) => n == null || n === '' ? '' : `${m || 'USD'} ${Number(n).toLocaleString('es-AR')}`;
const url = u => /^https?:\/\//i.test(u || '') ? u : '';
const link = (u, t) => url(u) ? `<a class="pro-link" href="${esc(url(u))}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>` : '';
const vencido = f => f.proximoSeguimiento && f.proximoSeguimiento < hoy() && !CERRADOS.includes(f.estado);

let datos = { items: [], tablero: {}, opciones: { paises: [], rubros: [] } }, equipo = [], cargado = false, fichaId = null, ficha = null, timer = null, cargando = 0;
const F = ['pais', 'rubro', 'tamano', 'servicio', 'prioridad', 'estado', 'responsable'];

function filtros() {
  const q = { q: ($('ppyQ') || {}).value || '', vencidos: ($('ppyVenc') || {}).checked ? '1' : '' };
  F.forEach(k => { const e = $('ppy_' + k); if (e && e.value) q[k] = e.value; });
  return q;
}
function opcionesSel(id, lista, vacio, sel) { const e = $(id); if (!e) return; const v = sel !== undefined ? sel : e.value; e.innerHTML = `<option value="">${vacio}</option>` + lista.map(([val, t]) => `<option value="${esc(val)}">${esc(t)}</option>`).join(''); e.value = v; }

function pintarTablero() {
  const t = datos.tablero || {}, c = t.conversion || {}, val = (o) => Object.entries(o || {}).map(([m, n]) => fmtM(n, m)).join(' + ') || '—';
  const tarjetas = [['Prospectos', t.prospectos, ''], ['Contactados', t.contactados, ''], ['Respuestas', t.respuestas, c.respuestaSobreContactados ? c.respuestaSobreContactados + '% de los contactados' : ''], ['Reuniones', t.reuniones, ''], ['Presupuestos', t.presupuestos, ''],
    ['Ganados', t.ganados, c.sobreProspectos != null ? `Conversión ${c.sobreProspectos}% (${c.sobreContactados || 0}% de los contactados)` : ''], ['Seguimientos vencidos', t.vencidos, t.vencidos ? 'a retomar' : 'al día']];
  $('ppyTablero').innerHTML = tarjetas.map(([n, v, s], i) => `<button type="button" class="ppy-kpi${i === 6 && t.vencidos ? ' ppy-alerta' : ''}" ${i === 6 ? 'onclick="ppyVencidos()"' : ''}><b>${v == null ? 0 : v}</b><span>${n}</span>${s ? `<em>${esc(s)}</em>` : ''}</button>`).join('')
    + `<div class="ppy-valores">En juego: <b>${esc(val((t.valor || {}).enJuego))}</b> · Ganado: <b>${esc(val((t.valor || {}).ganado))}</b></div>`;
  $('ppyChips').innerHTML = ESTADOS.map(([id, n, c2]) => `<button type="button" class="ppy-pill${($('ppy_estado') || {}).value === id ? ' on' : ''}${(t.porEstado || {})[id] ? '' : ' cero'}" style="--c:${c2}" onclick="ppyEstadoFiltro('${id}')">${esc(n)}<i>${(t.porEstado || {})[id] || 0}</i></button>`).join('');
}
function fila(f) {
  const sel = `<select class="form-control" style="font-size:12px;padding:3px 6px;min-width:150px;border-left:4px solid ${colEstado(f.estado)};" onchange="ppyCambiarEstado('${esc(f.id)}',this.value)">${ESTADOS.map(([id, n]) => `<option value="${id}"${id === f.estado ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  const resp = (equipo.find(e => e.email === f.responsable) || {}).name || f.responsableNombre || f.responsable || '';
  return `<tr class="ppy-fila" data-id="${esc(f.id)}">
    <td data-l="Empresa"><a href="#" class="pro-link" onclick="ppyAbrir('${esc(f.id)}');return false;">${esc(f.empresa)}</a>${f.contactos && f.contactos.length ? ` <span class="text-muted" style="font-size:11px;">+${f.contactos.length} contacto${f.contactos.length > 1 ? 's' : ''}</span>` : ''}</td>
    <td data-l="País y ciudad">${esc([f.ciudad, f.pais].filter(Boolean).join(', '))}</td><td data-l="Rubro">${esc(f.rubro)}</td><td data-l="Empleados">${f.empleados == null ? '' : esc(f.empleados)}</td>
    <td data-l="Sitio web">${link(f.sitio, f.dominio || 'Sitio')}</td><td data-l="LinkedIn empresa">${link(f.linkedinEmpresa, 'LinkedIn')}</td>
    <td data-l="Decisor">${esc(f.decisorNombre)}</td><td data-l="Cargo">${esc(f.decisorCargo)}</td><td data-l="LinkedIn decisor">${link(f.decisorLinkedin, 'LinkedIn')}</td>
    <td data-l="Email">${f.email ? `<a class="pro-link" href="mailto:${esc(f.email)}">${esc(f.email)}</a>` : ''}</td><td data-l="Teléfono / WhatsApp">${esc(f.telefono)}</td>
    <td data-l="Oportunidad" class="ppy-op">${esc((f.oportunidad || '').slice(0, 140))}</td><td data-l="Servicio">${esc(SERV[f.servicio] || '')}</td>
    <td data-l="Prioridad"><span class="ppy-prio ppy-p-${esc(f.prioridad)}">${esc(PRIO[f.prioridad] || '')}</span></td><td data-l="Estado">${sel}</td>
    <td data-l="Último contacto">${esc(fmtF(f.ultimoContacto))}</td><td data-l="Próx. seguimiento" ${vencido(f) ? 'class="ppy-venc"' : ''}>${esc(fmtF(f.proximoSeguimiento))}${vencido(f) ? ' ⚠' : ''}</td><td data-l="Responsable">${esc(resp)}</td></tr>`;
}
function pintarTabla() {
  const it = datos.items || [];
  $('ppyConteo').textContent = `${datos.filtrados == null ? it.length : datos.filtrados} de ${datos.total || 0} empresas`;
  $('ppyTabla').innerHTML = it.length ? `<table class="pro-tabla ppy-tabla"><thead><tr>${['Empresa', 'País y ciudad', 'Rubro', 'Empleados', 'Sitio web', 'LinkedIn empresa', 'Decisor', 'Cargo', 'LinkedIn decisor', 'Email profesional', 'Teléfono / WhatsApp', 'Oportunidad detectada', 'Servicio potencial', 'Prioridad', 'Estado comercial', 'Último contacto', 'Próx. seguimiento', 'Responsable'].map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${it.map(fila).join('')}</tbody></table>`
    : `<div class="text-muted" style="padding:28px;text-align:center;">${datos.total ? 'Ninguna empresa coincide con los filtros.' : 'Todavía no hay empresas. Se suman con «+ Nueva empresa» o las carga Nubecita a diario desde las integraciones del Hub.'}</div>`;
}
async function cargar(silencioso) {
  const n = ++cargando;
  try { const d = await getPymes(filtros()); if (n !== cargando) return; datos = d; }
  catch (e) { if (!silencioso) $('ppyMsg').textContent = 'No se pudo cargar: ' + (e.message || 'error'); return; }
  $('ppyMsg').textContent = '';
  opcionesSel('ppy_pais', (datos.opciones.paises || []).map(p => [p, p]), 'Todos los países');
  pintarTablero(); pintarTabla();
}
window.cargarPymes = async function () {
  if (!cargado) { cargado = true; try { equipo = await getEquipo(); if (!Array.isArray(equipo)) equipo = equipo.items || []; } catch { equipo = []; }
    opcionesSel('ppy_responsable', equipo.filter(e => e.email).map(e => [e.email, e.name || e.email]), 'Todo responsable');
    $('ppy_estado').innerHTML = '<option value="">Todo estado</option>' + ESTADOS.map(([id, n]) => `<option value="${id}">${n}</option>`).join(''); }
  await cargar();
};
window.ppyFiltrar = function (ya) { clearTimeout(timer); timer = setTimeout(() => cargar(true), ya ? 0 : 280); };
window.ppyLimpiar = function () { ['ppyQ'].forEach(i => $(i).value = ''); F.forEach(k => { const e = $('ppy_' + k); if (e) e.value = ''; }); $('ppyVenc').checked = false; cargar(); };
window.ppyVencidos = function () { $('ppyVenc').checked = !$('ppyVenc').checked; cargar(); };
window.ppyEstadoFiltro = function (id) { const e = $('ppy_estado'); e.value = e.value === id ? '' : id; cargar(); };
window.ppyCambiarEstado = async function (id, estado) {
  try { await guardarPyme(id, { estado }); $('ppyMsg').textContent = 'Estado guardado.'; await cargar(true); } catch (e) { $('ppyMsg').textContent = 'No se pudo guardar: ' + (e.message || ''); await cargar(true); }
};

// ── Ficha ───────────────────────────────────────────────────────
const campo = (id, label, val, tipo = 'text', extra = '') => `<label class="pro-f"><span>${label}</span><input id="ppf_${id}" class="form-control" type="${tipo}" value="${esc(val == null ? '' : val)}" ${extra}></label>`;
const area = (id, label, val, ayuda, filas = 3) => `<label class="pro-f" style="grid-column:1/-1;"><span>${label}</span><textarea id="ppf_${id}" class="form-control" rows="${filas}" style="resize:vertical;">${esc(val || '')}</textarea>${ayuda ? `<small class="text-muted">${ayuda}</small>` : ''}</label>`;
const selc = (id, label, val, op) => `<label class="pro-f"><span>${label}</span><select id="ppf_${id}" class="form-control">${op.map(([v, t]) => `<option value="${esc(v)}"${v === val ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
function asegurarModal() {
  if ($('ppyModal')) return;
  const m = document.createElement('div'); m.id = 'ppyModal'; m.className = 'modal-overlay hidden';
  m.innerHTML = `<div class="modal" style="max-width:860px;width:96vw;max-height:94vh;overflow:auto;"><div class="modal-header"><h3 id="ppyTitulo">Empresa</h3><button class="modal-close" onclick="ppyCerrar()">×</button></div><div class="modal-body" id="ppyCuerpo"></div></div>`;
  document.body.appendChild(m); m.addEventListener('click', e => { if (e.target === m) window.ppyCerrar(); });
}
function pintarFicha() {
  const f = ficha, nueva = !f.id;
  $('ppyTitulo').textContent = nueva ? 'Nueva empresa' : f.empresa;
  const respOp = [['', '— sin asignar —']].concat(equipo.filter(e => e.email).map(e => [e.email, e.name || e.email]));
  const hist = (f.historial || []).slice().reverse().slice(0, 60).map(h => `<div class="pro-h"><span>${esc(fmtF((h.dia || h.fecha || '').slice(0, 10)))} · ${esc(h.tipo)}${h.por ? ' · ' + esc(h.por) : ''}</span><div style="white-space:pre-wrap;">${esc(h.texto)}</div></div>`).join('') || '<div class="text-muted" style="padding:10px;font-size:12px;">Sin movimientos todavía.</div>';
  const cont = (f.contactos || []).map(c => `<div class="pro-h" style="display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap;"><div style="flex:1;min-width:200px;"><b>${esc(c.nombre)}</b> <span class="text-muted">${esc(c.cargo)}</span><br>${c.email ? `<a class="pro-link" href="mailto:${esc(c.email)}">${esc(c.email)}</a> ` : ''}${esc(c.telefono)} ${link(c.linkedin, 'LinkedIn')}</div><button class="btn btn-secondary btn-sm" onclick="ppyQuitarContacto('${esc(c.id)}')">Quitar</button></div>`).join('') || '<div class="text-muted" style="padding:10px;font-size:12px;">Solo el decisor principal.</div>';
  const fuentes = (f.fuentes || []).map(x => `<div class="pro-h">${url(x.url) ? link(x.url, x.url.replace(/^https?:\/\//, '').slice(0, 70)) : ''} ${esc(x.nota)} ${x.verificada ? '<b style="color:#16a34a;">✓ verificada</b>' : '<span class="text-muted">sin verificar</span>'}</div>`).join('') || '<div class="text-muted" style="padding:10px;font-size:12px;">Sin fuentes cargadas.</div>';
  $('ppyCuerpo').innerHTML = `
    <div class="pro-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;">
      ${campo('empresa', 'Empresa *', f.empresa)}${campo('sitio', 'Sitio web (dominio único)', f.sitio)}${campo('pais', 'País', f.pais)}${campo('ciudad', 'Ciudad', f.ciudad)}${campo('rubro', 'Rubro', f.rubro)}${campo('empleados', 'Empleados (estimado)', f.empleados, 'number', 'min="1"')}
      ${campo('linkedinEmpresa', 'LinkedIn de la empresa', f.linkedinEmpresa)}${campo('decisorNombre', 'Decisor', f.decisorNombre)}${campo('decisorCargo', 'Cargo', f.decisorCargo)}${campo('decisorLinkedin', 'LinkedIn del decisor', f.decisorLinkedin)}${campo('email', 'Email profesional', f.email, 'email')}${campo('telefono', 'Teléfono / WhatsApp comercial', f.telefono)}
      ${selc('servicio', 'Servicio potencial', f.servicio || '', [['', '— elegir —'], ...Object.entries(SERV)])}${selc('prioridad', 'Prioridad', f.prioridad || 'media', Object.entries(PRIO))}${selc('estado', 'Estado comercial', f.estado || 'por_investigar', ESTADOS.map(e => [e[0], e[1]]))}
      ${selc('responsable', 'Responsable', f.responsable || '', respOp)}${campo('ultimoContacto', 'Fecha de último contacto', f.ultimoContacto, 'date')}${campo('proximoSeguimiento', 'Próximo seguimiento', f.proximoSeguimiento, 'date')}
      ${area('oportunidad', 'Oportunidad detectada', f.oportunidad, '', 2)}
    </div>
    <h4 class="ppy-h">Diagnóstico y necesidades</h4>
    <div class="ppy-dos"><div class="ppy-prelim"><b>🔎 Diagnóstico preliminar</b> <small>(hipótesis nuestra, investigada desde afuera: NO está confirmado por la empresa)</small>${area('diagnostico', '', f.diagnostico, '', 4)}</div>
    <div class="ppy-conf"><b>✅ Necesidades confirmadas por el cliente</b> <small>(solo lo que la empresa dijo o validó en una conversación)</small>${area('necesidadesConfirmadas', '', f.necesidadesConfirmadas, '', 4)}</div></div>
    <h4 class="ppy-h">Propuesta</h4><div class="pro-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;">${area('propuesta', 'Propuesta personalizada', f.propuesta, '', 5)}${area('borradorMensaje', 'Borrador de mensaje (solo se guarda: el Hub no lo envía)', f.borradorMensaje, '', 5)}</div>
    <h4 class="ppy-h">Valor y presupuesto</h4><div class="pro-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;">${campo('valorEstimado', 'Valor estimado', f.valorEstimado, 'number', 'min="0" step="any"')}${campo('presupuestoEnviado', 'Presupuesto enviado', f.presupuestoEnviado, 'number', 'min="0" step="any"')}${selc('moneda', 'Moneda', f.moneda || 'USD', ['USD', 'ARS', 'CLP', 'COP', 'MXN', 'PEN', 'UYU', 'BRL', 'EUR'].map(x => [x, x]))}</div>
    <div id="ppyPerdida" style="margin-top:8px;${['perdido', 'descartado'].includes(f.estado) ? '' : 'display:none;'}">${area('motivoPerdida', 'Motivo de pérdida / descarte', f.motivoPerdida, '', 2)}</div>
    <div style="display:flex;gap:8px;margin:14px 0;flex-wrap:wrap;align-items:center;"><button class="btn btn-primary" onclick="ppyGuardar()">${nueva ? 'Crear empresa' : 'Guardar cambios'}</button><button class="btn btn-secondary" onclick="ppyCerrar()">Cerrar</button><span id="ppyFichaMsg" style="font-size:12px;"></span></div>
    ${nueva ? '' : `<h4 class="ppy-h">Otros decisores y contactos</h4><div class="pro-box" style="padding:0;">${cont}</div>
      <div class="pro-grid" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:6px;margin-top:8px;"><input id="ppc_nombre" class="form-control" placeholder="Nombre"><input id="ppc_cargo" class="form-control" placeholder="Cargo"><input id="ppc_email" class="form-control" placeholder="Email"><input id="ppc_tel" class="form-control" placeholder="Teléfono"><input id="ppc_li" class="form-control" placeholder="LinkedIn"><button class="btn btn-secondary btn-sm" onclick="ppySumarContacto()">+ Sumar contacto</button></div>
      <h4 class="ppy-h">Fuentes de investigación y verificación</h4><div class="pro-box" style="padding:0;">${fuentes}</div>
      <h4 class="ppy-h">Historial de conversaciones, reuniones y seguimientos</h4>
      <div class="pro-grid" style="display:grid;grid-template-columns:130px 1fr;gap:6px;margin-bottom:6px;"><select id="ppe_tipo" class="form-control"><option value="conversacion">Conversación</option><option value="reunion">Reunión</option><option value="seguimiento">Seguimiento</option><option value="nota">Nota</option></select><input id="ppe_fecha" class="form-control" type="date" value="${hoy()}"></div>
      <textarea id="ppe_texto" class="form-control" rows="2" placeholder="¿Qué se habló o se hizo?" style="resize:vertical;"></textarea>
      <div style="display:flex;gap:6px;margin:6px 0 10px;flex-wrap:wrap;align-items:center;"><label style="font-size:12px;">Próximo seguimiento <input id="ppe_prox" type="date" class="form-control" style="display:inline-block;width:auto;font-size:12px;padding:3px 6px;"></label><button class="btn btn-secondary btn-sm" onclick="ppyAgregarEvento()">Agregar al historial</button><span id="ppyEvMsg" style="font-size:12px;"></span></div>
      <div class="pro-box" style="padding:0;max-height:300px;overflow:auto;">${hist}</div>`}`;
  const e = $('ppf_estado'); if (e) e.onchange = () => { $('ppyPerdida').style.display = ['perdido', 'descartado'].includes(e.value) ? '' : 'none'; };
}
window.ppyNueva = function () { asegurarModal(); fichaId = null; ficha = { prioridad: 'media', estado: 'por_investigar', moneda: 'USD', contactos: [], fuentes: [], historial: [] }; pintarFicha(); $('ppyModal').classList.remove('hidden'); };
window.ppyAbrir = async function (id) {
  asegurarModal(); fichaId = id; const base = (datos.items || []).find(x => x.id === id); ficha = base ? { ...base } : { id };
  pintarFicha(); $('ppyModal').classList.remove('hidden');
  try { ficha = await getPyme(id); pintarFicha(); } catch (e) { $('ppyFichaMsg').textContent = 'No se pudo abrir la ficha completa: ' + (e.message || ''); }
};
window.ppyCerrar = function () { const m = $('ppyModal'); if (m) m.classList.add('hidden'); fichaId = null; };
const IDS = ['empresa', 'sitio', 'pais', 'ciudad', 'rubro', 'empleados', 'linkedinEmpresa', 'decisorNombre', 'decisorCargo', 'decisorLinkedin', 'email', 'telefono', 'servicio', 'prioridad', 'estado', 'responsable', 'ultimoContacto', 'proximoSeguimiento', 'oportunidad', 'diagnostico', 'necesidadesConfirmadas', 'propuesta', 'borradorMensaje', 'valorEstimado', 'presupuestoEnviado', 'moneda', 'motivoPerdida'];
window.ppyGuardar = async function () {
  const b = {}; IDS.forEach(i => { const e = $('ppf_' + i); if (e) b[i] = e.value; });
  if (!String(b.empresa || '').trim()) { $('ppyFichaMsg').textContent = 'Falta el nombre de la empresa.'; return; }
  const r = (equipo.find(e => e.email === b.responsable) || {}); b.responsableNombre = r.name || '';
  const msg = $('ppyFichaMsg'); msg.style.color = ''; msg.textContent = 'Guardando…';
  try {
    const res = fichaId ? await guardarPyme(fichaId, b) : await crearPyme(b);
    ficha = res.item; fichaId = ficha.id; msg.style.color = '#16a34a'; msg.textContent = 'Guardado ✓' + (res.ignorados && res.ignorados.length ? ' (se ignoraron valores inválidos: ' + res.ignorados.join(', ') + ')' : '');
    pintarFicha(); $('ppyFichaMsg').style.color = '#16a34a'; $('ppyFichaMsg').textContent = 'Guardado ✓'; cargar(true);
  } catch (e) { msg.style.color = '#ef4444'; msg.textContent = e.status === 409 && e.message ? e.message : 'No se pudo guardar: ' + (e.message || 'error'); }
};
window.ppySumarContacto = async function () {
  const b = { nombre: $('ppc_nombre').value, cargo: $('ppc_cargo').value, email: $('ppc_email').value, telefono: $('ppc_tel').value, linkedin: $('ppc_li').value };
  try { ficha = (await contactoPyme(fichaId, b)).item; pintarFicha(); cargar(true); } catch (e) { $('ppyFichaMsg').style.color = '#ef4444'; $('ppyFichaMsg').textContent = e.message || 'No se pudo sumar'; }
};
window.ppyQuitarContacto = async function (cid) { try { ficha = (await quitarContactoPyme(fichaId, cid)).item; pintarFicha(); cargar(true); } catch (e) { $('ppyFichaMsg').textContent = e.message || 'No se pudo quitar'; } };
window.ppyAgregarEvento = async function () {
  const b = { tipo: $('ppe_tipo').value, texto: $('ppe_texto').value, fecha: $('ppe_fecha').value }; const p = $('ppe_prox').value; if (p) b.proximoSeguimiento = p;
  try { ficha = (await eventoPyme(fichaId, b)).item; pintarFicha(); cargar(true); } catch (e) { $('ppyEvMsg').style.color = '#ef4444'; $('ppyEvMsg').textContent = e.message || 'No se pudo agregar'; }
};
