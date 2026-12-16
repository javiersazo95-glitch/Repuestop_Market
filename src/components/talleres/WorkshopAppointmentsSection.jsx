import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { profilePath } from '../../routes/paths';
import { appointmentClientKey } from '../../utils/workshopClients';
import MyAppointmentsHub from './MyAppointmentsHub';

/**
 * «Citas del taller»: las que vienen y el historial. Se cruza con «Mis clientes»: el historial se puede filtrar por un cliente
 * (`?vista=historial&cliente=KEY`) y el detalle de cada cita lleva a ese cliente (esa vista es solo de la cuenta Taller). Equivale a `mobile/app/workshop-appointments.tsx`.
 */
export default function WorkshopAppointmentsSection() {
  const navigate = useNavigate();
  const { role } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [clientKey, setClientKey] = useState(searchParams.get('cliente'));
  const [initialView] = useState(searchParams.get('vista') === 'historial' || searchParams.get('cliente') ? 'history' : 'current');
  const [focusAppointmentId] = useState(searchParams.get('cita'));

  // Los parámetros del enlace se consumen una sola vez, para que recargar o volver no repita el filtro.
  useEffect(() => {
    if (!searchParams.get('cliente') && !searchParams.get('vista') && !searchParams.get('cita')) return;
    const next = new URLSearchParams(searchParams);
    ['cliente', 'vista', 'cita'].forEach((key) => next.delete(key));
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  return (
    <MyAppointmentsHub
      initialView={initialView}
      initialSegment="recibidas"
      focusAppointmentId={focusAppointmentId}
      clientKey={clientKey}
      onClearClient={() => setClientKey(null)}
      onOpenClient={role === 'WORKSHOP' ? (appointment) => navigate(`${profilePath('clientes_taller')}?cliente=${encodeURIComponent(appointmentClientKey(appointment))}`) : undefined}
    />
  );
}
