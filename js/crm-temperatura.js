// CRM → «Resumen semanal»: un termómetro por fuente (CRM Leads, Potenciales de Instagram, Prospección) que muestra DÓNDE está cada persona según
// cuánto hace que no hay contacto: caliente (rojo) → tibio (amarillo) → frío (azul). Lo frío es lo que hay que retomar. Solo muestra: no manda nada ni cambia fichas.
import { getCrmTemperatura } from './data.js?v=64';

const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const $ = id => document.getElementById(id);
export const ESCALA = 60;   // la barra llega hasta 60 días; más allá, todo se apila al final (el más frío)
const NOMBRES = { rojo: ['Calientes', 'hasta 7 días', '#ef4444'], amarillo: ['Tibios', '8 a 21 días', '#f59e0b'], azul: ['Fríos', 'más de 21 días', '#3b82f6'] };
const FUENTES = [['leads', 'CRM Leads', 'principal', 'personas que dejaron sus datos o consultaron'], ['potenciales', 'Potenciales de Instagram', 'redes', 'quienes comentaron o te escribieron por Instagram'], ['prospeccion', 'Prospección', 'prospeccion', 'negocios a los que ya les propusiste algo']];
let datos = null, filtro = { leads: 'azul', potenciales: 'azul', prospeccion: 'azul' }, limite = { leads: 15, potenciales: 15, prospeccion: 15 };

const pos = d => Math.min(100, Math.max(0, (d / ESCALA) * 100));
const hace = d => d === 0 ? 'hoy' : d === 1 ? 'hace 1 día' : d < 100 ? `hace ${d} días` : `hace ${Math.round(d / 30)} meses`;
const semanaTxt = s => { const [y, m, d] = String(s).split('-'); return d && m ? `${d}/${m}/${y}` : esc(s); };

