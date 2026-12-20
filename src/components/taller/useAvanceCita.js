import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { saveAppointmentProgress } from '../../services/talleresStorage';
import { apiErrorMessage } from '../../services/walletStorage';
import { avanceDeCita, avanceParaGuardar } from '../../utils/avanceTrabajo';

const ESPERA = 700;

/**
 * El avance por fases de una cita en la mesa de trabajo: cada cambio se guarda solo, poco después de tocarlo, y el dueño
 * del auto lo ve en su Garage. `estado`: nuevo (aún sin guardar nada) · pendiente · guardando · guardado · error.
 */
export function useAvanceCita(cita) {
  const cache = useQueryClient();
  const [avance, setAvance] = useState(() => avanceDeCita(cita));
  const [estado, setEstado] = useState(cita.progress ? 'guardado' : 'nuevo');
  const [error, setError] = useState('');
  const ultimo = useRef(avance);
  const version = useRef(0);
  const reloj = useRef(null);
  const pendiente = useRef(false);

  const guardar = useCallback(async () => {
    clearTimeout(reloj.current);
    const enviada = version.current;
    pendiente.current = false;
    setEstado('guardando');
    try {
      const guardado = await saveAppointmentProgress(cita.id, avanceParaGuardar(ultimo.current));
      cache.setQueriesData({ queryKey: ['citas-taller'] }, (lista) => (Array.isArray(lista) ? lista.map((c) => (c.id === cita.id ? { ...c, progress: guardado } : c)) : lista));
      if (version.current !== enviada) return;
      ultimo.current = guardado;
      setAvance(guardado);
      setEstado('guardado');
      setError('');
    } catch (e) {
      if (version.current !== enviada) return;
      pendiente.current = true;
      setEstado('error');
      setError(apiErrorMessage(e, 'No pudimos guardar el avance. Revisa tu conexión y vuelve a intentarlo.'));
    }
  }, [cache, cita.id]);

  const cambiar = useCallback((nuevo) => {
    if (!nuevo) return;
    version.current += 1;
    ultimo.current = nuevo;
    pendiente.current = true;
    setAvance(nuevo);
    setEstado('pendiente');
    clearTimeout(reloj.current);
    reloj.current = setTimeout(guardar, ESPERA);
  }, [guardar]);

  // Al salir de la mesa con un cambio sin enviar, se manda igual.
  useEffect(() => () => {
    clearTimeout(reloj.current);
    if (pendiente.current) saveAppointmentProgress(cita.id, avanceParaGuardar(ultimo.current)).catch(() => {});
  }, [cita.id]);

  return { avance, estado, error, cambiar, reintentar: guardar };
}
