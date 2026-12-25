import { useConsultaResumenCitas } from './useCalendarioCuenta';
import { usePestanaEnRuta } from './usePestanaEnRuta';

const PESTANAS = ['mis', 'servicios'];

/**
 * La pestaña de «Agendamientos» del Garage: con una cita por venir parte en «Mis citas»; sin ninguna, en «Talleres». Queda
 * en la dirección, así que cancelar la única cita no la cambia. `pestana` es null mientras no se sabe si tiene citas.
 */
export function usePestanaAgendamientos() {
  const { data, isPending } = useConsultaResumenCitas(true);
  const vigentes = (data?.cliente?.pendientes ?? 0) + (data?.cliente?.aceptadas ?? 0);
  return { ...usePestanaEnRuta(PESTANAS, isPending ? null : vigentes > 0 ? 'mis' : 'servicios'), vigentes };
}
