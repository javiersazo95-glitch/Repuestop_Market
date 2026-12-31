import { useMemo } from 'react';
import { loQueIncluye } from '../utils/planesPerfil';
import { PLAN_TIENDA_GRATIS } from '../utils/planesTienda';
import { usePerfilPlanes } from './usePerfilPlanes';

/** Los planes de tienda para «Mi plan»: qué trae cada uno, su comisión y a cuáles se puede cambiar. `actual`: el que tiene. */
export function usePlanTienda(actual) {
  const perfil = usePerfilPlanes('tiendas', { actual });
  return useMemo(() => {
    const planDe = (codigo) => perfil.planes.find((p) => p.codigo === codigo);
    return {
      perfil,
      planDe,
      gratis: planDe(PLAN_TIENDA_GRATIS),
      incluye: (codigo) => loQueIncluye(perfil, codigo),
      otros: perfil.planes.filter((p) => p.codigo !== actual && !p.pronto && !p.fueraDeVenta),
    };
  }, [perfil, actual]);
}
