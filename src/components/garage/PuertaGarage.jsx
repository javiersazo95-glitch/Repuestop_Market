import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Trash2 } from 'lucide-react';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { usePerfilPlanes } from '../../hooks/usePerfilPlanes';
import { quitarDelGarage } from '../../services/garageApi';
import { loQueIncluye } from '../../utils/planesPerfil';
import ConfirmDialog from '../ConfirmDialog';
import OfertaPermiso from '../planes/OfertaPermiso';
import { useAccion, useGarage } from './comun';

const ACCESO = 'garage.acceso';

/** Lo que ya tenía guardado: no se pierde, y puede quitarlo aunque no contrate. `conPlan`: se le ofrece el plan Garage. */
function LoGuardado({ conPlan }) {
  const { data: autos } = useGarage();
  const cache = useQueryClient();
  const [quitando, setQuitando] = useState(false);
  const { ocupado, error, correr } = useAccion();
  if (!autos?.length) return null;
  const uno = autos.length === 1;
  const quitar = () => correr(async () => {
    try { for (const { id } of autos) await quitarDelGarage(id); } finally { await cache.invalidateQueries({ queryKey: ['garage'] }); }
    setQuitando(false);
  });
  return (
    <>
      <p>{uno ? 'Tu auto y su historial siguen guardados.' : 'Tus autos y su historial siguen guardados.'}{conPlan && (uno ? ' Al contratar el plan Garage lo vuelves a ver.' : ' Al contratar el plan Garage los vuelves a ver.')}</p>
      <button type="button" className="vp-enlace is-peligro" onClick={() => setQuitando(true)}><Trash2 size={18} aria-hidden="true" /> {uno ? 'Quitar mi auto y borrar sus papeles' : 'Quitar mis autos y borrar sus papeles'}</button>
      <ConfirmDialog isOpen={quitando} title={`¿Quitar ${uno ? 'tu auto' : `tus ${autos.length} autos`} del Garage?`}
        message={uno ? 'Deja de verse en tu cuenta y se borran los papeles que subiste. Si estaba a la venta, su aviso se pausa. No se puede deshacer.'
          : 'Dejan de verse en tu cuenta y se borran los papeles que subiste. Si estaban a la venta, su aviso se pausa. No se puede deshacer.'}
        confirmLabel={uno ? 'Sí, quitarlo' : 'Sí, quitarlos'} cancelLabel={uno ? 'Conservarlo' : 'Conservarlos'} isBusy={ocupado} error={error} onConfirm={quitar} onCancel={() => setQuitando(false)} />
    </>
  );
}

/** Todo lo del Garage propio: con un plan que no lo trae, qué es, qué incluye el plan Garage y lo que ya tenía guardado. */
export default function PuertaGarage({ children }) {
  const { permitido, clave, porAprobar } = usePermisosCuenta();
  const perfil = usePerfilPlanes(clave);
  if (permitido(ACCESO)) return children;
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
