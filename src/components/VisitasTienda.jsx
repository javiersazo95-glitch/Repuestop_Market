import React, { useEffect, useState } from 'react';
import { getVisitasTiendaApi } from '../services/visitasTienda';

const Lista = ({ titulo, filas }) => (filas?.length > 0 ? (
  <div className="at-visitas-lista">
    <h3>{titulo}</h3>
    <ul>
      {filas.map((f) => <li key={f.termino}><span>{f.termino}</span><b>{f.veces}</b></li>)}
    </ul>
  </div>
) : null);

/** Visitas y búsquedas de la página de la tienda, según lo que incluye su plan. */
export default function VisitasTienda({ sellerId }) {
  const [datos, setDatos] = useState(null);
  useEffect(() => {
    let vivo = true;
    getVisitasTiendaApi(sellerId)?.then((r) => { if (vivo) setDatos(r); }).catch(() => {});
    return () => { vivo = false; };
  }, [sellerId]);

  if (!datos?.nivel) return null;
  return (
    <section className="at-visitas" aria-label="Visitas a tu tienda">
      <p><b>{Number(datos.visitas).toLocaleString('es-CL')}</b> visitas a tu tienda en {datos.dias} días</p>
      <Lista titulo="Lo que buscan" filas={datos.buscado} />
      <Lista titulo="Buscan y no tienes" filas={datos.noEncontrado} />
      <Lista titulo="Piden por encargo y no tienes" filas={datos.encargos} />
    </section>
  );
}
