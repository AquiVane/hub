// Valores que deben mostrar los controles transitorios de «Seguimiento comercial» (canal, monto, moneda y fecha del envío del presupuesto, y los de la
// meet) al ABRIR una ficha. Sin dependencias del DOM (se prueba con Node). Bug del 22/12/2026: esos controles quedaban con lo que había en la ficha
// anterior; ahora cada vez que se abre una ficha se cargan SOLO los datos de ese lead, o quedan vacíos (moneda ARS) si no tiene presupuesto.
export const VALORES_VACIOS = Object.freeze({ canal: '', monto: '', moneda: 'ARS', fecha: '', meetInicio: '', meetConfirmada: false });

const CANALES = ['Mail', 'WhatsApp', 'Instagram', 'Otro'];
const MONEDAS = ['ARS', 'USD'];
const dia = iso => { const t = Date.parse(iso); return Number.isNaN(t) ? '' : new Date(t - 3 * 3600000).toISOString().slice(0, 10); };   // fecha en Argentina

export function valoresControles(lead) {
  const p = lead && lead.presupuesto && typeof lead.presupuesto === 'object' ? lead.presupuesto : null;
  if (!p || !p.enviadoEn) return { ...VALORES_VACIOS };
  const canal = CANALES.find(c => c.toLowerCase() === String(p.canal || '').toLowerCase()) || '';
  const monto = p.monto === null || p.monto === undefined || p.monto === '' || Number.isNaN(Number(p.monto)) ? '' : String(p.monto);
  const moneda = MONEDAS.includes(String(p.moneda || '').toUpperCase()) ? String(p.moneda).toUpperCase() : 'ARS';
  return { canal, monto, moneda, fecha: dia(p.enviadoEn), meetInicio: '', meetConfirmada: false };
}
