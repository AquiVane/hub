// Transcriptor de reels para el panel del cliente (y de agencias externas).
// Funciona solo con el link: transcribe el audio, lo traduce al español y permite pasarlo a Contenidos o bajar el video de referencia.
// Cada cliente (o su agencia) usa SU PROPIA clave gratuita de RapidAPI, con su propia cuota de pedidos.
import { transcribirReel, textoEnEspanol, traducirTexto, descargarVideoReel, estadoTranscriptor, guardarClaveTranscriptor, getListaTipo, saveListaTipo, ordenarTexto, guionConEspacio, espaciarOraciones } from './data.js?v=63';

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const LINK_IG = /^https?:\/\/(www\.)?(instagram\.com|instagr\.am)\/(reels?|p|tv)\/[^\s]+$/i;
const TIPO = 'transcripciones';

export function renderTranscriptor(content, ctx) {
  const clientId = ctx.clientId;
  let items = [], borrados = new Set(), busqueda = '', estado = null, cargado = false;

  content.innerHTML = `
    <div id="trc" style="max-width:100%;overflow-wrap:anywhere;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:12px;">
        <span class="text-muted text-sm" style="flex:1 1 240px;">Pegá links de Instagram (uno por línea): se transcribe el audio y se traduce al español.</span>
        <span id="trc-uso" class="text-sm" style="padding:4px 10px;border-radius:999px;border:1px solid var(--border,#d9dce3);font-weight:600;max-width:100%;"></span>
      </div>
      <div id="trc-config" style="margin:0 0 14px;padding:12px;border-radius:10px;border:1px solid var(--border,#d9dce3);"></div>
      <label class="text-sm" for="trc-links" style="font-weight:600;display:block;margin-bottom:6px;">Links de los videos a transcribir</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start;">
        <textarea id="trc-links" rows="2" placeholder="https://www.instagram.com/reel/..." style="flex:1 1 260px;min-width:0;padding:10px 12px;border-radius:8px;border:1px solid var(--border,#d9dce3);background:var(--surface,#fff);color:inherit;font:inherit;resize:vertical;"></textarea>
        <button class="btn btn-primary" id="trc-btn" type="button" style="flex:0 0 auto;">Transcribir</button>
      </div>
      <p class="text-muted text-sm" id="trc-cuenta" style="margin:6px 0 14px;">0 links detectados</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px;">
        <input type="search" id="trc-busca" placeholder="🔍 Buscar por título, texto, traducción o link…" autocomplete="off" style="flex:1 1 240px;min-width:0;padding:10px 12px;border-radius:8px;border:1px solid var(--border,#d9dce3);background:var(--surface,#fff);color:inherit;font:inherit;">
        <span class="text-muted text-sm" id="trc-bcuenta"></span>
        <button class="btn btn-ghost btn-sm" id="trc-limpiar" type="button">Limpiar resultados</button>
      </div>
      <div id="trc-res"></div>
    </div>`;
  const $ = id => content.querySelector('#' + id);

  // Registro tal como se guarda: sin banderas transitorias. Un «ok» no lleva estado ni error (formato de siempre, no cambia lo ya guardado);
  // un fallido guarda estado «error» y el detalle.
  function aRegistro({ estado: est, cargando: _c, bajando: _b, guardando: _g, traduciendo: _t, error: err, ...r }) {
    return est === 'error' ? { ...r, estado: 'error', error: String(err || 'No se pudo transcribir.').slice(0, 400) } : r;
  }
  const idNuevo = () => 't' + Date.now() + Math.random().toString(36).slice(2, 6);
  // ── Persistencia (se mezcla con lo guardado para no pisar lo que haya hecho otra pestaña) ──
  async function guardar() {
    try {
      const guardados = await getListaTipo(clientId, TIPO);
      // Se guardan los listos Y los que dieron error (con su link, el detalle y el estado), para poder reintentarlos tras recargar.
      // Los que están transcribiéndose en este momento no se guardan: si se corta la página, queda lo que había (o nada).
      const locales = items.filter(i => (i.estado === 'ok' || i.estado === 'error') && i.id);
      const ids = new Set(locales.map(i => i.id));
      const resto = guardados.filter(g => g && g.id && !ids.has(g.id) && !borrados.has(g.id));
      const lista = [...locales.map(aRegistro), ...resto]
        .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || ''))).slice(0, 300);
      await saveListaTipo(clientId, TIPO, lista);
    } catch (e) { /* si no se puede guardar, el resultado queda en pantalla igual */ }
  }

  // ── Uso y clave ──
  async function cargarEstado() {
    try { estado = await estadoTranscriptor(clientId); } catch (e) { estado = null; }
    pintarEstado();
  }
  function pintarEstado() {
    const chip = $('trc-uso'), cfg = $('trc-config');
    if (!chip || !cfg) return;
    if (!estado) { chip.style.display = 'none'; cfg.innerHTML = '<span class="text-muted text-sm">No se pudo leer el estado del Transcriptor. Probá recargar.</span>'; return; }
    const sinClave = estado.fuente === 'ninguna';
    chip.style.display = sinClave ? 'none' : '';
    if (!sinClave && estado.fuente === 'agencia') chip.textContent = `📊 Este mes: ${estado.usadosMes} de ${estado.limiteMes} transcripciones`;
    else if (!sinClave) chip.textContent = `📊 ${estado.usados} / ${estado.limite} usos · quedan ${Math.max(0, estado.limite - estado.usados)} · reinicia el ${String(estado.reinicia || '').split('-').reverse().slice(0, 2).join('/')}`;
    const quien = estado.fuente === 'cliente' ? 'Usás tu propia clave gratuita de RapidAPI.' : estado.fuente === 'agencia' ? 'Usás la clave de tu agencia.' : estado.fuente === 'cosmart' ? 'Usás la clave de COSMART.' : '';
    const puedeAg = !!estado.puedeAgencia;
    cfg.innerHTML = `
      <details ${sinClave ? 'open' : ''}>
        <summary style="cursor:pointer;font-weight:600;">${sinClave ? '⚠️ Conectá tu clave gratuita para empezar' : '🔑 Clave de RapidAPI'} <span class="text-muted text-sm" style="font-weight:400;">${esc(quien)}</span></summary>
        <div style="margin-top:10px;line-height:1.5;" class="text-sm">
          <p style="margin:0 0 8px;"><strong>Cada cuenta tiene sus 1.000 transcripciones gratis por mes.</strong> Para activarlo:</p>
          <ol style="margin:0 0 10px;padding-left:20px;">
            <li>Creá una cuenta gratis en <a href="https://rapidapi.com" target="_blank" rel="noopener">rapidapi.com</a> con tu mail.</li>
            <li>Buscá la API <strong>“Instagram Downloader – Download Instagram Stories Videos”</strong> y suscribite al plan <strong>Basic (gratis)</strong>.</li>
            <li>Copiá tu <strong>X-RapidAPI-Key</strong> (aparece en la página de la API, en el cuadro de código) y pegala acá.</li>
          </ol>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <input type="password" id="trc-clave" placeholder="${estado.tieneCliente ? '•••••••• (ya cargada; pegá otra para reemplazarla)' : 'Pegá tu X-RapidAPI-Key'}" autocomplete="off" style="flex:1 1 240px;min-width:0;padding:9px 12px;border-radius:8px;border:1px solid var(--border,#d9dce3);background:var(--surface,#fff);color:inherit;font:inherit;">
            <button class="btn btn-primary btn-sm" id="trc-clave-ok" type="button">Guardar clave</button>
            ${estado.tieneCliente ? '<button class="btn btn-ghost btn-sm" id="trc-clave-del" type="button" style="color:#d64545;">Quitar</button>' : ''}
          </div>
          ${puedeAg ? `<label style="display:flex;gap:6px;align-items:center;margin-top:8px;"><input type="checkbox" id="trc-clave-ag"> Guardarla como clave de toda la agencia (la usan los clientes que no tengan la suya)</label>` : ''}
          ${estado.claudePropio ? '<p class="text-muted" style="margin:8px 0 0;">La traducción usa la clave de Claude de tu agencia.</p>' : ''}
        </div>
      </details>`;
    const guardarClave = async (clave) => {
      const ag = !!content.querySelector('#trc-clave-ag')?.checked;
      try { await guardarClaveTranscriptor(clientId, clave, ag ? 'agencia' : 'cliente'); await cargarEstado(); }
      catch (e) { alert(e.message || 'No se pudo guardar la clave.'); }
    };
    content.querySelector('#trc-clave-ok')?.addEventListener('click', () => { const crudo = content.querySelector('#trc-clave').value;
      // Limpia lo que suele copiarse de más: el nombre del encabezado, comillas, comas, punto y coma y espacios.
      const v = crudo.replace(/^[\s\S]*x-rapidapi-key\s*[:=]\s*/i, '').replace(/["'`,;\s]/g, '');
      if (!v) return alert('Pegá primero tu clave.');
      if (!/^[A-Za-z0-9_-]{20,120}$/.test(v)) return alert('Eso no parece la clave: tiene que ser un texto de unas 50 letras y números, sin espacios ni símbolos raros. Copiá solo el valor que está después de x-rapidapi-key.');
      guardarClave(v); });
    content.querySelector('#trc-clave-del')?.addEventListener('click', () => { if (confirm('¿Quitar tu clave de RapidAPI?')) guardarClave(''); });
  }

  // ── Lista de resultados ──
  function coincide(it, terminos) {
    if (!terminos.length) return true;
    const h = norm([it.url, it.texto, it.traduccion, it.titulo].join(' '));
    return terminos.every(t => h.includes(t));
  }
  function pintar() {
    const terminos = norm(busqueda) ? norm(busqueda).split(/\s+/) : [];
    const vis = items.filter(it => coincide(it, terminos));
    $('trc-bcuenta').textContent = terminos.length ? `${vis.length} de ${items.length}` : (items.length ? `${items.length} resultados` : '');
    const vacio = terminos.length && !vis.length ? `<p class="text-muted" style="padding:16px 0;">No encontré nada con “${esc(busqueda)}”.</p>` : '';
    $('trc-res').innerHTML = vacio + items.map((it, i) => !coincide(it, terminos) ? '' : `
      <div style="border-top:1px solid var(--border,#d9dce3);padding:16px 0;">
        <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:center;">
          <a href="${esc(it.url)}" target="_blank" rel="noopener" style="word-break:break-all;font-weight:600;">${esc(it.url)}</a>
          <span class="badge">${it.estado === 'ok' ? 'Listo' : it.estado === 'cargando' ? 'Transcribiendo…' : 'Error'}</span>
        </div>
        ${it.estado === 'error' ? `<p style="color:#d64545;margin:8px 0;">${esc(it.error)}</p>` : ''}
        ${it.texto ? `<p style="white-space:pre-wrap;line-height:1.5;margin:10px 0;">${esc(it.texto)}</p>` : ''}
        ${it.traduccion ? `<div style="line-height:1.5;margin:10px 0;padding:10px 12px;border-radius:8px;background:rgba(80,140,255,.12);"><strong>Traducción:</strong>${ordenarTexto(it.traduccion).split('\n\n').map(p => `<p style="margin:8px 0 0;">${esc(p)}</p>`).join('')}</div>` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          ${it.texto ? `<button class="btn btn-primary btn-sm" data-a="copiar" data-i="${i}">Copiar ${it.traduccion ? 'traducción' : 'transcripción'}</button>` : ''}
          ${it.texto && !it.traduccion ? `<button class="btn btn-ghost btn-sm" data-a="traducir" data-i="${i}" ${it.traduciendo ? 'disabled' : ''}>${it.traduciendo ? 'Traduciendo…' : 'Traducir'}</button>` : ''}
          ${it.texto && !it.contenidoId ? `<button class="btn btn-secondary btn-sm" data-a="contenido" data-i="${i}" ${it.guardando ? 'disabled' : ''}>${it.guardando ? 'Preparando…' : '➕ Pasar a contenido'}</button>` : ''}
          ${it.contenidoId ? `<span class="badge" style="white-space:normal;text-align:left;">✓ Ya está en Contenidos${it.titulo ? ': <strong>' + esc(it.titulo) + '</strong>' : ''}</span>` : ''}
          ${it.estado !== 'cargando' ? `<button class="btn btn-ghost btn-sm" data-a="bajar" data-i="${i}" ${it.bajando ? 'disabled' : ''} title="Baja el video para ver cómo está editado (gasta 1 uso)">${it.bajando ? 'Bajando…' : '⬇ Descargar video'}</button>
          <button class="btn ${it.estado === 'error' ? 'btn-primary' : 'btn-ghost'} btn-sm" data-a="repetir" data-i="${i}">${it.estado === 'error' ? '↻ Reintentar' : 'Volver a transcribir'}</button>
          <button class="btn btn-ghost btn-sm" style="color:#d64545;" data-a="quitar" data-i="${i}">🗑 Quitar</button>` : ''}
        </div>
      </div>`).join('');
  }

  // ── Acciones ──
  async function correr(it) {
    it.estado = 'cargando'; it.error = ''; pintar();
    try {
      const r = await transcribirReel(it.url, clientId);
      it.texto = r.texto; it.idioma = r.idioma; it.traduccion = ''; it.estado = 'ok';
      it.id = it.id || idNuevo(); it.fecha = new Date().toISOString(); delete it.error;
    } catch (e) {
      // El fallido también se guarda (mismo registro si ya existía: reintentar no duplica) para que sobreviva a recargar y se pueda reintentar.
      it.estado = 'error'; it.error = e.message || 'No se pudo transcribir.'; it.id = it.id || idNuevo(); it.fecha = it.fecha || new Date().toISOString();
      pintar(); guardar(); return cargarEstado();
    }
    pintar();
    it.traduciendo = true; pintar();
    try { const es = await textoEnEspanol(it.texto, it.idioma, clientId); if (es.traducido) it.traduccion = es.texto; } catch (e) { /* queda el botón Traducir */ }
    it.traduciendo = false; pintar(); guardar(); cargarEstado();
  }
  async function transcribir() {
    const links = [...new Set($('trc-links').value.split(/[\s,]+/).map(s => s.trim()).filter(l => LINK_IG.test(l)))];
    if (!links.length) return alert('Pegá al menos un link de Instagram (https://www.instagram.com/reel/...).');
    if (estado && estado.fuente === 'ninguna') return alert('Primero cargá tu clave gratuita de RapidAPI (arriba).');
    if (links.length > 20 && !confirm(`Vas a transcribir ${links.length} links y se usan ${links.length} pedidos de tu plan. ¿Seguimos?`)) return;
    $('trc-btn').disabled = true;
    // Un link que ya está como «Error» se reintenta sobre ese mismo registro (no se crea otro).
    const nuevos = links.map(url => { const prev = items.find(x => x.estado === 'error' && x.url === url); if (prev) { prev.estado = 'cargando'; prev.error = ''; return prev; } return { url, estado: 'cargando' }; });
    items.unshift(...nuevos.filter(n => !items.includes(n))); $('trc-links').value = ''; $('trc-cuenta').textContent = '0 links detectados'; pintar();
    for (const it of nuevos) await correr(it);
    $('trc-btn').disabled = false;
  }
  async function accion(a, i) {
    const it = items[i]; if (!it) return;
    if (a === 'copiar') { try { await navigator.clipboard.writeText(it.traduccion || it.texto); } catch (e) { const t = document.createElement('textarea'); t.value = it.traduccion || it.texto; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); } }
    else if (a === 'quitar') { if (it.id) borrados.add(it.id); items.splice(i, 1); pintar(); guardar(); }
    else if (a === 'repetir') correr(it);
    else if (a === 'traducir') {
      it.traduciendo = true; pintar();
      try { const r = await traducirTexto(it.texto, it.idioma && !/^(es|spa)/i.test(it.idioma) ? it.idioma : 'english', clientId); it.traduccion = r.texto; guardar(); } catch (e) { alert('No se pudo traducir: ' + (e.message || 'probá de nuevo.')); }
      it.traduciendo = false; pintar();
    }
    else if (a === 'bajar') {
      it.bajando = true; pintar();
      try {
        const m = /\/(?:reels?|p|tv)\/([^\/?#]+)/i.exec(it.url), nombre = 'reel-' + (m ? m[1] : 'video');
        const blob = await descargarVideoReel(it.url, nombre, clientId);
        const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = nombre + '.mp4'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(l.href), 60000);
        cargarEstado();
      } catch (e) { alert(e.message || 'No se pudo bajar el video.'); }
      it.bajando = false; pintar();
    }
    else if (a === 'contenido') {
      it.guardando = true; pintar();
      try {
        const guion = espaciarOraciones(it.traduccion || (await textoEnEspanol(it.texto, it.idioma, clientId)).texto);
        const titulo = guion.replace(/\s+/g, ' ').trim().split(/(?<=[.!?…])\s/)[0].replace(/[.!?…]+$/, '').split(' ').slice(0, 12).join(' ');
        window.hubNuevoContenidoDesde({ titulo, estado: 'Sin empezar', plataformas: ['Instagram'], ubicacion: 'Reel', formato: ['Video'], guion: guionConEspacio(guion), linkDriveRef: [it.url] },
          saved => { it.contenidoId = saved.id; it.titulo = saved.titulo || titulo; pintar(); guardar(); });
      } catch (e) { alert('No se pudo preparar el contenido: ' + (e.message || 'probá de nuevo.')); }
      it.guardando = false; pintar();
    }
  }

  $('trc-btn').addEventListener('click', transcribir);
  $('trc-links').addEventListener('input', e => { const n = new Set(e.target.value.split(/[\s,]+/).filter(l => LINK_IG.test(l.trim()))).size; $('trc-cuenta').textContent = `${n} link${n === 1 ? '' : 's'} detectado${n === 1 ? '' : 's'}`; });
  $('trc-busca').addEventListener('input', e => { busqueda = e.target.value; pintar(); });
  $('trc-limpiar').addEventListener('click', () => { if (!items.length || !confirm('¿Borrar todos los resultados de esta pantalla? Los contenidos ya creados no se tocan.')) return; items.forEach(i => i.id && borrados.add(i.id)); items = []; pintar(); saveListaTipo(clientId, TIPO, []).catch(() => {}); });
  $('trc-res').addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (b) accion(b.dataset.a, +b.dataset.i); });

  // Carga inicial: historial guardado + estado de la clave
  (async () => {
    try { items = (await getListaTipo(clientId, TIPO)).filter(g => g && g.id).map(g => g.estado === 'error' ? { ...g, estado: 'error', error: g.error || 'No se pudo transcribir.' } : { ...g, estado: 'ok' }); } catch (e) { items = []; }
    cargado = true; pintar();
  })();
  cargarEstado();
}
