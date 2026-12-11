// Sección "Estadísticas" del Hub (Vaneh, 29/11/2026): Orgánico (Instagram) | Pauta (Meta Ads y, desde el 11/12, Google Ads; solo admin).
// Réplica de "Tu panel" y "Estadísticas del reel" de Instagram con los colores del Hub. Se usa en el admin (con selector de
// cliente) y en el panel del cliente (con el botón "Conectar mi Instagram"). Backend: marketing-hub (instagram-estadisticas.js,
// instagram-clientes.js). Solo lectura. Aviso: Instagram no entrega la curva de retención, orígenes de visualizaciones ni vistas
// de Facebook, por eso no están. Porcentaje de omisiones: menos de 50 % verde, 50 % o más rojo (pedido de Vaneh).
import { getIgEstadisticas, getIgPublicaciones, getIgClientes, getIgClienteEstado, conectarIgCliente, desconectarIgCliente, getIgAppClientes, setIgAppClientes, getAdsConexiones, getAdsInsights, getAdsConfig, getGoogleAdsCuentas, getGoogleAdsInsights } from './data.js?v=51';

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = n => (n == null || isNaN(n) ? '-' : Math.round(n).toLocaleString('es-AR'));
const abre = v => (v >= 1e6 ? (v / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' M' : v >= 1000 ? (v / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' K' : fmt(v));
const pc = (n, d = 1) => (n == null || isNaN(n) ? '-' : Number(n).toFixed(d).replace('.', ',') + ' %');
const difPc = (v, prev) => (prev ? (v - prev) / prev * 100 : null);
const urlImg = u => (/^https:\/\//.test(u || '') ? u : '');
const omClase = v => (v < 50 ? 'est-ok' : 'est-mal');
const hoyAR = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);

const CSS = `
.est{color:#fff;font-family:inherit}
.est *{box-sizing:border-box}
.est .est-stack{display:flex;flex-direction:column;gap:14px}
.est .est-top{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}
.est .est-seg{display:flex;flex-wrap:wrap;gap:8px}
.est .est-pill{background:#091C47;color:#fff;border:1px solid #1A4DAA;border-radius:999px;padding:8px 16px;cursor:pointer;font-weight:700;font-size:14px;white-space:nowrap;font-family:inherit}
.est .est-pill[aria-pressed="true"]{background:#E02020;border-color:#E02020}
.est .est-sel{background:#091C47;color:#fff;border:1px solid #1A4DAA;border-radius:10px;padding:9px 12px;max-width:100%;font-family:inherit}
.est .est-card{background:#091C47;border:1px solid #1A4DAA;border-radius:14px;padding:16px;color:#fff;min-width:0}
.est .est-sub{display:flex;border-bottom:1px solid #1A4DAA;overflow-x:auto;margin-bottom:14px}
.est .est-sub button{flex:1 1 0;background:none;border:0;border-bottom:3px solid transparent;padding:12px 6px;font-weight:700;color:#b9c6e4;cursor:pointer;white-space:nowrap;font-family:inherit;font-size:14px}
.est .est-sub button[aria-selected="true"]{color:#fff;border-bottom-color:#E02020}
.est .est-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.est .est-kpi{background:#0D2B6B;border:2px solid transparent;border-radius:12px;padding:12px 14px;min-width:0;text-align:left;color:#fff;font-family:inherit}
.est button.est-kpi{cursor:pointer}
.est .est-kpi[aria-pressed="true"]{border-color:#fff}
.est .est-l{font-size:13px;color:#b9c6e4}
.est .est-n{font-size:26px;font-weight:800;line-height:1.15;font-variant-numeric:tabular-nums}
.est .est-d{font-size:12px;font-weight:700}
.est .est-up,.est .est-ok{color:#4ade80}
.est .est-down,.est .est-mal{color:#ff7a7a}
.est .est-mut{color:#b9c6e4}
.est .est-nota{font-size:13px;color:#b9c6e4}
.est h2{font-size:18px;margin:0;color:#fff}
.est h3{font-size:15px;margin:0;color:#fff}
.est svg.est-ch{width:100%;height:auto;display:block}
.est svg.est-ch text{fill:#b9c6e4;font-size:11px}
.est .est-leg{display:flex;gap:16px;flex-wrap:wrap;font-size:13px;color:#b9c6e4}
.est .est-leg i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px}
.est .est-bar{display:grid;grid-template-columns:1fr auto;gap:2px 12px;align-items:center;margin-bottom:12px}
.est .est-bar .t{height:10px;background:#0D2B6B;border-radius:6px;overflow:hidden;display:flex}
.est .est-bar .t b{display:block;height:100%}
.est .est-bar .v{font-weight:700;font-variant-numeric:tabular-nums;grid-row:1/3;grid-column:2}
.est .est-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
.est .est-post{background:#0D2B6B;border-radius:10px;border:0;padding:0;text-align:left;cursor:pointer;color:#fff;overflow:hidden;min-width:0;font-family:inherit}
.est .est-post .th{aspect-ratio:9/12;display:flex;align-items:flex-start;justify-content:space-between;padding:8px;font-size:11px;font-weight:700;background-size:cover;background-position:center;background-color:#1A4DAA}
.est .est-post .th span{background:#000a;border-radius:6px;padding:2px 6px}
.est .est-post .in{padding:8px 10px;font-size:12px}
.est .est-post .in b{font-size:15px;display:block}
.est .est-back{background:#0D2B6B;border:1px solid #1A4DAA;width:40px;height:40px;border-radius:50%;cursor:pointer;color:#fff;font-size:18px;font-family:inherit}
.est .est-strip{display:flex;gap:8px;overflow-x:auto;padding:4px;align-items:flex-end}
.est .est-strip button{flex:0 0 84px;aspect-ratio:9/12;border-radius:10px;border:2px solid transparent;opacity:.6;color:#fff;font:700 10px inherit;padding:6px;text-align:left;cursor:pointer;overflow:hidden;background:#1A4DAA center/cover}
.est .est-strip button.on{flex-basis:112px;opacity:1;border-color:#fff}
.est .est-counts{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;text-align:center}
.est .est-counts div{display:flex;flex-direction:column;align-items:center;gap:2px;font-weight:700;font-size:14px}
.est .est-counts small{font-weight:500;font-size:11px;color:#b9c6e4}
.est .est-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.est .est-item{display:flex;align-items:center;gap:14px;padding:8px 0}
.est .est-item .tx{flex:1;min-width:0}
.est .est-item .vv{text-align:right;font-weight:800}
.est .est-item .vv small{display:block;font-weight:600;font-size:12px}
.est .est-tw{overflow-x:auto}
.est table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
.est th,.est td{text-align:left;padding:8px 6px;border-bottom:1px solid #1A4DAA;font-size:13px}
.est td.r,.est th.r{white-space:nowrap}
.est th{color:#b9c6e4;font-size:12px;text-transform:uppercase;letter-spacing:.04em}
.est td.r,.est th.r{text-align:right}
.est .est-btn{background:#E02020;color:#fff;border:0;border-radius:10px;padding:10px 16px;font-weight:700;cursor:pointer;font-family:inherit}
.est .est-btn.sec{background:#0D2B6B;border:1px solid #1A4DAA}
.est .est-btn:disabled{opacity:.6;cursor:default}
.est .est-chip{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:4px 10px;font-size:13px;font-weight:700;background:#0D2B6B}
.est .est-chip i{width:8px;height:8px;border-radius:50%;background:#4ade80;display:inline-block}
.est .est-vacio{text-align:center;padding:30px 12px;display:flex;flex-direction:column;gap:12px;align-items:center}
.est .est-aviso{border-radius:10px;padding:10px 12px;font-size:13px;background:#0D2B6B;border:1px solid #1A4DAA}
.est .est-aviso.err{border-color:#E02020}
.est input.est-in{width:100%;background:#060F22;color:#fff;border:1px solid #1A4DAA;border-radius:8px;padding:9px 10px;font-family:inherit}
.est label.est-lb{display:block;font-size:12px;font-weight:700;margin:10px 0 4px;color:#e2e8f0}
.est details summary{cursor:pointer;font-weight:700}
@media(max-width:520px){.est .est-n{font-size:22px}}
`;
function asegurarCss() { if (document.getElementById('estCss')) return; const s = document.createElement('style'); s.id = 'estCss'; s.textContent = CSS; document.head.appendChild(s); }

// ── Gráficos ───────────────────────────────────────────────────────────────
function nice(r) { const e = Math.pow(10, Math.floor(Math.log10(r || 1))); const f = r / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; }
function linea(filas, color, etiq, cero = true) {
  if (!filas || filas.length < 2) return '';
  const W = 600, H = 220, pl = 48, pr = 10, pt = 10, pb = 26; const vals = filas.map(f => f.v);
  const mx = Math.max(...vals), mn = cero ? 0 : Math.min(...vals), step = nice((mx - mn) / 4) || 1, lo = Math.floor(mn / step) * step, hi = Math.ceil(mx / step) * step;
  const x = i => pl + (W - pl - pr) * i / (filas.length - 1), y = v => pt + (H - pt - pb) * (1 - (v - lo) / ((hi - lo) || 1));
  let g = ''; for (let v = lo; v <= hi + 1e-9; v += step) g += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#1d3a7a"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end">${abre(v)}</text>`;
  g += `<polyline points="${filas.map((f, i) => `${x(i).toFixed(1)},${y(f.v).toFixed(1)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;
  const fd = d => new Date(d + 'T12:00:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
  g += `<text x="${pl}" y="${H - 6}">${fd(filas[0].fecha)}</text><text x="${W - pr}" y="${H - 6}" text-anchor="end">${fd(filas[filas.length - 1].fecha)}</text>`;
  return `<svg class="est-ch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de ${esc(etiq)} por día">${g}</svg>`;
}
function spark(filas) {
  if (!filas || filas.length < 2) return '';
  const W = 200, H = 70, v = filas.map(f => f.v), mx = Math.max(...v), mn = Math.min(...v);
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block" aria-hidden="true"><polyline points="${v.map((x, i) => `${(i / (v.length - 1) * W).toFixed(1)},${(H - 4 - (x - mn) / ((mx - mn) || 1) * (H - 8)).toFixed(1)}`).join(' ')}" fill="none" stroke="#E02020" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
}
const barra = (k, v, c = '#4d86ea') => `<div class="est-bar"><span>${esc(k)}</span><div class="t"><b style="width:${Math.min(100, v || 0)}%;background:${c}"></b></div><span class="v">${pc(v)}</span></div>`;
const barraN = (k, tot, seg, max) => `<div class="est-bar"><span>${esc(k)}</span><div class="t">${seg != null ? `<b style="width:${max ? tot * seg / max * 100 : 0}%;background:#9bbcf5"></b><b style="width:${max ? tot * (1 - seg) / max * 100 : 0}%;background:#4d86ea"></b>` : `<b style="width:${max ? tot / max * 100 : 0}%;background:#4d86ea"></b>`}</div><span class="v">${abre(tot)}</span></div>`;
const varCls = n => (n == null ? 'est-mut' : n >= 0 ? 'est-up' : 'est-down');
const signo = n => (n == null ? '-' : (n >= 0 ? '+' : '') + fmt(n));
const signoPc = n => (n == null ? '' : (n >= 0 ? '+' : '') + n.toFixed(1).replace('.', ',') + ' %');
const TIPO_TXT = { reel: 'Reel', historia: 'Historia', carrusel: 'Carrusel', publicacion: 'Publicación' };
const TIPO_COL = { reel: '#E02020', historia: '#7a3df0', carrusel: '#1A4DAA', publicacion: '#0D2B6B' };

// ── Montaje ────────────────────────────────────────────────────────────────
export function montarEstadisticas(el, { modo = 'cliente', clientId = null } = {}) {
  if (!el) return;
  asegurarCss();
  const admin = modo === 'admin';
  const S = { tab: 'org', sub: 'inicio', dias: 30, objetivo: admin ? '' : clientId, clientes: [], estadoCli: null, datos: {}, pubs: {}, error: '', cargando: false, msg: '', metrica: 'views', imet: 'interacciones', tipo: 'todo', orden: 'views', post: null, dtab: 'res', pauta: null, plat: 'meta', gads: null, app: null };
  const clave = () => `${S.objetivo || 'agencia'}|${S.dias}`;
  const idObj = () => (S.objetivo ? S.objetivo : null);          // null = cuenta de la agencia
  el.innerHTML = '<div class="est" id="estBox"></div>';
  const box = el.querySelector('#estBox');

  // Vuelta del login de Instagram (?ig=ok|error&m=...)
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('ig')) { S.msg = q.get('ig') === 'ok' ? '¡Listo! Tu Instagram quedó conectado.' : `No se pudo conectar: ${q.get('m') || 'probá de nuevo.'}`; S.msgErr = q.get('ig') !== 'ok'; q.delete('ig'); q.delete('m'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); }
  } catch {}

  async function cargarEstadoCliente() { if (!S.objetivo) { S.estadoCli = null; return; } try { S.estadoCli = await getIgClienteEstado(S.objetivo); } catch (e) { S.estadoCli = null; S.error = e.message; } }
  async function cargarPanel(fresco = false) {
    const k = clave(); S.error = '';
    if (!fresco && S.datos[k]) return;
    S.cargando = true; pintar();
    try {
      if (S.objetivo && !(S.estadoCli && S.estadoCli.conectada)) { S.cargando = false; return; }
      S.datos[k] = await getIgEstadisticas(idObj(), S.dias, fresco);
    } catch (e) { S.error = e.message || 'No se pudieron cargar las estadísticas.'; }
    S.cargando = false;
  }
  async function cargarPubs(fresco = false) {
    const k = S.objetivo || 'agencia'; if (!fresco && S.pubs[k]) return;
    try { S.pubs[k] = await getIgPublicaciones(idObj(), fresco); } catch (e) { S.error = e.message || 'No se pudieron cargar las publicaciones.'; }
  }
  async function iniciar() {
    pintar();
    if (admin) { try { S.clientes = (await getIgClientes()).clientes || []; } catch {} }
    await cargarEstadoCliente(); await cargarPanel(); pintar();
  }

  // ── Pantallas ──
  function barraSuperior() {
    const tabs = admin ? `<div class="est-seg" role="tablist"><button class="est-pill" role="tab" data-a="tab" data-v="org" aria-pressed="${S.tab === 'org'}">Orgánico</button><button class="est-pill" role="tab" data-a="tab" data-v="pau" aria-pressed="${S.tab === 'pau'}">Pauta</button></div>` : '<h2>Estadísticas de Instagram</h2>';
    const selCli = admin && S.tab === 'org' ? `<select class="est-sel" data-a="objetivo" aria-label="Cuenta"><option value="">Mi cuenta (agencia)</option>${S.clientes.map(c => `<option value="${esc(c.id)}" ${S.objetivo === c.id ? 'selected' : ''}>${esc(c.nombre)}${c.conectada ? '' : ' (sin conectar)'}</option>`).join('')}</select>` : '';
    const per = S.tab === 'org' ? `<select class="est-sel" data-a="dias" aria-label="Período">${[7, 30, 90].map(d => `<option value="${d}" ${S.dias === d ? 'selected' : ''}>${d} días</option>`).join('')}</select><button class="est-btn sec" data-a="refrescar" ${S.cargando ? 'disabled' : ''}>Actualizar</button>` : '';
    return `<div class="est-top">${tabs}<div class="est-seg" style="align-items:center">${selCli}${per}</div></div>`;
  }
  const aviso = () => (S.msg ? `<div class="est-aviso ${S.msgErr ? 'err' : ''}">${esc(S.msg)}</div>` : '') + (S.error && !S.cargando ? `<div class="est-aviso err">${esc(S.error)}</div>` : '');

  function tarjetaConexion(c) {
    const conectada = c && c.conectada && !c.vencida;
    if (!S.objetivo) return '';
    if (conectada) return `<div class="est-card" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between"><div><span class="est-chip"><i></i>@${esc(c.username)} conectada</span> <span class="est-mut" style="font-size:13px">El acceso se renueva solo · vence en ${fmt(c.venceEnDias)} días</span></div>${admin ? '' : '<button class="est-btn sec" data-a="desconectar">Desconectar</button>'}</div>`;
    const quien = admin ? 'Este cliente todavía no conectó su Instagram.' : (c && c.vencida ? 'La conexión de tu Instagram venció.' : 'Todavía no conectaste tu Instagram.');
    return `<div class="est-card est-vacio"><h2>${quien}</h2><p class="est-mut" style="max-width:52ch;margin:0">${admin ? 'Cuando conecte su cuenta desde su panel, vas a ver sus estadísticas acá sin pedírselas.' : 'Conectá tu cuenta con tu usuario de Instagram para ver tus estadísticas acá. Solo se leen datos y estadísticas: no se publica ni se responde nada. Podés desconectarla cuando quieras.'}</p>${!admin ? (c && c.appLista === false ? '<p class="est-nota" style="margin:0">Tu agencia todavía no activó esta conexión.</p>' : '<button class="est-btn" data-a="conectar">Conectar mi Instagram</button>') : ''}</div>`;
  }

  function inicio(d) {
    const r = d.resumen || {}, v = r.views, cmp = d.seguidoresComparativa;
    return `<div class="est-top"><h2>Resumen</h2><span class="est-mut">últimos ${S.dias} días</span></div>
    <div class="est-kpis">
      <div class="est-kpi"><div class="est-l">Visualizaciones</div><div class="est-n">${v ? fmt(v.v) : '-'}</div>${v && v.previo ? `<div class="est-d ${varCls(difPc(v.v, v.previo))}">${signoPc(difPc(v.v, v.previo))} vs. período anterior</div>` : ''}${spark(d.serie && d.serie.views)}</div>
      <div class="est-kpi"><div class="est-l">Seguidores</div><div class="est-n">${fmt(d.cuenta && d.cuenta.seguidores)}</div>${cmp && cmp[2] && cmp[2].pct != null ? `<div class="est-d ${varCls(cmp[2].pct)}">${signoPc(cmp[2].pct)} vs. hace 30 días</div>` : ''}</div>
      <div class="est-kpi"><div class="est-l">Seguidores netos</div><div class="est-n">${d.seguidores && d.seguidores.netos != null ? signo(d.seguidores.netos) : '-'}</div><div class="est-d est-mut">en ${S.dias} días</div></div>
    </div>${comparativa(d)}
    <div><button class="est-btn" data-a="copiar">Copiar resumen para analizar</button><p class="est-nota" style="margin:8px 0 0">Un texto con estos números listo para pegar en ChatGPT o Claude.</p></div>`;
  }
  function comparativa(d) {
    const c = d.seguidoresComparativa; if (!c) return '';
    const act = d.cuenta && d.cuenta.seguidores;
    return `<div class="est-card"><h3>Seguidores: hoy y hace 7, 14, 30, 60 y 90 días</h3><p class="est-nota" style="margin:4px 0 8px">Hoy: <b>${fmt(act)}</b> seguidores.</p><div class="est-tw"><table><thead><tr><th>Hace</th><th class="r">Tenías</th><th class="r">Diferencia</th><th class="r">%</th></tr></thead><tbody>${c.map(x => `<tr><td>${x.dias} días</td><td class="r">${fmt(x.hace)}</td><td class="r ${varCls(x.neto)}">${signo(x.neto)}</td><td class="r ${varCls(x.pct)}">${x.pct == null ? '-' : signoPc(x.pct)}</td></tr>`).join('')}</tbody></table></div><p class="est-nota" style="margin:8px 0 0">Instagram no guarda el historial: se calcula con los seguidores que ganaste y perdiste en cada período. Con los días, el Hub guarda una foto diaria y usa esa.</p></div>`;
  }
  function rendimiento(d) {
    const r = d.resumen || {}; const M = { views: ['Visualizaciones', r.views], alcance: ['Espectadores', r.alcance], interacciones: ['Interacciones', r.interacciones] };
    const serie = S.metrica === 'views' ? d.serie && d.serie.views : S.metrica === 'alcance' ? d.serie && d.serie.alcance : null;
    const ts = d.viewsPorTipoYSeguidor, tp = d.viewsPorTipo; const ordenTipos = [['reels', 'Reels'], ['historias', 'Historias'], ['publicaciones', 'Publicaciones'], ['enVivo', 'Videos en vivo']];
    const filasV = ordenTipos.map(([k, l]) => { const t = ts && ts[k] ? ts[k].seguidores + ts[k].noSeguidores : (tp ? tp[k] : 0); const sg = ts && ts[k] && t ? ts[k].seguidores / t : null; return [l, t || 0, sg]; });
    const maxV = Math.max(1, ...filasV.map(f => f[1]));
    const inter = d.interaccionesPorTipo || {}; const IM = [['interacciones', 'Todas'], ['likes', 'Me gusta'], ['comentarios', 'Comentarios'], ['compartidos', 'Compartidos'], ['guardados', 'Guardados']];
    const it = inter[S.imet] || {}; const filasI = ordenTipos.map(([k, l]) => [l, it[k] || 0]); const maxI = Math.max(1, ...filasI.map(f => f[1]));
    const bot = d.toquesPorBoton || {}; const BT = { CALL: 'Llamar', DIRECTION: 'Cómo llegar (dirección)', EMAIL: 'Email', TEXT: 'Mensaje de texto', BOOK_NOW: 'Reservar', INSTANT_EXPERIENCE: 'Experiencia instantánea' };
    return `<h2>Todo el contenido</h2>
    <div class="est-kpis">${Object.keys(M).map(k => { const m = M[k][1]; return `<button class="est-kpi" data-a="met" data-v="${k}" aria-pressed="${S.metrica === k}"><div class="est-l">${M[k][0]}</div><div class="est-n">${m ? fmt(m.v) : '-'}</div>${m && m.previo ? `<div class="est-d ${varCls(difPc(m.v, m.previo))}">${signoPc(difPc(m.v, m.previo))} vs. anterior</div>` : ''}</button>`; }).join('')}</div>
    ${serie ? linea(serie, '#E02020', M[S.metrica][0]) : `<p class="est-nota">${S.metrica === 'interacciones' ? 'Instagram no entrega la curva diaria de interacciones.' : 'Instagram no entregó la curva diaria para este período.'}</p>`}
    <p class="est-nota" style="margin:0">El gráfico solo muestra datos de Instagram.</p>
    <h2>Visualizaciones por tipo de contenido</h2>
    ${ts ? '<div class="est-leg"><span><i style="background:#9bbcf5"></i>Seguidores</span><span><i style="background:#4d86ea"></i>No seguidores</span></div>' : ''}
    ${filasV.map(f => barraN(f[0], f[1], f[2], maxV)).join('')}
    <h2>Interacciones por tipo de contenido</h2>
    <div class="est-seg" style="flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px">${IM.map(([k, l]) => `<button class="est-pill" data-a="imet" data-v="${k}" aria-pressed="${S.imet === k}">${l}</button>`).join('')}</div>
    ${filasI.map(f => barraN(f[0], f[1], null, maxI)).join('')}
    <h2>Actividad del perfil</h2>
    <div class="est-item"><div class="tx">Visitas al perfil</div><div class="vv">${r.visitasPerfil ? fmt(r.visitasPerfil.v) : '-'}</div></div>
    <div class="est-item"><div class="tx">Toques en enlaces y botones del perfil</div><div class="vv">${r.clicsEnlace ? fmt(r.clicsEnlace.v) : '-'}${r.clicsEnlace && r.clicsEnlace.previo ? `<small class="${varCls(difPc(r.clicsEnlace.v, r.clicsEnlace.previo))}">${signoPc(difPc(r.clicsEnlace.v, r.clicsEnlace.previo))}</small>` : ''}</div></div>
    ${Object.keys(bot).filter(k => bot[k] && BT[k]).map(k => `<div class="est-item"><div class="tx est-mut">· ${BT[k]}</div><div class="vv">${fmt(bot[k])}</div></div>`).join('')}`;
  }
  function filtrarPubs(L) { return L.filter(p => S.tipo === 'todo' || p.tipo === S.tipo).sort((a, b) => (b[S.orden] ?? -1) - (a[S.orden] ?? -1)); }
  function contenido() {
    const P = S.pubs[S.objetivo || 'agencia']; if (!P) return '<p class="est-mut">Cargando publicaciones…</p>';
    const L = filtrarPubs(P.publicaciones || []); const ET = { views: 'visualizaciones', alcance: 'espectadores', likes: 'me gusta', guardados: 'guardados', compartidos: 'compartidos', omisiones: 'de omisiones' };
    return `<div class="est-top"><div class="est-seg" role="group">${[['todo', 'Todo'], ['reel', 'Reels'], ['publicacion', 'Publicaciones'], ['carrusel', 'Carruseles'], ['historia', 'Historias']].map(([k, l]) => `<button class="est-pill" data-a="tipo" data-v="${k}" aria-pressed="${S.tipo === k}">${l}</button>`).join('')}</div>
      <select class="est-sel" data-a="orden" aria-label="Ordenar por">${Object.keys(ET).map(k => `<option value="${k}" ${S.orden === k ? 'selected' : ''}>${k === 'views' ? 'Visualizaciones' : k === 'alcance' ? 'Espectadores' : k === 'likes' ? 'Me gusta' : k === 'guardados' ? 'Guardados' : k === 'compartidos' ? 'Compartidos' : 'Omisiones (reels)'}</option>`).join('')}</select></div>
    <div class="est-grid">${L.map(p => `<button class="est-post" data-a="post" data-v="${esc(p.id)}" aria-label="Ver estadísticas: ${esc(p.titulo)}"><div class="th" style="${urlImg(p.miniatura) ? `background-image:url('${esc(urlImg(p.miniatura))}')` : ''}"><span>${TIPO_TXT[p.tipo]}</span></div><div class="in"><b>${S.orden === 'omisiones' ? (p.omisiones == null ? '-' : pc(p.omisiones)) : abre(p[S.orden])}</b>${ET[S.orden]}${p.omisiones != null ? `<span class="${omClase(p.omisiones)}" style="display:block;font-weight:700">omisiones ${Math.round(p.omisiones)} %</span>` : ''}</div></button>`).join('')}</div>
    ${L.length ? '' : '<p class="est-mut">No hay contenido de este tipo.</p>'}`;
  }
  function publico(d) {
    const p = d.publico, ser = d.seguidoresSerie || [];
    return `<div class="est-kpis"><div class="est-kpi"><div class="est-l">Seguidores</div><div class="est-n">${fmt(d.cuenta && d.cuenta.seguidores)}</div></div>
      <div class="est-kpi"><div class="est-l">Seguidores netos</div><div class="est-n">${d.seguidores && d.seguidores.netos != null ? signo(d.seguidores.netos) : '-'}</div></div>
      <div class="est-kpi"><div class="est-l">Empezaron a seguir</div><div class="est-n">${d.seguidores && d.seguidores.empezaron != null ? '+' + fmt(d.seguidores.empezaron) : '-'}</div></div>
      <div class="est-kpi"><div class="est-l">Dejaron de seguir</div><div class="est-n">${d.seguidores && d.seguidores.dejaron != null ? '-' + fmt(d.seguidores.dejaron) : '-'}</div></div></div>
    ${comparativa(d)}
    ${ser.length > 1 ? linea(ser, '#E02020', 'seguidores', false) : '<p class="est-nota">El gráfico de seguidores se arma con una foto por día: empieza hoy y se va completando.</p>'}
    ${p && p.disponible ? `<h2>Género</h2>${barra('Mujeres', p.genero.mujeres)}${barra('Hombres', p.genero.hombres, '#9bbcf5')}
      <h2>Rango de edad</h2><div class="est-leg"><span><i style="background:#4d86ea"></i>Mujeres</span><span><i style="background:#9bbcf5"></i>Hombres</span></div>
      ${(p.edad || []).map(e => `<div class="est-bar"><span>${esc(e.k)}</span><div class="t"><b style="width:${e.mujeres * 2.4}%;background:#4d86ea"></b><b style="width:${e.hombres * 2.4}%;background:#9bbcf5"></b></div><span class="v">${pc(e.pct)}</span></div>`).join('')}
      <h2>Principales ciudades</h2>${(p.ciudades || []).map(c => barra(c.k, c.pct)).join('') || '<p class="est-nota">Sin datos.</p>'}
      <h2>Principales países</h2>${(p.paises || []).map(c => barra(c.k, c.pct)).join('') || '<p class="est-nota">Sin datos.</p>'}`
      : `<p class="est-nota">${esc((p && p.motivo) || 'Instagram entrega el público solo a cuentas con 100 seguidores o más.')}</p>`}`;
  }
  function detalle(d) {
    const P = (S.pubs[S.objetivo || 'agencia'] || {}); const L = P.publicaciones || []; const p = L.find(x => x.id === S.post); if (!p) return '<p class="est-mut">No encontré esa publicación.</p>';
    const tip = (P.tipico || {})[p.tipo]; const reel = p.tipo === 'reel';
    const cab = `<div class="est-top" style="justify-content:flex-start;flex-wrap:nowrap"><button class="est-back" data-a="volver" aria-label="Volver">‹</button><h2 style="flex:1;text-align:center;margin-right:40px">Estadísticas ${reel ? 'del reel' : p.tipo === 'historia' ? 'de la historia' : 'de la publicación'}</h2></div>
      <div class="est-strip">${filtrarPubs(L).map(q => `<button data-a="post" data-v="${esc(q.id)}" class="${q.id === p.id ? 'on' : ''}" style="${urlImg(q.miniatura) ? `background-image:url('${esc(urlImg(q.miniatura))}')` : `background-color:${TIPO_COL[q.tipo]}`}" aria-label="${esc(q.titulo)}"></button>`).join('')}</div>
      <p style="margin:0;text-align:center" class="est-mut">${esc(p.titulo || TIPO_TXT[p.tipo])} · ${esc(p.fecha)}${p.enlace ? '' : ''}</p>
      <div class="est-counts"><div>♥<span>${abre(p.likes)}</span></div><div>💬<span>${fmt(p.comentarios)}</span></div><div>↻<span>${fmt(p.reposts)}</span></div><div>➤<span>${fmt(p.compartidos)}</span></div><div>⚑<span>${fmt(p.guardados)}</span></div></div>
      <div class="est-sub" role="tablist">${[['res', 'Resumen'], ['int', 'Interacción'], ['pub', 'Público']].map(([k, l]) => `<button role="tab" data-a="dtab" data-v="${k}" aria-selected="${S.dtab === k}">${l}</button>`).join('')}</div>`;
    if (!p.insightsDisponibles) return cab + '<p class="est-nota">Instagram no entrega estadísticas de este contenido (por ejemplo, historias vencidas o publicaciones dentro de un carrusel).</p>';
    let b = '';
    if (S.dtab === 'res') {
      const ins = p.omisiones != null ? `<div class="est-kpi" style="cursor:default"><h3>${p.omisiones < 50 ? 'Este reel tiene un inicio muy atractivo' : 'Este reel pierde gente en los primeros segundos'}</h3><p class="est-nota" style="margin:6px 0 0">${p.omisiones < 50 ? 'La mayoría de los espectadores siguió viendo el reel después de los primeros 3 segundos.' : 'Más de la mitad de los espectadores se salió en los primeros 3 segundos. Conviene un gancho más fuerte al inicio.'}</p></div>
        <div class="est-kpi" style="cursor:default"><div class="est-l">Porcentaje de omisiones</div><div class="est-n ${omClase(p.omisiones)}">${pc(p.omisiones)}</div><div class="est-d ${omClase(p.omisiones)}">${p.omisiones < 50 ? 'Menos de 50 %: buen inicio' : '50 % o más: se salen al inicio'}</div><div class="est-nota" style="margin-top:6px">Personas que dejaron de ver el reel en los primeros 3 segundos.${tip && tip.omisiones != null ? ` Tu reel típico: ${pc(tip.omisiones)}.` : ''}</div></div>` : '';
      const fila = (l, v, t) => `<tr><td>${l}</td><td class="r">${fmt(v)}</td><td class="r">${t != null ? fmt(t) : '-'}</td><td class="r ${varCls(difPc(v, t))}">${t ? signoPc(difPc(v, t)) : '-'}</td></tr>`;
      b = `${ins}<div class="est-two"><div class="est-kpi"><div class="est-l">Visualizaciones</div><div class="est-n">${fmt(p.views)}</div></div><div class="est-kpi"><div class="est-l">Espectadores</div><div class="est-n">${fmt(p.alcance)}</div></div>
        ${reel && p.tiempoPromedioS != null ? `<div class="est-kpi"><div class="est-l">Tiempo promedio de reproducción</div><div class="est-n">${p.tiempoPromedioS.toLocaleString('es-AR')} s</div></div>` : ''}
        <div class="est-kpi"><div class="est-l">Nuevos seguidores</div><div class="est-n">${fmt(p.seguidoresNuevos)}</div></div></div>
        ${tip ? `<h2>Este contenido vs. tu contenido típico</h2><div class="est-tw"><table><thead><tr><th></th><th class="r">Este</th><th class="r">Típico</th><th class="r">Dif.</th></tr></thead><tbody>${fila('Visualizaciones', p.views, tip.views)}${fila('Espectadores', p.alcance, tip.alcance)}${fila('Me gusta', p.likes, tip.likes)}${fila('Comentarios', p.comentarios, tip.comentarios)}${fila('Compartidos', p.compartidos, tip.compartidos)}${fila('Guardados', p.guardados, tip.guardados)}</tbody></table></div><p class="est-nota" style="margin:0">El típico es el promedio de tus últimos ${tip.cantidad} contenidos del mismo tipo.</p>` : ''}`;
    } else if (S.dtab === 'int') {
      const al = p.alcance || 1, ta = tip && tip.alcance ? tip.alcance : null;
      const R = [['↻', 'Porcentaje de reposts', p.reposts, tip && tip.reposts], ['💬', 'Porcentaje de comentarios', p.comentarios, tip && tip.comentarios], ['➤', 'Porcentaje de contenido compartido', p.compartidos, tip && tip.compartidos], ['♥', 'Porcentaje de Me gusta', p.likes, tip && tip.likes], ['⚑', 'Porcentaje de contenido guardado', p.guardados, tip && tip.guardados]];
      b = `<h2>Interacción sobre los espectadores</h2><p class="est-nota" style="margin:0">Se compara con tu contenido típico.</p>${R.map(([i, l, v, t]) => { const x = v / al * 100, ref = ta && t != null ? t / ta * 100 : null; return `<div class="est-item"><div style="font-size:20px;width:30px;text-align:center">${i}</div><div class="tx">${l}</div><div class="vv">${pc(x)}<small class="${ref == null ? 'est-mut' : x >= ref ? 'est-up' : 'est-mut'}">${ref == null ? '' : x >= ref ? 'Más alto' : 'Más bajo'}</small></div></div>`; }).join('')}`;
    } else b = '<p class="est-nota">Instagram no entrega género, edad ni ciudad de quienes vieron un contenido puntual. El público de toda la cuenta está en la pestaña Público.</p>';
    return `${cab}<div class="est-stack" style="margin-top:4px">${b}</div>`;
  }

  function panelOrganico() {
    const c = S.objetivo ? S.estadoCli : null;
    if (S.objetivo && !(c && c.conectada && !c.vencida)) return tarjetaConexion(c);
    const d = S.datos[clave()];
    let cuerpo;
    if (S.cargando && !d) cuerpo = '<p class="est-mut">Cargando estadísticas…</p>';
    else if (!d) cuerpo = '';
    else if (S.sub === 'cont' && S.post) cuerpo = detalle(d);
    else {
      const nav = `<div class="est-sub" role="tablist">${[['inicio', 'Inicio'], ['rend', 'Rendimiento'], ['cont', 'Contenido'], ['pub', 'Público']].map(([k, l]) => `<button role="tab" data-a="sub" data-v="${k}" aria-selected="${S.sub === k}">${l}</button>`).join('')}</div>`;
      cuerpo = nav + `<div class="est-stack">${S.sub === 'inicio' ? inicio(d) : S.sub === 'rend' ? rendimiento(d) : S.sub === 'cont' ? contenido() : publico(d)}</div>`;
    }
    const estado = d && d.cuenta ? `<div class="est-card" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between"><div><span class="est-chip"><i></i>@${esc(d.cuenta.username)}</span> <span class="est-mut" style="font-size:13px">Actualizado ${esc(new Date(d.actualizado).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }))}</span></div>${S.objetivo && !admin ? '<button class="est-btn sec" data-a="desconectar">Desconectar</button>' : ''}</div>` : '';
    return (S.objetivo && c ? tarjetaConexion(c) : estado) + `<div class="est-card" style="padding:${S.post ? '16px' : '0 16px 16px'}">${cuerpo}</div>`;
  }

  // ── Pauta (Meta Ads, solo admin) ──
  async function cargarPauta() {
    if (!S.pauta) S.pauta = { cuentas: [], cuenta: '', datos: null, error: '', cargando: true, metricas: [], catalogo: [] };
    const P = S.pauta; P.cargando = true; P.error = ''; pintar();
    try {
      if (!P.cuentas.length) {
        const [con, cfg] = await Promise.all([getAdsConexiones(), getAdsConfig().catch(() => ({}))]);
        P.catalogo = con.catalogo || cfg.catalogo || []; P.metricas = cfg.metricas || [];
        P.cuentas = (con.conexiones || []).flatMap(c => c.cuentas || []); P.cuenta = P.cuenta || (P.cuentas[0] && P.cuentas[0].numero) || '';
      }
      if (P.cuenta) { const hasta = hoyAR(); const d = new Date(Date.now() - 3 * 3600000 - (S.dias - 1) * 864e5).toISOString().slice(0, 10); P.datos = await getAdsInsights(P.cuenta, d, hasta); }
    } catch (e) { P.error = e.message || 'No se pudieron cargar las métricas de pauta.'; }
    P.cargando = false; pintar();
  }
  // ── Google Ads (lo manda el script que corre dentro de Google Ads; ver Configuración → Google Ads) ──
  const rangoFechas = () => ({ hasta: hoyAR(), desde: new Date(Date.now() - 3 * 3600000 - (S.dias - 1) * 864e5).toISOString().slice(0, 10) });
  async function cargarGoogle() {
    if (!S.gads) S.gads = { cuentas: null, cuenta: '', datos: null, error: '', cargando: true };
    const G = S.gads; G.cargando = true; G.error = ''; pintar();
    try {
      if (!G.cuentas) { G.cuentas = (await getGoogleAdsCuentas()).cuentas || []; G.cuenta = G.cuenta || (G.cuentas[0] && G.cuentas[0].numero) || ''; }
      if (G.cuenta) { const { desde, hasta } = rangoFechas(); G.datos = await getGoogleAdsInsights(G.cuenta, desde, hasta); }
    } catch (e) { G.error = e.message || 'No se pudieron cargar las métricas de Google Ads.'; if (!G.cuentas) G.cuentas = []; }
    G.cargando = false; pintar();
  }
  const ESTADO_G = { ENABLED: 'Activa', PAUSED: 'Pausada', REMOVED: 'Eliminada' };
  const plataformas = () => `<div class="est-seg" role="tablist" aria-label="Plataforma"><button class="est-pill" role="tab" data-a="plat" data-v="meta" aria-pressed="${S.plat === 'meta'}">Meta Ads</button><button class="est-pill" role="tab" data-a="plat" data-v="google" aria-pressed="${S.plat === 'google'}">Google Ads</button></div>`;
  function panelGoogle() {
    const G = S.gads; if (!G || (G.cargando && !G.datos && !G.cuentas)) return '<p class="est-mut">Cargando Google Ads…</p>';
    if (!G.cuentas || !G.cuentas.length) return `<div class="est-card est-vacio"><h2>Todavía no llegaron datos de Google Ads</h2><p class="est-mut" style="margin:0">Se conecta desde Configuración → Google Ads: generás el script, lo pegás en tu cuenta de Google Ads y lo programás para que corra una vez por día.</p>${G.error ? `<p class="est-mal">${esc(G.error)}</p>` : ''}</div>`;
    const d = G.datos, t = d && d.totales;
    const din = v => '$ ' + fmt(v), dec = v => Number(v || 0).toFixed(2).replace('.', ',');
    const recibido = d && d.recibido ? new Date(d.recibido).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    const kpis = t ? [['Inversión', din(t.gasto)], ['Impresiones', fmt(t.impresiones)], ['Clics', fmt(t.clics)], ['CTR', pc(t.ctr, 2)], ['CPC', din(t.cpc)], ['Conversiones', fmt(t.conversiones)], ['Costo por conversión', t.conversiones ? din(t.cpa) : '-']]
      .concat(t.ingresos ? [['Valor de conversiones', din(t.ingresos)], ['ROAS', dec(t.roas)]] : []) : [];
    return `<div class="est-top"><select class="est-sel" data-a="gcuenta" aria-label="Cuenta de Google Ads">${G.cuentas.map(c => `<option value="${esc(c.numero)}" ${G.cuenta === c.numero ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select><select class="est-sel" data-a="dias" aria-label="Período">${[7, 30, 90].map(x => `<option value="${x}" ${S.dias === x ? 'selected' : ''}>${x} días</option>`).join('')}</select></div>
      ${G.error ? `<div class="est-aviso err">${esc(G.error)}</div>` : ''}
      ${G.cargando ? '<p class="est-mut">Actualizando…</p>' : ''}
      ${t ? `<p class="est-nota" style="margin:0">Datos enviados por Google Ads el ${esc(recibido)}${d.cuenta && d.cuenta.tipoDeCambio ? ` · cuenta en dólares, pasada a pesos con el dólar oficial ($ ${fmt(d.cuenta.tipoDeCambio)})` : ''}.</p>
      <div class="est-kpis">${kpis.map(([l, v]) => `<div class="est-kpi"><div class="est-l">${l}</div><div class="est-n">${v}</div></div>`).join('')}</div>
      <div class="est-card"><h3>Inversión por día</h3>${linea((d.serie || []).map(s => ({ fecha: s.fecha, v: s.gasto })), '#E02020', 'inversión')}</div>
      <div class="est-card"><h2 style="margin-bottom:10px">Campañas</h2>${(d.campanas || []).length ? `<div class="est-tw"><table><thead><tr><th>Campaña</th><th class="r">Gasto</th><th class="r">Impresiones</th><th class="r">Clics</th><th class="r">CTR</th><th class="r">CPC</th><th class="r">Conversiones</th><th class="r">Costo/conv.</th></tr></thead><tbody>${d.campanas.map(k => `<tr><td>${esc(k.nombre)}<div class="est-nota" style="margin:2px 0 0">${esc(ESTADO_G[k.estado] || k.estado || '')}</div></td><td class="r">${din(k.gasto)}</td><td class="r">${fmt(k.impresiones)}</td><td class="r">${fmt(k.clics)}</td><td class="r">${pc(k.ctr, 2)}</td><td class="r">${din(k.cpc)}</td><td class="r">${fmt(k.conversiones)}</td><td class="r">${k.conversiones ? din(k.cpa) : '-'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="est-mut" style="margin:0">Sin actividad en este período.</p>'}</div>` : ''}`;
  }

  function panelPauta() {
    if (S.plat === 'google') return plataformas() + panelGoogle();
    return plataformas() + panelPautaMeta();
  }
  function panelPautaMeta() {
    const P = S.pauta; if (!P) return '';
    if (P.cargando && !P.datos) return '<p class="est-mut">Cargando pauta…</p>';
    if (!P.cuentas.length) return `<div class="est-card est-vacio"><h2>Todavía no hay una cuenta publicitaria conectada</h2><p class="est-mut" style="margin:0">Conectá tu cuenta de Meta Ads en Configuración → Meta Ads.</p>${P.error ? `<p class="est-mal">${esc(P.error)}</p>` : ''}</div>`;
    const d = P.datos, t = d && d.totales; const fm = (tipo, v) => (tipo === 'dinero' ? '$ ' + fmt(v) : tipo === 'porcentaje' ? pc(v, 2) : tipo === 'decimal' ? Number(v || 0).toFixed(2).replace('.', ',') : fmt(v));
    const cat = P.catalogo.filter(m => !P.metricas.length || P.metricas.includes(m.id));
    return `<div class="est-top"><select class="est-sel" data-a="pcuenta" aria-label="Cuenta publicitaria">${P.cuentas.map(c => `<option value="${esc(c.numero)}" ${P.cuenta === c.numero ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select><select class="est-sel" data-a="dias" aria-label="Período">${[7, 30, 90].map(x => `<option value="${x}" ${S.dias === x ? 'selected' : ''}>${x} días</option>`).join('')}</select></div>
      ${P.error ? `<div class="est-aviso err">${esc(P.error)}</div>` : ''}
      ${t ? `<div class="est-kpis">${cat.map(m => `<div class="est-kpi"><div class="est-l">${esc(m.label)}</div><div class="est-n">${fm(m.tipo, t[m.id])}</div></div>`).join('')}</div>
      <div class="est-card"><h3>Inversión por día (en pesos)</h3>${linea((d.serie || []).map(s => ({ fecha: s.fecha, v: s.gasto })), '#E02020', 'inversión')}</div>
      <div class="est-card"><h2 style="margin-bottom:10px">Campañas</h2><div class="est-tw"><table><thead><tr><th>Campaña</th><th class="r">Gasto</th><th class="r">Impresiones</th><th class="r">Clics</th><th class="r">Conversiones</th><th class="r">ROAS</th></tr></thead><tbody>${(d.campanas || []).map(k => `<tr><td>${esc(k.nombre)}</td><td class="r">$ ${fmt(k.gasto)}</td><td class="r">${fmt(k.impresiones)}</td><td class="r">${fmt(k.clics)}</td><td class="r">${fmt(k.conversiones)}</td><td class="r">${k.roas ? Number(k.roas).toFixed(1).replace('.', ',') : '-'}</td></tr>`).join('')}</tbody></table></div><p class="est-nota" style="margin:8px 0 0">Los clientes todavía no ven la pestaña Pauta en su panel.</p></div>` : ''}`;
  }

  // ── Conexión de clientes (admin): credenciales de la app de Instagram ──
  function ajustesAdmin() {
    if (!admin || S.tab !== 'org') return '';
    const a = S.app;
    return `<details class="est-card" ${a ? 'open' : ''}><summary data-a="abrirApp">Conexión de clientes (se hace una sola vez)</summary>${!a ? '<p class="est-nota">Cargando…</p>' : `
      <p class="est-nota">Para que cada cliente conecte su Instagram desde su panel (solo lectura de estadísticas):</p>
      <ol class="est-nota" style="padding-left:18px;margin:6px 0">
        <li>En developers.facebook.com → tu app → <b>Instagram → Configuración de inicio de sesión empresarial</b>.</li>
        <li>Copiá el <b>ID de la app de Instagram</b> y la <b>clave secreta de la app de Instagram</b> (no son las de la app de Meta) y pegalos abajo.</li>
        <li>En <b>URI de redireccionamiento de OAuth</b> agregá exactamente: <code style="word-break:break-all">${esc(a.redirectUri)}</code> <button class="est-btn sec" style="padding:4px 10px" data-a="copiarUri">Copiar</button></li>
        <li>Mientras la app no tenga acceso avanzado, solo pueden conectar cuentas con rol de probador de Instagram. Para abrirlo a cualquier cliente hay que pasar la revisión de Meta.</li></ol>
      <label class="est-lb">ID de la app de Instagram</label><input class="est-in" id="estAppId" value="${esc(a.appId)}" inputmode="numeric" placeholder="Ej: 1234567890123456">
      <label class="est-lb">Clave secreta de la app de Instagram ${a.configurada ? '(ya cargada: dejá vacío para conservarla)' : ''}</label><input class="est-in" id="estAppSecret" type="password" autocomplete="off" placeholder="${a.configurada ? '••••••••' : 'Pegá la clave secreta'}">
      <div style="margin-top:10px"><button class="est-btn" data-a="guardarApp">Guardar</button> <span class="est-nota" id="estAppMsg"></span></div>
      <h3 style="margin-top:14px">Clientes</h3>${S.clientes.length ? S.clientes.map(c => `<div class="est-item"><div class="tx">${esc(c.nombre)}</div><div class="vv" style="font-weight:600">${c.conectada ? `<span class="est-ok">@${esc(c.username)}</span>` : '<span class="est-mut">sin conectar</span>'}</div></div>`).join('') : '<p class="est-nota">Todavía no hay clientes.</p>'}`}</details>`;
  }

  function pintar() {
    const cuerpo = S.tab === 'pau' ? panelPauta() : panelOrganico();
    box.innerHTML = `<div class="est-stack">${barraSuperior()}${aviso()}${cuerpo}${ajustesAdmin()}</div>`;
  }

  function textoResumen(d) {
    const r = d.resumen || {}, c = d.seguidoresComparativa || [];
    return [`Resumen de Instagram @${d.cuenta && d.cuenta.username} · últimos ${S.dias} días`, `Visualizaciones: ${r.views ? fmt(r.views.v) : '-'}${r.views && r.views.previo ? ` (${signoPc(difPc(r.views.v, r.views.previo))} vs. período anterior)` : ''}`,
      `Espectadores: ${r.alcance ? fmt(r.alcance.v) : '-'} · Interacciones: ${r.interacciones ? fmt(r.interacciones.v) : '-'} · Visitas al perfil: ${r.visitasPerfil ? fmt(r.visitasPerfil.v) : '-'}`,
      `Seguidores hoy: ${fmt(d.cuenta && d.cuenta.seguidores)}`, ...c.map(x => `  hace ${x.dias} días: ${fmt(x.hace)} (${signo(x.neto)}${x.pct != null ? ', ' + signoPc(x.pct) : ''})`)].join('\n');
  }

  // ── Eventos ──
  box.addEventListener('change', async e => {
    const a = e.target.dataset.a; if (!a) return;
    if (a === 'objetivo') { S.objetivo = e.target.value; S.post = null; S.error = ''; S.msg = ''; await cargarEstadoCliente(); await cargarPanel(); if (S.sub === 'cont') await cargarPubs(); pintar(); }
    else if (a === 'dias') { S.dias = +e.target.value; if (S.tab === 'pau') { if (S.plat === 'google') await cargarGoogle(); else await cargarPauta(); } else { await cargarPanel(); pintar(); } }
    else if (a === 'orden') { S.orden = e.target.value; pintar(); }
    else if (a === 'pcuenta') { S.pauta.cuenta = e.target.value; await cargarPauta(); }
    else if (a === 'gcuenta') { S.gads.cuenta = e.target.value; S.gads.datos = null; await cargarGoogle(); }
  });
  box.addEventListener('click', async e => {
    const t = e.target.closest('button,summary'); if (!t) return; const a = t.dataset.a, v = t.dataset.v; if (!a) return;
    if (a === 'tab') { S.tab = v; if (v === 'pau' && S.plat === 'google' && !S.gads) { await cargarGoogle(); return; } if (v === 'pau' && !S.pauta) { await cargarPauta(); return; } pintar(); }
    else if (a === 'plat') { S.plat = v; if (v === 'google' && !S.gads) { await cargarGoogle(); return; } if (v === 'meta' && !S.pauta) { await cargarPauta(); return; } pintar(); }
    else if (a === 'sub') { S.sub = v; S.post = null; if (v === 'cont') { pintar(); await cargarPubs(); } pintar(); }
    else if (a === 'met') { S.metrica = v; pintar(); } else if (a === 'imet') { S.imet = v; pintar(); } else if (a === 'tipo') { S.tipo = v; pintar(); }
    else if (a === 'post') { S.post = v; S.sub = 'cont'; S.dtab = 'res'; pintar(); try { box.scrollIntoView({ block: 'start' }); } catch {} }
    else if (a === 'volver') { S.post = null; pintar(); } else if (a === 'dtab') { S.dtab = v; pintar(); }
    else if (a === 'refrescar') { S.msg = ''; await cargarEstadoCliente(); await cargarPanel(true); if (S.sub === 'cont') await cargarPubs(true); pintar(); }
    else if (a === 'copiar') { const d = S.datos[clave()]; if (!d) return; try { await navigator.clipboard.writeText(textoResumen(d)); t.textContent = '¡Copiado!'; } catch { t.textContent = 'No se pudo copiar'; } setTimeout(() => { t.textContent = 'Copiar resumen para analizar'; }, 2000); }
    else if (a === 'conectar') { t.disabled = true; t.textContent = 'Abriendo Instagram…'; try { const r = await conectarIgCliente(S.objetivo, location.origin + location.pathname); location.href = r.url; } catch (err) { S.msg = err.message || 'No se pudo iniciar la conexión.'; S.msgErr = true; pintar(); } }
    else if (a === 'desconectar') { if (!confirm('¿Desconectar tu Instagram? Dejás de ver tus estadísticas hasta volver a conectarlo.')) return; try { await desconectarIgCliente(S.objetivo); S.datos = {}; S.pubs = {}; S.msg = 'Instagram desconectado.'; S.msgErr = false; await cargarEstadoCliente(); } catch (err) { S.msg = err.message; S.msgErr = true; } pintar(); }
    else if (a === 'abrirApp') { if (!S.app) { try { S.app = await getIgAppClientes(); } catch (err) { S.app = { redirectUri: '', appId: '', configurada: false }; S.error = err.message; } pintar(); const d = box.querySelector('details'); if (d) d.open = true; } }
    else if (a === 'copiarUri') { try { await navigator.clipboard.writeText(S.app.redirectUri); t.textContent = '¡Copiado!'; } catch { t.textContent = 'Seleccioná y copiá'; } }
    else if (a === 'guardarApp') { const id = box.querySelector('#estAppId').value.trim(), sec = box.querySelector('#estAppSecret').value.trim(), m = box.querySelector('#estAppMsg'); m.textContent = 'Guardando…'; try { await setIgAppClientes(id, sec); S.app = await getIgAppClientes(); pintar(); box.querySelector('#estAppMsg').textContent = '✓ Guardado.'; const d = box.querySelector('details'); if (d) d.open = true; } catch (err) { m.textContent = err.message || 'No se pudo guardar.'; } }
  });
  iniciar();
}

// Admin: el menú llama a esta función al abrir la sección.
window.cargarEstadisticas = () => { const el = document.getElementById('estRootAdmin'); if (el) montarEstadisticas(el, { modo: 'admin' }); };
