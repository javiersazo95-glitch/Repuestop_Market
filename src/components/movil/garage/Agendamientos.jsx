import React from 'react';
import { Navigate } from 'react-router-dom';
import { usePestanaAgendamientos } from '../../../hooks/usePestanaAgendamientos';
import { garagePath } from '../../../routes/paths';
import { ContenidoAgendamientos } from '../../garage/Agendamientos';
import { mensajeDe, useAuto } from '../../garage/comun';
import { usePermisos } from '../../garage/useAcciones';
import { Cargando, Fallo, PantallaApp, Pestanas } from '../ui';

/** Agendamientos del Garage en el celular (`app/garage/agendamientos.tsx`): «Mis citas» y «Talleres» con el auto puesto. */
export default function Agendamientos({ id }) {
  const { agendar } = usePermisos();
  const { data, error, isPending, refetch } = useAuto(id);
  const { pestana, elegir, vigentes } = usePestanaAgendamientos();
  if (!agendar) return <Navigate to={garagePath(id)} replace />;
  return (
    <>
      <PantallaApp titulo="Agendamientos" volver={garagePath(id)} className="ag-agendamientos">
        <Pestanas etiqueta="Agendamientos" activa={pestana} onElegir={elegir} items={[{ id: 'mis', texto: 'Mis citas', aviso: vigentes }, { id: 'servicios', texto: 'Talleres' }]} />
        {!data && (isPending ? <Cargando filas={3} /> : <Fallo titulo="No pudimos abrir este auto" onReintentar={refetch}>{mensajeDe(error)}</Fallo>)}
      </PantallaApp>
      {/* Fuera de `.ap`: las citas y el directorio traen su propio estilo, y el de estas pantallas les quitaría la forma a sus botones. */}
      {data && <div className="vp ag-agendamientos-cuerpo"><ContenidoAgendamientos auto={data.vehiculo} pestana={pestana} elegir={elegir} /></div>}
    </>
  );
}
