import { fetchApi } from './api';
import { compressImageFile } from '../utils/imageCompression';
import { LEGAL_VERSION_CODE } from '../data/legalTexts';
import { origenParaRegistro } from '../utils/origenVisita';

/**
 * Cuenta y perfil del Taller automotriz: registro propio (rol TALLER), catalogo de servicios, servicio
 * Diagnostico y perfil publico.
 */

/** Registro de un taller como cuenta propia (crea la identidad, su ficha y su cuenta de comprador). */
export async function registerWorkshopApi(data) {
  // Sin la sesión abierta: quien registra su taller puede estar dentro de su cuenta de comprador.
  return fetchApi('/auth/register/workshop', {
    method: 'POST',
    anonymous: true,
    body: JSON.stringify({
      ...origenParaRegistro(),
      responsibleName: String(data.responsibleName || '').trim(),
      workshopName: String(data.workshopName || '').trim(),
      taxId: String(data.taxId || '').trim(),
      giro: data.giro?.trim() || null,
      email: String(data.email || '').trim(),
      phone: String(data.phone || '').trim(),
      password: data.idToken ? undefined : (data.password || ''),
      // Con Google el backend verifica el idToken y toma el correo de ahi, no del formulario.
      authProvider: data.idToken ? 'GOOGLE' : 'EMAIL_PASSWORD',
      idToken: data.idToken || undefined,
      userProfileUrl: data.userProfileUrl || undefined,
      acceptsTerms: data.acceptsTerms === true,
      termsVersion: LEGAL_VERSION_CODE,
      referral: data.referral?.trim().toUpperCase() || null,
      referralChannel: data.referral ? 'WEB' : null,
      direccion: {
        comunaId: Number(data.direccion?.comunaId),
        calleYNumero: data.direccion?.calleYNumero || '',
        codigoPostal: data.direccion?.codigoPostal || '',
      },
    }),
  });
}

// --- Catalogo de servicios del taller (`/taller/servicios`) ---

export async function getWorkshopServices() {
  return fetchApi('/taller/servicios');
}

export async function getWorkshopServiceCategories() {
  return fetchApi('/taller/servicios/categorias');
}

