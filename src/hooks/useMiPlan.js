import { ROUTES } from '../routes/paths';
import { useCuentaConPlan } from './useCuentaConPlan';
import { usePlanAutomotora, usePlanGarage } from './usePlanGarage';

/**
 * «Mi plan» de quien ya contrató uno, o null: lo primero que ve es el suyo, y el catálogo solo al compararlo. Vale para los
 * cuatro perfiles, aunque deba un pago.
 */
/** El menú de una cuenta con plan: «Planes y precios» pasa a ser «Mi plan»; si ya tiene esa entrada, no se repite. */
export const menuConMiPlan = (grupos, mio) => (!mio ? grupos : grupos.map((grupo) => ({
  ...grupo,
  items: grupo.items.flatMap((item) => (item.id !== 'planes' ? [item]
    : grupo.items.some((otro) => otro.id === 'mi_plan') ? [] : [{ ...item, label: 'Mi plan', href: mio.ruta }])),
})));

export function useMiPlan() {
  const cuenta = useCuentaConPlan();
  const garage = usePlanGarage();
  const automotora = usePlanAutomotora();
  if (cuenta) return cuenta.conPlan ? { ruta: cuenta.ruta } : null;
  const { plan } = automotora.activo ? automotora : garage;
  return plan?.periodicidad != null ? { ruta: ROUTES.garagePlan } : null;
}
