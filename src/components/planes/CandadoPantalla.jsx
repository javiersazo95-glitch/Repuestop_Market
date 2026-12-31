import React from 'react';
import { usePermisosTienda } from '../../hooks/usePermisosTienda';
import OfertaPermiso from './OfertaPermiso';

/** Una vista completa que el plan puede no traer. Quien llega por un enlace o un aviso ve qué hace y desde qué plan la tiene. */
export default function CandadoPantalla({ clave, children }) {
  const { permitido } = usePermisosTienda();
  return permitido(clave) ? children : <div className="vp op-vista"><OfertaPermiso clave={clave} /></div>;
}
