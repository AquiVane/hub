// Panel de Google Ads del Hub (Vaneh, 11/12/2026: "que feo quedó esa interfaz... y también tiene que poder verlo el cliente en su perfil").
// Solo dibuja: los datos y los eventos los maneja estadisticas.js (admin en Estadísticas → Pauta → Google Ads; cliente en su
// perfil → Estadísticas → Google Ads). Paleta del Hub: azules dominan, el rojo solo como acento. Sin íconos ni emojis.

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = n => (n == null || isNaN(n) ? '-' : Math.round(n).toLocaleString('es-AR'));
const din = n => (n == null || isNaN(n) ? '-' : '$ ' + fmt(n));
const pc = (n, d = 2) => (n == null || isNaN(n) ? '-' : Number(n).toFixed(d).replace('.', ',') + ' %');
const corto = v => (v >= 1e6 ? (v / 1e6).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' M' : v >= 1000 ? (v / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' K' : fmt(v));
const fechaCorta = d => new Date(d + 'T12:00:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '');
const numCuenta = n => String(n || '').replace(/^(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3');
const ESTADO = { ENABLED: ['Activa', 'on'], PAUSED: ['Pausada', 'off'], REMOVED: ['Eliminada', 'off'] };
const TIPO = { SEARCH: 'Búsqueda', DISPLAY: 'Display', PERFORMANCE_MAX: 'Máximo rendimiento', VIDEO: 'Video', SHOPPING: 'Shopping', DEMAND_GEN: 'Demand Gen', SMART: 'Inteligente', LOCAL: 'Local', APP: 'Apps' };

const CSS = `
.gad{display:flex;flex-direction:column;gap:14px;color:#fff;font-variant-numeric:tabular-nums}
.gad *{box-sizing:border-box}
.gad-head{display:flex;flex-wrap:wrap;gap:14px 20px;align-items:flex-end;justify-content:space-between}
.gad-head h2{font-size:22px;line-height:1.2;margin:2px 0 4px;color:#fff;letter-spacing:-.01em}
.gad-eyebrow{margin:0;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8fb0ee}
.gad-meta{margin:0;font-size:13px;color:#b9c6e4}
.gad-ctrl{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.gad-sel{background:#0D2B6B;color:#fff;border:1px solid #1A4DAA;border-radius:10px;padding:8px 10px;font:inherit;font-size:13px;max-width:100%}
.gad-lbl{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px;color:#b9c6e4}
.gad-per{display:inline-flex;background:#060F22;border:1px solid #1A4DAA;border-radius:10px;padding:3px}
.gad-per button{background:none;border:0;color:#b9c6e4;font:inherit;font-size:13px;font-weight:700;padding:6px 12px;border-radius:7px;cursor:pointer;white-space:nowrap}
.gad-per button[aria-pressed="true"]{background:#1A4DAA;color:#fff;box-shadow:inset 0 -2px 0 #E02020}
.gad-alert{background:#0D2B6B;border:1px solid #1A4DAA;border-left:4px solid #E02020;border-radius:10px;padding:10px 14px;font-size:14px;line-height:1.45}
.gad-alert b{color:#fff}
.gad-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.gad-kpi{background:linear-gradient(180deg,#0D2B6B,#091C47);border:1px solid #1A4DAA;border-radius:14px;padding:14px 16px;min-width:0}
.gad-kpi .l{font-size:12px;font-weight:700;color:#b9c6e4;text-transform:uppercase;letter-spacing:.05em}
.gad-kpi .n{font-size:28px;font-weight:800;line-height:1.1;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gad-kpi .d{font-size:12px;font-weight:700;margin-top:6px;color:#b9c6e4}
.gad-kpi .d .up{color:#4ade80}.gad-kpi .d .down{color:#ff8a8a}
.gad-kpi .s{font-size:12px;color:#b9c6e4;margin-top:4px;line-height:1.35}
.gad-sec{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));background:#091C47;border:1px solid #1A4DAA;border-radius:14px}
.gad-sec>div{padding:12px 16px;min-width:0}
.gad-sec>div+div{border-left:1px solid #1A4DAA}
.gad-sec .l{font-size:12px;font-weight:700;color:#b9c6e4;text-transform:uppercase;letter-spacing:.05em}
.gad-sec .n{font-size:18px;font-weight:800;margin-top:2px}
.gad-sec .s{font-size:11px;color:#8fa3cc;margin-top:2px}
.gad-card{background:#091C47;border:1px solid #1A4DAA;border-radius:14px;padding:16px;min-width:0}
.gad-card h3{margin:0;font-size:16px;color:#fff}
.gad-ch-head{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:12px}
.gad-tabs{display:flex;gap:4px;flex-wrap:wrap}
.gad-tabs button{background:none;border:0;border-bottom:2px solid transparent;color:#b9c6e4;font:inherit;font-size:13px;font-weight:700;padding:6px 8px;cursor:pointer}
.gad-tabs button[aria-pressed="true"]{color:#fff;border-bottom-color:#E02020}
.gad-bars{display:grid;grid-template-columns:44px minmax(0,1fr);grid-template-rows:200px auto;column-gap:10px;row-gap:6px}
.gad-y{display:flex;flex-direction:column;justify-content:space-between;align-items:flex-end;font-size:11px;line-height:1;color:#8fa3cc;padding:0}
.gad-y span{transform:translateY(-50%)}.gad-y span:first-child{transform:translateY(0)}.gad-y span:last-child{transform:translateY(0)}
.gad-plot{position:relative;min-width:0}
.gad-gl{position:absolute;left:0;right:0;height:0;border-top:1px dashed #1c3f8a;pointer-events:none}
.gad-gl.cero{border-top:1px solid #2a56b5}
.gad-cols{position:absolute;inset:0;display:flex;align-items:flex-end;gap:3px;padding:0 1px}
.gad-bars.fino .gad-cols{gap:1px}
.gad-col{position:relative;flex:1 1 0;min-width:0;height:100%;display:flex;align-items:flex-end;justify-content:center;max-width:34px}
.gad-col b{display:block;width:100%;background:linear-gradient(180deg,#4d86ea,#2a56b5);border-radius:4px 4px 0 0;min-height:0;transition:filter .12s}
.gad-col b.top{background:linear-gradient(180deg,#f04444,#E02020)}
.gad-col:hover b{filter:brightness(1.3)}
.gad-col::after{content:attr(data-tip);position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);background:#060F22;color:#fff;border:1px solid #2a56b5;border-radius:8px;padding:5px 9px;font-size:12px;font-weight:700;white-space:nowrap;display:none;pointer-events:none;z-index:5}
.gad-col:hover::after{display:block}
.gad-col:nth-child(-n+4)::after{left:0;transform:none}
.gad-col:nth-last-child(-n+4)::after{left:auto;right:0;transform:none}
.gad-col:hover{z-index:6}
.gad-cols:hover .gad-col:not(:hover) b{opacity:.75}
.gad-x{grid-column:2;display:flex;justify-content:space-between;font-size:11px;color:#8fa3cc}
.gad-foot{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:12px;color:#b9c6e4;margin-top:8px}
.gad-foot b{color:#fff}
.gad-camps{display:flex;flex-direction:column}
.gad-camp{display:grid;grid-template-columns:minmax(180px,1.6fr) repeat(6,minmax(0,1fr));gap:10px;align-items:center;padding:12px 0;border-top:1px solid #1A4DAA}
.gad-camp.th{border-top:0;padding-top:0;font-size:11px;font-weight:700;color:#8fa3cc;text-transform:uppercase;letter-spacing:.05em}
.gad-camp .v{text-align:right;font-size:14px;white-space:nowrap}
.gad-camp.th .v{font-size:11px}
.gad-camp .v small{display:none}
.gad-cn{min-width:0}
.gad-cn b{display:block;font-size:14px;overflow-wrap:anywhere}
.gad-tag{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:#b9c6e4;margin-top:3px}
.gad-tag i{width:7px;height:7px;border-radius:50%;background:#4ade80;display:inline-block}
.gad-tag i.off{background:#6b7fa8}
.gad-share{height:5px;background:#0D2B6B;border-radius:4px;margin-top:8px;overflow:hidden}
.gad-share span{display:block;height:100%;background:#4d86ea;border-radius:4px}
.gad-notes summary{cursor:pointer;font-weight:700;font-size:14px;list-style:none;display:flex;justify-content:space-between;gap:10px}
.gad-notes summary::-webkit-details-marker{display:none}
.gad-notes summary::after{content:'+';color:#8fb0ee;font-weight:800}
.gad-notes[open] summary::after{content:'–'}
.gad-notes dl{margin:12px 0 0;display:grid;gap:10px}
.gad-notes dt{font-weight:700;font-size:13px}
.gad-notes dd{margin:2px 0 0;font-size:13px;color:#b9c6e4;line-height:1.5}
.gad-vacio{text-align:center;padding:32px 16px}
.gad-vacio p{color:#b9c6e4;margin:8px auto 0;max-width:52ch;line-height:1.5}
.gad-mut{color:#b9c6e4;font-size:13px;margin:0}
.gad-err{border-left-color:#E02020}
@media(max-width:900px){.gad-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:760px){
  .gad-camp.th{display:none}
  .gad-camp{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 8px}
  .gad-cn{grid-column:1/-1}
  .gad-camp .v{text-align:left;font-size:15px;font-weight:700}
  .gad-camp .v small{display:block;font-size:11px;font-weight:600;color:#8fa3cc;text-transform:uppercase;letter-spacing:.04em}
}
@media(max-width:520px){
  .gad-head h2{font-size:20px}
  .gad-kpi{padding:12px}
  .gad-kpi .n{font-size:22px}
  .gad-sec>div{padding:10px 12px}
  .gad-sec .n{font-size:15px}
  .gad-ctrl{width:100%}
  .gad-per{flex:1}.gad-per button{flex:1}
}
`;
export function cssGoogleAds() { if (document.getElementById('gadCss')) return; const s = document.createElement('style'); s.id = 'gadCss'; s.textContent = CSS; document.head.appendChild(s); }

// Barras por día con el mejor día marcado en rojo (único acento del gráfico).
// Se dibuja con HTML/CSS (no con un SVG que se estira): así los números del eje y los textos conservan su tamaño real y el gráfico tiene SIEMPRE el mismo alto,
// sin importar el ancho de la pantalla (antes, en una pantalla ancha el SVG se agrandaba entero y los números del eje salían gigantes).
function barras(serie, campo, formato) {
  if (!serie || !serie.length) return '<p class="gad-mut">Sin datos en este período.</p>';
  const n = serie.length, vals = serie.map(s => Number(s[campo]) || 0), mx = Math.max(...vals, 0);
  const paso = (() => { const r = (mx || 1) / 4, e = Math.pow(10, Math.floor(Math.log10(r))), f = r / e; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e; })();
  const hi = Math.max(paso * 4, Math.ceil(mx / paso) * paso), iTop = mx > 0 ? vals.indexOf(mx) : -1;
  const niveles = []; for (let v = hi; v >= -1e-9; v -= paso) niveles.push(v);
  const ejeY = niveles.map(v => `<span>${corto(Math.max(0, v))}</span>`).join('');
  const lineas = niveles.map((v, k) => `<i class="gad-gl${v < 1e-9 ? ' cero' : ''}" style="top:${(k / (niveles.length - 1) * 100).toFixed(2)}%"></i>`).join('');
  const cols = serie.map((s, i) => { const v = vals[i], h = v ? Math.max(1.5, v / hi * 100) : 0;
    return `<div class="gad-col" data-tip="${esc(fechaCorta(s.fecha) + ': ' + formato(v))}" aria-label="${esc(fechaCorta(s.fecha) + ': ' + formato(v))}"><b class="${i === iTop ? 'top' : ''}" style="height:${h.toFixed(2)}%"></b></div>`; }).join('');
  const marcas = [0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i);
  const ejeX = marcas.map(i => `<span>${esc(fechaCorta(serie[i].fecha))}</span>`).join('');
  return `<div class="gad-bars${n > 45 ? ' fino' : ''}" role="img" aria-label="Gráfico de barras por día"><div class="gad-y">${ejeY}</div><div class="gad-plot">${lineas}<div class="gad-cols">${cols}</div></div><div class="gad-x">${ejeX}</div></div>`;
}

const variacion = (act, prev, menosEsMejor) => {
  if (prev == null || act == null || !isFinite(prev) || prev === 0) return '';
  const p = (act - prev) / prev * 100; if (!isFinite(p)) return '';
  const bueno = menosEsMejor ? p <= 0 : p >= 0;
  return `<span class="${Math.abs(p) < 0.5 ? '' : bueno ? 'up' : 'down'}">${p >= 0 ? '+' : ''}${p.toFixed(1).replace('.', ',')} %</span>`;
};

// G: { cuentas, cuenta, datos, prev, metrica, error, cargando } · o: { admin, clientes, dias }
export function htmlGoogleAds(G, o) {
  const { admin, clientes = [], dias } = o;
  if (!G || (G.cargando && !G.datos && !G.cuentas)) return '<p class="gad-mut">Cargando Google Ads…</p>';
  if (!G.cuentas || !G.cuentas.length) return `<div class="gad-card gad-vacio"><h3>Todavía no llegaron datos de Google Ads</h3><p>${admin ? 'Se conecta desde Configuración → Google Ads: generás el script, lo pegás en la cuenta de Google Ads y lo programás para que corra una vez por semana.' : 'Tu agencia todavía no conectó tu cuenta de Google Ads.'}</p>${G.error ? `<p class="gad-mut">${esc(G.error)}</p>` : ''}</div>`;

  const d = G.datos, t = d && d.totales, pv = G.prev && G.prev.totales;
  const cuentaSel = G.cuentas.find(c => c.numero === G.cuenta) || G.cuentas[0];
  const recibido = d && d.recibido ? new Date(d.recibido).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: 'numeric', month: 'long' }) : '';
  const tipos = d ? [...new Set((d.campanas || []).map(k => TIPO[k.tipo] || '').filter(Boolean))] : [];

  const selCuenta = G.cuentas.length > 1 ? `<select class="gad-sel" data-a="gcuenta" aria-label="Cuenta de Google Ads">${G.cuentas.map(c => `<option value="${esc(c.numero)}" ${G.cuenta === c.numero ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select>` : '';
  const selCli = admin ? `<label class="gad-lbl">La ve en su perfil<select class="gad-sel" data-a="gcli" aria-label="Cliente que ve esta cuenta en su perfil"><option value="">Ningún cliente</option>${clientes.map(c => `<option value="${esc(c.id)}" ${cuentaSel && cuentaSel.clienteId === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>` : '';
  const per = `<div class="gad-per" role="group" aria-label="Período">${[7, 30, 90].map(x => `<button data-a="gdias" data-v="${x}" aria-pressed="${dias === x}">${x} días</button>`).join('')}</div>`;
  const cab = `<header class="gad-head"><div><p class="gad-eyebrow">Google Ads${tipos.length ? ' · ' + esc(tipos.join(', ')) : ''}</p><h2>${esc((d && d.cuenta && d.cuenta.nombre) || (cuentaSel && cuentaSel.nombre) || '')}</h2>
    <p class="gad-meta">Cuenta ${esc(numCuenta(G.cuenta))}${recibido ? ` · datos al ${esc(recibido)}, se actualizan solos cada semana` : ''}</p></div>
    <div class="gad-ctrl">${selCuenta}${selCli}${per}</div></header>`;
  const msg = (G.error ? `<div class="gad-alert gad-err">${esc(G.error)}</div>` : '') + (G.msg ? `<div class="gad-alert">${esc(G.msg)}</div>` : '');
  if (!t) return cab + msg + (G.cargando ? '<p class="gad-mut">Cargando…</p>' : '');

  // Avisos que evitan malas lecturas
  // Serie completa día por día (los días sin actividad van en cero), desde que hay datos.
  const porFecha = new Map((d.serie || []).map(s => [s.fecha, s])), serie = [];
  const ini = d.datosDesde && d.datosDesde > d.desde ? d.datosDesde : d.desde;
  for (let f = ini; f <= d.hasta; f = new Date(Date.parse(f + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10)) serie.push(porFecha.get(f) || { fecha: f, gasto: 0, clics: 0, conversiones: 0 });
  const promedio = t.gasto / Math.max(1, serie.length);
  const ultimoConGasto = [...serie].reverse().find(s => s.gasto > promedio * 0.05);   // un gasto mínimo suelto no cuenta como "activa"
  const hoy = d.hasta, diasSin = ultimoConGasto ? Math.round((Date.parse(hoy) - Date.parse(ultimoConGasto.fecha)) / 864e5) : null;
  const sinValor = t.conversiones > 0 && (!t.ingresos || t.ingresos / t.conversiones <= 1.01);
  const masConvQueClics = t.conversiones > t.clics;
  const comparar = !!pv && d.datosDesde && G.prev.desde >= d.datosDesde;
  const vs = comparar ? `vs. ${dias} días anteriores` : '';
  let alerta = '';
  if (!t.gasto) alerta = `<div class="gad-alert"><b>No hubo inversión en este período.</b> Las campañas no gastaron en estos ${dias} días.</div>`;
  else if (diasSin != null && diasSin >= 5) alerta = `<div class="gad-alert"><b>Sin inversión desde el ${esc(fechaCorta(ultimoConGasto.fecha))}.</b> ${admin ? 'Los anuncios no se están mostrando: puede faltar saldo en la cuenta o estar pausada la campaña.' : 'Los anuncios no se están mostrando en este momento.'}</div>`;

  const kpi = (l, v, dlt, s = '') => `<div class="gad-kpi"><div class="l">${l}</div><div class="n" title="${esc(v)}">${v}</div>${dlt ? `<div class="d">${dlt} <span>${vs}</span></div>` : ''}${s ? `<div class="s">${s}</div>` : ''}</div>`;
  const kpis = `<div class="gad-kpis">
    ${kpi('Inversión', din(t.gasto), comparar && variacion(t.gasto, pv.gasto), `${din(promedio)} por día en promedio`)}
    ${kpi('Clics', fmt(t.clics), comparar && variacion(t.clics, pv.clics), 'Personas que tocaron un anuncio')}
    ${kpi('Conversiones', fmt(t.conversiones), comparar && variacion(t.conversiones, pv.conversiones), masConvQueClics ? 'Son más que los clics: ver “Cómo leer estos números”' : 'Acciones que la cuenta mide como logro')}
    ${kpi('Costo por conversión', t.conversiones ? din(t.cpa) : '-', comparar && t.conversiones && pv.conversiones && variacion(t.cpa, pv.cpa, true), 'Cuánto costó, en promedio, cada conversión')}
  </div>
  <div class="gad-sec">
    <div><div class="l">Impresiones</div><div class="n">${fmt(t.impresiones)}</div><div class="s">Veces que se mostró un anuncio</div></div>
    <div><div class="l">CTR</div><div class="n">${pc(t.ctr)}</div><div class="s">Clics cada 100 impresiones</div></div>
    <div><div class="l">CPC</div><div class="n">${din(t.cpc)}</div><div class="s">Costo promedio por clic</div></div>
  </div>`;

  const MET = { gasto: ['Inversión', din], clics: ['Clics', fmt], conversiones: ['Conversiones', fmt] };
  const met = MET[G.metrica] ? G.metrica : 'gasto';
  const mejor = serie.reduce((a, s) => (!a || (s[met] || 0) > (a[met] || 0) ? s : a), null);
  const grafico = `<div class="gad-card"><div class="gad-ch-head"><h3>Evolución diaria</h3><div class="gad-tabs" role="group" aria-label="Métrica del gráfico">${Object.entries(MET).map(([k, [l]]) => `<button data-a="gmet" data-v="${k}" aria-pressed="${met === k}">${l}</button>`).join('')}</div></div>
    ${barras(serie, met, MET[met][1])}
    <div class="gad-foot">${mejor && mejor[met] ? `<span>${met === 'gasto' ? 'Día de mayor inversión' : 'Mejor día'}: <b>${esc(fechaCorta(mejor.fecha))}</b> · ${MET[met][1](mejor[met])}</span>` : ''}<span>Días con inversión: <b>${serie.filter(s => s.gasto > 0).length}</b> de ${serie.length}</span></div></div>`;

  const camps = d.campanas || [];
  const tabla = `<div class="gad-card"><h3 style="margin-bottom:12px">Campañas</h3>${camps.length ? `<div class="gad-camps" role="table">
    <div class="gad-camp th" role="row"><span>Campaña</span><span class="v">Inversión</span><span class="v">Clics</span><span class="v">CTR</span><span class="v">CPC</span><span class="v">Conversiones</span><span class="v">Costo/conv.</span></div>
    ${camps.map(k => { const [est, cl] = ESTADO[k.estado] || [k.estado || '', 'off']; const share = t.gasto ? k.gasto / t.gasto * 100 : 0;
      return `<div class="gad-camp" role="row"><div class="gad-cn"><b>${esc(k.nombre)}</b><span class="gad-tag"><i class="${cl}"></i>${esc(est)}${TIPO[k.tipo] ? ' · ' + TIPO[k.tipo] : ''}${camps.length > 1 ? ` · ${pc(share, 0)} de la inversión` : ''}</span>${camps.length > 1 ? `<div class="gad-share"><span style="width:${share.toFixed(1)}%"></span></div>` : ''}</div>
        <span class="v"><small>Inversión</small>${din(k.gasto)}</span><span class="v"><small>Clics</small>${fmt(k.clics)}</span><span class="v"><small>CTR</small>${pc(k.ctr)}</span><span class="v"><small>CPC</small>${din(k.cpc)}</span><span class="v"><small>Conversiones</small>${fmt(k.conversiones)}</span><span class="v"><small>Costo/conv.</small>${k.conversiones ? din(k.cpa) : '-'}</span></div>`; }).join('')}
  </div>` : '<p class="gad-mut">Sin actividad en este período.</p>'}</div>`;

  const notas = [
    ['Conversiones', `Son las acciones que la cuenta de Google Ads tiene configuradas como logro, por ejemplo un formulario enviado, un llamado o una visita a una página clave.${masConvQueClics ? ' En este período hay más conversiones que clics: pasa cuando una misma persona hace más de una acción, cuando se cuentan llamados desde el anuncio o cuando una acción configurada se dispara de más. Conviene revisar en Google Ads qué acciones se están contando.' : ''}`],
    ['Costo por conversión', 'Inversión dividida por conversiones. Si las conversiones están infladas, este número se ve más barato de lo real.'],
    ['CTR y CPC', 'El CTR mide qué tan atractivo es el anuncio para quien lo ve (en búsqueda, arriba de 3 % suele estar bien). El CPC es lo que se pagó, en promedio, por cada clic.'],
    sinValor ? ['Retorno (ROAS)', 'No lo mostramos porque las conversiones no tienen un valor en pesos cargado en Google Ads. Si se carga, el Hub puede calcular cuánto vuelve por cada peso invertido.'] : null,
    d.cuenta && d.cuenta.tipoDeCambio ? ['Moneda', `La cuenta factura en dólares. Los montos están pasados a pesos con el dólar oficial ($ ${fmt(d.cuenta.tipoDeCambio)}).`] : null,
    ['Cuándo se actualiza', 'El script que corre dentro de Google Ads manda los datos al Hub una vez por semana. Google puede sumar conversiones a días anteriores, por eso los últimos días pueden cambiar un poco en la próxima actualización.'],
  ].filter(Boolean);
  const ayuda = `<details class="gad-card gad-notes"><summary>Cómo leer estos números</summary><dl>${notas.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></details>`;
  const roas = !sinValor && t.ingresos ? `<div class="gad-sec" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div><div class="l">Valor de conversiones</div><div class="n">${din(t.ingresos)}</div></div><div><div class="l">ROAS</div><div class="n">${Number(t.roas || 0).toFixed(2).replace('.', ',')}</div><div class="s">Pesos que vuelven por cada peso invertido</div></div></div>` : '';

  return `<section class="gad">${cab}${msg}${alerta}${kpis}${roas}${grafico}${tabla}${ayuda}${G.cargando ? '<p class="gad-mut">Actualizando…</p>' : ''}</section>`;
}
