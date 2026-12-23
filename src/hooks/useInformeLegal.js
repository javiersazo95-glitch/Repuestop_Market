import { useQuery } from '@tanstack/react-query';
import { listarInformes, verInforme } from '../services/informesApi';
import { useAuth } from '../context/AuthContext';

/**
 * El informe legal que la persona ya obtuvo de este auto, el más reciente; null si no tiene. Desde un aviso se busca por el
 * aviso: ahí no se conoce la patente.
 */
export function useInformeLegal({ patente, ventaId }) {
  const { user, isLoggedIn } = useAuth();
  const { data } = useQuery({
    queryKey: ['informe-legal', user?.userId ?? user?.id, patente ?? null, ventaId ?? null],
    enabled: Boolean(isLoggedIn && (patente || ventaId)),
    retry: false,
    queryFn: async () => {
      const mio = (await listarInformes()).find((i) => i.estado === 'LISTO' && ((ventaId && i.ventaId === ventaId) || (patente && i.patente === patente)));
      return mio ? verInforme(mio.id) : null;
    },
  });
  return data ?? null;
}
