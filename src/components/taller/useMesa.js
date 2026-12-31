import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { profilePath, workshopJobPath } from '../../routes/paths';
import { listarCatalogoMantenciones } from '../../services/garageApi';
import { registerAppointmentResult } from '../../services/talleresStorage';
import { apiErrorMessage } from '../../services/walletStorage';
import { borradorNuevo, borrarBorrador, datosDeCierre, guardarBorrador, leerBorrador, listasDeTrabajo, pendientesDeCierre, quedaEnDiagnostico } from '../../utils/trabajoTaller';

/** Sin el espacio de trabajo en el plan, la mesa se abre solo si el trabajo ya empezó por fases; la cita se termina en «Citas del taller». */
export function useMesa() {
  const { permitido } = usePermisosCuenta();
  const abierta = (cita) => Boolean(cita.progress) || permitido('espacio.trabajo');
  return { abierta, ruta: (cita) => (abierta(cita) ? workshopJobPath(cita.id) : `${profilePath('citas_taller')}?cita=${encodeURIComponent(cita.id)}`) };
}

/** Lo que el taller anota para cerrar una cita, y el cierre. Lo usan la mesa y «Citas del taller», con el mismo borrador. */
export function useCierreDeCita(cita) {
  const catalogoQ = useQuery({ queryKey: ['garage', 'catalogo-mantenciones'], queryFn: listarCatalogoMantenciones, staleTime: 60 * 60_000 });
  const catalogo = useMemo(() => catalogoQ.data || [], [catalogoQ.data]);
  const [borrador, setBorrador] = useState(() => leerBorrador(cita));
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const cambiar = (nuevo) => { setBorrador(nuevo); guardarBorrador(cita.id, nuevo); setError(''); };
  const { instaladas, porComprar } = listasDeTrabajo(borrador, catalogo);
  const faltan = pendientesDeCierre(borrador, cita, catalogo);

  /** Registra el resultado. Entrega qué quedó cerrado, o nada si no se pudo. */
  const cerrar = async () => {
    if (guardando || faltan.length) return null;
    setGuardando(true);
    setError('');
    const hecho = borrador.resultado === 'REALIZADA';
    const diagnostico = quedaEnDiagnostico(borrador, cita);
    try {
      await registerAppointmentResult(cita.id, datosDeCierre(borrador, cita, catalogo));
      borrarBorrador(cita.id);
      setBorrador(borradorNuevo(cita));
      return { clave: Date.now(), tipo: !hecho ? 'cita' : diagnostico ? 'diagnostico' : 'trabajo', piezas: !hecho ? [] : diagnostico ? porComprar : instaladas };
    } catch (e) {
      setError(apiErrorMessage(e, 'No pudimos registrar el trabajo. Lo que anotaste sigue guardado aquí.'));
      return null;
    } finally {
      setGuardando(false);
    }
  };
  return { catalogo, cargando: catalogoQ.isPending, borrador, cambiar, instaladas, porComprar, faltan, guardando, error, cerrar };
}
