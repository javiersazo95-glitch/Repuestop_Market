/**
 * Datos de la empresa que la automotora escribe al crear su cuenta (RUT, razón social, giro, dirección). El alta
 * (`/auth/register/dealer`) solo guarda el nombre: estos datos esperan aquí y llenan la solicitud de acreditación
 * de «Mi automotora», donde se suben los documentos. Se guardan por correo, en este navegador.
 */
const CLAVE = 'repuestop_borrador_automotora';

const normalizar = (correo) => String(correo || '').trim().toLowerCase();

export function guardarBorradorAutomotora(correo, datos) {
  if (!correo) return;
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ correo: normalizar(correo), datos, guardado: Date.now() }));
  } catch {
    // sin almacenamiento local la solicitud simplemente parte vacía
  }
}

/** El borrador de ese correo, o {} si no hay o es de otra cuenta. */
export function leerBorradorAutomotora(correo) {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE) || 'null');
    if (!guardado || !correo || guardado.correo !== normalizar(correo)) return {};
    return guardado.datos || {};
  } catch {
    return {};
  }
}

export function borrarBorradorAutomotora() {
  try { localStorage.removeItem(CLAVE); } catch { /* nada que borrar */ }
}
