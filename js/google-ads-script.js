// Script de Google Ads que manda las métricas de campañas al Hub (Vaneh, 11/12/2026).
// Se pega en Google Ads → Herramientas → Acciones masivas → Secuencias de comandos. Solo LEE métricas
// (no toca campañas ni anuncios) y las envía al worker con la clave propia `hubgads_` (ver ads-google.js en cosmart-workers).
import { WORKER_URL } from './firebase.js';

export function armarScriptGoogleAds(clave) {
  return `/**
 * Hub COSMART - Envío de métricas de Google Ads
 * Solo LEE las métricas de tus campañas (no cambia nada en Google Ads) y las manda al Hub.
 * Programalo para que se ejecute 1 vez por día.
 * No compartas este script: tiene adentro la clave del Hub. Si se filtra, revocala en el Hub (Configuración → Google Ads).
 */
var HUB_URL = '${WORKER_URL}/ingest/google-ads';
var HUB_CLAVE = '${clave}';
var DIAS = 90; // cuántos días hacia atrás se mandan

// Solo si pegás el script en una cuenta de ADMINISTRADOR (MCC): IDs de las cuentas a mandar, ej. ['123-456-7890'].
// Vacío = todas las cuentas que administra. En una cuenta común se ignora.
var CUENTAS = [];

function main() {
  var cuentas = [];
  if (typeof AdsManagerApp !== 'undefined') {
    var sel = AdsManagerApp.accounts();
    if (CUENTAS.length) sel = sel.withIds(CUENTAS);
    var it = sel.get();
    while (it.hasNext()) { AdsManagerApp.select(it.next()); cuentas.push(leerCuenta()); }
  } else {
    cuentas.push(leerCuenta());
  }
  var r = UrlFetchApp.fetch(HUB_URL, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'X-Hub-Key': HUB_CLAVE },
    payload: JSON.stringify({ origen: 'google-ads-script', cuentas: cuentas })
  });
  Logger.log('Hub: ' + r.getResponseCode() + ' ' + r.getContentText());
  if (r.getResponseCode() >= 300) throw new Error('El Hub no aceptó los datos: ' + r.getContentText());
}

function leerCuenta() {
  var cuenta = AdsApp.currentAccount();
  var zona = cuenta.getTimeZone();
  var ahora = new Date();
  var hasta = Utilities.formatDate(ahora, zona, 'yyyy-MM-dd');
  var desde = Utilities.formatDate(new Date(ahora.getTime() - (DIAS - 1) * 86400000), zona, 'yyyy-MM-dd');
  var filas = [];
  var rows = AdsApp.search(
    'SELECT campaign.id, campaign.name, campaign.status, campaign.advertising_channel_type, segments.date, ' +
    'metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions, metrics.conversions_value ' +
    "FROM campaign WHERE segments.date BETWEEN '" + desde + "' AND '" + hasta + "'");
  while (rows.hasNext()) {
    var x = rows.next(), m = x.metrics || {};
    filas.push({
      fecha: x.segments.date, campanaId: String(x.campaign.id), campana: x.campaign.name,
      estado: x.campaign.status, tipo: x.campaign.advertisingChannelType,
      costo: Number(m.costMicros || 0) / 1e6, impresiones: Number(m.impressions || 0), clics: Number(m.clicks || 0),
      conversiones: Number(m.conversions || 0), valorConv: Number(m.conversionsValue || 0)
    });
  }
  Logger.log(cuenta.getName() + ' (' + cuenta.getCustomerId() + '): ' + filas.length + ' filas');
  return { numero: cuenta.getCustomerId(), nombre: cuenta.getName(), moneda: cuenta.getCurrencyCode(), zona: zona, filas: filas };
}
`;
}
