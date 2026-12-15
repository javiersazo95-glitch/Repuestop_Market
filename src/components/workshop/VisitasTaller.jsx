import React, { useEffect, useState } from 'react';
import { getVisitasTallerApi } from '../../services/visitasTaller';

const Lista = ({ titulo, filas }) => (filas?.length > 0 ? (
  <div className="at-visitas-lista">
    <h3>{titulo}</h3>
    <ul>
      {filas.map((f) => <li key={f.texto}><span>{f.texto}</span><b>{f.veces}</b></li>)}
    </ul>
  </div>
) : null);

/** Visitas del perfil del taller, según lo que incluye su plan. */
export default function VisitasTaller() {
  const [datos, setDatos] = useState(null);
  useEffect(() => {
    let vivo = true;
    getVisitasTallerApi()?.then((r) => { if (vivo) setDatos(r); }).catch(() => {});
    return () => { vivo = false; };
  }, []);

  if (!datos?.nivel) return null;
  return (
    <section className="at-visitas" aria-label="Visitas a tu taller">
      <p>
        <b>{Number(datos.visitas).toLocaleString('es-CL')}</b> visitas
        {datos.nivel !== 'CONTEO' && <> y <b>{datos.citas}</b> citas pedidas</>} en {datos.dias} días
      </p>
      <Lista titulo="Servicios que más abren" filas={datos.serviciosVistos} />
      <Lista titulo="Buscan en tu comuna" filas={datos.busquedasComuna} />
      <Lista titulo="Fallas publicadas en tu comuna" filas={datos.pidenEnTuComuna} />
    </section>
  );
}
