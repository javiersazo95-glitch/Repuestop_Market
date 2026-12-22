import { useMemo } from 'react';
import { PLANES_PERFIL } from '../data/planes';
import { usePlanGarageEnVenta } from './usePlanGarage';

/** Los planes de un perfil. Los pagados del Garage se leen «Pronto» hasta que el mantenedor encienda su venta. */
export function usePerfilPlanes(clave) {
  const enVenta = usePlanGarageEnVenta();
  return useMemo(() => {
    const perfil = PLANES_PERFIL[clave];
    if (clave !== 'garage' || enVenta) return perfil;
    return { ...perfil, planes: perfil.planes.map((p) => (p.precio > 0 ? { ...p, pronto: true } : p)) };
  }, [clave, enVenta]);
}
