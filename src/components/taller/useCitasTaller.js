import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { APPOINTMENTS_UPDATED_EVENT, fetchMyAppointments, updateAppointmentStatus } from '../../services/talleresStorage';
import { apiErrorMessage } from '../../services/walletStorage';

/** Las citas que le pidieron al taller de la sesión, y el reloj que las mueve de «confirmada» a «en curso» y «por cerrar». */
export function useCitasTaller(activo = true) {
  const { user } = useAuth();
  const yo = String(user?.userId ?? user?.id ?? '');
  const cache = useQueryClient();
  const [ahora, setAhora] = useState(() => new Date());
  const consulta = useQuery({ queryKey: ['citas-taller', yo], queryFn: ({ signal }) => fetchMyAppointments({ signal }), enabled: Boolean(activo && yo), refetchInterval: 60_000, staleTime: 15_000 });
  useEffect(() => {
    if (!activo) return undefined;
    const alCambiar = () => cache.invalidateQueries({ queryKey: ['citas-taller'] });
    window.addEventListener(APPOINTMENTS_UPDATED_EVENT, alCambiar);
    const reloj = setInterval(() => setAhora(new Date()), 60_000);
    return () => { window.removeEventListener(APPOINTMENTS_UPDATED_EVENT, alCambiar); clearInterval(reloj); };
  }, [activo, cache]);
  const citas = useMemo(() => (consulta.data || []).filter((c) => yo && String(c.ownerUserId || '') === yo), [consulta.data, yo]);
  return { citas, ahora, yo, cargando: consulta.isPending, error: consulta.error, reintentar: consulta.refetch };
}

/**
 * Confirmar una cita usa una de las del mes: antes dice cuántas quedan. Cambiar la hora de una ya confirmada no usa otra, así que
 * sigue directo y el servidor decide.
 */
export function useConfirmarConCupo() {
  const { conCupo } = usePermisosCuenta();
  return useCallback((cita, seguir) => (cita.rescheduledFromId ? seguir()
    : conCupo('citas.max_mes', { titulo: 'Confirmar esta cita', boton: 'Confirmar cita', nota: 'Las que ya confirmaste siguen igual.', seguir })), [conCupo]);
}

/** Confirmar o rechazar una solicitud. `motivo` es { kind, cita } mientras se pregunta por qué. */
export function useResponderCita() {
  const [ocupada, setOcupada] = useState(null);
  const [error, setError] = useState('');
  const [motivo, setMotivo] = useState(null);
  const antes = useConfirmarConCupo();
  const guardar = useCallback(async (cita) => {
    setOcupada(cita.id);
    setError('');
    try { await updateAppointmentStatus(cita.id, 'accepted'); return true; } catch (e) { setError(apiErrorMessage(e, 'No pudimos confirmar la cita.')); return false; } finally { setOcupada(null); }
  }, []);
  const confirmar = useCallback((cita) => antes(cita, () => guardar(cita)), [antes, guardar]);
  const cerrarCon = async (texto) => {
    try { await updateAppointmentStatus(motivo.cita.id, motivo.kind === 'reject' ? 'rejected' : 'cancelled', texto); } catch (e) { throw new Error(apiErrorMessage(e, 'No pudimos actualizar la cita.')); }
  };
  return { ocupada, error, motivo, setMotivo, confirmar, cerrarCon };
}
