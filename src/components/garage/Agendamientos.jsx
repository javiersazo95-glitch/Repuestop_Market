import React from 'react';
import { Navigate } from 'react-router-dom';
import { CalendarClock } from 'lucide-react';
import { usePestanaAgendamientos } from '../../hooks/usePestanaAgendamientos';
import { garagePath } from '../../routes/paths';
import { vehiculoTitulo } from '../../utils/garage/garage';
import MyAppointmentsHub from '../talleres/MyAppointmentsHub';
import TalleresDirectoryView from '../talleres/TalleresDirectoryView';
import { Cargando } from '../vista';
import { MarcoAuto, Pestanas, plural } from './comun';
import { usePermisos } from './useAcciones';
import '../../styles/garage-agendamientos.css';

/** Lo de cada pestaña, con el auto ya puesto. Lo comparten el computador y el celular. */
export function ContenidoAgendamientos({ auto, pestana, elegir }) {
  if (!pestana) return <Cargando texto="Cargando tus citas…" />;
  return pestana === 'mis'
    ? <MyAppointmentsHub embebida customerOnly initialSegment="pedidas" nombreAuto={vehiculoTitulo(auto)} onBuscarTaller={() => elegir('servicios')} />
    : <TalleresDirectoryView autoFijo={auto} onVerCitas={() => elegir('mis')} />;
}

/** Agendamientos del Garage: las citas del comprador y los talleres donde pedir hora, igual que `garage/agendamientos.tsx` de la app. */
export default function Agendamientos({ id }) {
  const { agendar } = usePermisos();
  const { pestana, elegir, vigentes } = usePestanaAgendamientos();
  if (!agendar) return <Navigate to={garagePath(id)} replace />;
  const consejo = ({ vehiculo }) => (pestana === 'mis'
    ? vigentes > 0
      ? { texto: `Tienes ${plural(vigentes, 'cita', 'citas')} por venir. Si no puedes ir, cámbiala o cancélala aquí mismo.`, boton: 'Pedir otra hora', alTocar: () => elegir('servicios') }
      : { texto: 'Aquí verás tus visitas al taller. Cuando quieras, buscamos uno y pides hora.', boton: 'Buscar un taller', alTocar: () => elegir('servicios') }
    : { texto: `Elige un taller y pide hora. Los datos de tu ${vehiculoTitulo(vehiculo)} ya van puestos.` });
  return (
    <MarcoAuto id={id} vista="agendamientos" icono={CalendarClock} titulo="Agendamientos" bajada="Tus citas y los talleres donde pedir hora." consejo={consejo}>
      {({ vehiculo }) => (
        <>
          <Pestanas etiqueta="Agendamientos" activa={pestana} onElegir={elegir} items={[{ id: 'mis', texto: 'Mis citas', cuantos: vigentes }, { id: 'servicios', texto: 'Talleres' }]} />
          <ContenidoAgendamientos auto={vehiculo} pestana={pestana} elegir={elegir} />
        </>
      )}
    </MarcoAuto>
  );
}
