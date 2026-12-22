/** El servidor avisa que algo no cabe en el plan del Garage con el código `LIMITE_PLAN_GARAGE:<clave>`. */
const CODIGO = 'LIMITE_PLAN_GARAGE:';
const EVENTO = 'repuestop:limite-plan';

export function avisarLimitePlan(clave, mensaje) {
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: { clave, mensaje } }));
}

/** Solo por algo que la persona hizo: una lectura que no cabe en el plan no interrumpe. */
export function avisarSiEsLimite(metodo, estado, datos) {
  if (estado !== 422 || String(metodo || 'GET').toUpperCase() === 'GET') return;
  const codigo = String(datos?.error || '');
  if (codigo.startsWith(CODIGO)) avisarLimitePlan(codigo.slice(CODIGO.length), String(datos.message || ''));
}

export function alLlegarAlLimite(alAvisar) {
  const oir = (e) => alAvisar(e.detail);
  window.addEventListener(EVENTO, oir);
  return () => window.removeEventListener(EVENTO, oir);
}
