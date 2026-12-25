import { useQuery } from '@tanstack/react-query';
import { getMyAuctionRequests } from '../services/auctionApi';
import { getMyFaults } from '../services/faultApi';
import { etapaEncargo } from '../utils/encargos';

const lista = (datos) => datos?.content || (Array.isArray(datos) ? datos : []);

/** Lo que el comprador tiene andando: las fallas abiertas, y los encargos que reciben ofertas o esperan el pago. */
export const CONSULTAS_ABIERTOS = {
  falla: { queryKey: ['garage', 'fallas'], queryFn: getMyFaults, sigue: (falla) => falla.vigente !== false },
  encargar: { queryKey: ['garage', 'encargos'], queryFn: getMyAuctionRequests, sigue: (encargo) => ['abierto', 'porPagar'].includes(etapaEncargo(encargo, Date.now()).clave) },
};

/** Cuántas fallas (`falla`) o encargos (`encargar`) siguen andando. `cargando` hasta saberlo (si falla la consulta, son 0). */
export function useAbiertos(tipo, activo = true) {
  const { sigue, ...consulta } = CONSULTAS_ABIERTOS[tipo];
  const { data, isPending } = useQuery({ ...consulta, enabled: Boolean(activo) });
  return { abiertos: lista(data).filter(sigue).length, cargando: Boolean(activo) && isPending };
}
