import React, { useEffect, useState } from 'react';
import { CreditCard } from 'lucide-react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { profilePath } from '../../routes/paths';
import { getPlanTallerApi } from '../../services/workshopApi';
import { conPlanActivo } from '../../utils/activacionTienda';
import { Cargando, VistaPerfil } from '../vista';
import ProfilePlanTallerPanel from './ProfilePlanTallerPanel';

/**
 * «Mi plan» del taller (`/perfil/diagnostico`). Con un plan activo se administra aquí. Sin plan lleva directo a los planes
 * (`/perfil/planes`), que es donde se elige; con `?plan=` (el elegido) o `?resultado=` (la vuelta de Flow) muestra el pago.
 */
export default function ProfileServicioTallerPanel({ onOpenAds }) {
  const [params] = useSearchParams();
  const [estado, setEstado] = useState({ listo: false, datos: null });

  useEffect(() => {
    let activo = true;
    getPlanTallerApi()
      .then((datos) => { if (activo) setEstado({ listo: true, datos }); })
      .catch(() => { if (activo) setEstado({ listo: true, datos: null }); });
    return () => { activo = false; };
  }, []);

  if (!estado.listo) return <VistaPerfil vista="diagnostico" icono={CreditCard}><Cargando filas={2} /></VistaPerfil>;
  const { datos } = estado;
  const pagando = datos?.planActivo && (params.get('plan') || params.get('resultado'));
  if (conPlanActivo(datos) || pagando) return <ProfilePlanTallerPanel key={params.get('plan') || ''} datos={datos} onOpenAds={onOpenAds} />;
  return <Navigate to={profilePath('planes')} replace />;
}
