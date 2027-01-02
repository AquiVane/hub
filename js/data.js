import { WORKER_URL, DEMO_MODE } from './firebase.js';
import { asegurarNumerosContenidos } from './numeracion-contenidos.js?v=1';
import { getSessionToken } from './auth.js';
import * as offline from './offline.js?v=21';

// ── Worker API helper ─────────────────────────────────────────
// Timeout duro de 20s: sin esto, un solo endpoint que se cuelgue del
// lado del servidor deja el fetch esperando para siempre -- y como el
// Hub pide varias cosas juntas con Promise.all, ESE Promise.all entero
// nunca resuelve y toda la pantalla queda trabada en "Cargando..." sin
// ningún error ni forma de reintentar.
async function rawApi(method, path, body = null, base = undefined) {
  if (method === 'POST' && Array.isArray(body) && /^\/data\/(?!_personal\/)[^/]+\/contenidos$/.test(path)) asegurarNumerosContenidos(body);
  const opts = {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getSessionToken()}`,
    },
  };
  // Solo con el socket de tiempo real abierto (= el servidor nuevo, que ya acepta este header en CORS).
  if (offline.realtimeListo()) opts.headers['X-Hub-Tab'] = offline.TAB_ID;
  if (method === 'POST' && /^\/data\/(?!_personal\/)[^/]+\/contenidos$/.test(path)) {
    if (!Array.isArray(base)) throw new Error('Volvé a leer los contenidos antes de guardar.');
    const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(base)));
    opts.headers['If-Match'] = [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
  }
  if (body !== null) opts.body = JSON.stringify(body);
  // Los cambios de seguimiento/notas de Potenciales siguen viajando aunque la página se recargue o se cierre en ese momento.
  if (method === 'POST' && path === '/admin/potenciales/contacto') opts.keepalive = true;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 20000);
  opts.signal = controller.signal;
  let res;
  try {
    try { res = await fetch(WORKER_URL + path, opts); }
    catch (e0) {
      // Un corte de red pasajero («Failed to fetch») en una LECTURA se reintenta una vez: leer es seguro, no duplica nada. Las escrituras NO se reintentan acá
      // (las maneja la cola offline) y un pedido que se colgó (AbortError) tampoco.
      if (method !== 'GET' || e0.name === 'AbortError') throw e0;
      await new Promise(r => setTimeout(r, 900));
      res = await fetch(WORKER_URL + path, opts);
    }
    // Un 401 puede ser pasajero (la sesión recién creada todavía no llegó a todos los servidores): se reintenta una vez
    // antes de darla por vencida.
    if (res.status === 401 && !/^\/auth\//.test(path)) {
      await new Promise(r => setTimeout(r, 1200));
      res = await fetch(WORKER_URL + path, opts);
    }
  } catch (e) {
    // isNet: falló la red (no una respuesta de error del servidor) -- lo usa
    // offline.js para decidir si muestra lo guardado / deja el cambio en cola.
    const err = e.name === 'AbortError' ? new Error(`Se colgó el pedido a ${path} (más de 20s sin respuesta).`) : e;
    if (e.name !== 'AbortError' && /failed to fetch|load failed|networkerror/i.test(String(e.message))) err.message = 'No se pudo conectar con el servidor (falló la conexión). Probá de nuevo en unos segundos.';
    err.isNet = true;
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !/^\/auth\//.test(path)) avisarSesionVencida();
  if (!res.ok) { const error = new Error(res.status === 409 && !/^\/admin\/(seguidores-ig|prospeccion|prospeccion-pymes|euforia-ugc)/.test(path) ? 'Los contenidos cambiaron. Tus cambios quedan pendientes; revisá el conflicto antes de guardar.' : data.error || 'Error del servidor'); error.status=res.status; error.code=data.code; throw error; }
  return data;
}

// Sesión vencida (30 días) o invalidada: en vez de dejar el panel en blanco, se avisa y se lleva a ingresar de nuevo.
// Los cambios sin sincronizar NO se pierden: quedan en este dispositivo y se envían al volver a ingresar.
let _sesionAvisada = false;
function avisarSesionVencida() {
  if (_sesionAvisada || DEMO_MODE) return;
  _sesionAvisada = true;
  const irAlLogin = () => { try { localStorage.removeItem('mh_session_token'); localStorage.removeItem('mh_user'); } catch (e) {} window.location.href = '/login.html'; };
  const o = document.createElement('div');
  o.setAttribute('role', 'alertdialog');
  o.style.cssText = 'position:fixed;inset:0;z-index:100000;background:var(--overlay-bg,rgba(0,0,0,.6));display:flex;align-items:center;justify-content:center;padding:16px;';
  o.innerHTML = '<div style="background:var(--surface,#fff);color:var(--text,#111);border:1px solid var(--border,#ddd);border-radius:12px;padding:22px 20px;max-width:360px;width:100%;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.4);">'
    + '<div style="font-size:16px;font-weight:700;margin-bottom:8px;">Tu sesión venció</div>'
    + '<div style="font-size:13px;color:var(--text-muted,#555);line-height:1.5;margin-bottom:16px;">Volvé a ingresar para seguir. Lo que tenías sin sincronizar queda guardado en este dispositivo.</div>'
    + '<button type="button" id="hubSesionIr" style="background:#1A4DAA;color:#fff;border:none;border-radius:8px;padding:10px 22px;font-size:14px;font-weight:700;cursor:pointer;">Ingresar</button></div>';
  document.body.appendChild(o);
  document.getElementById('hubSesionIr').onclick = irAlLogin;
  setTimeout(irAlLogin, 4000);
}

// Modo sin conexión (ver js/offline.js): lecturas desde lo último guardado y
// cambios en cola cuando no hay internet; con internet se comporta igual que antes.
offline.configure(rawApi);
async function api(method, path, body = null) {
  if (method === 'POST' && Array.isArray(body) && /^\/data\/(?!_personal\/)[^/]+\/contenidos$/.test(path)) asegurarNumerosContenidos(body);   // todo contenido que se guarda lleva su número
  return offline.wrap(method, path, body, () => rawApi(method, path, body));
}

// ── Demo data ─────────────────────────────────────────────────
function getDemoData(clientId) {
  const key = `mh_data_${clientId}`;
  const stored = localStorage.getItem(key);
  if (stored) try { return JSON.parse(stored); } catch {}

  const hoy = new Date();
  const f = (d) => new Date(hoy.getFullYear(), hoy.getMonth(), d).toISOString().split('T')[0];

  const defaultData = {
    client: { id: clientId, name: clientId === 'slots' ? 'Slots!' : 'DOMO', instagram: `@${clientId}`, facebook: clientId },
    prioridades: [
      'Reporte trimestral RRSS',
      'Activación de tracking',
      'Pauta Publicitaria nuevas campañas',
      'Sitio web – configuraciones',
    ],
    todos: [
      { id: 1, text: 'Reunión individual Gerente-MKT', done: false },
      { id: 2, text: 'Revisar encuesta mensual', done: true },
      { id: 3, text: 'Automatizaciones pendientes', done: false },
    ],
    contenidos: [
      { id: 'c1', titulo: 'Story 1: La Rosalía', plataformas: ['Instagram','Facebook'], ubicacion: 'Story', eje: 'Institucional', tipo: 'Informativo', estado: 'Publicado', cuenta: `@${clientId}`, formato: 'Story', objetivo: 'Notoriedad', linkDrive: '', notas: 'Subir en hora pico', fechaPub: f(1), copy: '' },
      { id: 'c2', titulo: 'Story 2: La Rosalía', plataformas: ['Instagram','Facebook'], ubicacion: 'Story', eje: 'Institucional', tipo: 'Informativo', estado: 'Publicado', cuenta: `@${clientId}`, formato: 'Story', objetivo: 'Notoriedad', linkDrive: '', notas: '', fechaPub: f(3), copy: '' },
      { id: 'c3', titulo: 'Reel Mensual Total de pagos', plataformas: ['Instagram','Facebook'], ubicacion: 'Feed', eje: 'Institucional', tipo: 'Informativo', estado: 'Aprobado', cuenta: `@${clientId}`, formato: 'Carrusel', objetivo: 'Engagement', linkDrive: '', notas: '', fechaPub: f(10), copy: 'Este mes cerramos con números increíbles 📊' },
      { id: 'c4', titulo: 'Shows Musicales', plataformas: ['Instagram','Facebook'], ubicacion: 'Feed', eje: 'Entretenimiento', tipo: 'Promocional', estado: 'Idea', cuenta: `@${clientId}`, formato: 'Imagen', objetivo: 'Notoriedad', linkDrive: '', notas: '', fechaPub: f(15), copy: '' },
      { id: 'c5', titulo: 'Sorteo especial', plataformas: ['Facebook'], ubicacion: 'Feed', eje: 'Interacción', tipo: 'Sorteo', estado: 'Idea', cuenta: `@${clientId}`, formato: 'Imagen', objetivo: 'Alcance', linkDrive: '', notas: '', fechaPub: f(18), copy: '¡Participá y ganá!' },
      { id: 'c6', titulo: 'Post aniversario', plataformas: ['Instagram','Facebook'], ubicacion: 'Feed', eje: 'Institucional', tipo: 'Celebración', estado: 'En proceso', cuenta: `@${clientId}`, formato: 'Video', objetivo: 'Notoriedad', linkDrive: '', notas: 'Pedir diseño', fechaPub: f(20), copy: '' },
      { id: 'c7', titulo: 'Promo gastronómica', plataformas: ['Instagram'], ubicacion: 'Story', eje: 'Comercial', tipo: 'Oferta', estado: 'En revisión', cuenta: `@${clientId}`, formato: 'Story', objetivo: 'Conversión', linkDrive: '', notas: '', fechaPub: f(22), copy: 'Menú especial solo por este mes 🍽️' },
      { id: 'c8', titulo: 'CAC Challenge/trend', plataformas: ['Instagram'], ubicacion: 'Feed', eje: 'Entretenimiento', tipo: 'Viral', estado: 'Aprobado', cuenta: `@${clientId}`, formato: 'Reel', objetivo: 'Alcance', linkDrive: '', notas: '', fechaPub: f(25), copy: '' },
      { id: 'c9', titulo: 'Evento VIP', plataformas: ['Instagram','Facebook'], ubicacion: 'Feed', eje: 'Institucional', tipo: 'Evento', estado: 'Programado', cuenta: `@${clientId}`, formato: 'Imagen', objetivo: 'Notoriedad', linkDrive: '', notas: '', fechaPub: f(28), copy: 'Te esperamos en una noche única ✨' },
    ],
    tareas: [
      { id: 't1', titulo: 'Socio estratégico OTHON', estado: 'En progreso', notas: '', prioridad: 'Alta' },
      { id: 't2', titulo: 'Optimización canales digitales', estado: 'Sin empezar', notas: '9 subtareas', prioridad: 'Media' },
      { id: 't3', titulo: 'Email marketing', estado: 'Sin empezar', notas: '', prioridad: 'Media' },
      { id: 't4', titulo: 'Verificación cuentas IG', estado: 'Sin empezar', notas: '3 pendientes', prioridad: 'Alta' },
      { id: 't5', titulo: 'Deadlines planner outlook', estado: 'En progreso', notas: '', prioridad: 'Baja' },
      { id: 't6', titulo: 'Activación digital conversiones: tracking', estado: 'En progreso', notas: '', prioridad: 'Alta' },
      { id: 't7', titulo: 'Linkedin - Marca empleadora', estado: 'En progreso', notas: '', prioridad: 'Media' },
      { id: 't8', titulo: 'Evento VIP Día del Amigo', estado: 'Listo', notas: '', prioridad: 'Alta' },
      { id: 't9', titulo: 'Template PREMIOS', estado: 'Listo', notas: '', prioridad: 'Media' },
      { id: 't10', titulo: 'Sitio web configuraciones', estado: 'Listo', notas: '', prioridad: 'Alta' },
    ],
    campanas: [
      { id: 'p1', nombre: 'Campaña Awareness Q2', plataforma: 'Meta Ads', estado: 'Activa', presupuesto: 50000, gastado: 32400, impresiones: 125000, alcance: 89000, clics: 3200, cpm: 25.9, ctr: 2.56, fechaInicio: f(1), fechaFin: f(30) },
      { id: 'p2', nombre: 'Retargeting Eventos', plataforma: 'Meta Ads', estado: 'Activa', presupuesto: 20000, gastado: 14800, impresiones: 45000, alcance: 22000, clics: 1800, cpm: 32.9, ctr: 4.0, fechaInicio: f(5), fechaFin: f(25) },
      { id: 'p3', nombre: 'Tráfico Sitio Web', plataforma: 'Google Ads', estado: 'Pausada', presupuesto: 15000, gastado: 15000, impresiones: 67000, alcance: 67000, clics: 2100, cpm: 22.4, ctr: 3.13, fechaInicio: f(1), fechaFin: f(15) },
    ],
    metricas: {
      seguidores_ig: 4820, crecimiento_ig: '+3.2%',
      seguidores_fb: 12400, crecimiento_fb: '+1.1%',
      alcance_mensual: 89000, tasa_engagement: '4.8%',
      publicaciones: 22, impresiones: 210000,
    },
    ideas: [
      { id: 'i1', titulo: 'Video invitación Show Oct', plataformas: ['Instagram','Facebook'], formato: 'Video', notas: 'Confirmar fecha', fechaCreacion: f(2) },
      { id: 'i2', titulo: 'Cumpleaños cliente del mes', plataformas: ['Instagram'], formato: 'Story', notas: '', fechaCreacion: f(5) },
      { id: 'i3', titulo: 'Pozos Millonarios – interacción', plataformas: ['Instagram'], formato: 'Imagen', notas: '', fechaCreacion: f(8) },
    ],
  };

  localStorage.setItem(key, JSON.stringify(defaultData));
  return defaultData;
}

function saveDemoData(clientId, data) {
  localStorage.setItem(`mh_data_${clientId}`, JSON.stringify(data));
}

// ══════════════════════════════════════════════════════════════
//  API pública — todas las funciones verifican DEMO_MODE
// ══════════════════════════════════════════════════════════════

export async function getClientData(clientId) {
  if (DEMO_MODE) return getDemoData(clientId);
  // '_cosmart'/'_personal' son pseudo-clientes internos (Gestión COSMART,
  // Mis Tareas, y ahora Contenidos/Pauta propios de la agencia) -- nunca
  // están en la lista real de clientes (`_clients`), así que pedir su
  // `clientinfo` da 404. No hace falta el dato real, alcanza con un
  // objeto mínimo.
  if (clientId === '_cosmart' || clientId === '_personal') return { id: clientId };
  // Admins usan /admin/clients (lista completa); clientes usan su propio endpoint
  const user = JSON.parse(localStorage.getItem('mh_user') || '{}');
  if (user.role === 'admin') {
    const clients = await api('GET', '/admin/clients');
    return clients.find(c => c.id === clientId) || { id: clientId };
  }
  return api('GET', `/data/${clientId}/clientinfo`);
}

// ── Contenidos ────────────────────────────────────────────────

export async function getContenidos(clientId) {
  if (DEMO_MODE) return getDemoData(clientId).contenidos;
  return api('GET', `/data/${clientId}/contenidos`);
}

// `knownList` es opcional: si quien llama ya tiene la lista completa y
// actualizada en memoria (caso normal -- el caché local siempre refleja
// lo último guardado), se salta el GET previo y ahorra un round-trip
// completo -- guardar pasaba a sentirse lento (~1-2seg) por hacer
// SIEMPRE "traer todo + reescribir todo" aunque ya se tuviera la lista.
export async function saveContenido(clientId, contenido, knownList) {
  if (DEMO_MODE) {
    const data = getDemoData(clientId);
    const idx = data.contenidos.findIndex(c => c.id === contenido.id);
    if (idx >= 0) data.contenidos[idx] = contenido;
    else { contenido.id = 'c' + Date.now(); data.contenidos.push(contenido); }
    saveDemoData(clientId, data);
    return contenido;
  }
  const list = knownList ? [...knownList] : await api('GET', `/data/${clientId}/contenidos`);
  const idx = list.findIndex(c => c.id === contenido.id);
  if (idx >= 0) list[idx] = contenido;
  else { contenido.id = 'c' + Date.now(); list.push(contenido); }
  await api('POST', `/data/${clientId}/contenidos`, list);
  return contenido;
}

export async function saveContenidosBulk(clientId, contenidos) {
  const withIds = contenidos.map((c, i) => ({ ...c, id: 'c' + Date.now() + '_' + i }));
  if (DEMO_MODE) {
    const data = getDemoData(clientId);
    data.contenidos.push(...withIds);
    saveDemoData(clientId, data);
    return withIds;
  }
  const list = await api('GET', `/data/${clientId}/contenidos`);
  list.push(...withIds);
  await api('POST', `/data/${clientId}/contenidos`, list);
  return withIds;
}

// Actualiza contenidos EXISTENTES de una (usado por la importación de
// Excel cuando detecta que una fila ya existe y cambió algo) -- un solo
// GET + POST para todo el lote, en vez de una vuelta al servidor por
// contenido como haría llamar a saveContenido() en loop.
export async function updateContenidosBulk(clientId, actualizaciones) {
  if (DEMO_MODE) {
    const data = getDemoData(clientId);
    actualizaciones.forEach(u => {
      const idx = data.contenidos.findIndex(c => c.id === u.id);
      if (idx >= 0) data.contenidos[idx] = { ...data.contenidos[idx], ...u };
    });
    saveDemoData(clientId, data);
    return data.contenidos.filter(c => actualizaciones.some(u => u.id === c.id));
  }
  const list = await api('GET', `/data/${clientId}/contenidos`);
  actualizaciones.forEach(u => {
    const idx = list.findIndex(c => c.id === u.id);
    if (idx >= 0) list[idx] = { ...list[idx], ...u };
  });
  await api('POST', `/data/${clientId}/contenidos`, list);
  return list.filter(c => actualizaciones.some(u => u.id === c.id));
}

export async function deleteContenido(clientId, id, knownList) {
  if (DEMO_MODE) {
    const data = getDemoData(clientId);
    data.contenidos = data.contenidos.filter(c => c.id !== id);
    saveDemoData(clientId, data);
    return;
  }
  const list = knownList ? [...knownList] : await api('GET', `/data/${clientId}/contenidos`);
  await api('POST', `/data/${clientId}/contenidos`, list.filter(c => c.id !== id));
}

// ── Guiones (repositorio propio, vinculado o no a un contenido) ──

export async function getGuiones(clientId) {
  if (DEMO_MODE) return [];
  return api('GET', `/data/${clientId}/guiones`);
}

export async function saveGuion(clientId, guion, knownList) {
  if (DEMO_MODE) { guion.id = guion.id || 'g' + Date.now(); return guion; }
  const list = knownList ? [...knownList] : await api('GET', `/data/${clientId}/guiones`);
  const idx = list.findIndex(g => g.id === guion.id);
  if (idx >= 0) list[idx] = guion;
  else { guion.id = 'g' + Date.now(); list.push(guion); }
  await api('POST', `/data/${clientId}/guiones`, list);
  return guion;
}

export async function deleteGuion(clientId, id, knownList) {
  if (DEMO_MODE) return;
  const list = knownList ? [...knownList] : await api('GET', `/data/${clientId}/guiones`);
  await api('POST', `/data/${clientId}/guiones`, list.filter(g => g.id !== id));
}

// ── Procesos ──────────────────────────────────────────────────

export async function getProcesos(clientId) {
  if (DEMO_MODE) return [];
  return api('GET', `/data/${clientId}/procesos`);
}

export async function saveProcesos(clientId, lista) {
  if (DEMO_MODE) return;
  await api('POST', `/data/${clientId}/procesos`, lista);
}

// ── Recursos (plantillas/archivos de referencia para todo el equipo) ──
export async function getRecursos(clientId) {
  if (DEMO_MODE) return [];
  const r = await api('GET', `/data/${clientId}/recursos`);
  return Array.isArray(r) ? r : [];
}

export async function saveRecursos(clientId, lista) {
  if (DEMO_MODE) return;
  await api('POST', `/data/${clientId}/recursos`, lista);
}

// ── CRM del cliente (04/11): sus propios contactos interesados, un tablero por etapas ──
export async function getLeadsCliente(clientId) {
  if (DEMO_MODE) return getDemoData(clientId).leads || [];
  return api('GET', `/data/${clientId}/leads`);
}
// ── Prospección del cliente (módulo por categoría: artista). Lista de «búsquedas» propia de cada cliente ──
export async function getBusquedasCliente(clientId) {
  if (DEMO_MODE) return getDemoData(clientId).busquedas || [];
  return api('GET', `/data/${clientId}/busquedas`);
}
export async function saveBusquedasCliente(clientId, lista) {
  if (DEMO_MODE) { const d = getDemoData(clientId); d.busquedas = lista; saveDemoData(clientId, d); return; }
  await api('POST', `/data/${clientId}/busquedas`, lista);
}
// Postulaciones del cliente (módulo por categoría: artista): búsquedas ya activas a las que se postula.
export async function getPostulacionesCliente(clientId) {
  if (DEMO_MODE) return getDemoData(clientId).postulaciones || [];
  return api('GET', `/data/${clientId}/postulaciones`);
}
export async function savePostulacionesCliente(clientId, lista) {
  if (DEMO_MODE) { const d = getDemoData(clientId); d.postulaciones = lista; saveDemoData(clientId, d); return; }
  await api('POST', `/data/${clientId}/postulaciones`, lista);
}
export async function saveLeadsCliente(clientId, lista) {
  if (DEMO_MODE) { const d = getDemoData(clientId); d.leads = lista; saveDemoData(clientId, d); return; }
  await api('POST', `/data/${clientId}/leads`, lista);
}

// ── Tareas ────────────────────────────────────────────────────

export async function getTareas(clientId) {
  if (DEMO_MODE) return getDemoData(clientId).tareas;
  return api('GET', `/data/${clientId}/tareas`);
}

export async function saveTarea(clientId, tarea, knownList) {
  if (DEMO_MODE) {
    const data = getDemoData(clientId);
    const idx = data.tareas.findIndex(t => t.id === tarea.id);
    if (idx >= 0) data.tareas[idx] = tarea;
    else { tarea.id = 't' + Date.now(); data.tareas.push(tarea); }
    saveDemoData(clientId, data);
    return tarea;
  }
  const list = knownList ? [...knownList] : await api('GET', `/data/${clientId}/tareas`);
  const idx = list.findIndex(t => t.id === tarea.id);
  if (idx >= 0) list[idx] = tarea;
  else { tarea.id = 't' + Date.now(); list.push(tarea); }
  await api('POST', `/data/${clientId}/tareas`, list);
  return tarea;
}

export async function saveTareasList(clientId, list) {
  if (DEMO_MODE) {
    const data = getDemoData(clientId);
    data.tareas = list;
    saveDemoData(clientId, data);
    return;
  }
  await api('POST', `/data/${clientId}/tareas`, list);
}

export async function deleteTarea(clientId, id, knownList) {
  if (DEMO_MODE) {
    const data = getDemoData(clientId);
    data.tareas = data.tareas.filter(t => t.id !== id);
    saveDemoData(clientId, data);
    return;
  }
  const list = knownList ? [...knownList] : await api('GET', `/data/${clientId}/tareas`);
  await api('POST', `/data/${clientId}/tareas`, list.filter(t => t.id !== id));
}

// ── Campañas ──────────────────────────────────────────────────

export async function getCampanas(clientId) {
  if (DEMO_MODE) return getDemoData(clientId).campanas;
  return api('GET', `/data/${clientId}/campanas`);
}

export async function saveCampana(clientId, campana) {
  if (DEMO_MODE) {
    const data = getDemoData(clientId);
    const idx = data.campanas.findIndex(c => c.id === campana.id);
    if (idx >= 0) data.campanas[idx] = campana;
    else { campana.id = 'p' + Date.now(); data.campanas.push(campana); }
    saveDemoData(clientId, data);
    return campana;
  }
  const list = await api('GET', `/data/${clientId}/campanas`);
  const idx = list.findIndex(c => c.id === campana.id);
  if (idx >= 0) list[idx] = campana;
  else { campana.id = 'p' + Date.now(); list.push(campana); }
  await api('POST', `/data/${clientId}/campanas`, list);
  return campana;
}

export async function saveCampanasBulk(clientId, campanas) {
  const withIds = campanas.map((c, i) => ({ ...c, id: 'p' + Date.now() + '_' + i }));
  if (DEMO_MODE) {
    const data = getDemoData(clientId);
    data.campanas.push(...withIds);
    saveDemoData(clientId, data);
    return withIds;
  }
  const list = await api('GET', `/data/${clientId}/campanas`);
  list.push(...withIds);
  await api('POST', `/data/${clientId}/campanas`, list);
  return withIds;
}

// ── Métricas ──────────────────────────────────────────────────

export async function getMetricas(clientId) {
  if (DEMO_MODE) return getDemoData(clientId).metricas;
  return api('GET', `/data/${clientId}/metricas`);
}

// ── Home (prioridades + to-do) ────────────────────────────────

export async function getHomeData(clientId) {
  if (DEMO_MODE) {
    const d = getDemoData(clientId);
    return { prioridades: d.prioridades||[], todos: d.todos||[], links: d.links||[], webTareas: d.webTareas||[], logoEmpresa: d.logoEmpresa||'' };
  }
  const home = (await api('GET', `/data/${clientId}/home`)) || {};
  return {
    prioridades: home.prioridades || [],
    todos: home.todos || [],
    links: home.links || [],
    webTareas: home.webTareas || [],
    archivos: home.archivos || [],
    logoEmpresa: home.logoEmpresa || ''
  };
}

export async function saveHomeData(clientId, homeObj) {
  const { prioridades=[], todos=[], links=[], webTareas=[], archivos=[], logoEmpresa='' } = homeObj || {};
  if (DEMO_MODE) {
    const data = getDemoData(clientId);
    data.prioridades = prioridades;
    data.todos = todos;
    data.links = links;
    data.webTareas = webTareas;
    data.archivos = archivos;
    data.logoEmpresa = logoEmpresa;
    saveDemoData(clientId, data);
    return;
  }
  await api('POST', `/data/${clientId}/home`, { prioridades, todos, links, webTareas, archivos, logoEmpresa });
}

// ── Plan de ejecución (página privada por cliente) ─────────────

export async function getPlan(clientId) {
  if (DEMO_MODE) return { html: '' };
  const plan = await api('GET', `/data/${clientId}/plan`);
  return (plan && plan.html) ? plan : { html: '' };
}

export async function savePlan(clientId, html) {
  if (DEMO_MODE) { alert('En modo demo no se puede guardar el plan real.'); return; }
  return api('POST', `/data/${clientId}/plan`, { html });
}

// ── Planes de campaña dentro de Pauta Digital ──────────────────
// Índice (id, título, fechas; SIN el html) en `planesPauta`; el html de cada plan
// aparte en `planpauta-<id>` para que la lista cargue rápido. Claude también los
// puede crear/editar por el conector del Hub con esas mismas rutas.
export async function getPlanesPauta(clientId) {
  if (DEMO_MODE) return [];
  const r = await api('GET', `/data/${clientId}/planesPauta`);
  return Array.isArray(r) ? r : [];
}
export async function savePlanesPauta(clientId, lista) {
  if (DEMO_MODE) { alert('En modo demo no se pueden guardar planes reales.'); return; }
  return api('POST', `/data/${clientId}/planesPauta`, lista);
}
export async function getPlanPautaHtml(clientId, id) {
  if (DEMO_MODE) return '';
  const r = await api('GET', `/data/${clientId}/planpauta-${id}`);
  return (r && r.html) || '';
}
export async function savePlanPautaHtml(clientId, id, html) {
  if (DEMO_MODE) return;
  return api('POST', `/data/${clientId}/planpauta-${id}`, { html });
}

// ── Reportes mensuales (uno por mes, el cliente navega entre meses) ──
// El índice (mes + fecha de subida, SIN el html) se carga siempre al
// entrar al Hub, para saber si mostrar el nav y qué meses hay. El html de
// cada mes (puede ser pesado -- un reporte exportado con estilos/gráficos)
// se pide aparte, solo cuando de verdad se quiere ver o reemplazar ese
// mes -- si no, cargar el Hub entero se ponía lento a medida que se
// acumulan meses.

export async function getReportesIndice(clientId) {
  if (DEMO_MODE) return [];
  const indice = await api('GET', `/data/${clientId}/reportes`);
  return Array.isArray(indice) ? indice : [];
}

export async function saveReportesIndice(clientId, indice) {
  if (DEMO_MODE) { alert('En modo demo no se pueden guardar reportes reales.'); return; }
  return api('POST', `/data/${clientId}/reportes`, indice);
}

export async function getReporteHtml(clientId, mes) {
  if (DEMO_MODE) return '';
  const r = await api('GET', `/data/${clientId}/reporte-${mes}`);
  return (r && r.html) || '';
}

export async function saveReporteHtml(clientId, mes, html) {
  if (DEMO_MODE) { alert('En modo demo no se pueden guardar reportes reales.'); return; }
  return api('POST', `/data/${clientId}/reporte-${mes}`, { html });
}

// ── Borrador de grilla de Instagram (pendiente de aprobación) ────
// Pedido de Vaneh (13/09). Se carga aparte de loadAllData() -- recién
// cuando se entra a esta pestaña puntual, no en la carga general del
// Hub -- porque puede traer imágenes pesadas (portadas armadas a mano)
// y "no puede tardar más de 1 segundo en cargar" el resto del panel.
export async function getFeedBorrador(clientId) {
  if (DEMO_MODE) return { celdas: [], colorMarca: '#111111' };
  const r = await api('GET', `/data/${clientId}/feed-borrador`);
  return (r && Array.isArray(r.celdas)) ? r : { celdas: [], colorMarca: '#111111' };
}

export async function saveFeedBorrador(clientId, borrador) {
  if (DEMO_MODE) { alert('En modo demo no se puede guardar el borrador real.'); return; }
  return api('POST', `/data/${clientId}/feed-borrador`, borrador);
}

// ── Archivos subidos (R2) ────────────────────────────────────

export async function uploadArchivo(clientId, file) {
  if (DEMO_MODE) { alert('En modo demo no se pueden subir archivos reales.'); throw new Error('Modo demo'); }
  const fd = new FormData();
  fd.append('file', file);
  const res = await fetch(`${WORKER_URL}/archivo-upload/${encodeURIComponent(clientId)}`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${getSessionToken()}` },
    body: fd,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Error al subir el archivo');
  return data;
}

