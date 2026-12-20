import { useEffect, useState } from 'react';
import { fetchMiTaller, updateMiTallerPerfil } from '../../services/talleresStorage';
import { getDiagnosticStatus } from '../../services/workshopApi';

/**
 * Si el taller con plan recibe citas en línea. Se encienden solas al activar el plan; esto dice qué paso falta
 * (`horario`, `apagadas`) y deja encenderlas aquí mismo. `estado` es null mientras carga y para un taller solo 24/7.
 */
export function useCitasDelPlan() {
  const [estado, setEstado] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let vivo = true;
    Promise.all([fetchMiTaller(), getDiagnosticStatus()])
      .then(([taller, servicio]) => {
        if (!vivo || taller?.only24Hours === true) return;
        setEstado(servicio?.agendaConfigurada !== true ? 'horario' : taller?.bookingSwitchOn === true ? 'encendidas' : 'apagadas');
      })
      .catch(() => {});
    return () => { vivo = false; };
  }, []);

  const encender = async () => {
    setOcupado(true);
    setError('');
    try {
      await updateMiTallerPerfil({ hasOnlineBooking: true });
      setEstado('encendidas');
    } catch (err) { setError(err?.message || 'No pudimos encender tus citas. Intenta nuevamente.'); }
    setOcupado(false);
  };

  return { estado, encender, ocupado, error };
}
