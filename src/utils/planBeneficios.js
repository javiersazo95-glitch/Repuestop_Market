const numero = (valor) => Number(valor) || 0;

/** Rebaja de lanzamiento de un plan, o null. Las tiendas no tienen: su primer mes gratis se dice en `planesTienda`. */
export function lanzamientoDe(plan) {
  if (plan?.perfil === 'TIENDA' || !(numero(plan?.lanzamiento?.monto) > 0)) return null;
  const { monto, meses, cupo } = plan.lanzamiento;
  return { descuento: Math.min(numero(monto), numero(plan.mensualidad)), meses: numero(meses), cupo: numero(cupo) };
}
