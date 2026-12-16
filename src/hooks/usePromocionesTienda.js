import { useQueries, useQuery } from '@tanstack/react-query';
import { getProductosPromocionApi, getPromocionesTiendaApi } from '../services/api';
import { adaptProduct } from '../services/adapters';

/** Las promociones vigentes de una tienda, la más nueva primero. */
export function usePromocionesTienda(storeId) {
  return useQuery({
    queryKey: ['tienda-promociones', storeId],
    queryFn: () => getPromocionesTiendaApi(storeId),
    enabled: Boolean(storeId),
    staleTime: 60 * 1000,
  });
}

/** Los repuestos de una promoción. La fila de «Inicio» y la vista de su banner comparten la consulta. */
export const consultaPromocion = (storeId, promocionId) => ({
  queryKey: ['tienda-promocion', String(storeId), String(promocionId)],
  queryFn: () => getProductosPromocionApi(storeId, promocionId),
  enabled: Boolean(storeId && promocionId),
  staleTime: 60 * 1000,
  // Quitada o terminada: no sirve insistir.
  retry: (veces, error) => error?.status !== 404 && veces < 2,
});

/** Los repuestos de todas las promociones en una lista: uno de cada una por turno, para que ninguna quede al final. */
export function useRepuestosEnPromocion(storeId) {
  const { data, isPending } = usePromocionesTienda(storeId);
  const promociones = data || [];
  const consultas = useQueries({ queries: promociones.map((p) => consultaPromocion(storeId, p.id)) });
  const listas = consultas.map((c) => (c.data || []).map(adaptProduct).filter(Boolean));
  const largo = Math.max(0, ...listas.map((lista) => lista.length));
  const repuestos = Array.from({ length: largo }, (_, i) => listas.map((lista) => lista[i]).filter(Boolean)).flat();
  return { promociones, repuestos, cargando: isPending || consultas.some((c) => c.isPending) };
}
