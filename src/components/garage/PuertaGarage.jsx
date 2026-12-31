import React from 'react';
import { Check } from 'lucide-react';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { usePerfilPlanes } from '../../hooks/usePerfilPlanes';
import { loQueIncluye } from '../../utils/planesPerfil';
import OfertaPermiso from '../planes/OfertaPermiso';
import LoGuardado from './LoGuardado';

const ACCESO = 'garage.acceso';

/**
 * Todo lo del Garage propio: con un plan que no lo trae, qué es, qué incluye el plan Garage y lo que ya tenía guardado. `sinPlan`: lo que se
 * muestra en vez de la puerta, si esa parte no pide plan.
 */
export default function PuertaGarage({ sinPlan, children }) {
  const { permitido, clave, porAprobar } = usePermisosCuenta();
  const perfil = usePerfilPlanes(clave);
  if (permitido(ACCESO)) return children;
  if (sinPlan) return sinPlan;
  const plan = !porAprobar && perfil.planes.find((p) => p.precio > 0);
  return (
    <div className="vp op-vista">
      <OfertaPermiso clave={ACCESO}>
        {plan && <ul className="op-trae" aria-label={`Lo que trae el plan ${plan.nombre}`}>{loQueIncluye(perfil, plan.codigo).map((texto) => <li key={texto}><Check size={17} strokeWidth={3} aria-hidden="true" />{texto}</li>)}</ul>}
        <LoGuardado conPlan={!porAprobar} />
      </OfertaPermiso>
    </div>
  );
}
