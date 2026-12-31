/**
 * Candados de las funciones que el plan de la cuenta no trae. Solo deciden qué se muestra: quien lo hace cumplir es el
 * servidor, que responde 422 `LIMITE_PLAN_<PERFIL>:<clave>`. Lo que el plan permite se lee con `hooks/usePermisosCuenta`.
 */
const EVENTO = 'repuestop:candado-plan';

/** Abre la ventana de Repuestín con lo que hace esa función y los planes que la traen. `mensaje`: el tope que ya llenó. */
export const abrirCandado = (clave, mensaje) => window.dispatchEvent(new CustomEvent(EVENTO, { detail: { clave, mensaje } }));

/** El permiso que pide cada vista de la cuenta (`/perfil/<vista>`), para su acceso en los menús. */
export const PERMISO_DE_VISTA = {
  tienda_asistente: 'repuestin.configurar',
  tienda_marcas: 'repuestin.configurar',
  ayuda_carga: 'carga.asistida',
  espacio_trabajo: 'espacio.trabajo',
  garage: 'garage.acceso',
};

/** Mirar el Garage de otro auto: el negocio según su plan (el de sus clientes o las consultas del mes); el comprador, siempre. */
export const permisoMirarGarage = (clave) => (clave === 'automotora' ? 'garage.consultas_mes' : 'garage.clientes');
/** Publicar un auto a la venta. */
export const permisoVender = (clave) => (clave === 'automotora' ? 'autos.max' : 'venta.avisos');

/**
 * Llevan candado, pero se entra: ahí se corta un acceso de soporte, que va con cualquier plan, o está la pantalla que dice qué
 * trae el plan.
 */
export const SE_ENTRA_IGUAL = ['ayuda_carga', 'espacio_trabajo', 'garage'];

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

/**
 * Los permisos de la cuenta con sesión. Un servidor antiguo no los tiene (404): una tienda los pide como antes (`respaldo`) y al
 * resto no se le cierra nada.
 */
export async function pedirPermisos(pedir, respaldo) {
  try {
    return (await pedir()) ?? null;
  } catch (error) {
    if (error?.status !== 404) throw error;
    return respaldo ? ((await respaldo()) ?? null) : null;
  }
}
