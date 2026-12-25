import React from 'react';
import { Navigate } from 'react-router-dom';
import { garagePath } from '../../../routes/paths';
import { ContenidoGestion, GESTIONES, usePestanaGestion } from '../../garage/FallasYEncargos';
import { mensajeDe, useAuto } from '../../garage/comun';
import { usePermisos } from '../../garage/useAcciones';
import { Cargando, Fallo, PantallaApp, Pestanas } from '../ui';

/** Fallas y encargos del Garage en el celular: lo ya registrado y el formulario, en dos pestañas como «Agendamientos». */
function Gestion({ id, tipo }) {
  const permisos = usePermisos();
  const { data, error, isPending, refetch } = useAuto(id);
  const { pestana, elegir, abiertos } = usePestanaGestion(tipo);
  const { titulo, mis, nuevo } = GESTIONES[tipo];
  if (!permisos[tipo]) return <Navigate to={garagePath(id)} replace />;
  return (
    <>
      <PantallaApp titulo={titulo} volver={garagePath(id)} className="ag-agendamientos">
        <Pestanas etiqueta={titulo} activa={pestana} onElegir={elegir} items={[{ id: 'mis', texto: mis, aviso: abiertos }, { id: 'nuevo', texto: nuevo }]} />
        {!data && (isPending ? <Cargando filas={3} /> : <Fallo titulo="No pudimos abrir este auto" onReintentar={refetch}>{mensajeDe(error)}</Fallo>)}
      </PantallaApp>
      {/* Fuera de `.ap`, como en Agendamientos: las listas y los formularios traen su propio estilo. */}
      {data && <div className="vp ag-agendamientos-cuerpo"><ContenidoGestion tipo={tipo} auto={data.vehiculo} pestana={pestana} elegir={elegir} /></div>}
    </>
  );
}

export const Fallas = ({ id }) => <Gestion id={id} tipo="falla" />;
export const Encargos = ({ id }) => <Gestion id={id} tipo="encargar" />;
