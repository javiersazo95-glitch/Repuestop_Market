import React from 'react';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import OfertaPermiso from './OfertaPermiso';

/** Una vista completa que el plan puede no traer. Quien llega por un enlace o un aviso ve qué hace y desde qué plan la tiene. `extra`: algo propio, antes de los planes. */
export default function CandadoPantalla({ clave, extra, children }) {
  const { permitido } = usePermisosCuenta();
  return permitido(clave) ? children : <div className="vp op-vista"><OfertaPermiso clave={clave}>{extra}</OfertaPermiso></div>;
}
