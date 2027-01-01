import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import useConsultaGarage from '../../hooks/useConsultaGarage';
import { canjearQrGarage } from '../../services/garageApi';
import { avisarGuardado } from '../../utils/permisosTienda';

/** El auto de un código QR. A una automotora abrirlo le usa una consulta: `porAvisar` hasta que toca `abrir`. */
export default function useCompartido(token) {
  const queryKey = ['garage', 'compartido', token];
  const yaAbierto = Boolean(useQueryClient().getQueryData(queryKey));
  const { seCuentan, sabido } = useConsultaGarage();
  const [acepta, setAcepta] = useState(false);
  const pasa = acepta || yaAbierto || (sabido && !seCuentan);
  const consulta = useQuery({
    queryKey, enabled: pasa, retry: false, staleTime: Infinity,
    queryFn: async () => { const abierto = await canjearQrGarage(token); avisarGuardado(); return abierto; },
  });
  return { ...consulta, porAvisar: !pasa && sabido, abrir: () => setAcepta(true) };
}
