// «Seguidores IG» dentro del CRM (solo admin): inventario privado de los seguidores de @aqui.vaneh a partir de los archivos
// OFICIALES de exportación de Meta. NO se conecta a Instagram, no da likes, no comenta, no manda DMs, no hace campañas.
// Los archivos se leen en este navegador; solo viajan @, ID oficial (si existe) y fecha de seguimiento. Nada se guarda en el dispositivo.
import { segIg } from './data.js?v=51';
import { parsearArchivo, agrupar, enLotes, tipoPorNombre, base } from './seguidores-ig-parse.js';

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = id => document.getElementById(id);
const CUENTA = 'aqui.vaneh';
// Lotes chicos: cada pedido tiene que terminar bien antes de los 20 s del navegador (con 5.000 se cortaba en el lote 4 de 7).
const LOTE = 1000;
const ESPERA_MS = [0, 4000, 10000, 20000, 30000];
const dormir = (ms) => new Promise(r => setTimeout(r, ms));
// Huella del contenido (cuenta + usuarios): sirve para saber que, al retomar, son LOS MISMOS archivos.
function huellaDe(items) { let h = 0x811c9dc5; for (const it of items) { const t = String(it.u); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } } return 'h' + items.length + 'x' + h.toString(36); }
// Un lote se reintenta solo si el corte fue de red/tiempo o si el servidor todavía estaba guardando el anterior (es idempotente: repetirlo no duplica).
async function enviarLote(cuerpo, avisar) {
  let ultimo;
  for (let n = 0; n < ESPERA_MS.length; n++) {
    if (ESPERA_MS[n]) { avisar(`Se cortó la conexión: reintentando en ${Math.round(ESPERA_MS[n] / 1000)} s (intento ${n + 1} de ${ESPERA_MS.length})…`); await dormir(ESPERA_MS[n]); }
    try { return await segIg('POST', '/importar', cuerpo); }
    catch (e) { ultimo = e; if (!(e.isNet || /anterior|reintent/i.test(e.message || ''))) throw e; }
  }
  throw ultimo;
}
const L = {
  relacion: [['', '—'], ['nos_sigue', 'Nos sigue'], ['lo_seguimos', 'Lo seguimos'], ['mutua', 'Mutua']],
  visibilidad: [['', 'Sin dato'], ['publico', 'Público'], ['privado', 'Privado'], ['no_verificable', 'No verificable']],
  actividad: [['', 'Sin dato'], ['publica', 'Publica (post visible)'], ['sin_publicaciones_visibles', 'No hay publicaciones visibles'], ['no_verificable', 'No verificable']],
  tipoCuenta: [['', 'Sin dato'], ['personal', 'Personal'], ['negocio', 'Negocio'], ['creador', 'Creador/a'], ['marca', 'Marca'], ['otro', 'Otro'], ['no_verificable', 'No verificable']],
  tema: [['', 'Sin clasificar'], ['dinero_negocios_marketing_ia', 'Dinero / negocios / marketing / IA'], ['salud_bienestar', 'Salud / bienestar / tema personal (por conversación)'], ['ambos', 'Ambos'], ['otro', 'Otro'], ['no_clasificable', 'No clasificable']],
  vinculo: [['', 'Ninguno'], ['amistad', 'Amistad'], ['conocido', 'Conocido/a']],
  bienvenida: [['', 'Sin estado'], ['pendiente', 'Pendiente de enviar'], ['enviada', 'Enviada'], ['no_enviar', 'No enviar']],
  revision: [['', 'Pendiente'], ['revisado', 'Revisado'], ['dudoso', 'Dudoso']],
  evidencia: [['', 'Sin evidencia'], ['declarada_por_la_cuenta', 'Declarada por la cuenta'], ['senales_publicas', 'Señales públicas'], ['interes_explicito', 'Interés explícito'], ['conversacion_con_vaneh', 'Conversación con Vaneh'], ['confirmada_por_vaneh', 'Confirmada por Vaneh']],
  interaccion: [['', 'Sin dato'], ['si', 'Sí'], ['no_encontrada', 'No encontrada'], ['no_verificable', 'No verificable']],
  interTipo: [['', '—'], ['comentario', 'Comentario'], ['respuesta_a_historia', 'Respuesta a historia'], ['mensaje_comercial', 'Mensaje comercial'], ['otro', 'Otro']],
  fuente: [['manual', 'Carga manual'], ['perfil_publico', 'Perfil público'], ['declarada_por_la_cuenta', 'Declarada por la cuenta'], ['confirmada_por_vaneh', 'Confirmada por Vaneh'], ['export_meta', 'Exportación de Meta']],
};
const nom = (k, v) => (L[k].find(x => x[0] === v) || [0, v || '—'])[1];
const opts = (k, sel) => L[k].map(([v, t]) => `<option value="${v}"${v === (sel || '') ? ' selected' : ''}>${esc(t)}</option>`).join('');
const pct = (n, d) => d ? (n / d * 100).toFixed(1).replace('.', ',') + '%' : '—';
const num = n => Number(n || 0).toLocaleString('es-AR');
const fecha = f => f ? f.split('-').reverse().join('/') : '—';
const hoy = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
const aviso = (t, err) => { const el = $('sigMsg'); if (!el) return; el.textContent = t || ''; el.style.color = err ? '#ef4444' : 'var(--text-muted)'; };
const q = o => { const p = new URLSearchParams({ cuenta: CUENTA }); Object.entries(o).forEach(([k, v]) => { if (v !== '' && v != null) p.set(k, v); }); return '?' + p; };

