import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { getCatalogoTienditaApi } from '../../services/api';
import { ofertasDe } from './catalogo';

export const CLAVE_CATALOGO = ['tiendita', 'catalogo'];

export const consultaCatalogo = (user) => ({
  queryKey: [...CLAVE_CATALOGO, user?.userId ?? user?.id],
  queryFn: ({ signal }) => getCatalogoTienditaApi({ signal }),
  staleTime: 30 * 1000,
});

/** Lo que vende la Tiendita, con el precio que el servidor le cobra a esta cuenta. */
export default function useOfertas() {
  const { user } = useAuth();
  const { data } = useQuery(consultaCatalogo(user));
  return useMemo(() => ofertasDe(data), [data]);
}
