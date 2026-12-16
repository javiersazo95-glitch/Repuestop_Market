import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import MiTallerEstudio from './MiTallerEstudio';
import MyAppointmentsHub from './MyAppointmentsHub';
import './ads-wall.css';
import '../../styles/taller-mobile-app.css';

/**
 * La pestaña `mi_taller` según la cuenta: el taller edita su perfil y sus datos; el comprador ve «Mis citas», las horas que
 * agendó, igual que `mobile/app/my-workshop.tsx`.
 */
export default function MiTallerSection({ onIr, onCambiarLogo }) {
  const { role } = useAuth();
  const [searchParams] = useSearchParams();
  if (role === 'WORKSHOP') return <MiTallerEstudio onIr={onIr} onCambiarLogo={onCambiarLogo} />;
  return (
    <div className="profile-panel ads-management-panel">
      {/* `?cita=ID` (desde una notificacion) resalta esa cita en la lista. */}
      <MyAppointmentsHub inline customerOnly tabbed initialSegment="pedidas" focusAppointmentId={searchParams.get('cita')} />
    </div>
  );
}
