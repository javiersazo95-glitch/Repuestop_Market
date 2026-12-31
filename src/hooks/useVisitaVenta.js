import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { informeDeVenta } from '../services/ventasApi';

/**
 * El Garage de un auto en venta. Cada lectura puede descontar una consulta del mes a una automotora: se pide solo al entrar a
 * mirarlo. Por eso no comparte clave con `ventas` (al ofertar o preguntar se refresca todo eso), no reintenta ni vuelve a leer
 * al recuperar la conexión, y lo ya abierto se conserva mientras siga en memoria.
 */
const consultaVisita = (ventaId, usuarioId) => ({
  queryKey: ['visita-venta', usuarioId, ventaId],
  queryFn: () => informeDeVenta(ventaId),
  // Cerrado no se guarda: el dueño pudo aceptar la solicitud hace un minuto.
  staleTime: (consulta) => (consulta.state.data?.ficha ? Infinity : 0),
  retry: false,
  refetchOnReconnect: false,
  refetchOnWindowFocus: false,
});

const useUsuarioId = () => {
  const { user } = useAuth();
  return user?.userId ?? user?.id;
};

export const useVisitaVenta = (ventaId) => useQuery(consultaVisita(ventaId, useUsuarioId()));

/** La misma lectura cuando la persona la pide con un botón: lo que ya abrió no se vuelve a pedir. */
export function useAbrirVisita() {
  const cache = useQueryClient();
  const usuarioId = useUsuarioId();
  return (ventaId) => cache.fetchQuery(consultaVisita(ventaId, usuarioId));
}
