import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { getPlanTallerApi } from '../../services/workshopApi';
import ProfileDiagnosticPanel from './ProfileDiagnosticPanel';
import ProfilePlanTallerPanel from './ProfilePlanTallerPanel';

/**
 * La pestaña del servicio del taller (`/perfil/diagnostico`). Con el plan de talleres encendido (o con un plan ya
 * contratado) muestra el plan; si no, sigue el servicio de agendamiento que se paga con Monedas.
 */
export default function ProfileServicioTallerPanel({ onOpenAds }) {
  const [estado, setEstado] = useState({ listo: false, datos: null });

  useEffect(() => {
    let activo = true;
    getPlanTallerApi()
      .then((datos) => { if (activo) setEstado({ listo: true, datos }); })
      // Sin respuesta del plan no se puede decidir: se deja el servicio de siempre.
      .catch(() => { if (activo) setEstado({ listo: true, datos: null }); });
    return () => { activo = false; };
  }, []);

  if (!estado.listo) return <div className="ft-empty"><Loader2 size={20} className="spin-icon" /> Cargando…</div>;
  const { datos } = estado;
  if (datos && (datos.planActivo || datos.estadoSuscripcion)) return <ProfilePlanTallerPanel datos={datos} onOpenAds={onOpenAds} />;
  return <ProfileDiagnosticPanel onOpenAds={onOpenAds} />;
}
