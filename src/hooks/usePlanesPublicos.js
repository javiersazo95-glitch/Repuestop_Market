import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getPlanesPublicosApi } from '../services/api';
import { lanzamientoDe } from '../utils/planBeneficios';
import { planesTiendaAlDia } from '../utils/planesTienda';

const DURA = 10 * 60 * 1000;
const REINTENTO = 30 * 1000;

/** Planes de un perfil (`TIENDA` o `TALLER`), del más barato al más caro, y la rebaja de lanzamiento vigente (o null). */
export function usePlanesPublicos(perfil, { activa = true } = {}) {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['planes-publicos'],
    queryFn: getPlanesPublicosApi,
    enabled: activa,
    // Sin saber si los planes rigen se verían «Pronto» aunque estén encendidos: esa respuesta no se guarda.
    staleTime: () => (planesTiendaAlDia() ? DURA : 0),
    refetchInterval: (consulta) => (consulta.state.data && !planesTiendaAlDia() ? REINTENTO : false),
  });
  return useMemo(() => {
    const planes = (Array.isArray(data) ? data : [])
      .filter((p) => p.perfil === perfil)
      .sort((a, b) => a.mensualidad - b.mensualidad);
    return {
      planes,
      lanzamiento: planes.map((p) => lanzamientoDe(p)).find(Boolean) || null,
      cargando: isPending,
      fallo: isError || (!isPending && !planes.length),
      reintentar: refetch,
    };
  }, [data, perfil, isPending, isError, refetch]);
}
