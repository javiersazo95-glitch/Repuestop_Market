import React, { useEffect, useState } from 'react';
import { CalendarCheck, Eye } from 'lucide-react';
import { getVisitasTallerApi } from '../../services/visitasTaller';
import { Contadores } from '../vista';

const Lista = ({ titulo, filas }) => (filas?.length > 0 ? (
  <div>
    <h4>{titulo}</h4>
    <ol>{filas.map((f) => <li key={f.texto}><span>{f.texto}</span><b>{f.veces}</b></li>)}</ol>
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
    <section className="vp-caja vg-visitas" aria-label="Visitas a tu taller">
      <h3>Quién mira tu taller</h3>
      <Contadores etiqueta="Visitas" items={[
        { id: 'visitas', valor: Number(datos.visitas).toLocaleString('es-CL'), texto: 'visitas', icono: Eye, tono: 'azul', detalle: `En ${datos.dias} días` },
        datos.nivel !== 'CONTEO' && { id: 'citas', valor: datos.citas, texto: 'citas pedidas', icono: CalendarCheck, tono: 'verde', detalle: `En ${datos.dias} días` },
      ]} />
      <div className="vg-visitas-listas">
        <Lista titulo="Servicios que más abren" filas={datos.serviciosVistos} />
        <Lista titulo="Buscan en tu comuna" filas={datos.busquedasComuna} />
        <Lista titulo="Fallas publicadas en tu comuna" filas={datos.pidenEnTuComuna} />
      </div>
    </section>
  );
}
