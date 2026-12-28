// Importar / exportar Prospección: lectura de CSV y tablas de equivalencias. Sin DOM ni red (se prueba con Node: test/prospeccion-csv.test.js).
// Cambios del 22/12/2026: (1) el separador se detecta UNA vez por archivo (antes «,» y «;» partían siempre las columnas, aunque el texto los
// llevara sin comillas); (2) comillas, saltos de línea, comas y «;» dentro de comillas son contenido; (3) BOM; (4) se aceptan los encabezados
// del Excel exportado («Negocio», «País», «Ya tiene»…) y los internos («negocio», «emailComercial»…); (5) el archivo mal formado se rechaza.
export const ESTADOS = [['por_verificar', 'Por verificar'], ['analizado', 'Analizado'], ['propuesta_preparada', 'Propuesta preparada'], ['demo_lista', 'Demo lista'], ['enviado', 'Enviado'], ['respondio', 'Respondió'], ['en_conversacion', 'En conversación'], ['ganado', 'Ganado'], ['perdido', 'Perdido'], ['no_contactar', 'No contactar']];
export const DEMO = [['sin_demo', 'Sin demo'], ['encargada', 'Demo encargada'], ['lista', 'Demo lista']];
export const PREP = [['sin_empezar', 'Sin empezar'], ['en_curso', 'En curso'], ['lista', 'Lista']];
export const PRIO = [['alta', 'Alta'], ['media', 'Media'], ['baja', 'Baja']];
export const CANAL = [['', '—'], ['whatsapp', 'WhatsApp'], ['email', 'Email'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['llamada', 'Llamada'], ['presencial', 'Presencial'], ['otro', 'Otro']];
const nom = (lista, v) => (lista.find(x => x[0] === v) || [0, v || '—'])[1];

// Columnas del Excel exportado, en orden, con el campo interno que le corresponde ('' = no se importa).
export const COLUMNAS = [
  ['Negocio', 'negocio'], ['Rubro', 'rubro'], ['Ciudad', 'ciudad'], ['País', 'pais'], ['Sitio', 'sitio'], ['Instagram', 'instagram'], ['WhatsApp', 'whatsapp'],
  ['WhatsApp verificado', 'whatsappVerificado'], ['Email comercial', 'emailComercial'], ['Email verificado', 'emailVerificado'], ['Fuente', 'fuente'], ['Fecha fuente', 'fuenteFecha'],
  ['Ya tiene', 'tiene'], ['Oportunidad', 'oportunidad'], ['Evidencia', 'evidencia'], ['Vertical', 'vertical'], ['Oferta', 'oferta'], ['Prioridad', 'prioridad'], ['Estado', 'estado'],
  ['Preparación', 'preparacion'], ['Demo', 'demoEstado'], ['Demo verificada', 'demoVerificada'], ['Demo (link privado)', 'demoUrl'], ['Fecha de envío', 'envioFecha'], ['Canal de envío', 'envioCanal'],
  ['Respuesta', 'respuestaTexto'], ['Fecha de respuesta', 'respuestaFecha'], ['Última fecha', 'ultimaFecha'], ['Próxima acción', 'proximaAccion'], ['Fecha próxima acción', 'proximaAccionFecha'],
  ['Notas', 'notas'], ['Cliente (id)', ''],
];
export const CAB_EXPORT = COLUMNAS.map(c => c[0]);
// Una fila del Excel exportado a partir de una ficha (es lo que escribe «Excel» en Prospección).
export function filaExport(p) {
  const sn = v => v ? 'Sí' : 'No';
  return [p.negocio, p.rubro, p.ciudad, p.pais, p.sitio, p.instagram, p.whatsapp, sn(p.whatsappVerificado), p.emailComercial, sn(p.emailVerificado), p.fuente, p.fuenteFecha, p.tiene, p.oportunidad, p.evidencia, p.vertical, p.oferta,
    nom(PRIO, p.prioridad), nom(ESTADOS, p.estado), nom(PREP, p.preparacion), nom(DEMO, p.demoEstado), sn(p.demoVerificada), p.demoUrl, p.envioFecha, nom(CANAL, p.envioCanal), p.respuestaTexto, p.respuestaFecha, p.ultimaFecha, p.proximaAccion, p.proximaAccionFecha, p.notas, p.clienteId];
}

// ── Lectura del CSV ───────────────────────────────────────────────
export function detectarSeparador(txt) {   // mira solo el encabezado (primera fila, fuera de comillas)
  const cuenta = { ',': 0, ';': 0, '\t': 0 }; let q = false;
  for (const ch of txt) { if (ch === '"') q = !q; else if (!q) { if (ch === '\n') break; if (ch in cuenta) cuenta[ch]++; } }
  const [sep, n] = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0];
  return n ? sep : ',';
}
export function parsearCsv(texto) {
  const txt = String(texto || '').replace(/^\uFEFF/, ''); const sep = detectarSeparador(txt);
  const filas = []; let f = [], c = '', q = false, hayDatos = false;
  const cerrarCampo = () => { f.push(c); c = ''; };
  const cerrarFila = () => { cerrarCampo(); if (f.some(x => x.trim() !== '')) filas.push(f); f = []; hayDatos = false; };
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) { if (ch === '"') { if (txt[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; continue; }
    if (ch === '"' && c.trim() === '') { q = true; c = ''; hayDatos = true; continue; }   // la comilla solo abre un campo al comienzo del mismo
    if (ch === sep) { cerrarCampo(); hayDatos = true; continue; }
    if (ch === '\r') { if (txt[i + 1] === '\n') i++; cerrarFila(); continue; }
    if (ch === '\n') { cerrarFila(); continue; }
    c += ch; hayDatos = true;
  }
  const sinCerrar = q;
  if (hayDatos || c !== '' || f.length) cerrarFila();
  return { sinCerrar, filas: filas.map(r => r.map(x => x.replace(/\r\n?/g, '\n'))), separador: sep };
}

// ── Encabezados → campos ──────────────────────────────────────────
const compacto = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const ALIAS = {};
for (const [cab, campo] of COLUMNAS) { ALIAS[compacto(cab)] = campo; if (campo) ALIAS[compacto(campo)] = campo; }
Object.assign(ALIAS, { nombre: 'negocio', nombredelnegocio: 'negocio', sitioweb: 'sitio', web: 'sitio', email: 'emailComercial', mail: 'emailComercial', correo: 'emailComercial', celular: 'whatsapp', telefono: 'whatsapp', tienen: 'tiene', yatiene: 'tiene', respuesta: 'respuestaTexto', clienteid: '' });
const MAPAS = { estado: ESTADOS, prioridad: PRIO, preparacion: PREP, demoEstado: DEMO, envioCanal: CANAL };
const BOOL = ['whatsappVerificado', 'emailVerificado', 'demoVerificada'];

function valor(campo, crudo) {
  const v = String(crudo ?? '').trim(); if (v === '') return { omitir: true };
  if (BOOL.includes(campo)) { const k = compacto(v); return { v: ['si', 'true', '1', 'x', 'yes'].includes(k) }; }
  if (MAPAS[campo]) { const k = compacto(v); const par = MAPAS[campo].find(([id, et]) => compacto(id) === k || compacto(et) === k); if (par) return par[0] === '' ? { omitir: true } : { v: par[0] }; if (campo === 'envioCanal' && (v === '—' || v === '-')) return { omitir: true }; return { mal: true }; }
  return { v };
}

// Devuelve { filas, separador, columnas, noReconocidas, avisos } o lanza Error con un mensaje entendible.
export function filasDesdeCsv(texto) {
  const { filas: crudas, separador, sinCerrar } = parsearCsv(texto);
  if (sinCerrar) throw new Error('El archivo tiene unas comillas (") sin cerrar, así que no se puede leer con seguridad. No se importó nada.');
  if (!crudas.length) throw new Error('El archivo está vacío.');
  const cab = crudas[0].map(h => h.trim());
  const campos = cab.map(h => (compacto(h) in ALIAS ? ALIAS[compacto(h)] : undefined));
  const columnas = cab.map((h, i) => ({ encabezado: h, campo: campos[i] }));
  if (!campos.includes('negocio')) throw new Error(`No encontré la columna «Negocio» en el encabezado (leí: ${cab.filter(Boolean).slice(0, 8).join(' · ') || 'nada'}). Descargá la plantilla o usá el Excel exportado de Prospección.`);
  const noReconocidas = columnas.filter(c => c.campo === undefined && c.encabezado).map(c => c.encabezado);
  const desalineadas = [];
  const filas = []; const avisos = [];
  crudas.slice(1).forEach((r, k) => {
    const ultimoUtil = r.reduce((m, x, i) => (x.trim() !== '' ? i : m), -1);
    if (ultimoUtil >= cab.length) { desalineadas.push(k + 2); return; }   // más datos que columnas: comillas rotas o separador distinto
    const o = {};
    cab.forEach((h, i) => {
      const campo = campos[i]; if (!campo) return;
      const r1 = valor(campo, r[i]); if (r1.omitir) return;
      if (r1.mal) { avisos.push(`Fila ${k + 2}: «${String(r[i]).trim().slice(0, 40)}» no es un valor válido de ${h}; se deja el predeterminado.`); return; }
      o[campo] = r1.v;
    });
    filas.push(o);
  });
  if (desalineadas.length) throw new Error(`El archivo no se puede leer con seguridad: las filas ${desalineadas.slice(0, 6).join(', ')}${desalineadas.length > 6 ? '…' : ''} tienen más columnas que el encabezado (suele pasar por comillas sin cerrar o un separador distinto). No se importó nada.`);
  return { filas, separador, columnas, noReconocidas, avisos: avisos.slice(0, 10) };
}

// Plantilla descargable: solo el encabezado del Excel exportado (con «;» y BOM, que es lo que abre bien Excel en español).
export function plantillaCsv() {
  const esc = s => /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  return '\uFEFF' + CAB_EXPORT.map(esc).join(';') + '\r\n';
}
// CSV de una lista de fichas, igual que el que arma Excel («Guardar como CSV UTF-8»); sirve para probar la ida y vuelta.
export function csvDeFichas(fichas, sep = ';') {
  const esc = s => { const t = String(s ?? ''); return t.includes(sep) || /["\n\r,;]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  return '\uFEFF' + [CAB_EXPORT, ...fichas.map(filaExport)].map(r => r.map(esc).join(sep)).join('\r\n') + '\r\n';
}
