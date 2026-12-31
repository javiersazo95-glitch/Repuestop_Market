/**
 * El servidor avisa que algo no cabe en el plan con un 422 y el código `LIMITE_PLAN_<PERFIL>:<clave>`. Todos los perfiles
 * comparten la misma ventana en la raíz (`VentanaPlan`).
 */
const CODIGO = /^LIMITE_PLAN_(?:TIENDA|TALLER|AUTOMOTORA|GARAGE):(.+)$/;
const EVENTO = 'repuestop:limite-plan';

const claveDe = (datos) => CODIGO.exec(String(datos?.error || ''))?.[1];

export function avisarLimitePlan(clave, mensaje) {
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: { clave, mensaje } }));
}

/** Mirar el Garage de un auto ajeno es una lectura, pero la persona la pidió y gasta una consulta. */
const PEDIDA = 'garage.consultas_mes';

/** Solo por algo que la persona hizo: el resto de las lecturas que no caben en el plan no interrumpen. */
export function avisarSiEsLimite(metodo, estado, datos) {
  const clave = estado === 422 ? claveDe(datos) : null;
  if (clave && (clave === PEDIDA || String(metodo || 'GET').toUpperCase() !== 'GET')) avisarLimitePlan(clave, String(datos.message || ''));
}

/** El permiso que frenó el servidor, o nada si el error es otro. */
export const permisoDelLimite = (error) => (error?.status === 422 ? claveDe(error.data) : undefined);

/** El tope del plan ya se explica en su ventana: quien muestra errores propios no lo repite. */
export const yaSeAvisoDelPlan = (error) => Boolean(permisoDelLimite(error));

export function alLlegarAlLimite(alAvisar) {
  const oir = ({ detail }) => alAvisar(detail);
  window.addEventListener(EVENTO, oir);
  return () => window.removeEventListener(EVENTO, oir);
}
