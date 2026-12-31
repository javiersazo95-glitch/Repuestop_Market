import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CLAVE_PLAN_GARAGE } from '../../hooks/usePlanGarage';
import { PERMISOS_CUENTA } from '../../hooks/usePermisosCuenta';
import { alLlegarAlLimite } from '../../utils/limitePlan';
import { alAbrirCandado } from '../../utils/permisosTienda';
import { tocaAvisar } from '../../utils/planGarage';
import OfertaPermiso from './OfertaPermiso';

/**
 * La ventana de Repuestín para lo que el plan de la cuenta no trae: se abre al tocar un candado y también cuando el servidor
 * frena algo por el plan. Vive en la raíz y sirve a los cuatro perfiles, así ninguna vista la repite.
 */
export default function VentanaPlan() {
  const queryClient = useQueryClient();
  const [abierta, setAbierta] = useState(null);
  useEffect(() => {
    const quitar = [
      alAbrirCandado(setAbierta),
      alLlegarAlLimite((limite) => {
        if (tocaAvisar(limite.clave)) setAbierta(limite);
        // El servidor frenó algo que aquí se veía abierto: el plan, lo usado o el permiso cambió.
        queryClient.invalidateQueries({ queryKey: PERMISOS_CUENTA });
        queryClient.invalidateQueries({ queryKey: CLAVE_PLAN_GARAGE });
      }),
    ];
    return () => quitar.forEach((q) => q());
  }, [queryClient]);
  if (!abierta) return null;
  return <OfertaPermiso key={abierta.clave} clave={abierta.clave} mensaje={abierta.mensaje} onCerrar={() => setAbierta(null)} />;
}
