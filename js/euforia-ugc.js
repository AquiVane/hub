// «Euforia UGC» dentro del CRM del admin: prospectos a los que se les propone contratar creadoras de contenido de Euforia
// (y acceder a la base de más de 300 creadoras). REGLA: nada de acá contacta a nadie. «Mail enviado» / «WhatsApp enviado» son datos
// que se anotan a mano; el envío real lo hace una persona por fuera del Hub.
import { getEuforiaUgc, crearEuforiaUgc, guardarEuforiaUgc, borrarEuforiaUgc, notaEuforiaUgc } from './data.js?v=60';

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = id => document.getElementById(id);
const urlOk = u => /^https?:\/\//i.test(u || '') ? u : '';
const ESTADOS = [['por_armar', 'Por armar propuesta'], ['propuesta_lista', 'Propuesta lista'], ['enviada', 'Propuesta enviada'], ['base_ofrecida', 'Base de creadoras ofrecida'], ['respondio', 'Respondió'], ['quiere_whatsapp', 'Quiere hablar por WhatsApp'], ['contrato', 'Contrató'], ['no_interesa', 'No le interesa'], ['sin_respuesta', 'Sin respuesta']];
const COLOR = { por_armar: '#94a3b8', propuesta_lista: '#a78bfa', enviada: '#f59e0b', base_ofrecida: '#2dd4bf', respondio: '#fb923c', quiere_whatsapp: '#22c55e', contrato: '#16a34a', no_interesa: '#f87171', sin_respuesta: '#64748b' };
const PRIO = [['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']];
const CANAL = [['', '—'], ['mail', 'Mail'], ['whatsapp', 'WhatsApp'], ['ambos', 'Mail y WhatsApp']];
const TXT = ['negocio', 'sitio', 'instagram', 'pais', 'industria', 'contacto', 'email', 'whatsapp', 'fuente', 'respuesta', 'proximaAccion', 'proximaAccionFecha', 'notas', 'mailEnviadoFecha', 'whatsappEnviadoFecha', 'baseOfrecidaFecha'];
const SEL = ['estado', 'prioridad', 'canal'];
const CHK = ['mailEnviado', 'whatsappEnviado', 'baseOfrecida', 'quiereWhatsapp'];
const opciones = (lista, sel) => lista.map(([v, t]) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(t)}</option>`).join('');

let items = [], resumen = {}, total = 0, cargado = false, actual = null, filtroEstado = '', timer = null;

function toast(t, err) { const d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:' + (err ? '#dc2626' : '#16a34a') + ';color:#fff;padding:12px 20px;border-radius:10px;font-size:14px;font-weight:600;z-index:100000;box-shadow:0 4px 16px rgba(0,0,0,.3);max-width:90vw;text-align:center;'; document.body.appendChild(d); setTimeout(() => d.remove(), 3200); }
function aviso(t, err) { const el = $('euMsg'); if (!el) return; el.textContent = t || ''; el.style.color = err ? '#ef4444' : 'var(--text-muted)'; }

function consulta() {
  return { estado: filtroEstado, q: $('euQ')?.value.trim(), pais: $('euPais')?.value, industria: $('euInd')?.value, prioridad: $('euPrio')?.value, mail: $('euMail')?.value, caliente: $('euCal')?.checked ? '1' : '' };
}
async function traer() {
  try {
    const d = await getEuforiaUgc(consulta());
    items = d.items || []; resumen = d.resumen || {}; total = d.total || 0; cargado = true;
    const n = $('crmEuConteo'); if (n) n.textContent = ` (${total})`;
    pintarChips(); pintar();
  } catch (e) { $('euTabla').innerHTML = `<p style="color:#ef4444;padding:14px;">${esc(e.message || 'No se pudo cargar.')} <button class="btn btn-secondary btn-sm" onclick="cargarEuforiaUgc(true)">Reintentar</button></p>`; }
}
window.cargarEuforiaUgc = function (forzar) { if (cargado && !forzar) { pintarChips(); pintar(); return; } $('euTabla').innerHTML = '<p class="text-muted text-sm" style="padding:14px;">Cargando…</p>'; traer(); };
window.euFiltrar = function (inmediato) { clearTimeout(timer); timer = setTimeout(traer, inmediato ? 0 : 300); };
window.euEstadoFiltro = function (v) { filtroEstado = filtroEstado === v ? '' : v; traer(); };

function pintarChips() {
  $('euChips').innerHTML = `<button type="button" class="pro-chip${filtroEstado ? '' : ' on'}" onclick="euEstadoFiltro('')">Todos <b>${total}</b></button>` +
    ESTADOS.map(([v, t]) => `<button type="button" class="pro-chip${filtroEstado === v ? ' on' : ''}" style="--c:${COLOR[v]}" onclick="euEstadoFiltro('${v}')"><i></i>${t} <b>${resumen[v] || 0}</b></button>`).join('');
}
const waLink = n => { const d = String(n || '').replace(/\D/g, ''); return d.length >= 8 ? 'https://wa.me/' + d : (urlOk(n) || ''); };
function pintar() {
  $('euConteo').textContent = items.length === total ? `${total} prospectos` : `${items.length} de ${total} prospectos`;
  $('euTabla').innerHTML = items.length ? `<table class="data-table pro-tabla"><thead><tr><th>Lugar</th><th>País · industria</th><th>Estado de la propuesta</th><th>Contacto</th><th>Mail enviado</th><th>Base ofrecida</th><th>Próxima acción</th><th></th></tr></thead><tbody>
    ${items.map(p => { const ig = String(p.instagram || '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, ''), wa = waLink(p.whatsapp);
      return `<tr>
      <td class="pro-c-neg" data-l="Lugar"><a href="#" class="pro-link" onclick="euAbrir('${esc(p.id)}');return false;">${esc(p.negocio)}</a>${p.prioridad === 'alta' ? ' <span class="pro-tag" style="--c:#e11d48">Alta</span>' : ''}${p.quiereWhatsapp ? ' <span class="pro-tag" style="--c:#22c55e">🔥 Quiere WhatsApp</span>' : ''}
        <div style="font-size:12px;margin-top:2px;">${urlOk(p.sitio) ? `<a href="${esc(p.sitio)}" target="_blank" rel="noopener">Sitio</a>` : '<span class="text-muted">sin sitio</span>'} · ${ig ? `<a href="https://www.instagram.com/${esc(ig)}/" target="_blank" rel="noopener">@${esc(ig)}</a>` : '<span class="text-muted">sin Instagram</span>'}</div></td>
      <td class="pro-c" data-l="País · industria" style="font-size:12px;">${esc([p.pais, p.industria].filter(Boolean).join(' · ')) || '—'}</td>
      <td class="pro-c-est" data-l="Estado"><select class="form-control pro-estado" style="--c:${COLOR[p.estado] || '#64748b'}" onchange="euCampo('${esc(p.id)}','estado',this.value)">${opciones(ESTADOS, p.estado)}</select></td>
      <td class="pro-c" data-l="Contacto" style="font-size:12px;">${p.email ? `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : '<span class="text-muted">sin mail</span>'}${wa ? `<br><a href="${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${p.contacto ? `<br><span class="text-muted">${esc(p.contacto)}</span>` : ''}</td>
      <td class="pro-c" data-l="Mail enviado"><label class="pro-chk-l"><input type="checkbox" ${p.mailEnviado ? 'checked' : ''} onchange="euCampo('${esc(p.id)}','mailEnviado',this.checked)"> ${p.mailEnviado ? esc(p.mailEnviadoFecha || 'enviado') : 'no'}</label></td>
      <td class="pro-c" data-l="Base ofrecida"><label class="pro-chk-l"><input type="checkbox" ${p.baseOfrecida ? 'checked' : ''} onchange="euCampo('${esc(p.id)}','baseOfrecida',this.checked)"> ${p.baseOfrecida ? esc(p.baseOfrecidaFecha || 'sí') : 'no'}</label></td>
      <td class="pro-c" data-l="Próxima acción" style="font-size:12px;">${esc(p.proximaAccion || '—')}${p.proximaAccionFecha ? `<div class="text-muted">${esc(p.proximaAccionFecha)}</div>` : ''}</td>
      <td class="pro-c-btn" data-l=""><button class="btn btn-secondary btn-sm" onclick="euAbrir('${esc(p.id)}')">Ficha</button></td></tr>`; }).join('')}</tbody></table>`
    : '<p class="text-muted text-sm" style="padding:14px;">Todavía no hay prospectos con esos filtros. Tocá «+ Nuevo prospecto» para cargar el primero.</p>';
  // filtros dinámicos
  const paises = [...new Set(items.map(p => p.pais).filter(Boolean))].sort(), inds = [...new Set(items.map(p => p.industria).filter(Boolean))].sort();
  const sp = $('euPais'); if (sp && sp.options.length <= 1) paises.forEach(x => sp.add(new Option(x, x)));
  const si = $('euInd'); if (si && si.options.length <= 1) inds.forEach(x => si.add(new Option(x, x)));
}

// Cambio rápido desde la tabla: se muestra el resultado (verde si quedó guardado, rojo con el motivo si no).
window.euCampo = async function (id, campo, valor) {
  const i = items.findIndex(x => x.id === id); if (i < 0) return;
  try { const r = await guardarEuforiaUgc(id, { [campo]: valor }); items[i] = r.item; aviso('✓ Guardado.'); await traer(); }
  catch (e) { toast('✗ No se guardó: ' + (e.message || 'error'), true); traer(); }
};

// ── Ficha ──────────────────────────────────────────────────────────────
function crearModal() {
  if ($('euModal')) return;
  const f = (id, label, extra = '') => `<label class="pro-f"><span>${label}</span><input id="eu_${id}" class="form-control" ${extra}></label>`;
  const ck = (id, label) => `<label class="pro-f pro-chk"><input type="checkbox" id="eu_${id}"><span>${label}</span></label>`;
  const m = document.createElement('div'); m.id = 'euModal'; m.className = 'modal-overlay hidden';
  m.innerHTML = `<div class="modal" style="max-width:760px;"><div class="modal-header"><h3 id="euTitulo">Prospecto</h3><button class="modal-close" onclick="euCerrar()">×</button></div>
  <div class="modal-body">
    <p id="euLinks" style="font-size:12px;margin:0 0 10px;"></p>
    <div class="pro-sec">El lugar</div>
    <div class="pro-grid">${f('negocio', 'Nombre del lugar *')}${f('sitio', 'Sitio web')}${f('instagram', 'Instagram (@usuario o link)')}${f('pais', 'País (AR, ES, CO, MX…)', 'maxlength="4"')}${f('industria', 'Industria')}<label class="pro-f"><span>Prioridad</span><select id="eu_prioridad" class="form-control">${opciones(PRIO, 'media')}</select></label>${f('fuente', 'Dónde lo encontré')}</div>
    <div class="pro-sec">Contacto</div>
    <div class="pro-grid">${f('contacto', 'Persona de contacto')}${f('email', 'Email', 'type="email"')}${f('whatsapp', 'WhatsApp (número o link)')}</div>
    <div class="pro-sec">Propuesta <span class="text-muted" style="font-weight:400;">(se anotan a mano: nada de acá envía mensajes)</span></div>
    <div class="pro-grid"><label class="pro-f"><span>Estado de la propuesta</span><select id="eu_estado" class="form-control">${opciones(ESTADOS, 'por_armar')}</select></label><label class="pro-f"><span>Canal de envío</span><select id="eu_canal" class="form-control">${opciones(CANAL, '')}</select></label>
      ${ck('mailEnviado', 'Mail enviado')}${f('mailEnviadoFecha', 'Fecha del mail', 'type="date"')}${ck('whatsappEnviado', 'WhatsApp enviado')}${f('whatsappEnviadoFecha', 'Fecha del WhatsApp', 'type="date"')}
      ${ck('baseOfrecida', 'Ofrecí la base de +300 creadoras (link de Euforia)')}${f('baseOfrecidaFecha', 'Fecha en que la ofrecí', 'type="date"')}
      ${ck('quiereWhatsapp', 'Pidió que le escriba por WhatsApp')}<span></span>
      <label class="pro-f pro-full"><span>Respuesta recibida</span><textarea id="eu_respuesta" class="form-control" rows="2"></textarea></label></div>
    <div class="pro-sec">Próxima acción</div>
    <div class="pro-grid">${f('proximaAccion', 'Próxima acción')}${f('proximaAccionFecha', 'Fecha', 'type="date"')}<label class="pro-f pro-full"><span>Notas</span><textarea id="eu_notas" class="form-control" rows="2"></textarea></label></div>
    <p id="euErr" role="alert" style="color:#ef4444;font-size:12px;margin:8px 0 0;min-height:16px;"></p>
    <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin:6px 0 14px;"><button class="btn btn-secondary btn-sm" id="euBorrarBtn" style="margin-right:auto;" onclick="euBorrar()">Borrar</button><button class="btn btn-secondary btn-sm" onclick="euCerrar()">Cerrar</button><button class="btn btn-primary btn-sm" id="euGuardarBtn" onclick="euGuardar()">Guardar</button></div>
    <div class="pro-sec">Notas e historial</div>
    <div style="display:flex;gap:6px;margin-bottom:8px;"><input id="euNotaTxt" class="form-control" placeholder="Agregar una nota al historial…" style="flex:1;min-width:0;"><button class="btn btn-secondary btn-sm" onclick="euNota()">Agregar</button></div>
    <div id="euHist" style="max-height:220px;overflow:auto;border:1px solid var(--border);border-radius:8px;"></div>
  </div></div>`;
  document.body.appendChild(m);
}
function llenar(p) {
  TXT.forEach(c => { const el = $('eu_' + c); if (el) el.value = p[c] || ''; });
  SEL.forEach(c => { const el = $('eu_' + c); if (el) el.value = p[c] || (c === 'estado' ? 'por_armar' : c === 'prioridad' ? 'media' : ''); });
  CHK.forEach(c => { $('eu_' + c).checked = !!p[c]; });
  $('euTitulo').textContent = p.id ? p.negocio : 'Nuevo prospecto';
  const sitio = urlOk(p.sitio), wa = waLink(p.whatsapp);
  $('euLinks').innerHTML = [sitio && `<a href="${esc(sitio)}" target="_blank" rel="noopener">Abrir sitio</a>`, wa && `<a href="${esc(wa)}" target="_blank" rel="noopener">Abrir WhatsApp</a>`, p.email && `<a href="mailto:${esc(p.email)}">Escribir un mail</a>`].filter(Boolean).join(' · ');
  const h = (p.historial || []).slice().reverse();
  $('euHist').innerHTML = h.length ? h.map(x => `<div class="pro-h"><span>${esc(String(x.fecha || '').replace('T', ' ').slice(0, 16))} · ${esc(x.tipo)}</span><div>${esc(x.texto)}</div></div>`).join('') : '<p class="text-muted text-sm" style="margin:0;padding:10px;">Sin movimientos todavía.</p>';
  $('euBorrarBtn').style.display = p.id ? '' : 'none'; $('euErr').textContent = '';
}
window.euAbrir = id => { actual = items.find(x => x.id === id) || null; if (!actual) return; crearModal(); llenar(actual); $('euModal').classList.remove('hidden'); };
window.euNuevo = () => { actual = null; crearModal(); llenar({}); $('euModal').classList.remove('hidden'); };
window.euCerrar = () => { $('euModal').classList.add('hidden'); actual = null; };
window.euGuardar = async function () {
  const datos = {}; TXT.concat(SEL).forEach(c => { const el = $('eu_' + c); if (el) datos[c] = el.value.trim(); }); CHK.forEach(c => { datos[c] = $('eu_' + c).checked; });
  $('euErr').textContent = '';
  if (!datos.negocio) { $('euErr').textContent = 'Poné el nombre del lugar.'; return; }
  const btn = $('euGuardarBtn'); btn.disabled = true;
  try {
    const r = actual && actual.id ? await guardarEuforiaUgc(actual.id, datos) : await crearEuforiaUgc(datos);
    const ign = r.ignorados && r.ignorados.length ? ' (se ignoraron por inválidos: ' + r.ignorados.join(', ') + ')' : '';
    euCerrar(); toast('✓ Prospecto guardado' + ign); await traer();
  } catch (e) { $('euErr').textContent = e.message || 'No se pudo guardar.'; toast('✗ No se guardó: ' + (e.message || 'error'), true); }
  btn.disabled = false;
};
window.euNota = async function () {
  const t = $('euNotaTxt').value.trim(); if (!t || !actual?.id) return;
  try { const r = await notaEuforiaUgc(actual.id, t); $('euNotaTxt').value = ''; actual = r.item; llenar(r.item); await traer(); } catch (e) { $('euErr').textContent = e.message || 'No se pudo guardar la nota.'; }
};
window.euBorrar = async function () {
  if (!actual?.id || !confirm('¿Borrar este prospecto? No se puede deshacer.')) return;
  try { await borrarEuforiaUgc(actual.id); euCerrar(); toast('Prospecto borrado.'); await traer(); } catch (e) { $('euErr').textContent = e.message || 'No se pudo borrar.'; }
};