// Borra el archivo de R2 y libera su espacio en la cuota de la agencia.
// Falla en silencio: si no se pudo, el archivo queda huérfano pero la lista ya no lo muestra.
export async function borrarArchivoR2(clientId, key) {
  if (DEMO_MODE || !key) return;
  try {
    await fetch(`${WORKER_URL}/archivo-file/${encodeURIComponent(clientId)}/${encodeURIComponent(key)}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${getSessionToken()}` },
    });
  } catch (e) {}
}

// Uso de almacenamiento de la agencia (cuota gratis + packs pagos).
export async function getAlmacenamiento() {
  if (DEMO_MODE) return null;
  return api('GET', '/almacenamiento');
}

// Espacio extra del CLIENTE (paga directo: MP en pesos o PayPal en USD).
export async function getAlmacenamientoCliente() { return DEMO_MODE ? null : api('GET', '/almacenamiento/cliente'); }
export async function pagarEspacioMP(cardToken, docType, docNumber) { return api('POST', '/almacenamiento/cliente/mp', { cardToken, docType, docNumber }); }
export async function planPaypalEspacio() { return api('POST', '/almacenamiento/cliente/paypal/plan', {}); }
export async function confirmarPaypalEspacio(subscriptionID) { return api('POST', '/almacenamiento/cliente/paypal/confirmar', { subscriptionID }); }
export async function cancelarEspacioCliente() { return api('POST', '/almacenamiento/cliente/cancelar', {}); }

