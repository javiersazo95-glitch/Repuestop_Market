import { ROUTES, profilePath } from '../routes/paths';
import { tieneMiPlan } from '../utils/activacionTienda';
import { resumenGarage, resumenTaller, resumenTienda } from '../utils/resumenPlan';
import { PLAN_TIENDA_GRATIS } from '../utils/planesTienda';
import { useCuentaConPlan } from './useCuentaConPlan';
import { usePlanAutomotora, usePlanGarage } from './usePlanGarage';

const GRATIS = 'Plan Gratis';
const VER = 'Ver planes';

/**
 * El plan de la cuenta en una línea, para el chip del perfil: `texto` («Plan Medio · 14 días») y `ruta`, su «Mi plan». Nulo si sus
 * planes están apagados o todavía no se sabe.
 */
export function useResumenPlan() {
  const cuenta = useCuentaConPlan();
  const garage = usePlanGarage();
  const automotora = usePlanAutomotora();
  const con = ({ titulo, corto }, ruta) => ({ texto: corto ? `${titulo} · ${corto}` : titulo, ruta });

  if (cuenta?.clave === 'tiendas') {
    const { datos, ruta } = cuenta;
    if (!tieneMiPlan(datos)) return null;
    if (cuenta.conPlan || datos.bajaEnCurso) return con(resumenTienda(datos), ruta);
    return { texto: cuenta.plan === PLAN_TIENDA_GRATIS ? GRATIS : VER, ruta };
  }
  if (cuenta) {
    if (!cuenta.datos) return null;
    return cuenta.conPlan ? con(resumenTaller(cuenta.datos), cuenta.ruta) : cuenta.plan && { texto: GRATIS, ruta: cuenta.ruta };
  }
  const { plan } = automotora.activo ? automotora : garage;
  if (!plan) return null;
  if (plan.periodicidad != null) return con(resumenGarage(plan), ROUTES.garagePlan);
  return { texto: plan.planCodigo ? GRATIS : VER, ruta: plan.planCodigo ? ROUTES.garagePlan : profilePath('planes') };
}
