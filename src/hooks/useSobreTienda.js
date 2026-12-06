import { useQuery } from '@tanstack/react-query';
import { getSobreTiendaApi } from '../services/api';

/** «Sobre la tienda» (año, horario, atributos y fotos): lo usan la tarjeta y los datos para Google. */
export function useSobreTienda(storeId) {
  return useQuery({
    queryKey: ['tienda-sobre', storeId],
    queryFn: () => getSobreTiendaApi(storeId),
    enabled: Boolean(storeId),
    staleTime: 60 * 1000,
  });
}