export async function setPacksAlmacenamiento(packs) {
  return api('POST', '/almacenamiento/packs', { packs });
}

// Visor de archivos DENTRO de la app (27/11, Vaneh: "no tengo botón de descarga"): antes el archivo se abría suelto en una
// ventana nueva, sin ningún botón (y en la app instalada no había cómo volver ni descargarlo). Ahora se ve en la misma pantalla,
// con Descargar y Cerrar. Sirve para imágenes, videos, audios y PDF; el resto se descarga.
const _nombreArchivo = f => String(f || 'archivo').split('/').pop() || 'archivo';
function _tipoVisor(mime, nombre) {
  const m = String(mime || '').toLowerCase(), n = String(nombre || '').toLowerCase();
  if (m.startsWith('image/') || /\.(jpe?g|png|gif|webp|avif|bmp|svg)$/.test(n)) return 'imagen';
  if (m.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/.test(n)) return 'video';
  if (m.startsWith('audio/') || /\.(mp3|wav|m4a|ogg)$/.test(n)) return 'audio';
  if (m === 'application/pdf' || /\.pdf$/.test(n)) return 'pdf';
  return 'otro';
}
export function mostrarVisorArchivo({ url, nombre, mime, alCerrar } = {}) {
  document.getElementById('hubVisorArchivo')?.remove();
  const corto = _nombreArchivo(nombre);
  const ov = document.createElement('div');
  ov.id = 'hubVisorArchivo'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.93);display:flex;flex-direction:column;';
  const btn = 'border:none;border-radius:8px;padding:0 14px;min-height:40px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-decoration:none;';
  ov.innerHTML = '<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;padding-top:max(10px,env(safe-area-inset-top));background:rgba(0,0,0,.5);">'
    + '<span id="hubVisorNombre" style="flex:1;min-width:0;color:#fff;font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></span>'
    + `<a id="hubVisorDescargar" style="${btn}background:#1A4DAA;color:#fff;" href="#">Descargar</a>`
    + `<button type="button" id="hubVisorCerrar" style="${btn}background:#fff;color:#111;">Cerrar</button></div>`
    + '<div id="hubVisorCuerpo" style="flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:auto;padding:10px;"></div>';
  document.body.appendChild(ov);
  ov.querySelector('#hubVisorNombre').textContent = corto;
  const cuerpo = ov.querySelector('#hubVisorCuerpo');
  const cerrar = () => { ov.remove(); document.removeEventListener('keydown', esc); if (alCerrar) alCerrar(); };
  const esc = e => { if (e.key === 'Escape') cerrar(); };
  document.addEventListener('keydown', esc);
  ov.querySelector('#hubVisorCerrar').onclick = cerrar;
  cuerpo.addEventListener('click', e => { if (e.target === cuerpo) cerrar(); });
  const desc = ov.querySelector('#hubVisorDescargar');
  const ponerContenido = (u, mm) => {
    desc.href = u; desc.setAttribute('download', corto);
    const t = _tipoVisor(mm, corto);
    if (t === 'imagen') cuerpo.innerHTML = '<img alt="" style="max-width:100%;max-height:100%;object-fit:contain;border-radius:6px;">';
    else if (t === 'video') cuerpo.innerHTML = '<video controls playsinline style="max-width:100%;max-height:100%;border-radius:6px;background:#000;"></video>';
    else if (t === 'audio') cuerpo.innerHTML = '<audio controls style="width:min(100%,480px);"></audio>';
    else if (t === 'pdf') cuerpo.innerHTML = '<iframe title="PDF" style="width:100%;height:100%;border:0;background:#fff;border-radius:6px;"></iframe>';
    else cuerpo.innerHTML = '<div style="color:#fff;text-align:center;font-size:14px;line-height:1.6;max-width:320px;">Este tipo de archivo no se puede ver acá.<br>Tocá <strong>Descargar</strong> para guardarlo.</div>';
    const el = cuerpo.firstElementChild;
    if (el && el.tagName !== 'DIV') el.src = u;
  };
  if (url) ponerContenido(url, mime);
  else { cuerpo.innerHTML = '<div style="color:#fff;font-size:14px;">Cargando…</div>'; desc.style.opacity = '.4'; desc.style.pointerEvents = 'none'; }
  return { cerrar, mostrar: (u, mm) => { desc.style.opacity = ''; desc.style.pointerEvents = ''; ponerContenido(u, mm); } };
}

