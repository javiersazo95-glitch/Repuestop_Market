import React, { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { PERMISOS_TIENDA } from '../../hooks/usePermisosTienda';
import { alLlegarAlLimite } from '../../utils/limitePlan';
import { alAbrirCandado } from '../../utils/permisosTienda';
import OfertaPermiso from './OfertaPermiso';

/**
 * La ventana de Repuestín para lo que el plan de la tienda no trae: se abre al tocar un candado y también cuando el
 * servidor frena algo por el plan. Vive en la raíz, así ninguna vista la repite.
 */
export default function VentanaPlanTienda() {
  const queryClient = useQueryClient();
  const [abierta, setAbierta] = useState(null);
  useEffect(() => {
    const quitar = [
      alAbrirCandado((clave) => setAbierta({ clave })),
      alLlegarAlLimite((limite) => {
        setAbierta(limite);
        // El servidor frenó algo que aquí se veía abierto: el plan o el permiso cambió.
        queryClient.invalidateQueries({ queryKey: PERMISOS_TIENDA });
      }, 'tienda'),
    ];
    return () => quitar.forEach((q) => q());
  }, [queryClient]);
  if (!abierta) return null;
  return <OfertaPermiso key={abierta.clave} clave={abierta.clave} mensaje={abierta.mensaje} onCerrar={() => setAbierta(null)} />;
}
