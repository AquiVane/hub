// Potenciales redes sociales: cambios de seguimiento YA CONFIRMADOS por el servidor que la lista todavía no muestra.
// Sin dependencias del DOM (se prueba con Node). Caso real (19/12/2026): cinco fichas pasadas a «Contactado» dijeron «✓ Confirmado»
// y al recargar volvían a «Nuevo». Cada cambio confirmado queda anotado en este dispositivo (valor + hora que dio el servidor);
// al cargar la lista, si el servidor muestra otra cosa Y su cambio es MÁS VIEJO que el confirmado, se repara pidiéndole que lo
// vuelva a aplicar (con `desde`, así el servidor NO pisa un cambio más nuevo hecho desde otro lugar).
export const CLAVE_LS = 'hub_pot_confirmados';
export const VIGENCIA_MS = 24 * 3600 * 1000;

export const leerConfirmados = (ls = globalThis.localStorage) => { try { const o = JSON.parse(ls.getItem(CLAVE_LS) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
export const guardarConfirmados = (o, ls = globalThis.localStorage) => { try { ls.setItem(CLAVE_LS, JSON.stringify(o)); } catch { /* sin almacenamiento: se sigue sin la reparación */ } };

export function anotarConfirmado(usuario, valor, en, ahora = Date.now(), ls = globalThis.localStorage) {
  const o = leerConfirmados(ls);
  o[usuario] = { valor, en: en || new Date(ahora).toISOString(), t: ahora };
  guardarConfirmados(o, ls);
}

// items: filas de la lista del servidor ({ usuario, seguimiento, confirmadoEn }). Devuelve qué reparar y qué anotaciones siguen vigentes.
export function reconciliar(items, confirmados, ahora = Date.now()) {
  const reparar = [], vigentes = {};
  const porUsuario = new Map(items.map(f => [f.usuario, f]));
  for (const [usuario, c] of Object.entries(confirmados || {})) {
    if (!c || ahora - (c.t || 0) > VIGENCIA_MS) continue;          // vencida: ya no se insiste
    const f = porUsuario.get(usuario);
    if (!f) { vigentes[usuario] = c; continue; }                    // la fila no vino en esta carga: se conserva
    if (f.seguimiento === c.valor) continue;                        // el servidor ya lo muestra: listo, se descarta
    if (f.confirmadoEn && String(f.confirmadoEn) > String(c.en)) continue;   // alguien lo cambió DESPUÉS: gana lo más nuevo
    reparar.push({ usuario, valor: c.valor, desde: c.en });
    vigentes[usuario] = c;
  }
  return { reparar, vigentes };
}

// ── Cambios en vuelo («cola de salida») ───────────────────────────────────
// Un cambio se anota ANTES de mandarlo y se borra cuando el servidor responde (bien o mal). Si la página se recarga o se cierra en el medio
// (o se corta la conexión) el cambio queda anotado y se vuelve a mandar al abrir la lista: antes se perdía sin avisar y la nota volvía vacía.
export const CLAVE_PEND = 'hub_pot_pendientes';
export const ESPERA_REENVIO_MS = 4000;   // se da tiempo a que termine el envío original antes de repetirlo

export const leerPendientes = (ls = globalThis.localStorage) => { try { const o = JSON.parse(ls.getItem(CLAVE_PEND) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
const guardarPendientes = (o, ls = globalThis.localStorage) => { try { ls.setItem(CLAVE_PEND, JSON.stringify(o)); } catch { /* sin almacenamiento: sigue funcionando sin cola */ } };
export function anotarPendiente(usuario, campo, valor, ahora = Date.now(), ls = globalThis.localStorage) { const o = leerPendientes(ls); o[usuario + '|' + campo] = { usuario, campo, valor, t: ahora }; guardarPendientes(o, ls); }
export function quitarPendiente(usuario, campo, ls = globalThis.localStorage) { const o = leerPendientes(ls); if (o[usuario + '|' + campo]) { delete o[usuario + '|' + campo]; guardarPendientes(o, ls); } }
// pend: lo anotado; enVuelo(usuario, campo) → true si en esta página ya hay un envío en curso de ese cambio.
export function pendientesParaReenviar(pend, ahora = Date.now(), enVuelo = () => false) {
  return Object.values(pend || {}).filter(p => p && ahora - p.t >= ESPERA_REENVIO_MS && ahora - p.t <= VIGENCIA_MS && !enVuelo(p.usuario, p.campo));
}