export async function createWorkshopService(payload) {
  return fetchApi('/taller/servicios', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateWorkshopService(id, payload) {
  return fetchApi(`/taller/servicios/${encodeURIComponent(String(id))}`, { method: 'PUT', body: JSON.stringify(payload) });
}

export async function deleteWorkshopService(id) {
  return fetchApi(`/taller/servicios/${encodeURIComponent(String(id))}`, { method: 'DELETE' });
}

// --- Informacion breve del taller (`/taller/informacion`): descripcion, experiencia, equipamiento y garantia ---

export async function getTallerInfo() {
  return fetchApi('/taller/informacion');
}

export async function saveTallerInfo(payload) {
  return fetchApi('/taller/informacion', { method: 'PUT', body: JSON.stringify(payload) });
}

// --- «Personalizar mi taller» (`/taller/personalizacion`): aviso y lo que destaca ---

export async function getTallerPersonalizacion() {
  return fetchApi('/taller/personalizacion');
}

export async function saveTallerPersonalizacion(cambios) {
  return fetchApi('/taller/personalizacion', { method: 'PUT', body: JSON.stringify(cambios) });
}

export async function destacarServiciosTallerApi(servicioIds) {
  return fetchApi('/taller/personalizacion/destacados', { method: 'PUT', body: JSON.stringify({ servicioIds }) });
}

export async function subirBannerTallerApi(file) {
  const formData = new FormData();
  formData.append('file', await compressImageFile(file));
  return fetchApi('/taller/personalizacion/banner', { method: 'POST', body: formData });
}

export async function quitarBannerTallerApi() {
  return fetchApi('/taller/personalizacion/banner/quitar', { method: 'POST' });
}

// --- Servicio Diagnostico (`/taller/diagnostico`) ---

export async function getDiagnosticStatus() {
  return fetchApi('/taller/diagnostico');
}

export async function cambiarPlanTallerApi(body) {
  return fetchApi('/taller/suscripcion/cambio-plan', {
    method: 'POST',
    body: JSON.stringify(body),
    signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(60000) : undefined,
  });
}

/** Plan de pago del taller (I16): condiciones, estado, tarjeta y cobros. */
/** Deja elegido el plan que se activara despues; no cobra nada. */
export async function elegirPlanTallerApi(planCodigo) {
  return fetchApi('/taller/suscripcion/plan', { method: 'PUT', body: JSON.stringify({ planCodigo }) });
}

export async function getPlanTallerApi() {
  return fetchApi('/taller/suscripcion');
}

export async function activarPlanTallerApi(body) {
  return fetchApi('/taller/suscripcion/activacion', {
    method: 'POST',
    body: JSON.stringify(body),
    // Puede incluir un cobro y la creacion de la suscripcion en Flow: mas que los 15 s por defecto.
    signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(60000) : undefined,
  });
}

export async function cambiarTarjetaTallerApi() {
  return fetchApi('/taller/suscripcion/tarjeta', { method: 'POST', body: '{}' });
}

/** Enlace de un solo uso a la factura o boleta de un cobro del propio taller. */
export async function getDocumentoCobroTallerApi(cobroId) {
  return fetchApi(`/taller/suscripcion/cobros/${encodeURIComponent(cobroId)}/documento/url`);
}

export async function bajaPlanTallerApi(motivo) {
  return fetchApi('/taller/suscripcion/baja', { method: 'POST', body: JSON.stringify({ motivo }) });
}

export async function activateDiagnostic() {
  return fetchApi('/taller/diagnostico/activar', { method: 'POST', body: '{}' });
}

// --- Referidos del taller (`/taller/referidos`): código, enlace del QR y avance hacia los días gratis ---

export async function getReferralsSummary() {
  return fetchApi('/taller/referidos');
}

/** Fracción 0-1 del camino al próximo premio por referir compradores; al completar la meta vuelve a empezar. */
export function referralsProgress(summary) {
  const per = Number(summary?.porPremio || 0);
  if (per <= 0) return 0;
  return Math.min(1, Math.max(0, (per - Number(summary?.paraProximo || 0)) / per));
}

/** Compradores del ciclo actual (0 a porPremio - 1). */
export function referralsInCycle(summary) {
  return Math.max(0, Number(summary?.porPremio || 0) - Number(summary?.paraProximo || 0));
}

/** Pesos que equivalen a unas monedas (1 moneda = $50). */
export function coinsToPesos(coins) {
  return `$${(Number(coins || 0) * 50).toLocaleString('es-CL')}`;
}

/** Dias que le quedan al servicio; 0 si no esta activo. */
export function daysLeft(status) {
  if (!status?.activo || !status.venceEn) return 0;
  return Math.max(0, Math.ceil((new Date(status.venceEn).getTime() - Date.now()) / 86400000));
}

/** Fraccion 0-1 del camino al proximo Diagnostico gratis. */
export function prizeProgress(status) {
  const per = Number(status?.necesidadesPorGratis || 0);
  if (per <= 0) return 0;
  const done = per - Number(status?.necesidadesParaProximoGratis || 0);
  return Math.min(1, Math.max(0, done / per));
}

// --- Perfil publico (`/talleres`) ---

export async function getWorkshopProfile(id) {
  return fetchApi(`/talleres/${encodeURIComponent(String(id))}`, { anonymous: true });
}

/** "7 meses", "1 año", "2 años y 3 meses": cuanto lleva el taller en RepuesTop. */
export function seniorityLabel(months) {
  const m = Number(months || 0);
  if (m < 1) return 'Nuevo';
  if (m < 12) return `${m} ${m === 1 ? 'mes' : 'meses'}`;
  const years = Math.floor(m / 12);
  const rest = m % 12;
  const base = `${years} ${years === 1 ? 'año' : 'años'}`;
  return rest > 0 ? `${base} y ${rest} ${rest === 1 ? 'mes' : 'meses'}` : base;
}
