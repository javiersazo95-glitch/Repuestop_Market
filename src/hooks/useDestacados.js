import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getPortadaStoresApi, getPrimerosDirectorioApi, getTalleresPortadaApi } from '../services/api';
import { adaptStore, adaptTalleres } from '../services/adapters';

/**
 * Las tiendas o los talleres cuyo plan los destaca (`/tiendas/portada`, `/talleres/portada`): son los mismos de la
 * portada del inicio y comparten su caché. `es(id)` dice si uno de ellos está destacado, para su tarjeta y su perfil.
 */
const FUENTES = {
  tiendas: {
    queryKey: ['tiendas-portada'],
    queryFn: ({ signal }) => getPortadaStoresApi({ signal }),
    select: (data) => (Array.isArray(data) ? data : []).map((s) => ({ ...adaptStore(s), destacada: true })),
  },
  talleres: {
    queryKey: ['talleres-portada'],
    queryFn: ({ signal }) => getTalleresPortadaApi({ signal }),
    select: adaptTalleres,
  },
};

const SIN_DATOS = [];

export function useDestacados(tipo) {
  const { data = SIN_DATOS, isLoading } = useQuery({ ...FUENTES[tipo], retry: false, staleTime: 5 * 60 * 1000 });
  // Los que compraron «Primero en el directorio» en la Tiendita también se marcan y van primero en el listado.
  const { data: primeros = SIN_DATOS } = useQuery({
    queryKey: [`${tipo}-primeros`],
    queryFn: ({ signal }) => getPrimerosDirectorioApi(tipo, { signal }),
    select: (lista) => (Array.isArray(lista) ? lista : []),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  return useMemo(() => {
    const ids = new Set([...data.map((item) => String(item.id)), ...primeros.map(String)]);
    return { lista: data, cargando: isLoading, es: (id) => id != null && ids.has(String(id)) };
  }, [data, primeros, isLoading]);
}