export async function abrirArchivo(clientId, key, filename) {
  const visor = mostrarVisorArchivo({ nombre: filename });
  let url;
  try {
    const res = await fetch(`${WORKER_URL}/archivo-file/${encodeURIComponent(clientId)}/${encodeURIComponent(key)}`, {
      headers: { 'Authorization': `Bearer ${getSessionToken()}` },
    });
    if (!res.ok) throw new Error('No se pudo descargar el archivo');
    const blob = await res.blob();
    url = URL.createObjectURL(blob);
    visor.mostrar(url, blob.type);
    const ov = document.getElementById('hubVisorArchivo');
    if (ov) new MutationObserver((_, ob) => { if (!document.getElementById('hubVisorArchivo')) { URL.revokeObjectURL(url); ob.disconnect(); } }).observe(document.body, { childList: true });
  } catch (e) {
    visor.cerrar();
    throw e;
  }
}

// Para mostrar inline (miniatura o lightbox) un archivo subido a R2 --
// a diferencia de abrirArchivo() no abre pestaña ni descarga, solo
// devuelve una URL de blob usable en un <img src>. El endpoint necesita
// el Authorization header, así que no se puede apuntar un <img> directo
// a /archivo-file/... -- hay que traerlo como blob primero.
export async function getArchivoBlobUrl(clientId, key) {
  const res = await fetch(`${WORKER_URL}/archivo-file/${encodeURIComponent(clientId)}/${encodeURIComponent(key)}`, {
    headers: { 'Authorization': `Bearer ${getSessionToken()}` },
  });
  if (!res.ok) throw new Error('No se pudo cargar la imagen');
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

// ── Ideas ─────────────────────────────────────────────────────

// `tipo`: 'ideas' = ideas del cliente / de la agencia (sección Ideas del admin);
// 'ideasContenido' = Banco de ideas de CONTENIDOS PROPIOS de la agencia. Son cosas distintas y se guardan
// por separado (Vaneh, 22/10) -- ver migrarIdeasContenidoPropias().
export async function getIdeas(clientId, tipo = 'ideas') {
  if (DEMO_MODE) return getDemoData(clientId).ideas;
  return api('GET', `/data/${clientId}/${tipo}`);
}

export async function saveIdea(clientId, idea, knownList, tipo = 'ideas') {
  if (DEMO_MODE) {
    const data = getDemoData(clientId);
    const idx = data.ideas.findIndex(i => i.id === idea.id);
    if (idx >= 0) data.ideas[idx] = idea;
    else { idea.id = 'i' + Date.now(); data.ideas.push(idea); }
    saveDemoData(clientId, data);
    return idea;
  }
  const list = knownList ? [...knownList] : await api('GET', `/data/${clientId}/${tipo}`);
  const idx = list.findIndex(i => i.id === idea.id);
  if (idx >= 0) list[idx] = idea;
  else { idea.id = 'i' + Date.now(); list.push(idea); }
  await api('POST', `/data/${clientId}/${tipo}`, list);
  return idea;
}

// Lista genérica por tipo (ej. 'productos' del Inventario): se lee y se guarda COMPLETA en un solo pedido.
export async function getListaTipo(clientId, tipo) {
  if (DEMO_MODE) return [];
  const r = await api('GET', `/data/${clientId}/${tipo}`);
  return Array.isArray(r) ? r : [];
}
export async function saveListaTipo(clientId, tipo, lista) {
  if (DEMO_MODE) return { ok: true };
  return api('POST', `/data/${clientId}/${tipo}`, lista);
}

export async function deleteIdea(clientId, id, knownList, tipo = 'ideas') {
  if (DEMO_MODE) {
    const data = getDemoData(clientId);
    data.ideas = data.ideas.filter(i => i.id !== id);
    saveDemoData(clientId, data);
    return;
  }
  const list = knownList ? [...knownList] : await api('GET', `/data/${clientId}/${tipo}`);
  await api('POST', `/data/${clientId}/${tipo}`, list.filter(i => i.id !== id));
}

// Hasta el 22/10 el Banco de ideas de Contenidos propios y las Ideas de la agencia compartían la misma lista
// (`_cosmart/ideas`) y se veían mezcladas. Las del banco de contenidos siempre traen `plataformas` (array);
// las de la agencia nunca. Esta función pasa las primeras a `ideasContenido` -- primero copia, después borra
// de la lista vieja, así nunca se pierde nada -- y es idempotente (si no hay nada para mover, no escribe).
export async function migrarIdeasContenidoPropias(clientId) {
  if (DEMO_MODE) return;
  const legacy = await api('GET', `/data/${clientId}/ideas`);
  const arr = Array.isArray(legacy) ? legacy : [];
  const mover = arr.filter(i => Array.isArray(i.plataformas));
  if (!mover.length) return;
  const actuales = await api('GET', `/data/${clientId}/ideasContenido`);
  const base = Array.isArray(actuales) ? actuales : [];
  const ids = new Set(base.map(i => i.id));
  await api('POST', `/data/${clientId}/ideasContenido`, [...base, ...mover.filter(i => !ids.has(i.id))]);
  await api('POST', `/data/${clientId}/ideas`, arr.filter(i => !Array.isArray(i.plataformas)));
}

export async function deleteCampana(clientId, id) {
  if (DEMO_MODE) {
    const data = getDemoData(clientId);
    data.campanas = data.campanas.filter(c => c.id !== id);
    saveDemoData(clientId, data);
    return;
  }
  const list = await api('GET', `/data/${clientId}/campanas`);
  await api('POST', `/data/${clientId}/campanas`, list.filter(c => c.id !== id));
}

export async function saveMetricasData(clientId, metricas) {
  if (DEMO_MODE) {
    const data = getDemoData(clientId);
    data.metricas = metricas;
    saveDemoData(clientId, data);
    return;
  }
  await api('POST', `/data/${clientId}/metricas`, metricas);
}

// ── Admin ─────────────────────────────────────────────────────

export async function getAllClients() {
  if (DEMO_MODE) {
    return [
      { id: 'slots', nombre: 'Slots!', email: 'slots@demo.com', instagram: '@wildeslots', activo: true },
      { id: 'domo',  nombre: 'DOMO',   email: 'domo@demo.com',  instagram: '@domobsa',    activo: true },
    ];
  }
  return api('GET', '/admin/clients');
}

export async function reorderClients(orden) {
  if (DEMO_MODE) return;
  return api('POST', '/admin/clients/reorder', { orden });
}

export async function createClient(clientData) {
  if (DEMO_MODE) {
    alert('Para crear clientes reales configurá el worker primero (editá js/firebase.js con la URL).');
    return;
  }
  return api('POST', '/admin/clients', clientData);
}

export async function createColaborador(data) {
  if (DEMO_MODE) {
    alert('Para crear colaboradores reales configurá el worker primero (editá js/firebase.js con la URL).');
    return;
  }
  return api('POST', '/admin/colaboradores', data);
}

export async function getColaboradores() {
  if (DEMO_MODE) return [];
  return api('GET', '/admin/colaboradores');
}

// Equipo completo (admin + colaboradores) -- a diferencia de getColaboradores()
// (admin-only), esta la puede llamar cualquiera del equipo. Se usa para
// poblar los selectores de "asignar a"/@menciones en tareas internas, donde
// un colaborador también necesita ver al admin en la lista.
export async function getEquipo() {
  if (DEMO_MODE) return [];
  return api('GET', '/admin/equipo');
}

export async function updateColaborador(email, updates) {
  if (DEMO_MODE) { alert('En modo demo no se pueden editar colaboradores reales.'); return; }
  return api('PATCH', `/admin/colaboradores/${encodeURIComponent(email)}`, updates);
}

export async function deleteColaborador(email) {
  if (DEMO_MODE) { alert('En modo demo no se pueden eliminar colaboradores reales.'); return; }
  return api('DELETE', `/admin/colaboradores/${encodeURIComponent(email)}`);
}

export async function getInformes() {
  if (DEMO_MODE) return [];
  return api('GET', '/admin/informes');
}

export async function aprobarInforme(id) {
  if (DEMO_MODE) { alert('En modo demo no se pueden aprobar informes reales.'); return; }
  return api('POST', `/admin/informes/${encodeURIComponent(id)}/aprobar`);
}

export async function desaprobarInforme(id) {
  if (DEMO_MODE) { alert('En modo demo no se pueden desaprobar informes reales.'); return; }
  return api('POST', `/admin/informes/${encodeURIComponent(id)}/desaprobar`);
}

export async function eliminarInforme(id) {
  if (DEMO_MODE) { alert('En modo demo no se pueden eliminar informes reales.'); return; }
  return api('DELETE', `/admin/informes/${encodeURIComponent(id)}`);
}

export async function generarInformesManual(mes, anio, clientId) {
  if (DEMO_MODE) { alert('En modo demo no se pueden generar informes reales.'); return { generados: 0 }; }
  return api('POST', '/admin/informes/generar', { mes, anio, clientId });
}

export async function previewResumenEquipo(dias = 30) {
  if (DEMO_MODE) return { desde: '', hasta: '', tituloPeriodo: '', resumenes: [] };
  return api('GET', `/admin/resumen-equipo/preview?dias=${dias}`);
}

export async function enviarResumenEquipoManual(dias = 30) {
  if (DEMO_MODE) { alert('En modo demo no se puede enviar el resumen real.'); return { enviados: 0 }; }
  return api('POST', '/admin/resumen-equipo/enviar', { dias });
}

export async function getEmailStats(dias = 30) {
  if (DEMO_MODE) return { desde: '', hasta: '', porCampana: [], demografiaEuforia: null };
  return api('GET', `/admin/email-stats?dias=${dias}`);
}

export async function getEmailRegistro(dias = 7) {
  if (DEMO_MODE) return { rangoDesde: '', rangoHasta: '', total: 0, envios: [] };
  return api('GET', `/admin/email-registro?dias=${dias}`);
}

// Proxy a la config de la campaña "Marketing + IA de 0 a 100" (Training) --
// el Hub reenvía server-to-server con su propio secret, nunca expone la
// clave de cosmart-training-core al browser. Solo COSMART.
export async function getEmkConfig() {
  if (DEMO_MODE) return { activo: false, dryRun: true, venta: true, ediciones: [] };
  return api('GET', '/admin/emk-config');
}
export async function setEmkConfig(parcial) {
  if (DEMO_MODE) return { ok: true };
  return api('PUT', '/admin/emk-config', parcial);
}

export async function saveClientData(clientId, data) {
  if (DEMO_MODE) {
    const demo = getDemoData(clientId);
    demo.client = { ...demo.client, ...data };
    saveDemoData(clientId, demo);
    return demo.client;
  }
  return api('POST', `/admin/clients/${clientId}`, data);
}

// ── Agencias (multi-tenant, solo super-admin COSMART) ───────────

export async function getAgencias() {
  if (DEMO_MODE) return [];
  return api('GET', '/superadmin/agencias');
}

export async function updateAgencia(agencyId, updates) {
  if (DEMO_MODE) return;
  return api('POST', `/superadmin/agencias/${agencyId}`, updates);
}

export async function getPrecioMP() {
  if (DEMO_MODE) return { mensualARS: 0, anualARS: 0 };
  return api('GET', '/superadmin/precio-mp');
}

export async function setPrecioMP(mensualARS, anualARS, porColaboradorARS) {
  if (DEMO_MODE) return;
  return api('POST', '/superadmin/precio-mp', { mensualARS, anualARS, porColaboradorARS });
}

// ── Asistente Claude (propio de cada agencia) ────────────────────
export async function getClaudeConfig() {
  if (DEMO_MODE) return { configurada: false };
  return api('GET', '/admin/claude-config');
}

export async function setClaudeApiKey(apiKey) {
  if (DEMO_MODE) { alert('En modo demo no se puede guardar la clave real.'); return { configurada: false }; }
  return api('POST', '/admin/claude-config', { apiKey });
}

// Verticales/proyectos propios de una agencia (COSMART incluida desde el
// 28/09) -- ver comentario en el worker (handleGetVerticales/handleSetVerticales).
export async function getVerticalesAgencia() {
  if (DEMO_MODE) return [];
  const r = await api('GET', '/admin/verticales');
  return r?.verticales || [];
}

export async function setVerticalesAgencia(verticales) {
  if (DEMO_MODE) return { verticales: [] };
  return api('POST', '/admin/verticales', { verticales });
}

// ── Notificaciones push (29/09) ──────────────────────────────────────
export async function suscribirPush(subscription) {
  if (DEMO_MODE) return { ok: true };
  return api('POST', '/push/subscribe', subscription);
}

export async function desuscribirPush() {
  if (DEMO_MODE) return { ok: true };
  return api('POST', '/push/unsubscribe', {});
}

export async function probarPush() {
  if (DEMO_MODE) return { ok: true };
  return api('POST', '/push/test', {});
}

// ── Conector de Claude (OAuth por usuario, ver js/claude-conector.js y worker) ──
export async function getClaudeEstado() { return api('GET', '/claude/estado'); }
export async function revocarConexionClaude(id) { return api('DELETE', `/claude/conexiones/${encodeURIComponent(id)}`); }
export async function getClaudeAcceso() { return api('GET', '/admin/claude-acceso'); }
export async function setClaudeAcceso(email, cambios) { return api('PUT', '/admin/claude-acceso', { email, ...(typeof cambios === 'boolean' ? { habilitado: cambios } : cambios) }); }
// Asistente Claude con herramientas (usa la API key de la dueña; ver worker agente-claude.js).
export async function getAgenteEstado() { return api('GET', '/ai/agente/estado'); }
export async function agenteClaude(cuerpo) { return api('POST', '/ai/agente', cuerpo); }

// ── Integración ChatGPT (solo lectura, clave propia -- ver worker) ──
export async function getIntegracionesChatGPT() {
  if (DEMO_MODE) return { integraciones: [] };
  return api('GET', '/admin/integraciones/chatgpt');
}

export async function crearIntegracionChatGPT(nombre, alcance = 'lectura') {
  if (DEMO_MODE) { alert('En modo demo no se puede crear una clave real.'); return null; }
  return api('POST', '/admin/integraciones/chatgpt', { nombre, alcance });
}

export async function revocarIntegracionChatGPT(id) {
  if (DEMO_MODE) return { ok: true };
  return api('DELETE', `/admin/integraciones/chatgpt/${encodeURIComponent(id)}`);
}

export async function preguntarClaude(mensaje, historial, incluirDatos) {
  if (DEMO_MODE) return { respuesta: 'En modo demo el asistente no está conectado.' };
  return api('POST', '/ai/preguntar', { mensaje, historial, incluirDatos });
}

// ── Cuentas publicitarias propias de la agencia (Meta/Google/TikTok/LinkedIn) ──
export async function getCuentasPubAgencia() {
  if (DEMO_MODE) return {};
  return api('GET', '/admin/cuentas-publicitarias');
}

export async function setCuentasPubAgencia(cuentas) {
  if (DEMO_MODE) return { ok: true };
  return api('POST', '/admin/cuentas-publicitarias', cuentas);
}

// ── Webhook saliente hacia el CRM propio de la agencia ────────────
export async function getWebhookConfig() {
  if (DEMO_MODE) return { webhookUrl: '' };
  return api('GET', '/admin/webhook-config');
}

export async function setWebhookConfig(webhookUrl) {
  if (DEMO_MODE) return { ok: true };
  return api('POST', '/admin/webhook-config', { webhookUrl });
}

// ── CRM de leads potenciales ───────────────────────────────────────
export async function getLeads() {
  if (DEMO_MODE) return [];
  return api('GET', '/admin/leads');
}

// ── Newsletter de COSMART: suscriptores y reporte mensual (29/10) ──
export async function getNewsletterMetricas(mes) {
  if (DEMO_MODE) return { ok: true, mes, activos: 0, total: 0, bajasTotal: 0, altasMes: 0, bajasMes: 0, netoMes: 0, serie: [], porFuenteMes: {}, porFuenteActivos: {} };
  return api('GET', `/admin/newsletter?mes=${encodeURIComponent(mes)}`);
}

// ── Panel de ventas (VAMA Academy / Training, 11/10) ──────────────
export async function getVentasPanel(mes) {
  if (DEMO_MODE) return { ok: true, mes, ventas: [] };
  return api('GET', `/admin/ventas-panel?mes=${encodeURIComponent(mes)}`);
}
export async function getVentasPanelMeses() {
  if (DEMO_MODE) return { ok: true, meses: [] };
  return api('GET', '/admin/ventas-panel/meses');
}
export async function getVentasPanelConfig(vertical, mes) {
  if (DEMO_MODE) return { meta: 30, gastoAnuncios: 0, retencionMP: 0 };
  return api('GET', `/admin/ventas-panel/config?vertical=${encodeURIComponent(vertical)}&mes=${encodeURIComponent(mes)}`);
}
export async function setVentasPanelConfig(vertical, mes, parcial) {
  if (DEMO_MODE) return { ok: true };
  return api('PUT', `/admin/ventas-panel/config?vertical=${encodeURIComponent(vertical)}&mes=${encodeURIComponent(mes)}`, parcial);
}

// Alta manual de Hábitos BienSmart por transferencia (02/01/2027): core manda el mail con el link de registro y anota la venta
export async function otorgarAccesoBienSmart(email, monto) {
  if (DEMO_MODE) return { ok: true };
  return api('POST', '/admin/ventas-panel/otorgar', { email, monto });
}

// ── Visitas de todos los sitios (12/11) ──
export async function getVisitas(dias) {
  if (DEMO_MODE) return { ok: true, periodo_dias: dias, total: { visitas: 0, unicos: 0 }, sitios: [] };
  return api('GET', `/admin/visitas?dias=${encodeURIComponent(dias)}`);
}

// ── Transcriptor de reels (27/11) ──
// Pedido directo (sin la cola offline: no tiene sentido reintentar una transcripción más tarde) y con hasta 2 min de espera:
// bajar el reel + transcribir tarda más que los 20 s que espera api().
async function pedidoLargo(path, body) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 120000);
  try {
    const res = await fetch(WORKER_URL + path, { method: 'POST', headers: { Authorization: 'Bearer ' + getSessionToken(), 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || 'No se pudo completar. Probá de nuevo.');
    return d;
  } catch (e) {
    throw e.name === 'AbortError' ? new Error('Tardó demasiado. Probá de nuevo en un rato.') : e;
  } finally { clearTimeout(t); }
}
// Usos del proveedor que descarga los reels en el ciclo actual: { usados, limite, desde, reinicia }.
export async function usoTranscriptor() {
  if (DEMO_MODE) return null;
  return api('GET', '/admin/transcribir/uso');
}
// Transcriptor de clientes y agencias externas: con clientId se usa la clave de RapidAPI propia (del cliente o de su agencia).
const rutaTr = (clientId, accion, legado) => clientId ? '/transcriptor/' + encodeURIComponent(clientId) + '/' + accion : legado;
export async function estadoTranscriptor(clientId) {
  if (DEMO_MODE) return null;
  return api('GET', rutaTr(clientId, 'estado'));
}
export async function guardarClaveTranscriptor(clientId, clave, ambito) {
  return api('POST', rutaTr(clientId, 'clave'), { clave, ambito });
}
// Cola de transcripción en el servidor: procesa de a un reel sin que haga falta tener la pestaña abierta.
export async function colaTranscripcion(links) {
  if (DEMO_MODE) return { ok: true, nuevos: 0, completar: 0, duplicados: [] };
  return api('POST', '/admin/transcribir/cola', { links });
}
export async function estadoColaTranscripcion() {
  if (DEMO_MODE) return { pendientes: 0, listos: 0, errores: 0, pausa: '', items: [] };
  return api('GET', '/admin/transcribir/cola');
}
export async function accionColaTranscripcion(accion) {
  if (DEMO_MODE) return { ok: true };
  return api('POST', '/admin/transcribir/cola/' + accion, {});
}
// Baja el video original del reel (para ver cómo está editado). Devuelve un Blob; no se guarda en ningún lado.
export async function descargarVideoReel(url, nombre, clientId) {
  if (DEMO_MODE) throw new Error('No disponible en modo demo.');
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 180000);
  try {
    const res = await fetch(WORKER_URL + rutaTr(clientId, 'video', '/admin/transcribir/video'), { method: 'POST', headers: { Authorization: 'Bearer ' + getSessionToken(), 'Content-Type': 'application/json' }, body: JSON.stringify({ url, nombre }), signal: ctl.signal });
    if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || 'No se pudo bajar el video.'); }
    return await res.blob();
  } catch (e) {
    throw e.name === 'AbortError' ? new Error('Tardó demasiado. Probá de nuevo en un rato.') : e;
  } finally { clearTimeout(t); }
}
export async function transcribirReel(url, clientId) {
  if (DEMO_MODE) return { ok: true, texto: 'Texto de ejemplo', idioma: 'en' };
  return pedidoLargo(rutaTr(clientId, 'transcribir', '/admin/transcribir'), { url });
}
export async function traducirTexto(texto, de, clientId) {
  if (DEMO_MODE) return { ok: true, texto: 'Texto de ejemplo' };
  const r = await pedidoLargo(rutaTr(clientId, 'traducir', '/admin/traducir'), { texto, de });
  return r && r.texto ? { ...r, texto: espaciarOraciones(r.texto) } : r;
}

