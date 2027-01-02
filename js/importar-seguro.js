// Carga de un módulo de pantalla (import dinámico) con reintento seguro (02/01/2027).
// Caso real: CRM → Prospección mostró «No se pudo cargar la Prospección.» de forma intermitente y un solo clic en «Reintentar» lo arreglaba: lo que falló fue
// BAJAR el archivo del módulo (un corte de red de un instante), no los datos. Un import() fallido no se reintenta solo. Bajar un archivo estático es una
// LECTURA: repetirlo no cambia nada. Acá NUNCA se ejecuta una escritura ni código de la pantalla: solo se vuelve a pedir el archivo.
// importar(sufijo) tiene que hacer el import con ese sufijo pegado al final del nombre (p. ej. q => import(`./busquedas.js?v=4${q}`)): el 1.º intento va con
// sufijo vacío; los siguientes agregan «&r=<n>» para que el navegador no reutilice el resultado fallido.
export async function importarSeguro(importar, { reintentos = 2, esperaMs = 700, dormir = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  let ultimo;
  for (let i = 0; i <= reintentos; i++) {
    try { return await importar(i === 0 ? '' : `&r=${i}${Date.now().toString(36)}`); }
    catch (e) { ultimo = e; if (i < reintentos) await dormir(esperaMs * (i + 1)); }
  }
  throw ultimo;
}