let vista = 'panel', pagina = 1, timer = null, cargadoPanel = false, actual = null, filas = [];

window.cargarSeguidores = function () { sigVista(vista); };
window.sigVista = sigVista;
function sigVista(v) {
  vista = v;
  ['panel', 'lista', 'fotos'].forEach(x => { $('sigV_' + x).classList.toggle('hidden', x !== v); $('sigT_' + x).classList.toggle('on', x === v); });
  aviso('');
  if (v === 'panel') cargarPanel(); else if (v === 'lista') cargarLista(); else cargarFotos();
}

// ── Panel ─────────────────────────────────────────────────────────
const NICHOS = [['nuevo', 'Nicho nuevo', '#22c55e'], ['anterior', 'Nicho anterior', '#f59e0b'], ['ambos', 'Ambos', '#60a5fa'], ['otro', 'Otro', '#94a3b8'], ['no_clasificable', 'No clasificable', '#a78bfa']];
async function cargarPanel() {
  const cont = $('sigPanel'); cont.innerHTML = '<p class="text-muted text-sm" style="padding:14px;">Cargando…</p>';
  try {
    const d = await segIg('GET', '/resumen' + q({ granularidad: $('sigGran').value, soloPresentes: $('sigSoloPres').checked ? '1' : '0' }));
    const t = d.totales || {}, c = d.cobertura || {};
    if (!t.total) { cont.innerHTML = '<div class="empty-state"><p>Todavía no importaste nada. Usá <b>⬆ Importar</b> con los archivos <code>followers_1.json</code>… de la exportación de Meta.</p></div>'; return; }
    const tarjeta = (titulo, valor, sub) => `<div class="sig-kpi"><span>${titulo}</span><b>${valor}</b><small>${sub || ''}</small></div>`;
    const filasCoh = d.cohortes.map(o => {
      const den = o.revisados;
      const celda = (n) => `${num(n)}<small>${den ? pct(n, den) : '—'}</small>`;
      return `<tr><td data-l="Cohorte"><b>${o.cohorte === 'sin_fecha' ? 'Sin fecha de seguimiento' : esc(o.cohorte)}</b></td>
        <td data-l="Seguidores">${num(o.seguidores)}</td>
        <td data-l="Revisados">${num(o.revisados)}<small>${pct(o.revisados, o.seguidores)} de la cohorte</small></td>
        ${NICHOS.map(([k, t]) => `<td data-l="${t}">${celda(o[k])}</td>`).join('')}
        <td data-l="Revisados sin tema">${num(o.sin_tema)}</td></tr>`;
    }).join('');
    const tm = d.temaEntreRevisados || {}, it = d.interacciones || {};
    cont.innerHTML = `
      <div class="sig-kpis">
        ${tarjeta('Total importado', num(t.total), 'registros únicos de la cuenta')}
        ${tarjeta('Siguen hoy', num(t.presentes), `${pct(t.presentes, t.total)} del total · última foto completa`)}
        ${tarjeta('No presentes', num(t.noPresentes), 'en la última foto completa (no se borran)')}
        ${tarjeta('Cobertura revisada', pct(c.revisados, c.total), `${num(c.revisados)} revisados de ${num(c.total)} importados`)}
      </div>
      <div class="sig-kpis">
        ${tarjeta('Nos siguen (solos)', num(t.nosSigue), '')}${tarjeta('Mutuas', num(t.mutua), '')}${tarjeta('Los seguimos (solos)', num(t.loSeguimos), '')}${tarjeta('Con fecha de seguimiento', num(t.conFechaSeguimiento), `${pct(t.conFechaSeguimiento, t.total)} del total`)}
      </div>
      <div class="card sig-card"><div class="sig-h">Nicho por cohorte de fecha de seguimiento</div>
        <p class="text-muted" style="font-size:12px;margin:0 0 8px;">Cada porcentaje es sobre los <b>revisados de esa cohorte</b> (el número chico debajo de cada cifra). La <b>cobertura</b> de la cohorte (revisados sobre seguidores) está en la columna «Revisados»: si es baja, el porcentaje no representa a toda la cohorte. Nuevo = dinero/negocios/marketing/IA · Anterior = salud/bienestar, según las conversaciones con Vaneh (no según el perfil). Se cuentan ${d.soloPresentes ? 'solo quienes siguen hoy' : 'todos los que alguna vez figuraron como seguidores'}.</p>
        <div style="overflow-x:auto;"><table class="data-table sig-tabla"><thead><tr><th>Cohorte</th><th>Seguidores</th><th>Revisados</th>${NICHOS.map(([, t]) => `<th>${t}</th>`).join('')}<th>Sin tema</th></tr></thead><tbody>${filasCoh}</tbody></table></div>
      </div>
      <div class="card sig-card"><div class="sig-h">Mensajes de bienvenida <small>(estado manual: el Hub no envía nada)</small></div><div class="sig-chips"><span class="pro-tag">Pendientes: <b>${num(d.bienvenida?.pendiente)}</b></span><span class="pro-tag">Enviadas: <b>${num(d.bienvenida?.enviada)}</b></span><span class="pro-tag">No enviar: <b>${num(d.bienvenida?.no_enviar)}</b></span></div></div>
      <div class="card sig-card"><div class="sig-h">Tema pendiente de clasificar <small>(por conversación, lo completa GPT de a poco)</small></div><div class="sig-chips"><span class="pro-tag">Sin clasificar: <b>${num(d.pendientesDeTema)}</b> de ${num(t.total)} · ${pct(d.pendientesDeTema, t.total)}</span></div></div>
      <div class="card sig-card"><div class="sig-h">Tema entre todos los revisados <small>(denominador: ${num(c.revisados)} revisados)</small></div>
        <div class="sig-chips">${[['dinero_negocios_marketing_ia', 'Dinero/negocios/marketing/IA'], ['salud_bienestar', 'Salud/bienestar'], ['ambos', 'Ambos'], ['otro', 'Otro'], ['no_clasificable', 'No clasificable'], ['sin_tema', 'Revisado sin tema']].map(([k, tt]) => `<span class="pro-tag">${tt}: <b>${num(tm[k])}</b> · ${pct(tm[k], c.revisados)}</span>`).join('')}</div></div>
      <div class="card sig-card"><div class="sig-h">Interacciones registradas <small>(aparte: no entran en el nicho ni en el total de cohortes)</small></div>
        <div class="sig-chips"><span class="pro-tag">Sí: <b>${num(it.si)}</b></span><span class="pro-tag">No encontrada: <b>${num(it.no_encontrada)}</b></span><span class="pro-tag">No verificable: <b>${num(it.no_verificable)}</b></span><span class="pro-tag">Sin dato: <b>${num(it.sin_dato)}</b></span></div>
        <p class="text-muted" style="font-size:12px;margin:8px 0 0;">Denominador: ${num(t.total)} registros. Por tipo (las «sí»): comentario ${num(it.porTipo?.comentario)} · respuesta a historia ${num(it.porTipo?.respuesta_a_historia)} · mensaje comercial ${num(it.porTipo?.mensaje_comercial)} · otro ${num(it.porTipo?.otro)} · sin tipo ${num(it.porTipo?.sin_tipo)}.</p></div>`;
    cargadoPanel = true;
  } catch (e) { cont.innerHTML = `<p style="color:#ef4444;padding:14px;">${esc(e.message || 'No se pudo cargar.')}</p>`; }
}
window.sigPanelRecargar = () => cargarPanel();

