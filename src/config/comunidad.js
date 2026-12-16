/**
 * Interruptor de la Comunidad, el Garage y la cuenta de automotora. Sus rutas del servidor aún no están publicadas en
 * producción: encendidos al desarrollar y en el sitio de la rama `dev`, apagados en el resto. Se encienden en producción
 * con `VITE_COMUNIDAD_ACTIVA=true` cuando el servidor las tenga; `false` los apaga en cualquier parte.
 */
const valor = String(import.meta.env.VITE_COMUNIDAD_ACTIVA ?? '').trim().toLowerCase();
const enDev = import.meta.env.DEV || (typeof __DEPLOY_BRANCH__ !== 'undefined' && __DEPLOY_BRANCH__ === 'dev');
export const COMUNIDAD_ACTIVA = valor ? ['true', '1', 'si'].includes(valor) : Boolean(enDev);
