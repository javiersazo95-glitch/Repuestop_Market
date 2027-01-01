/**
 * Candados de las funciones que el plan de la cuenta no trae. Solo deciden qué se muestra: quien lo hace cumplir es el
 * servidor, que responde 422 `LIMITE_PLAN_<PERFIL>:<clave>`. Lo que el plan permite se lee con `hooks/usePermisosCuenta`.
 */
const EVENTO = 'repuestop:candado-plan';

/** Abre la ventana de Repuestín con lo que hace esa función y los planes que la traen. `mensaje`: el tope que ya llenó. */
export const abrirCandado = (clave, mensaje) => window.dispatchEvent(new CustomEvent(EVENTO, { detail: { clave, mensaje } }));

const PEDIDO = 'repuestop:pedir-cupo';
const GUARDADO = 'repuestop:algo-guardado';
let conVentana = 0;
const oirEvento = (nombre, oir) => {
  const recibe = (e) => oir(e.detail);
  window.addEventListener(nombre, recibe);
  return () => window.removeEventListener(nombre, recibe);
};
/** Muestra cuánto queda antes de usarlo. Sin la ventana en la página, sigue directo. `pedido`: { clave, titulo, boton, nota, seguir }. */
export const pedirCupo = (pedido) => (conVentana ? window.dispatchEvent(new CustomEvent(PEDIDO, { detail: pedido })) : pedido.seguir());
export function alPedirCupo(oir) {
  conVentana += 1;
  const quitar = oirEvento(PEDIDO, oir);
  return () => { conVentana -= 1; quitar(); };
}
/** El servidor aceptó un cambio (o una consulta que gasta): lo que el plan cuenta pudo moverse. */
export const avisarGuardado = () => window.dispatchEvent(new CustomEvent(GUARDADO));
export const alGuardarAlgo = (oir) => oirEvento(GUARDADO, oir);

/** El permiso que pide cada vista de la cuenta (`/perfil/<vista>`), para su acceso en los menús. */
export const PERMISO_DE_VISTA = {
  tienda_asistente: 'repuestin.configurar',
  tienda_marcas: 'repuestin.configurar',
  ayuda_carga: 'carga.asistida',
  buscan: 'encargos.ofertar',
  cotizaciones: 'cotizaciones.usar',
  tienda_redes: 'perfil.editar',
  espacio_trabajo: 'espacio.trabajo',
  citas_taller: 'citas.max_mes',
  mural_fallas: 'diagnosticos.registrar',
  garage: 'garage.acceso',
};

/** Mirar el Garage de otro auto: el negocio según su plan (el de sus clientes o las consultas del mes); el comprador, siempre. */
export const permisoMirarGarage = (clave) => (clave === 'automotora' ? 'garage.consultas_mes' : 'garage.clientes');
/** Publicar un auto a la venta. */
export const permisoVender = (clave) => (clave === 'automotora' ? 'autos.max' : 'venta.avisos');

/**
 * Llevan candado, pero se entra: ahí se corta un acceso de soporte, se miran los encargos y las cotizaciones o se comparte la tienda, que van con
 * cualquier plan, se terminan las citas ya aceptadas, se miran y comentan las fallas, o está la pantalla que dice qué trae el plan.
 */
export const SE_ENTRA_IGUAL = ['ayuda_carga', 'buscan', 'cotizaciones', 'tienda_redes', 'espacio_trabajo', 'citas_taller', 'mural_fallas', 'garage'];

export const alAbrirCandado = (oir) => oirEvento(EVENTO, oir);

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