// Barra degradé (rojo → naranja → amarillo → celeste → azul) con una marca por persona. Las marcas se reparten en 3 filas para que no se tapen.
function termometro(f) {
  const todos = ['rojo', 'amarillo', 'azul'].flatMap(c => f[c].map(x => ({ ...x, c })));
  const puntos = todos.slice(0, 300).map((x, i) => `<i class="tmp-pt" style="left:${pos(x.dias).toFixed(1)}%;top:${6 + (i % 3) * 8}px;--c:${NOMBRES[x.c][2]}" title="${esc(x.nombre)} · ${hace(x.dias)}"></i>`).join('');
  return `<div class="tmp-term"><div class="tmp-barra"></div><div class="tmp-puntos">${puntos}</div>
    <div class="tmp-zonas"><span style="left:0;width:11.7%">Caliente</span><span style="left:11.7%;width:23.3%">Tibio</span><span style="left:35%;right:0">Frío: hay que retomar</span></div>
    <div class="tmp-escala"><span style="left:0">hoy</span><span style="left:11.7%">7 d</span><span style="left:35%">21 d</span><span style="right:0">60+ d</span></div></div>`;
}
function filaPersona(x) {
  return `<div class="tmp-fila"><div class="tmp-txt"><b>${x.numero ? '#' + esc(x.numero) + ' ' : ''}${esc(x.nombre)}</b>${x.detalle ? `<span class="tmp-det">${esc(x.detalle)}</span>` : ''}</div>
    <div class="tmp-mini"><div class="tmp-barra tmp-barra-s"></div><i class="tmp-marca" style="left:${pos(x.dias).toFixed(1)}%"></i></div><span class="tmp-dias">${hace(x.dias)}</span></div>`;
}
function bloque([k, titulo, tab, desc]) {
  const f = datos.fuentes[k], sel = filtro[k], lista = f[sel] || [], total = f.rojo.length + f.amarillo.length + f.azul.length;
  const extra = [f.sinFecha ? `${f.sinFecha} sin fecha` : '', f.excluidos ? `${f.excluidos} ya son clientes, descartados o cerrados (no cuentan)` : '', f.sinContactar ? `${f.sinContactar} todavía sin contactar` : ''].filter(Boolean).join(' · ');
  const tabs = ['azul', 'amarillo', 'rojo'].map(c => `<button type="button" class="tmp-tab${sel === c ? ' on' : ''}" style="--c:${NOMBRES[c][2]}" onclick="tmpFiltro('${k}','${c}')"><b>${f[c].length}</b> ${NOMBRES[c][0]}${c === 'azul' ? ' · para retomar' : ''}</button>`).join('');
  const vacio = total ? (sel === 'azul' ? 'Nadie se está enfriando: todos tienen contacto reciente.' : 'No hay nadie en este tramo.') : 'Todavía no hay personas para mostrar acá.';
  return `<section class="card tmp-card">
    <div class="tmp-head"><div><h3>${esc(titulo)}</h3><p class="text-muted text-sm" style="margin:2px 0 0;">${esc(desc)}</p></div><a href="#" class="text-sm" onclick="crmVista('${tab}');return false;">Abrir ${esc(titulo)} →</a></div>
    ${total ? termometro(f) : ''}
    <div class="tmp-tabs">${tabs}</div>
    <div class="tmp-lista">${lista.slice(0, limite[k]).map(filaPersona).join('') || `<p class="text-muted text-sm" style="padding:10px 0;">${vacio}</p>`}</div>
    ${lista.length > limite[k] ? `<button class="btn btn-secondary btn-sm" onclick="tmpMas('${k}')">Ver más (${lista.length - limite[k]} restantes)</button>` : ''}
    ${extra ? `<p class="text-muted text-sm" style="margin:8px 0 0;">${esc(extra)}</p>` : ''}
  </section>`;
}
function resumenArriba() {
  const fr = FUENTES.map(([k, t]) => [t, datos.fuentes[k].azul.length]), total = fr.reduce((a, [, n]) => a + n, 0);
  const todos = FUENTES.flatMap(([k, t]) => datos.fuentes[k].azul.map(x => ({ ...x, fuente: t }))).sort((a, b) => b.dias - a.dias).slice(0, 5);
  return `<div class="tmp-hero card">
    <div class="tmp-hero-n"><span class="tmp-gran">${total}</span><span>${total === 1 ? 'persona se está enfriando' : 'personas se están enfriando'}</span></div>
    <div class="tmp-hero-d"><p style="margin:0 0 6px;"><b>Esta semana, escribile a los más fríos.</b></p>
    ${todos.length ? `<ol class="tmp-top">${todos.map(x => `<li><b>${esc(x.nombre)}</b> <span class="text-muted">· ${esc(x.fuente)} · ${hace(x.dias)}</span></li>`).join('')}</ol>` : '<p class="text-muted" style="margin:0;">No hay nadie frío: estás al día con todos.</p>'}
    <p class="text-muted text-sm" style="margin:6px 0 0;">${fr.map(([t, n]) => `${esc(t)}: ${n}`).join(' · ')}</p></div></div>`;
}
function comoSeLee() {
  return `<div class="tmp-guia card"><b>Cómo se lee</b>
    <div class="tmp-pasos"><div><span>1</span><p>Cada barra es el tiempo desde el último contacto: <b>rojo</b> = hace poco, <b>azul</b> = hace mucho. Cada punto es una persona.</p></div><div><span>2</span><p>Tocá <b>«para retomar»</b> para ver quiénes están en azul, del más frío al menos frío.</p></div><div><span>3</span><p>Escribiles (desde el CRM, Instagram o WhatsApp) y vuelven al rojo. El Hub no manda nada solo.</p></div></div>
    <p class="text-muted text-sm" style="margin:6px 0 0;">Cada lunes se guarda una foto de la semana abajo, en «Semana a semana».</p></div>`;
}
function historial() {
  const s = datos.semanas || [];
  if (!s.length) return `<section class="card tmp-card"><h3>Semana a semana</h3><p class="text-muted text-sm">Todavía no hay semanas guardadas. Cada lunes el Hub anota cuántos contactos hay en cada tramo y quiénes estaban para retomar, así ves si te estás poniendo al día.</p></section>`;
  const barra = c => { const t = (c.rojo + c.amarillo + c.azul) || 1; return `<div class="tmp-apilada" title="${c.rojo} calientes · ${c.amarillo} tibios · ${c.azul} fríos"><i style="width:${c.rojo / t * 100}%;background:${NOMBRES.rojo[2]}"></i><i style="width:${c.amarillo / t * 100}%;background:${NOMBRES.amarillo[2]}"></i><i style="width:${c.azul / t * 100}%;background:${NOMBRES.azul[2]}"></i></div>`; };
  return `<section class="card tmp-card"><h3>Semana a semana</h3><p class="text-muted text-sm" style="margin:0 0 8px;">Cuántos estaban calientes, tibios y fríos cada lunes. Si la parte azul baja, te estás poniendo al día. Tocá una semana para ver a quién había que retomar.</p>
    ${s.slice(0, 12).map(w => { const c = w.conteos || {}; const sum = ['leads', 'potenciales', 'prospeccion'].reduce((a, k) => { const x = c[k] || {}; return { rojo: a.rojo + (x.rojo || 0), amarillo: a.amarillo + (x.amarillo || 0), azul: a.azul + (x.azul || 0) }; }, { rojo: 0, amarillo: 0, azul: 0 });
      const retomar = FUENTES.map(([k, t]) => { const l = (w.retomar || {})[k] || []; return l.length ? `<div style="margin-top:8px;"><b>${esc(t)}</b> (${l.length}${l.length >= 100 ? '+' : ''})<div class="text-sm text-muted" style="line-height:1.6;">${l.map(x => `${esc(x.nombre)} <i>(${x.dias} d)</i>`).join(' · ')}</div></div>` : ''; }).join('');
      return `<details class="tmp-sem"><summary><span class="tmp-sem-t">Semana del ${semanaTxt(w.semana)}</span>${barra(sum)}<span class="text-sm text-muted">${sum.azul} fríos</span></summary>${retomar || '<p class="text-muted text-sm">Esa semana no había nadie para retomar.</p>'}</details>`; }).join('')}</section>`;
}
function pintar() {
  const gen = datos.generadoEn ? new Date(datos.generadoEn).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  $('tmpRoot').innerHTML = `${resumenArriba()}${comoSeLee()}<div class="tmp-grid">${FUENTES.map(bloque).join('')}</div>${historial()}<p class="text-muted text-sm" style="margin:8px 0 0;">Actualizado ${esc(gen)}.</p>`;
}
window.tmpFiltro = (k, c) => { filtro[k] = c; limite[k] = 15; pintar(); };
window.tmpMas = k => { limite[k] += 20; pintar(); };
window.cargarTemperatura = async function () {
  const raiz = $('tmpRoot'); if (!raiz) return;
  if (!datos) raiz.innerHTML = '<p class="text-muted text-sm">Calculando…</p>';
  try { datos = await getCrmTemperatura(); pintar(); }
  catch (e) { raiz.innerHTML = `<p style="color:#ef4444;">No se pudo cargar el resumen: ${esc(e.message || 'probá de nuevo')}. <button class="btn btn-secondary btn-sm" onclick="cargarTemperatura()">Reintentar</button></p>`; }
};