// Parte un texto largo en párrafos (de 2 a 3 oraciones) para leerlo mejor.
export function ordenarTexto(t) {
  const oraciones = espaciarOraciones(t).replace(/[ \t]*\n[ \t]*/g, ' ').trim().split(/(?<=[.!?…])\s+/).filter(Boolean);
  const parrafos = []; let actual = [], largo = 0;
  oraciones.forEach(o => { actual.push(o); largo += o.length; if (actual.length >= 3 || (actual.length >= 2 && largo >= 300)) { parrafos.push(actual); actual = []; largo = 0; } });
  if (actual.length) { if (actual.length === 1 && parrafos.length) parrafos[parrafos.length - 1].push(actual[0]); else parrafos.push(actual); } // nunca un párrafo de una sola oración
  return parrafos.map(p => p.join(' ')).join('\n\n');
}
// Guion nuevo: 7 renglones libres arriba (para gancho, notas, etc.) y después el texto en párrafos.
export function guionConEspacio(t) { return '\n'.repeat(7) + ordenarTexto(t); }

// La traducción por tramos llega pegada ("rica.La primera"): se separa cada oración con un espacio.
export function espaciarOraciones(t) {
  return String(t || '').replace(/([.!?…])(?=[A-ZÁÉÍÓÚÑ¿¡])/g, '$1 ');
}

