import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  fetchMyAppointments, fetchTaller, APPOINTMENTS_UPDATED_EVENT
} from '../../services/talleresStorage';
import { useAutomotiveAccreditation } from '../../hooks/useAutomotiveAccreditation';
import { isAppointmentCurrent } from '../../utils/appointmentHistory';
import BookingModal from './BookingModal';
import VistaCitas from './VistaCitas';
import './ads-wall.css';

/**
 * Las citas de la sesión, para cualquier cuenta: «Mis citas» del comprador (`customerOnly`) y «Citas del taller». Carga las
 * citas y el taller propio (para saber cuáles son «recibidas»); un fallo al pedir el taller no deja sin citas a quien no lo
 * tiene. Lo que se ve está en `VistaCitas`.
 */
export default function MyAppointmentsHub({ initialSegment, focusAppointmentId = null, customerOnly = false, initialView, clientKey = null, onClearClient, onOpenClient, embebida = false, nombreAuto = '', onBuscarTaller }) {
  const { user } = useAuth();
  const sessionUserId = user?.userId ?? user?.id ?? user?.buyerId ?? null;
  const accreditation = useAutomotiveAccreditation(Boolean(user));
  const myTaller = accreditation.isApproved && accreditation.record?.id ? { id: String(accreditation.record.id) } : null;
  const [appointments, setAppointments] = useState([]);
  const [estado, setEstado] = useState('cargando'); // 'cargando' | 'listo' | 'error'
  const [aviso, setAviso] = useState('');
  const [rebookState, setRebookState] = useState(null); // { taller, appointment, appointmentId }

  const loadAppointments = useCallback(async () => {
    try {
      setAppointments(await fetchMyAppointments());
      setEstado('listo');
    } catch {
      // Si ya había citas a la vista se conservan: se vuelve a intentar sola.
      setEstado((actual) => (actual === 'listo' ? 'listo' : 'error'));
    }
  }, []);

  useEffect(() => {
    loadAppointments();
    window.addEventListener(APPOINTMENTS_UPDATED_EVENT, loadAppointments);
    // Mensajes nuevos del chat de la cita: cada 30 s para que el contador se encienda solo.
    const timer = window.setInterval(() => { if (!document.hidden) loadAppointments(); }, 30000);
    return () => { window.removeEventListener(APPOINTMENTS_UPDATED_EVENT, loadAppointments); window.clearInterval(timer); };
  }, [loadAppointments]);

  const handleRebook = async (appointment) => {
    setAviso('');
    try {
      const taller = await fetchTaller(appointment.tallerId);
      setRebookState({ taller, appointment, appointmentId: isAppointmentCurrent(appointment) ? appointment.id : null });
    } catch {
      setAviso('El taller de esta cita ya no está publicado, así que no se puede reservar otra hora.');
    }
  };

  return (
    <>
      <VistaCitas
        customerOnly={customerOnly}
        initialView={initialView}
        initialSegment={initialSegment}
        focusAppointmentId={focusAppointmentId}
        clientKey={clientKey}
        onClearClient={onClearClient}
        onOpenClient={onOpenClient}
        embebida={embebida}
        nombreAuto={nombreAuto}
        onBuscarTaller={onBuscarTaller}
        myTaller={myTaller}
        tallerLoaded={!accreditation.isLoading}
        appointments={appointments}
        cargando={estado === 'cargando'}
        error={estado === 'error'}
        aviso={aviso}
        onReintentar={() => { setEstado('cargando'); loadAppointments(); }}
        sessionUserId={sessionUserId}
        userEmail={user?.email || ''}
        onAppointmentUpdated={(saved) =>
          setAppointments((current) => current.map((item) => (item.id === saved.id ? saved : item)))}
        onRebook={handleRebook}
      />
      {rebookState && (
        <BookingModal
          taller={rebookState.taller}
          onBooked={loadAppointments}
          onClose={() => setRebookState(null)}
          isRescheduling={Boolean(rebookState.appointmentId)}
          rescheduleFromId={rebookState.appointmentId}
          fromAppointment={rebookState.appointment}
          previousDiagnosisId={rebookState.appointmentId ? null : rebookState.appointment?.diagnosisId ?? null}
        />
      )}
    </>
  );
}
