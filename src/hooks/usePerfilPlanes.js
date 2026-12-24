import { useMemo } from 'react';
import { conTopeDeCitas, PLANES_PERFIL } from '../data/planes';
import { useParametro } from '../remoteConfig/hooks';
import { usePlanAutomotoraEnVenta, usePlanGarageEnVenta } from './usePlanGarage';

/** Los planes de un perfil. Los pagados del Garage, los de automotora y el tope de citas se leen «Pronto» hasta que el mantenedor los encienda. */
export function usePerfilPlanes(clave) {
  const garageEnVenta = usePlanGarageEnVenta();
  const automotoraEnVenta = usePlanAutomotoraEnVenta();
  const topeCitas = useParametro('citas.tope.activo', false) === true;
  return useMemo(() => {
    const perfil = conTopeDeCitas(PLANES_PERFIL[clave], topeCitas);
    const enVenta = { garage: garageEnVenta, automotora: automotoraEnVenta }[clave] ?? true;
    if (enVenta) return perfil;
    return { ...perfil, planes: perfil.planes.map((p) => (p.precio > 0 ? { ...p, pronto: true } : p)) };
  }, [clave, garageEnVenta, automotoraEnVenta, topeCitas]);
}
