import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { listarGarage, obtenerPrincipal } from '../services/garageApi';
import { useAutomotora } from './useAutomotora';
import { usePermisosCuenta } from './usePermisosCuenta';

const CLAVE = 'repuestop_auto_en_uso';

/** El último auto que abrió en su Garage: viene puesto en lo que pide un vehículo (como `recordarAutoEnUso` de la app). */
export function recordarAutoEnUso(usuarioId, vehiculoId) {
  if (!usuarioId || !vehiculoId || typeof window === 'undefined') return;
  try { window.localStorage.setItem(`${CLAVE}:${usuarioId}`, String(vehiculoId)); } catch { /* Sin almacenamiento: vale la estrella. */ }
}

function leerRecordado(usuarioId) {
  if (!usuarioId || typeof window === 'undefined') return null;
  try { return Number(window.localStorage.getItem(`${CLAVE}:${usuarioId}`)) || null; } catch { return null; }
}

/** Entre los autos que tiene hoy: el recordado, el de la estrella o el primero. */
export function elegirAutoEnUso(autos, recordado, principal) {
  return autos.find((a) => a.id === recordado) || autos.find((a) => a.id === principal) || autos[0] || null;
}

/**
 * Los autos del Garage del comprador y el que viene puesto en citas, talleres, fallas, encargos y repuestos: el último
 * que abrió, el de la estrella o el primero (igual que `useAutoEnUso` de la app). La tienda, el taller y la automotora no
 * tienen autos propios, y con el Garage cerrado por su plan el vehículo se escribe a mano.
 */
export function useAutosDelComprador(activo = true) {
  const { role, isLoggedIn, user } = useAuth();
  const { esAutomotora } = useAutomotora();
  const { permitido } = usePermisosCuenta();
  const habilitado = Boolean(activo && isLoggedIn && role === 'BUYER' && !esAutomotora && permitido('garage.acceso'));
  const lista = useQuery({ queryKey: ['garage', 'lista'], queryFn: listarGarage, enabled: habilitado, staleTime: 60_000 });
  const autos = habilitado && Array.isArray(lista.data) ? lista.data : [];
  const recordado = leerRecordado(user?.userId ?? user?.id);
  const conRecordado = autos.some((a) => a.id === recordado);
  // Con un solo auto, o con uno recordado, no hay nada que decidir: la estrella solo se pide si hace falta.
  const principal = useQuery({ queryKey: ['garage', 'principal'], queryFn: obtenerPrincipal, enabled: autos.length > 1 && !conRecordado, staleTime: 60_000 });
  const enUso = autos.length <= 1 || conRecordado ? elegirAutoEnUso(autos, recordado, null)
    : principal.isFetched || principal.isError ? elegirAutoEnUso(autos, null, principal.data?.vehiculoId ?? null) : null;
  return { autos, enUso, listo: !habilitado || lista.isFetched || lista.isError };
}
