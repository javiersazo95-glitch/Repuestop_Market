import { formatAgendaDateLong, toIsoDate } from '../data/agendaConfig';
import { getAppointmentChangeDeadline, isAppointmentChangeLocked } from './appointmentHistory';

export const TONO_CITA = { warning: 'ambar', success: 'verde', danger: 'rojo', muted: 'gris' };
const SIN_SERVICIO = ['Perfil del taller', 'Anuncio de falla automotriz', 'Diagnóstico en fallas automotrices'];

/**
 * Lo que se hará en la cita. Sin servicio elegido manda el motivo de la reserva («Diagnóstico», «Instalar mis repuestos»,
 * «Trabajo del diagnóstico»); las antiguas, sin motivo, son «Cita general».
 */
export function servicioDeCita(cita) {
  if (cita.services?.length) return cita.services.join(', ');
  if (cita.service && !SIN_SERVICIO.includes(cita.service)) return cita.service;
  if (cita.stage === 'DIAGNOSTICO') return 'Diagnóstico';
  if (cita.stage === 'ARREGLO') return cita.diagnosisId ? 'Trabajo del diagnóstico' : 'Instalar mis repuestos';
  return cita.service ? 'Cita general' : 'Servicio no informado';
}

/** Al taller le sirve la patente mientras atiende la cita; en su historial es un dato privado del cliente. */
export function vehiculoDeCita(cita, recibida, vigente) {
  return (recibida && !vigente ? [cita.vehicleModel] : [cita.vehiclePatent, cita.vehicleModel]).filter(Boolean).join(' · ');
}

export const mapaDe = (direccion) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`;

/** Desde una falla la nota nace como «Falla: <título>», que ya se muestra como la falla de la cita. */
export const notaDeCita = (cita) => (cita.fallaTitle && cita.notes?.trim() === `Falla: ${cita.fallaTitle}`.trim() ? '' : cita.notes);

/** Hasta cuándo se puede cancelar o cambiar la hora, o que la cita ya quedó fija. Mismo texto que la app. */
export function plazoDeCita(cita, recibida, ahora) {
  if (isAppointmentChangeLocked(cita, ahora)) {
    return recibida && cita.status === 'pending'
      ? 'Falta menos de 24 horas: si la aceptas, ya no se podrá cancelar ni reagendar.'
      : 'Falta menos de 24 horas: ya no se puede cancelar ni reagendar.';
  }
  const limite = getAppointmentChangeDeadline(cita);
  // Una solicitud que el taller aún no responde no lleva el plazo: lo muestra al confirmarse.
  if (!limite || (cita.status === 'pending' && recibida)) return null;
  const hora = `${String(limite.getHours()).padStart(2, '0')}:${String(limite.getMinutes()).padStart(2, '0')}`;
  return `Se puede cancelar o reagendar hasta el ${formatAgendaDateLong(toIsoDate(limite))} a las ${hora}.`;
}
