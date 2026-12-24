// CRM → «Resumen semanal» por temperatura: cuánto hace que no hay contacto con cada persona. Solo muestra y anota: no manda nada ni cambia fichas.
// 🔴 rojo = reciente (hasta 7 días) · 🟡 amarillo = en el medio (8 a 21) · 🔵 azul = se está enfriando (más de 21): hay que retomar.
import { getCrmTemperatura } from './data.js?v=64';

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = id => document.getElementById(id);
export const COLORES = { rojo: ['#ef4444', 'Rojo', 'hasta 7 días'], amarillo: ['#f59e0b', 'Amarillo', '8 a 21 días'], azul: ['#3b82f6', 'Azul', 'más de 21 días'] };
const FUENTES = [['leads', 'CRM Leads', 'principal'], ['potenciales', 'Potenciales de Instagram', 'redes'], ['prospeccion', 'Prospección', 'prospeccion']];
let datos = null, filtro = { leads: 'azul', potenciales: 'azul', prospeccion: 'azul' }, limite = { leads: 30, potenciales: 30, prospeccion: 30 };

const hace = d => d === 0 ? 'hoy' : d === 1 ? 'hace 1 día' : d < 100 ? `hace ${d} días` : `hace ${Math.round(d / 30)} meses`;
const semanaTxt = s => { const [y, m, d] = String(s).split('-'); return d && m ? `${d}/${m}/${y}` : esc(s); };
const chip = (k, n, activo, onclick, txt) => onclick
  ? `<button type="button" class="tmp-chip${activo ? ' on' : ''}" style="--c:${COLORES[k][0]}" onclick="${onclick}" title="${COLORES[k][2]}"><b>${n}</b> ${txt || COLORES[k][1]}</button>`
  : `<span class="tmp-chip tmp-chip-s" style="--c:${COLORES[k][0]}" title="${COLORES[k][1]}: ${COLORES[k][2]}"><b>${n}</b> ${txt || COLORES[k][1]}</span>`;   // sin onclick es un span: dentro del <summary> un botón impediría abrir la semana

function bloque([k, titulo, tab]) {
  const f = datos.fuentes[k], sel = filtro[k], lista = f[sel] || [];
  const extra = [f.sinFecha ? `${f.sinFecha} sin fecha` : '', f.excluidos ? `${f.excluidos} fuera del resumen (clientes, descartados o cerrados)` : '', f.sinContactar ? `${f.sinContactar} todavía sin contactar` : ''].filter(Boolean).join(' · ');
  const filas = lista.slice(0, limite[k]).map(x => `<div class="tmp-fila" style="--c:${COLORES[sel][0]}"><span class="tmp-dot"></span><div class="tmp-txt"><b>${x.numero ? '#' + esc(x.numero) + ' ' : ''}${esc(x.nombre)}</b>${x.detalle ? `<span class="text-muted"> · ${esc(x.detalle)}</span>` : ''}</div><span class="tmp-dias">${hace(x.dias)}</span></div>`).join('');
  return `<div class="card tmp-card">
    <div class="tmp-head"><h3>${esc(titulo)}</h3><a href="#" class="text-sm" onclick="crmVista('${tab}');return false;">Ir a ${esc(titulo)} →</a></div>
    <div class="tmp-chips">${['rojo', 'amarillo', 'azul'].map(c => chip(c, f[c].length, sel === c, `tmpFiltro('${k}','${c}')`)).join('')}</div>
    ${extra ? `<p class="text-muted text-sm" style="margin:6px 0 0;">${esc(extra)}</p>` : ''}
    <div class="tmp-lista">${filas || `<p class="text-muted text-sm" style="padding:10px 0;">${sel === 'azul' ? 'Nadie en azul: no hay nadie que retomar.' : 'Nadie en este color.'}</p>`}</div>
    ${lista.length > limite[k] ? `<button class="btn btn-secondary btn-sm" onclick="tmpMas('${k}')">Ver ${Math.min(30, lista.length - limite[k])} más (${lista.length - limite[k]} restantes)</button>` : ''}
  </div>`;
}
function historial() {
  const s = datos.semanas || [];
  if (!s.length) return `<div class="card tmp-card"><h3>Semanas anteriores</h3><p class="text-muted text-sm">Todavía no hay semanas guardadas. Cada lunes el Hub anota cuántos contactos hay en cada color y quiénes están para retomar.</p></div>`;
  return `<div class="card tmp-card"><h3>Semanas anteriores</h3><p class="text-muted text-sm" style="margin:0 0 8px;">Cada lunes queda anotada la foto de la semana: cuántos había en cada color y la lista de los que había que retomar.</p>
    ${s.slice(0, 12).map(w => { const c = w.conteos || {}; const celda = k => ['rojo', 'amarillo', 'azul'].map(col => chip(col, (c[k] || {})[col] || 0, false, '', '')).join('');
      const retomar = FUENTES.map(([k, t]) => { const l = (w.retomar || {})[k] || []; return l.length ? `<div style="margin-top:8px;"><b>${esc(t)}</b> (${l.length}${l.length >= 100 ? '+' : ''})<div class="text-sm text-muted" style="line-height:1.6;">${l.map(x => `${esc(x.nombre)} <i>(${x.dias} d)</i>`).join(' · ')}</div></div>` : ''; }).join('');
      return `<details class="tmp-sem"><summary><b>Semana del ${semanaTxt(w.semana)}</b> ${FUENTES.map(([k, t]) => `<span class="tmp-mini"><span class="text-muted">${esc(t.split(' ')[0])}:</span> ${celda(k)}</span>`).join('')}</summary>${retomar || '<p class="text-muted text-sm">Esa semana no había nadie para retomar.</p>'}</details>`; }).join('')}</div>`;
}
function pintar() {
  const gen = datos.generadoEn ? new Date(datos.generadoEn).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  $('tmpRoot').innerHTML = `<p class="text-muted text-sm" style="margin:0 0 10px;">${Object.keys(COLORES).map(k => `<span style="color:${COLORES[k][0]};font-weight:700;">●</span> ${COLORES[k][1].toLowerCase()}: ${COLORES[k][2]}`).join(' · ')} desde el último contacto. Actualizado ${esc(gen)}.</p>
    <div class="tmp-grid">${FUENTES.map(bloque).join('')}</div>${historial()}`;
}
window.tmpFiltro = (k, c) => { filtro[k] = c; limite[k] = 30; pintar(); };
window.tmpMas = k => { limite[k] += 30; pintar(); };
window.cargarTemperatura = async function () {
  const raiz = $('tmpRoot'); if (!raiz) return;
  if (!datos) raiz.innerHTML = '<p class="text-muted text-sm">Calculando…</p>';
  try { datos = await getCrmTemperatura(); pintar(); }
  catch (e) { raiz.innerHTML = `<p style="color:#ef4444;">No se pudo cargar el resumen: ${esc(e.message || 'probá de nuevo')}. <button class="btn btn-secondary btn-sm" onclick="cargarTemperatura()">Reintentar</button></p>`; }
};
