/**
 * El servidor avisa que algo no cabe en el plan con un 422 y el código `LIMITE_PLAN_GARAGE:<clave>` o
 * `LIMITE_PLAN_TIENDA:<clave>`. Cada uno tiene su ventana en la raíz (`LimitePlanGarage`, `VentanaPlanTienda`).
 */
const CODIGOS = { garage: 'LIMITE_PLAN_GARAGE:', tienda: 'LIMITE_PLAN_TIENDA:' };
const EVENTO = 'repuestop:limite-plan';

const planDe = (codigo) => Object.keys(CODIGOS).find((cual) => String(codigo || '').startsWith(CODIGOS[cual]));

export function avisarLimitePlan(clave, mensaje, cual = 'garage') {
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: { clave, mensaje, cual } }));
}

/** Solo por algo que la persona hizo: una lectura que no cabe en el plan no interrumpe. */
export function avisarSiEsLimite(metodo, estado, datos) {
  if (estado !== 422 || String(metodo || 'GET').toUpperCase() === 'GET') return;
  const cual = planDe(datos?.error);
  if (cual) avisarLimitePlan(datos.error.slice(CODIGOS[cual].length), String(datos.message || ''), cual);
}

/** El tope del plan de la tienda ya se explica en su ventana: quien muestra errores propios no lo repite. */
export const yaSeAvisoDelPlan = (error) => error?.status === 422 && planDe(error?.data?.error) === 'tienda';

export function alLlegarAlLimite(alAvisar, cual = 'garage') {
  const oir = ({ detail: { cual: de, ...limite } }) => { if (de === cual) alAvisar(limite); };
  window.addEventListener(EVENTO, oir);
  return () => window.removeEventListener(EVENTO, oir);
}
