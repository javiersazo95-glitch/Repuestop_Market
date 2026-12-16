/**
 * Interruptor de la Comunidad, el Garage y la cuenta de automotora. Sus rutas del servidor aún no están publicadas en
 * producción: sin la variable quedan apagados en el sitio publicado y encendidos al desarrollar. Se enciende con
 * `VITE_COMUNIDAD_ACTIVA=true` cuando el servidor las tenga.
 */
const valor = String(import.meta.env.VITE_COMUNIDAD_ACTIVA ?? '').trim().toLowerCase();
export const COMUNIDAD_ACTIVA = valor ? ['true', '1', 'si'].includes(valor) : Boolean(import.meta.env.DEV);
