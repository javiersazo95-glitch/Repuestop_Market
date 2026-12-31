/** Enlace de soporte para crear una contraseña nueva: `/restablecer-clave#t=TOKEN`. */

/** Lo más largo que acepta el servidor. */
export const CLAVE_MAX = 72;
const CLAVE_MIN = 8;

/** El token viaja en el fragmento: el navegador no lo manda al servidor ni queda en los registros. */
export function tokenDelFragmento(hash) {
  return new URLSearchParams(String(hash || '').replace(/^#/, '')).get('t') || '';
}

/** Qué le falta a la contraseña nueva, o '' si está lista. El largo del equipo (12) lo exige el servidor. */
export function errorClaveNueva(clave, confirmacion) {
  if (!clave.trim()) return 'Escribe tu contraseña nueva.';
  if (clave.length < CLAVE_MIN) return `La contraseña debe tener al menos ${CLAVE_MIN} caracteres.`;
  if (clave !== confirmacion) return 'Las contraseñas no coinciden.';
  return '';
}