// Devuelve el texto en español: si el idioma detectado ya es español lo deja igual; si no, lo traduce primero.
// Sin idioma detectado no se traduce (se evita "traducir" un texto que ya está en español como si fuera inglés).
const IDIOMAS_TRAD = { en: 'english', pt: 'portuguese', fr: 'french', it: 'italian', de: 'german', ca: 'catalan', ja: 'japanese', ko: 'korean', zh: 'chinese', ru: 'russian', ar: 'arabic', nl: 'dutch', pl: 'polish', tr: 'turkish', hi: 'hindi' };
export async function textoEnEspanol(texto, idioma, clientId) {
  const id = String(idioma || '').trim().toLowerCase();
  if (!id || /^(es|spa)/.test(id)) return { texto, traducido: false };
  const r = await traducirTexto(texto, IDIOMAS_TRAD[id] || id, clientId);
  if (!r || !r.texto) throw new Error('No se pudo traducir el texto al español.');
  return { texto: r.texto, traducido: true };
}

// Link de lectura al Plan de ejecución (sin login): ver plan-link.js en marketing-hub.
export async function getPlanLink(clientId) { return api('GET', `/plan-link/${clientId}`); }
export async function crearPlanLink(clientId, permanente = false) { return api('POST', `/plan-link/${clientId}`, { permanente }); }
export async function quitarPlanLink(clientId) { return api('DELETE', `/plan-link/${clientId}`); }

export async function saveLead(lead) {
  if (DEMO_MODE) return { ok: true };
  return api('POST', '/admin/leads', lead);
}

