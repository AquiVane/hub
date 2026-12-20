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
