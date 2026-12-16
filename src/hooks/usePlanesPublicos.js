import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getPlanesPublicosApi } from '../services/api';
import { lanzamientoDe } from '../utils/planBeneficios';

/** Planes de un perfil (`TIENDA` o `TALLER`), del más barato al más caro, y la rebaja de lanzamiento vigente (o null). */
export function usePlanesPublicos(perfil, { activa = true } = {}) {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['planes-publicos'],
    queryFn: getPlanesPublicosApi,
    enabled: activa,
    staleTime: 10 * 60 * 1000,
  });
  return useMemo(() => {
    const planes = (Array.isArray(data) ? data : [])
      .filter((p) => p.perfil === perfil)
      .sort((a, b) => a.mensualidad - b.mensualidad);
    return {
      planes,
      lanzamiento: planes.map((p) => lanzamientoDe(p, planes)).find(Boolean) || null,
      cargando: isPending,
      fallo: isError || (!isPending && !planes.length),
      reintentar: refetch,
    };
  }, [data, perfil, isPending, isError, refetch]);
}
