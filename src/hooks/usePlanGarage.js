import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { useParametro } from '../remoteConfig/hooks';
import { obtenerPlanGarage } from '../services/garagePlanApi';
import { useAutomotora } from './useAutomotora';
import useTieneGarage from './useTieneGarage';

export const CLAVE_PLAN_GARAGE = ['plan-garage'];

/** Si el mantenedor ya encendió la venta de los planes del Garage. */
export const usePlanGarageEnVenta = () => useParametro('garage.plan.activo', false) === true;

/** El plan del Garage de quien entró. Sin datos si no se vende, no aplica (tienda, taller o automotora) o no se pudo leer. */
export function usePlanGarage() {
  const { user, isLoggedIn } = useAuth();
  const { esAutomotora } = useAutomotora();
  const aplica = useTieneGarage() && isLoggedIn && !esAutomotora;
  const activo = usePlanGarageEnVenta() && aplica;
  const consulta = useQuery({
    queryKey: [...CLAVE_PLAN_GARAGE, user?.userId ?? user?.id],
    queryFn: obtenerPlanGarage,
    enabled: Boolean(activo),
  });
  return { ...consulta, activo, cargando: Boolean(activo && consulta.isPending), plan: activo ? consulta.data : undefined };
}

/** Si el mantenedor ya encendió la venta de los planes de automotora. */
export const usePlanAutomotoraEnVenta = () => useParametro('automotora.plan.activo', false) === true;

/** El plan de una automotora aprobada: la misma cuenta y las mismas rutas del plan del Garage. Sin datos si no se vende. */
export function usePlanAutomotora() {
  const { user } = useAuth();
  const { aprobada } = useAutomotora();
  const activo = usePlanAutomotoraEnVenta() && aprobada;
  const { data } = useQuery({ queryKey: [...CLAVE_PLAN_GARAGE, user?.userId ?? user?.id], queryFn: obtenerPlanGarage, enabled: Boolean(activo) });
  return { activo, plan: activo ? data : undefined };
}

/** Los autos que no caben en el plan. Mientras no se sepa, ninguno. */
export const useAutosEnPausa = () => usePlanGarage().plan?.enPausa || [];

/** La bienvenida pide anotar mantenciones: a un auto en pausa no se le ofrece. Mientras el plan carga, se espera. */
export function useAdmiteBienvenida(id) {
  const { plan, cargando } = usePlanGarage();
  return !cargando && !plan?.enPausa.includes(Number(id));
}