// ── Lista (paginada, con filtros) ─────────────────────────────────
function filtros() {
  return { q: $('sigQ').value.trim(), relacion: $('sigRel').value, presente: $('sigPres').value, revision: $('sigRev').value, tema: $('sigTema').value, bienvenida: $('sigBien').value, visibilidad: $('sigVis').value, actividad: $('sigAct').value, interaccion: $('sigInt').value, desde: $('sigDesde').value, hasta: $('sigHasta').value, sinFecha: $('sigSinFecha').checked ? '1' : '', nuevos: $('sigNuevos').checked ? '1' : '', orden: $('sigOrden').value };
}
window.sigFiltrar = function (inmediato) { pagina = 1; clearTimeout(timer); timer = setTimeout(cargarLista, inmediato ? 0 : 350); };
window.sigPag = function (d) { pagina = Math.max(1, pagina + d); cargarLista(); window.scrollTo?.({ top: $('sigV_lista').offsetTop - 80, behavior: 'smooth' }); };
const bienvenidaCelda = (f, i) => {
  const b = f.bienvenida || '';
  if (b === 'enviada') return `<span style="color:#22c55e;font-weight:700;">✓ Enviada</span>${f.ed?.bienvenida ? `<small>${esc(fecha(f.ed.bienvenida.d))}</small>` : ''} <button class="btn btn-secondary btn-sm" onclick="sigMarcar(${i}, 'pendiente')">Deshacer</button>`;
  if (b === 'no_enviar') return '<span class="text-muted">No enviar</span> <button class="btn btn-secondary btn-sm" onclick="sigMarcar(' + i + ", 'pendiente')\">Deshacer</button>";
  if (b === 'pendiente') return `<div class="sig-acc"><a class="btn btn-primary btn-sm" href="https://ig.me/m/${encodeURIComponent(f.usuario)}" target="_blank" rel="noopener noreferrer">Enviar mensaje</a><button class="btn btn-secondary btn-sm" onclick="sigMarcar(${i}, 'enviada')">✓ Ya lo envié</button></div>`;
  return '—';
};
async function cargarLista() {
  $('sigTabla').innerHTML = '<p class="text-muted text-sm" style="padding:14px;">Cargando…</p>';
  try {
    const d = await segIg('GET', q({ ...filtros(), pagina, porPagina: 50 }));
    filas = d.items || []; pagina = d.pagina;
    $('sigConteo').textContent = d.total === d.totalRegistros ? `${num(d.total)} registros` : `${num(d.total)} de ${num(d.totalRegistros)} registros`;
    const ni = d.nuevosInfo || {}; if (ni.desde && document.activeElement !== $('sigNuevosDesde')) $('sigNuevosDesde').value = ni.desde;
    $('sigNuevosInfo').textContent = `NUEVO = sigue desde el ${fecha(ni.desde)} en adelante (fecha de seguimiento que trae el JSON de Meta; si una cuenta no trae fecha, cuenta como nueva la que aparece por primera vez en la última importación). «Enviar mensaje» abre la conversación en Instagram.`;
    $('sigPagInfo').textContent = `Página ${d.pagina} de ${d.paginas}`; $('sigPrev').disabled = d.pagina <= 1; $('sigNext').disabled = d.pagina >= d.paginas;
    $('sigTabla').innerHTML = filas.length ? `<table class="data-table sig-tabla"><thead><tr><th>Usuario</th><th>Relación</th><th>Sigue desde</th><th>En la última foto</th><th>Revisión</th><th>Tema</th><th>Perfil</th><th>Interacción</th><th>Bienvenida</th><th></th></tr></thead><tbody>${filas.map((f, i) => {
      const e = f.ed || {};
      return `<tr><td data-l="Usuario"><a class="pro-link" href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">@${esc(f.usuario)}</a>${f.nuevo ? ' <span class="sig-nuevo">NUEVO</span>' : ''}</td>
        <td data-l="Relación">${esc(nom('relacion', f.relacion))}</td><td data-l="Sigue desde">${fecha(f.sigueDesde)}</td>
        <td data-l="En la última foto">${f.presente == null ? '—' : f.presente ? 'Sí' : `<span style="color:#f59e0b;font-weight:700;">No presente${f.ausenteDesde ? ' desde ' + fecha(f.ausenteDesde) : ''}</span>`}</td>
        <td data-l="Revisión">${esc(nom('revision', e.revision?.v))}${e.evidencia ? `<small>${esc(nom('evidencia', e.evidencia.v))}</small>` : ''}</td>
        <td data-l="Tema">${esc(nom('tema', e.tema?.v))}</td>
        <td data-l="Perfil">${[e.visibilidad && nom('visibilidad', e.visibilidad.v), e.actividad && nom('actividad', e.actividad.v), e.ocupacion?.v].filter(Boolean).map(esc).join(' · ') || '—'}</td>
        <td data-l="Interacción">${esc(nom('interaccion', e.interaccion?.v))}</td>
        <td data-l="Bienvenida">${bienvenidaCelda(f, i)}</td>
        <td data-l=""><button class="btn btn-secondary btn-sm" onclick="sigEditar(${i})">Editar</button></td></tr>`;
    }).join('')}</tbody></table>` : '<div class="empty-state"><p>No hay registros con estos filtros.</p></div>';
  } catch (e) { $('sigTabla').innerHTML = `<p style="color:#ef4444;padding:14px;">${esc(e.message || 'No se pudo cargar.')}</p>`; }
}
window.sigCsv = async function () {
  aviso('Preparando el CSV…');
  try {
    const d = await segIg('GET', '/exportar' + q(filtros()));
    const url = URL.createObjectURL(new Blob([d.csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `seguidores-ig-${CUENTA}-${hoy()}.csv`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    aviso(`Listo: ${num(d.filas)} filas (con los filtros actuales). Se abre directo en Excel.`);
  } catch (e) { aviso(e.message || 'No se pudo exportar.', true); }
};

// ── Fotos (historial de importaciones) ────────────────────────────
async function cargarFotos() {
  const c = $('sigFotos'); c.innerHTML = '<p class="text-muted text-sm" style="padding:14px;">Cargando…</p>';
  try {
    const d = await segIg('GET', '/fotos' + q({}));
    c.innerHTML = d.fotos.length ? `<table class="data-table sig-tabla"><thead><tr><th>Fecha de la foto</th><th>Lista</th><th>Cuentas</th><th>Nuevas</th><th>Reaparecen</th><th>Marcadas «no presente»</th><th>Estado</th></tr></thead><tbody>${d.fotos.map(f => `<tr>
      <td data-l="Fecha">${fecha(f.fecha)}</td><td data-l="Lista">${f.tipo === 'followers' ? 'Seguidores' : 'Seguidos'}</td><td data-l="Cuentas">${num(f.recibidos)}</td><td data-l="Nuevas">${num(f.nuevos)}</td><td data-l="Reaparecen">${num(f.reaparecidos)}</td><td data-l="No presentes">${f.completa ? num(f.ausentes) : '—'}</td>
      <td data-l="Estado">${!f.cerrada ? '<span style="color:#ef4444;font-weight:700;">Sin cerrar (se cortó)</span>' + (f.totalLotes ? `<small>${(f.lotes || []).length} de ${f.totalLotes} lotes · se retoma desde Importar</small>` : '<small>se retoma desde Importar</small>') : f.completa ? '<span style="color:#22c55e;font-weight:700;">Completa</span>' : `<span style="color:#f59e0b;font-weight:700;">Parcial</span><small>No se marcaron bajas: ${esc(f.motivoIncompleta)}</small>`}</td></tr>`).join('')}</tbody></table>` : '<div class="empty-state"><p>Todavía no hay importaciones.</p></div>';
  } catch (e) { c.innerHTML = `<p style="color:#ef4444;padding:14px;">${esc(e.message || 'No se pudo cargar.')}</p>`; }
}

// ── Edición de un registro ────────────────────────────────────────
const CAMPOS_SEL = ['relacion', 'visibilidad', 'actividad', 'tipoCuenta', 'tema', 'vinculo', 'revision', 'evidencia', 'interaccion', 'interTipo', 'bienvenida'];
const CAMPOS_TXT = ['usuario', 'url', 'ultimoPost', 'ocupacion', 'interFecha', 'interTema', 'interEnlace'];
const valorActual = (f, c) => c === 'relacion' ? (f.ed?.relacion?.v || '') : c === 'usuario' ? (f.ed?.usuario?.v || '') : c === 'url' ? (f.ed?.url?.v || '') : (f.ed?.[c]?.v || '');
window.sigEditar = function (i) {
  const f = filas[i]; if (!f) return; actual = f;
  $('sigEdTitulo').innerHTML = `@${esc(f.usuario)}`;
  $('sigEdInfo').textContent = `Relación (exportación): ${nom('relacion', f.relacion)} · sigue desde ${fecha(f.sigueDesde)}${f.id ? ' · ID oficial ' + f.id : ''}`;
  for (const c of CAMPOS_SEL) { const el = $('sigE_' + c); el.innerHTML = opts(c, valorActual(f, c)); }
  for (const c of CAMPOS_TXT) $('sigE_' + c).value = valorActual(f, c);
  $('sigE_interEnlaceAutorizado').checked = f.ed?.interEnlaceAutorizado?.v === 'si';
  $('sigE_usuario').placeholder = f.usuarioOriginal; $('sigE_url').placeholder = f.url;
  document.querySelectorAll('#sigEdModal [data-fd]').forEach(el => { const m = f.ed?.[el.dataset.fd]; el.textContent = m ? `${nom('fuente', m.f)} · ${fecha(m.d)}` : 'sin cargar'; });
  $('sigE_fuente').innerHTML = opts('fuente', 'manual'); $('sigE_fecha').value = hoy(); $('sigEdErr').textContent = '';
  $('sigEdModal').classList.remove('hidden');
};
window.sigMarcar = async function (i, estado) {
  const f = filas[i]; if (!f) return;
  try { await segIg('PUT', '/registro', { cuenta: CUENTA, k: f.k, campos: { bienvenida: estado }, fuente: 'manual', fecha: hoy() }); cargadoPanel = false; await cargarLista(); aviso(estado === 'enviada' ? 'Marcada como enviada.' : estado === 'no_enviar' ? 'Marcada como «no enviar».' : 'Vuelve a pendiente.'); }
  catch (e) { aviso(e.message || 'No se pudo guardar.', true); }
};
window.sigConfigNuevos = async function (v) {
  if (!v) return;
  try { await segIg('PUT', '/config', { cuenta: CUENTA, bienvenidaDesde: v }); cargadoPanel = false; pagina = 1; await cargarLista(); aviso('Fecha de «nuevos» actualizada.'); }
  catch (e) { aviso(e.message || 'No se pudo guardar la fecha.', true); }
};
window.sigEdCerrar = () => { $('sigEdModal').classList.add('hidden'); actual = null; };
window.sigEdGuardar = async function () {
  if (!actual) return; const btn = $('sigEdBtn'); const campos = {};
  for (const c of [...CAMPOS_SEL, ...CAMPOS_TXT]) { const v = $('sigE_' + c).value; if (v !== valorActual(actual, c)) campos[c] = v; }
  const aut = $('sigE_interEnlaceAutorizado').checked; if (aut !== (actual.ed?.interEnlaceAutorizado?.v === 'si')) campos.interEnlaceAutorizado = aut;
  if (!Object.keys(campos).length) { $('sigEdErr').textContent = 'No cambiaste nada.'; return; }
  btn.disabled = true; $('sigEdErr').textContent = '';
  try { await segIg('PUT', '/registro', { cuenta: CUENTA, k: actual.k, campos, fuente: $('sigE_fuente').value, fecha: $('sigE_fecha').value }); sigEdCerrar(); cargadoPanel = false; await cargarLista(); aviso('Guardado.'); }
  catch (e) { $('sigEdErr').textContent = e.message || 'No se pudo guardar.'; }
  btn.disabled = false;
};

// ── Importación (vista previa → importar) ─────────────────────────
let grupos = null;
window.sigImportar = function () { grupos = null; $('sigImpFile').value = ''; $('sigImpPrev').innerHTML = ''; $('sigImpErr').textContent = ''; $('sigImpAplicar').style.display = 'none'; $('sigImpOpc').style.display = 'none'; $('sigImpFecha').value = hoy(); $('sigImpModal').classList.remove('hidden'); };
window.sigImpCerrar = () => { grupos = null; $('sigImpModal').classList.add('hidden'); };
window.sigImpArchivos = async function (inp) {
  const files = [...inp.files]; if (!files.length) return; const prev = $('sigImpPrev'); $('sigImpErr').textContent = ''; $('sigImpAplicar').style.display = 'none';
  prev.innerHTML = '<p class="text-muted text-sm">Leyendo los archivos en tu navegador…</p>';
  try {
    const leidos = []; for (const f of files) { if (!tipoPorNombre(f.name)) { leidos.push({ nombre: base(f.name), ignorado: true, items: [], errores: [], filas: 0 }); continue; } leidos.push(parsearArchivo(f.name, await f.text())); }
    grupos = agrupar(leidos);
    const tipos = ['followers', 'following'].filter(t => grupos[t].archivos.length);
    if (!tipos.length) { prev.innerHTML = ''; $('sigImpErr').textContent = 'No encontré followers_N.json ni following.json. Elegí los archivos de la exportación de Meta (formato JSON).'; grupos = null; return; }
    let html = '';
    if (grupos.ignorados.length) html += `<p class="text-muted" style="font-size:12px;">Se ignoraron (no se abrieron): ${grupos.ignorados.map(esc).join(', ')}</p>`;
    for (const t of tipos) {
      const g = grupos[t]; g.prev = await segIg('POST', '/importar', { cuenta: CUENTA, accion: 'previsualizar', tipo: t, archivos: g.archivos, items: g.items });
      const p = g.prev; g.huella = huellaDe(g.items);
      try { g.sinCerrar = (await segIg('POST', '/importar', { cuenta: CUENTA, accion: 'estado', tipo: t })).sinCerrar || null; } catch (e) { g.sinCerrar = null; }
      const sc = g.sinCerrar; g.retoma = !!sc && sc.recibidos <= p.validos && (!sc.huella || sc.huella === g.huella);
      const avisoRetoma = !sc ? '' : g.retoma
        ? `<p style="color:#38bdf8;font-size:13px;margin:6px 0 0;">↻ Hay una importación sin cerrar del ${esc(fecha(sc.fecha))} con <b>${num(sc.recibidos)}</b> cuentas ya guardadas. Al importar se <b>retoma desde ahí</b>: no duplica, no borra, no marca bajas y mantiene tus ediciones.</p>`
        : `<p style="color:#f59e0b;font-size:12px;margin:6px 0 0;">Hay una importación sin cerrar del ${esc(fecha(sc.fecha))}, pero es de otros archivos: no se mezcla (queda como «Sin cerrar»).</p>`;
      html += `<div class="pro-box" style="margin-bottom:10px;"><div class="sig-h">${t === 'followers' ? 'Seguidores' : 'Seguidos'} · ${g.archivos.length} archivo(s)</div>
        <div class="text-muted" style="font-size:12px;margin-bottom:6px;">${g.archivos.map(esc).join(', ')}</div>
        <ul class="sig-lista"><li>Filas leídas: <b>${num(g.filas)}</b> · cuentas válidas únicas: <b>${num(p.validos)}</b></li>
        <li>Nuevas: <b>${num(p.nuevos)}</b> · ya existían: <b>${num(p.yaEstan)}</b> · reaparecen (estaban «no presentes»): <b>${num(p.reaparecen)}</b></li>
        <li>Con fecha de seguimiento: <b>${num(p.conFechaDeSeguimiento)}</b> · sin fecha: <b>${num(p.validos - p.conFechaDeSeguimiento)}</b></li>
        <li>Repetidas dentro de los archivos: <b>${num(p.repetidosEnArchivos)}</b> · inválidas: <b style="color:${p.invalidos ? '#ef4444' : 'inherit'}">${num(p.invalidos)}</b></li>
        <li>Hoy figuran ${num(p.presentesAntes)} presentes; <b>${num(p.presentesQueFaltan)}</b> no vienen en esta foto${p.presentesAntes ? '' : ' (es la primera)'}.</li></ul>
        ${avisoRetoma}
        ${p.archivosCompletos ? '' : `<p style="color:#f59e0b;font-size:12px;margin:6px 0 0;">⚠ ${p.archivosFaltantes.length ? 'Faltan archivos followers_' + p.archivosFaltantes.join(', followers_') : 'Los nombres de archivo no son consecutivos'}: sería una importación PARCIAL (se suman cuentas pero no se marca a nadie como «no presente»).</p>`}
        ${grupos.errores.filter(e => g.archivos.includes(e.archivo)).concat(p.muestraErrores?.length ? [{ archivo: '', detalle: `Ejemplos de filas inválidas: ${p.muestraErrores.slice(0, 5).map(m => 'fila ' + m.fila).join(', ')}` }] : []).map(e => `<p style="color:#ef4444;font-size:12px;margin:4px 0 0;">${esc(e.archivo)} ${esc(e.detalle)}</p>`).join('')}</div>`;
    }
    prev.innerHTML = html; $('sigImpOpc').style.display = '';
    $('sigImpTotalRow').style.display = grupos.followers.archivos.length ? '' : 'none';
    $('sigImpAplicar').style.display = '';
  } catch (e) { prev.innerHTML = ''; $('sigImpErr').textContent = e.message || 'No se pudieron leer los archivos.'; grupos = null; }
};
window.sigImpAplicar = async function () {
  if (!grupos) return; const btn = $('sigImpAplicar'), err = $('sigImpErr'), prev = $('sigImpPrev'); err.textContent = '';
  const fechaF = $('sigImpFecha').value; if (!fechaF) { err.textContent = 'Poné la fecha de la exportación (cuándo la bajaste de Meta).'; return; }
  btn.disabled = true; let resumenHtml = '';
  try {
    for (const t of ['followers', 'following']) {
      const g = grupos[t]; if (!g.archivos.length) continue;
      const retoma = g.retoma && g.sinCerrar; const fotoId = retoma ? g.sinCerrar.fotoId : 'ft_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const fechaFoto = retoma ? g.sinCerrar.fecha : fechaF; const lotes = enLotes(g.items, LOTE);
      const hechos = retoma && g.sinCerrar.huella === g.huella && g.sinCerrar.loteTam === LOTE ? new Set(g.sinCerrar.lotes) : new Set();
      for (let i = 0; i < lotes.length; i++) {
        if (hechos.has(i)) continue;
        const etiqueta = t === 'followers' ? 'seguidores' : 'seguidos'; const aviso1 = (m) => aviso(`${m}`);
        aviso(`Importando ${etiqueta}: lote ${i + 1} de ${lotes.length}${retoma ? ' (retomando)' : ''}…`);
        await enviarLote({ cuenta: CUENTA, accion: 'lote', tipo: t, fotoId, fecha: fechaFoto, items: lotes[i], lote: i, totalLotes: lotes.length, loteTam: LOTE, huella: g.huella, validosTotales: g.prev.validos }, aviso1);
      }
      aviso('Cerrando la foto…');
      const r = await segIg('POST', '/importar', { cuenta: CUENTA, accion: 'cerrar', tipo: t, fotoId, fecha: fechaFoto, archivos: g.archivos, completaConfirmada: $('sigImpCompleta').checked, totalEsperado: t === 'followers' ? $('sigImpTotal').value : '', forzarAusentes: $('sigImpForzar').checked, validosEsperados: g.prev.validos });
      resumenHtml += `<p style="font-size:13px;margin:0 0 6px;"><b>${t === 'followers' ? 'Seguidores' : 'Seguidos'}:</b> ${num(r.foto.nuevos)} nuevas, ${num(r.foto.reaparecidos)} reaparecen. ${r.completa ? `Foto <b style="color:#22c55e;">completa</b>: ${num(r.ausentes)} marcadas «no presente» (siguen en el historial).` : `Foto <b style="color:#f59e0b;">parcial</b>: no se marcó ninguna baja (${esc(r.motivo)}).`}</p>`;
    }
    grupos = null; prev.innerHTML = resumenHtml; btn.style.display = 'none'; $('sigImpOpc').style.display = 'none'; aviso('Importación terminada.'); cargadoPanel = false;
  } catch (e) { err.textContent = (e.message || 'Se cortó la importación.') + ' Quedó guardado lo ya confirmado y la foto sigue «Sin cerrar» (sin bajas). Volvé a elegir los MISMOS archivos: se retoma desde el último lote confirmado, sin duplicar.'; cargadoPanel = false; }
  btn.disabled = false;
};
