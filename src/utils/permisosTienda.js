/**
 * Candados de las funciones que el plan de la tienda no trae. Solo deciden qué se muestra: quien lo hace cumplir es el
 * servidor, que responde 422 `LIMITE_PLAN_TIENDA:<clave>`. Lo que el plan permite se lee con `hooks/usePermisosTienda`.
 */
const EVENTO = 'repuestop:candado-plan';

/** Abre la ventana de Repuestín con lo que hace esa función y los planes que la traen. */
export const abrirCandado = (clave) => window.dispatchEvent(new CustomEvent(EVENTO, { detail: clave }));

/** El permiso que pide cada vista de la cuenta de la tienda (`/perfil/<vista>`), para su acceso en los menús. */
export const PERMISO_DE_VISTA = {
  tienda_asistente: 'repuestin.configurar',
  tienda_marcas: 'repuestin.configurar',
  ayuda_carga: 'carga.asistida',
};

/** Llevan candado, pero se entra: ahí se responde o se corta un acceso de soporte, que va con cualquier plan. */
export const SE_ENTRA_IGUAL = ['ayuda_carga'];

export function alAbrirCandado(oir) {
  const recibe = (e) => oir(e.detail);
  window.addEventListener(EVENTO, recibe);
  return () => window.removeEventListener(EVENTO, recibe);
}

/** Lo que responde el servidor, en preguntas cortas. Lo que no se sabe se ve abierto: es preferible que él lo frene. */
export function leerPermisos(datos) {
  const permiso = (clave) => datos?.permisos?.find((p) => p.clave === clave);
  return { plan: datos ?? null, permiso, permitido: (clave) => !datos || datos.sinRestricciones || permiso(clave)?.permitido !== false };
}
