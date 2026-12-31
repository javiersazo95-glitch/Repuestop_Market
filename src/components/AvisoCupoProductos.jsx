import '../styles/tienda-personalizada.css';
import React, { useEffect, useState } from 'react';
import { fetchApi } from '../services/api';
import { abrirCandado } from '../utils/permisosTienda';

/** Aviso corto cuando la tienda llega al 80 % de los productos de su plan. */
export default function AvisoCupoProductos() {
  const [cupo, setCupo] = useState(null);
  useEffect(() => {
    let vivo = true;
    fetchApi('/tienda/cupo-productos')?.then((r) => { if (vivo) setCupo(r); }).catch(() => {});
    return () => { vivo = false; };
  }, []);

  if (!cupo?.cerca) return null;
  return (
    <p className="aviso-cupo" role="status">
      Llevas {Number(cupo.usados).toLocaleString('es-CL')} de {Number(cupo.maximo).toLocaleString('es-CL')} repuestos de tu plan.
      {' '}<button type="button" className="vp-enlace" onClick={() => abrirCandado('productos.max')}>Publicar más</button>
    </p>
  );
}
