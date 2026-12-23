import { useMemo } from 'react';
import { conTopeDeCitas, PLANES_PERFIL } from '../data/planes';
import { useParametro } from '../remoteConfig/hooks';
import { usePlanGarageEnVenta } from './usePlanGarage';

/** Los planes de un perfil. Los pagados del Garage y el tope de citas se leen «Pronto» hasta que el mantenedor los encienda. */
export function usePerfilPlanes(clave) {
  const enVenta = usePlanGarageEnVenta();
  const topeCitas = useParametro('citas.tope.activo', false) === true;
  return useMemo(() => {
    const perfil = conTopeDeCitas(PLANES_PERFIL[clave], topeCitas);
    if (clave !== 'garage' || enVenta) return perfil;
    return { ...perfil, planes: perfil.planes.map((p) => (p.precio > 0 ? { ...p, pronto: true } : p)) };
  }, [clave, enVenta, topeCitas]);
}
