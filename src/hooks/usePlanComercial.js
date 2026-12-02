import { useQuery } from '@tanstack/react-query';
import { getPlanComercialPublicoApi } from '../services/api';

/**
 * El plan comercial vigente para los textos publicos (I8). Devuelve nulo mientras el modelo con
 * implementacion y mensualidad esta apagado, o si no se pudo consultar: ahi los textos son los de siempre.
 */
export function usePlanComercial() {
  const { data } = useQuery({
    queryKey: ['plan-comercial-publico'],
    queryFn: getPlanComercialPublicoApi,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
  return data?.modeloActivo ? data : null;
}
