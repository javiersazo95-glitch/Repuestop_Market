import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useConsultaResumenCitas } from './useCalendarioCuenta';

const PESTANAS = ['mis', 'servicios'];

/**
 * La pestaña de «Agendamientos» del Garage: con una cita por venir parte en «Mis citas»; sin ninguna, en «Talleres». Queda
 * en la dirección (`?pestana=`), así que cancelar la única cita no la cambia y volver desde un taller la conserva.
 * `pestana` es null mientras no se sabe si tiene citas, para no saltar de una a otra.
 */
export function usePestanaAgendamientos() {
  const [params, setParams] = useSearchParams();
  const { data, isPending } = useConsultaResumenCitas(true);
  const vigentes = (data?.cliente?.pendientes ?? 0) + (data?.cliente?.aceptadas ?? 0);
  const pedida = PESTANAS.includes(params.get('pestana')) ? params.get('pestana') : null;
  const pestana = pedida || (isPending ? null : vigentes > 0 ? 'mis' : 'servicios');
  const elegir = (valor) => setParams((actual) => { const siguiente = new URLSearchParams(actual); siguiente.set('pestana', valor); return siguiente; }, { replace: true });
  useEffect(() => {
    if (pestana && !pedida) elegir(pestana);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pestana, pedida]);
  return { pestana, elegir, vigentes };
}
