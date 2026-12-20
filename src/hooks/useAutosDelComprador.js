import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { listarGarage, obtenerPrincipal } from '../services/garageApi';
import { useAutomotora } from './useAutomotora';

/**
 * Los autos del Garage del comprador y el que viene puesto al pedir hora: el de la estrella o, si no hay, el primero
 * (igual que `useAutoEnUso` de la app). La tienda, el taller y la automotora no tienen autos propios.
 */
export function useAutosDelComprador(activo = true) {
  const { role, isLoggedIn } = useAuth();
  const { esAutomotora } = useAutomotora();
  const habilitado = Boolean(activo && isLoggedIn && role === 'BUYER' && !esAutomotora);
  const lista = useQuery({ queryKey: ['garage', 'lista'], queryFn: listarGarage, enabled: habilitado, staleTime: 60_000 });
  const autos = habilitado && Array.isArray(lista.data) ? lista.data : [];
  // Con un solo auto no hay nada que decidir: la estrella solo se pide si tiene varios.
  const principal = useQuery({ queryKey: ['garage', 'principal'], queryFn: obtenerPrincipal, enabled: autos.length > 1, staleTime: 60_000 });
  const enUso = autos.length <= 1 ? autos[0] || null
    : principal.isFetched || principal.isError ? autos.find((a) => a.id === principal.data?.vehiculoId) || autos[0] : null;
  return { autos, enUso, listo: !habilitado || lista.isFetched || lista.isError };
}