// Seguimiento comercial de los leads (22/12): eventos registrados a mano, «a quién le escribo hoy» y resumen del embudo. Nada de esto envía mensajes.
// ── WhatsApp Business en el CRM (bandeja): nada se envía solo, solo cuando una persona aprieta «Enviar» ──
export async function waEstado() { return rawApi('GET', '/admin/whatsapp'); }
export async function waGuardarConfig(body) { return rawApi('POST', '/admin/whatsapp/config', body); }
export async function waBorrarConfig() { return rawApi('DELETE', '/admin/whatsapp/config'); }
export async function waConversaciones() { return rawApi('GET', '/admin/whatsapp/conversaciones'); }
export async function waConversacion(id) { return rawApi('GET', `/admin/whatsapp/conversaciones/${encodeURIComponent(id)}`); }
export async function waLeido(id) { return rawApi('POST', `/admin/whatsapp/conversaciones/${encodeURIComponent(id)}/leido`, {}); }
export async function waEnviar(id, texto) { return rawApi('POST', `/admin/whatsapp/conversaciones/${encodeURIComponent(id)}/enviar`, { texto }); }
export async function waArchivo(mediaId) {   // archivo que mandó la persona (se baja con la sesión del admin, no es un link público)
  const r = await fetch(WORKER_URL + '/admin/whatsapp/media/' + encodeURIComponent(mediaId), { headers: { Authorization: `Bearer ${getSessionToken()}` } });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || 'No se pudo bajar el archivo (' + r.status + ')'); }
  return r.blob();
}
export async function eventoLead(id, body) { if (DEMO_MODE) return { ok: true }; return rawApi('POST', `/admin/leads/${encodeURIComponent(id)}/evento`, body); }
export async function getLeadsCola(q = {}) { if (DEMO_MODE) return { items: [], sinAccion: [], totales: {} }; const p = new URLSearchParams(); Object.entries(q).forEach(([k, v]) => { if (v) p.set(k, v); }); return rawApi('GET', '/admin/leads/cola' + (p.toString() ? '?' + p : '')); }
export async function getEmbudoCompleto(q = {}) { if (DEMO_MODE) return { hitos: {}, eventos: {}, conversion: {}, brechas: {} }; return rawApi('GET', '/admin/leads/embudo-completo?' + new URLSearchParams(Object.fromEntries(Object.entries(q).filter(([, v]) => v)))); }
export async function getLeadsConfig() { if (DEMO_MODE) return { revisionPresupuestoDias: [2, 7] }; return rawApi('GET', '/admin/leads/config'); }
export async function setLeadsConfig(c) { return rawApi('PUT', '/admin/leads/config', c); }
export async function getLeadsHoy() { if (DEMO_MODE) return { items: [], total: 0 }; return rawApi('GET', '/admin/leads/hoy'); }
export async function getEmbudoLeads(desde, hasta) { if (DEMO_MODE) return { hitos: {} }; return rawApi('GET', '/admin/leads/embudo?' + new URLSearchParams({ ...(desde ? { desde } : {}), ...(hasta ? { hasta } : {}) })); }

export async function deleteLead(id) {
  if (DEMO_MODE) return { ok: true };
  return api('DELETE', `/admin/leads/${id}`);
}

// ── Notificaciones (campanita) ─────────────────────────────────────
export async function getNotificaciones() {
  if (DEMO_MODE) return [];
  return api('GET', '/notificaciones');
}

// body: { leida?, oculta?, estado? } -- `estado` además actualiza el
// ítem real (tarea o contenido) vinculado a la notificación, ver
// handleActualizarNotificacion en el worker.
export async function actualizarNotificacion(id, body) {
  if (DEMO_MODE) return { ok: true };
  return api('POST', `/notificaciones/${id}`, body);
}

// Marca TODAS las notificaciones propias como leídas en un solo pedido
// atómico -- ver handleMarcarTodasLeidas en el worker (antes esto se
// hacía con un POST por notificación en paralelo y se pisaban entre sí).
export async function marcarTodasNotifsLeidasApi() {
  if (DEMO_MODE) return { ok: true };
  return api('POST', '/notificaciones/marcar-todas');
}

// ── Chat interno de equipo (grupal + DMs) ───────────────────────────
// `conversacionId`: 'equipo' (grupal) o 'dm:<email1>|<email2>' (ver
// construirDmIdChat en admin/index.html, mismo cálculo que el backend).
export async function getChatMensajes(conversacionId) {
  if (DEMO_MODE) return [];
  return api('GET', `/chat/mensajes/${encodeURIComponent(conversacionId)}`);
}

export async function enviarMensajeChat(conversacionId, texto) {
  if (DEMO_MODE) return { ok: true };
  return api('POST', `/chat/mensajes/${encodeURIComponent(conversacionId)}`, { texto });
}

export async function getChatNoLeidos() {
  if (DEMO_MODE) return { total: 0, porConversacion: {} };
  return api('GET', '/chat/no-leidos');
}

// ── Respuestas automáticas de Instagram (07/11): comentario → respuesta pública + DM con botón ──
export async function getInstagram() {
  if (DEMO_MODE) return { conectada: false, reglas: [], logs: [], webhookUrl: '', verifyToken: '' };
  return api('GET', '/admin/instagram');
}
export async function setInstagramConfig(datos) {
  if (DEMO_MODE) { alert('En modo demo no se puede conectar Instagram.'); return { ok: false }; }
  return api('POST', '/admin/instagram/config', datos);
}
export async function desconectarInstagram() {
  if (DEMO_MODE) return { ok: true };
  return api('DELETE', '/admin/instagram/config');
}
export async function getInstagramPosts() {
  if (DEMO_MODE) return { posts: [] };
  return api('GET', '/admin/instagram/posts');
}
export async function saveInstagramRegla(regla) {
  if (DEMO_MODE) return { ok: true };
  return api('POST', '/admin/instagram/reglas', regla);
}
export async function deleteInstagramRegla(id) {
  if (DEMO_MODE) return { ok: true };
  return api('DELETE', `/admin/instagram/reglas/${encodeURIComponent(id)}`);
}

export async function repararSuscripcionInstagram() {
  if (DEMO_MODE) return { ok: true };
  return api('POST', '/admin/instagram/suscripcion', {});
}

export async function conectarFacebook(pageId = '', pageToken = '', appId = '') {
  if (DEMO_MODE) return { ok: true, pageName: 'Página demo', suscripcion: 'ok' };
  return api('POST', '/admin/instagram/facebook', { pageId, pageToken, appId });
}
export async function getFacebookOAuth(appId = '') {
  if (DEMO_MODE) return { url: '#', redirect: '' };
  return api('GET', '/admin/instagram/facebook/oauth' + (appId ? '?appId=' + encodeURIComponent(appId) : ''));
}
export async function desconectarFacebook() {
  if (DEMO_MODE) return { ok: true };
  return api('DELETE', '/admin/instagram/facebook');
}
export async function getFacebookPosts() {
  if (DEMO_MODE) return { posts: [] };
  return api('GET', '/admin/instagram/fbposts');
}

export async function recuperarInstagram(reglaId, accion, body = {}) {
  if (DEMO_MODE) return { ok: true };
  return api('POST', `/admin/instagram/recuperar/${encodeURIComponent(reglaId)}/${accion}`, body);
}

// Base de contactos de Instagram (07/11): lista paginada y descarga CSV siempre al día.
export async function getContactosInstagram({ q = '', estado = '', regla = '', cursor = '' } = {}) {
  if (DEMO_MODE) return { items: [], cursor: null, total: 0 };
  const p = new URLSearchParams();
  if (q) p.set('q', q); if (estado) p.set('estado', estado); if (regla) p.set('regla', regla); if (cursor) p.set('cursor', cursor);
  return api('GET', `/admin/instagram/contactos${p.toString() ? '?' + p : ''}`);
}
// ── Potenciales redes sociales (CRM) ──
// Potenciales se lee SIEMPRE en vivo (sin la caché sin conexión): una copia vieja podía mostrar «Nuevo» a alguien ya confirmado como «Contactado»
// y hacer que se le mandara dos veces la misma propuesta. Sin conexión da error (el panel avisa) en vez de mostrar datos viejos como si fueran actuales.
export async function getPotenciales() { if (DEMO_MODE) return { total: 0, items: [], semanas: [] }; return rawApi('GET', '/admin/potenciales'); }
export async function getPotencialSemana(id) { return api('GET', `/admin/potenciales/semanas/${encodeURIComponent(id)}`); }
export async function sincronizarPotenciales() { return api('POST', '/admin/potenciales/sincronizar'); }
export async function actualizarPotencial(body) { return rawApi('POST', '/admin/potenciales/contacto', body); }
export async function completarEtapasPotenciales() { return api('POST', '/admin/potenciales/etapas'); }
export async function conversacionPotencial(usuario) { return rawApi('GET', '/admin/potenciales/conversacion?usuario=' + encodeURIComponent(usuario)); }
export async function mensajePotencial(usuario, texto, reenviar = false) { return rawApi('POST', '/admin/potenciales/mensaje', { usuario, texto, ...(reenviar ? { reenviar: true } : {}) }); }
// ── Prospección (CRM): negocios a los que se les va a proponer algo. Ninguna de estas llamadas contacta a nadie. ──
// ── Euforia UGC (CRM): prospectos a los que se les propone contratar creadoras de contenido ──
export async function getEuforiaUgc(q = {}) { if (DEMO_MODE) return { items: [], total: 0, resumen: { total: 0 }, estados: [] }; const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString(); return rawApi('GET', '/admin/euforia-ugc' + (qs ? '?' + qs : '')); }
export async function crearEuforiaUgc(body) { return rawApi('POST', '/admin/euforia-ugc', body); }
export async function guardarEuforiaUgc(id, body) { return rawApi('PUT', `/admin/euforia-ugc/${encodeURIComponent(id)}`, body); }
export async function borrarEuforiaUgc(id) { return rawApi('DELETE', `/admin/euforia-ugc/${encodeURIComponent(id)}`); }
export async function notaEuforiaUgc(id, texto) { return rawApi('POST', `/admin/euforia-ugc/${encodeURIComponent(id)}/nota`, { texto }); }

