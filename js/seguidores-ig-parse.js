// «Seguidores IG»: lector de los archivos OFICIALES de exportación de Meta (followers_N.json / following.json).
// Corre en el navegador: el archivo no se sube entero, solo viajan @, ID (si existe) y fecha de seguimiento.
// No hace ninguna llamada de red y no guarda nada. Sin dependencias del DOM (se prueba con Node).

const NOMBRE_OK = /^(followers(_\d+)?|following)\.json$/i;
export const base = (n) => String(n || '').split(/[\\/]/).pop();

// ¿Es un archivo que corresponde leer? Cualquier otro JSON de la exportación (mensajes, likes, etc.) se ignora SIN abrirlo.
export function tipoPorNombre(nombre) {
  const b = base(nombre).toLowerCase();
  if (!NOMBRE_OK.test(b)) return '';
  return b.startsWith('following') ? 'following' : 'followers';
}

function usuarioDeHref(h) { const m = /instagram\.com\/(?:_u\/)?([A-Za-z0-9._]+)/.exec(String(h || '')); return m ? m[1] : ''; }
const idOficial = (...vs) => { for (const v of vs) { const s = String(v == null ? '' : v).trim(); if (/^\d{5,25}$/.test(s)) return s; } return ''; };

// Devuelve { nombre, tipo, items:[{u,id,ts}], errores:[{detalle}], filas } — nunca incluye el contenido de las filas inválidas en `errores`.
export function parsearArchivo(nombre, texto) {
  const tipo = tipoPorNombre(nombre);
  const salida = { nombre: base(nombre), tipo, items: [], errores: [], filas: 0, ignorado: !tipo };
  if (!tipo) return salida;
  let json;
  try { json = JSON.parse(texto); } catch { salida.errores.push({ detalle: 'El archivo no es un JSON válido (¿se cortó la descarga o es otro formato?)' }); return salida; }
  let lista = Array.isArray(json) ? json : null;
  if (!lista && json && typeof json === 'object') {
    const k = Object.keys(json).find(x => /^relationships_(followers|following)/i.test(x) && Array.isArray(json[x]));
    lista = k ? json[k] : null;
    if (k && /following/i.test(k) !== (tipo === 'following')) salida.errores.push({ detalle: 'El nombre del archivo no coincide con su contenido (seguidores vs. seguidos)' });
  }
  if (!lista) { salida.errores.push({ detalle: 'No se encontró la lista de cuentas en el archivo (¿es el JSON de seguidores/seguidos de Meta?)' }); return salida; }
  salida.filas = lista.length;
  let sinUsuario = 0;
  for (const e of lista) {
    const sd = Array.isArray(e?.string_list_data) ? e.string_list_data[0] : null;
    const u = String(sd?.value || e?.title || usuarioDeHref(sd?.href) || '').trim();
    if (!u) { sinUsuario++; continue; }
    salida.items.push({ u, id: idOficial(e?.id, e?.pk, e?.user_id, sd?.id, sd?.pk), ts: sd?.timestamp || e?.timestamp || 0 });
  }
  if (sinUsuario) salida.errores.push({ detalle: `${sinUsuario} fila(s) sin usuario (se omiten)` });
  return salida;
}

// Agrupa los archivos leídos por tipo: { followers:{archivos:[], items:[]}, following:{…}, ignorados:[], errores:[] }
export function agrupar(parseados) {
  const g = { followers: { archivos: [], items: [], filas: 0 }, following: { archivos: [], items: [], filas: 0 }, ignorados: [], errores: [] };
  for (const p of parseados) {
    if (p.ignorado) { g.ignorados.push(p.nombre); continue; }
    const t = g[p.tipo]; t.archivos.push(p.nombre); t.filas += p.filas; for (const it of p.items) t.items.push(it);
    for (const e of p.errores) g.errores.push({ archivo: p.nombre, detalle: e.detalle });
  }
  return g;
}
export const enLotes = (arr, n) => { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; };