export async function getProspectos(q = {}) { if (DEMO_MODE) return { total: 0, items: [], resumen: {}, estados: [] }; const p = new URLSearchParams(); Object.entries(q).forEach(([k, v]) => { if (v) p.set(k, v); }); return api('GET', '/admin/prospeccion' + (p.toString() ? '?' + p : '')); }
// Prospección Pymes (empresas LatAm de 30–70 empleados)
export async function getPymes(q = {}) { if (DEMO_MODE) return { total: 0, filtrados: 0, items: [], tablero: { prospectos: 0, contactados: 0, respuestas: 0, reuniones: 0, presupuestos: 0, ganados: 0, vencidos: 0, porEstado: {}, valor: { enJuego: {}, ganado: {} }, conversion: {} }, opciones: { paises: [], rubros: [] }, estados: [] }; const p = new URLSearchParams(); Object.entries(q).forEach(([k, v]) => { if (v) p.set(k, v); }); return api('GET', '/admin/prospeccion-pymes' + (p.toString() ? '?' + p : '')); }
export async function getPyme(id) { return api('GET', '/admin/prospeccion-pymes/' + encodeURIComponent(id)); }
export async function crearPyme(body) { return api('POST', '/admin/prospeccion-pymes', body); }
export async function guardarPyme(id, body) { return api('PUT', '/admin/prospeccion-pymes/' + encodeURIComponent(id), body); }
export async function eventoPyme(id, body) { return api('POST', '/admin/prospeccion-pymes/' + encodeURIComponent(id) + '/evento', body); }
export async function contactoPyme(id, body, cid) { return api('POST', '/admin/prospeccion-pymes/' + encodeURIComponent(id) + '/contactos' + (cid ? '/' + encodeURIComponent(cid) : ''), body); }
export async function quitarContactoPyme(id, cid) { return api('DELETE', '/admin/prospeccion-pymes/' + encodeURIComponent(id) + '/contactos/' + encodeURIComponent(cid)); }
export async function lotePymes(items, simular = false) { return api('POST', '/admin/prospeccion-pymes/lote', { items, simular }); }
export async function crearProspecto(body) { return api('POST', '/admin/prospeccion', body); }
export async function guardarProspecto(id, body) { return api('PUT', `/admin/prospeccion/${encodeURIComponent(id)}`, body); }
export async function borrarProspecto(id) { return api('DELETE', `/admin/prospeccion/${encodeURIComponent(id)}`); }
export async function notaProspecto(id, texto) { return api('POST', `/admin/prospeccion/${encodeURIComponent(id)}/nota`, { texto }); }
export async function importarProspectos(items, aplicar) { return api('POST', '/admin/prospeccion/importar', { items, aplicar: aplicar === true }); }
// «Interesados Apps» (10/12/2026): personas a las que se les va a escribir a mano; privado, solo admin, sin caché en el dispositivo.
export async function getInteresados(q = {}) { if (DEMO_MODE) return { total: 0, coinciden: 0, items: [], resumen: {}, paises: [], hayMas: false }; const p = new URLSearchParams(); Object.entries(q).forEach(([k, v]) => { if (v) p.set(k, v); }); return api('GET', '/admin/interesados' + (p.toString() ? '?' + p : '')); }
export async function crearInteresado(body) { return api('POST', '/admin/interesados', body); }
export async function guardarInteresado(id, body) { return api('PUT', `/admin/interesados/${encodeURIComponent(id)}`, body); }
export async function borrarInteresado(id) { return api('DELETE', `/admin/interesados/${encodeURIComponent(id)}`); }
export async function notaInteresado(id, texto) { return api('POST', `/admin/interesados/${encodeURIComponent(id)}/nota`, { texto }); }
export async function importarInteresados(items, aplicar) { return api('POST', '/admin/interesados/importar', { items, aplicar: aplicar === true }); }
export async function convertirProspecto(id, body) { return api('POST', `/admin/prospeccion/${encodeURIComponent(id)}/convertir`, body); }
export async function potencialAlCrm(usuario) { return api('POST', '/admin/potenciales/crm', { usuario }); }
export async function descargarContactosInstagram() {
  if (DEMO_MODE) throw new Error('En modo demo no hay contactos.');
  const res = await fetch(WORKER_URL + '/admin/instagram/contactos/csv', { headers: { Authorization: 'Bearer ' + getSessionToken() } });
  if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error || 'No se pudo descargar.'); }
  const blob = await res.blob();
  const hoy = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `contactos-instagram-${hoy}.csv`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// Pasa a R2 las imágenes viejas guardadas como texto dentro de los datos del cliente (el panel cargaba decenas de MB).
export async function optimizarCargaCliente(clientId) {
  if (DEMO_MODE) return { ok: true, imagenesMigradas: 0 };
  // Pasar 16 MB de imágenes a R2 lleva más de los 20 s que espera `api()`: acá se espera hasta 3 minutos.
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 180000);
  try {
    const res = await fetch(WORKER_URL + `/admin/optimizar-carga/${encodeURIComponent(clientId)}`, { method: 'POST', headers: { Authorization: 'Bearer ' + getSessionToken(), 'Content-Type': 'application/json' }, body: '{}', signal: ctl.signal });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || 'No se pudo optimizar.');
    return d;
  } finally { clearTimeout(t); }
}

// Métricas de Meta Ads (08/11): conexión por token de usuario del sistema, cuentas, métricas y configuración.
export async function getAdsConexiones() { if (DEMO_MODE) return { conexiones: [], catalogo: [] }; return api('GET', '/admin/ads/cuentas'); }
export async function conectarMetaAds(nombre, token) { return api('POST', '/admin/ads/conexion', { nombre, token }); }
export async function quitarConexionAds(id) { return api('DELETE', `/admin/ads/conexion/${encodeURIComponent(id)}`); }
export async function getAdsConfig() { if (DEMO_MODE) return { metricas: [], catalogo: [] }; return api('GET', '/admin/ads/config'); }
export async function setAdsConfig(metricas) { return api('POST', '/admin/ads/config', { metricas }); }
export async function getAdsInsights(cuenta, desde, hasta, fresco = false) {
  return api('GET', `/admin/ads/insights?cuenta=${encodeURIComponent(cuenta)}&desde=${desde}&hasta=${hasta}${fresco ? '&fresco=1' : ''}`);
}

// Métricas de Google Ads (11/12): las manda un script que corre dentro de Google Ads con una clave propia (hubgads_).
export async function getGoogleAdsClaves() { if (DEMO_MODE) return { claves: [] }; return api('GET', '/admin/ads/google/claves'); }
export async function crearGoogleAdsClave(nombre) { return api('POST', '/admin/ads/google/claves', { nombre }); }
export async function revocarGoogleAdsClave(id) { return api('DELETE', `/admin/ads/google/claves/${encodeURIComponent(id)}`); }
export async function getGoogleAdsCuentas() { if (DEMO_MODE) return { cuentas: [] }; return api('GET', '/admin/ads/google/cuentas'); }
export async function getGoogleAdsInsights(cuenta, desde, hasta) {
  return api('GET', `/admin/ads/google/insights?cuenta=${encodeURIComponent(cuenta)}&desde=${desde}&hasta=${hasta}`);
}
// Qué cliente ve cada cuenta en su perfil ('' = ninguno) y lo que ve el cliente (solo sus cuentas asignadas).
export async function setGoogleAdsCliente(numero, clienteId) { return api('PUT', `/admin/ads/google/cuentas/${encodeURIComponent(numero)}`, { clienteId: clienteId || '' }); }
export async function getGoogleAdsCliente(clientId, desde, hasta, cuenta) {
  if (DEMO_MODE) return { vinculada: false, cuentas: [] };
  const q = desde ? `?desde=${desde}&hasta=${hasta}${cuenta ? `&cuenta=${encodeURIComponent(cuenta)}` : ''}` : '';
  return api('GET', `/clientes/${encodeURIComponent(clientId)}/google-ads${q}`);
}

// ── Estadísticas de Instagram (orgánico) ─────────────────────────────────────
// clientId null = la cuenta de la propia agencia (la conectada en Automatizaciones); con clientId = la cuenta que conectó ese cliente.
const igBase = clientId => (clientId ? `/clientes/${encodeURIComponent(clientId)}/instagram/estadisticas` : '/admin/instagram/estadisticas');
export async function getIgEstadisticas(clientId, dias, fresco = false) { return api('GET', `${igBase(clientId)}?dias=${dias}${fresco ? '&fresco=1' : ''}`); }
export async function getIgPublicaciones(clientId, fresco = false) { return api('GET', `${igBase(clientId)}/publicaciones?limite=30${fresco ? '&fresco=1' : ''}`); }
export async function getIgClientes() { return api('GET', '/admin/instagram/clientes'); }
export async function getIgClienteEstado(clientId) { return api('GET', `/clientes/${encodeURIComponent(clientId)}/instagram`); }
export async function conectarIgCliente(clientId, volver) { return api('POST', `/clientes/${encodeURIComponent(clientId)}/instagram/conectar`, { volver }); }
export async function desconectarIgCliente(clientId) { return api('DELETE', `/clientes/${encodeURIComponent(clientId)}/instagram`); }
export async function getIgAppClientes() { return api('GET', '/admin/instagram/clientes/app'); }
export async function setIgAppClientes(appId, appSecret) { return api('POST', '/admin/instagram/clientes/app', { appId, appSecret }); }

// Mapas de calor (sección "MAPAS DE CALOR"): agregados de hm.js. params = filtros + vista (ver worker mapas-calor.js)
export async function getMapasCalor(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== '' && v != null) qs.set(k, v); });
  return api('GET', '/admin/hm/datos?' + qs.toString());
}

// ── Seguidores IG (CRM, solo admin): se llama SIN la caché sin conexión, para que 31.000 filas de personas no queden guardadas en el dispositivo ──
export async function segIg(method, path, body) {
  if (DEMO_MODE) return { items: [], total: 0, totalRegistros: 0, fotos: [], cohortes: [], totales: {}, cobertura: {} };
  return rawApi(method, '/admin/seguidores-ig' + path, body === undefined ? null : body);
}

// CRM → Resumen semanal por temperatura (rojo/amarillo/azul): solo lectura.
export async function getCrmTemperatura() { if (DEMO_MODE) return { generadoEn: '', fuentes: { leads: { rojo: [], amarillo: [], azul: [] }, potenciales: { rojo: [], amarillo: [], azul: [] }, prospeccion: { rojo: [], amarillo: [], azul: [] } }, semanas: [] }; return api('GET', '/admin/crm/temperatura'); }
