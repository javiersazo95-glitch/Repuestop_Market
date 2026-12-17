import { appointmentVisualState } from '../../../utils/appointmentHistory';
import { normalizePlate } from '../../../utils/vehicleLookup';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** «10 dic» de «2026-12-10», sin pasar por la zona horaria. */
export function diaCita(iso) {
  const [, mes, dia] = String(iso ?? '').split('-').map(Number);
  return mes && dia ? `${dia} ${MESES[mes - 1]}` : '';
}

/** Las citas del auto, de la más reciente a la más antigua, sin las que se cambiaron de hora. */
export const citasDelAuto = (citas, patente) => citas.filter((c) => normalizePlate(c.vehiclePatent || '') === normalizePlate(patente) && !c.rescheduledToId).sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));

/** Qué originó la cita: el trabajo de un diagnóstico, el diagnóstico mismo o una falla. */
export function tipoDeCita(cita, diagnosticos = []) {
  const es = (id) => id != null && String(id) === cita.id;
  if (diagnosticos.some((d) => es(d.citaArregloId))) return { titulo: 'Trabajo del diagnóstico', icono: 'construct' };
  if (cita.fallaId) return { titulo: cita.fallaTitle ? `Falla: ${cita.fallaTitle}` : 'Diagnóstico de una falla', icono: 'warning' };
  if (diagnosticos.some((d) => es(d.citaId))) return { titulo: 'Diagnóstico', icono: 'medkit' };
  return { titulo: 'Cita en el taller', icono: 'calendar' };
}

/** Cómo se muestra una cita a quien la pidió: nombre corto, frase completa, tono e icono. */
export function estadoDeCita(cita) {
  if (cita.status === 'rejected') return { texto: 'Rechazada', largo: 'El taller no pudo atenderte en ese horario', tono: 'red', icono: 'close-circle' };
  if (cita.status === 'cancelled') {
    if (cita.rescheduledToId) return { texto: 'Reagendada', largo: 'La cambiaste a otra hora', tono: 'red', icono: 'swap-horizontal' };
    return { texto: 'Cancelada', largo: { provider: 'Cancelada por el taller', customer: 'Cancelada por ti' }[cita.cancelledBy] || 'Cancelada', tono: 'red', icono: 'ban-outline' };
  }
  const estado = appointmentVisualState(cita);
  if (estado === 'past') return cita.status === 'pending' ? { texto: 'Sin respuesta', largo: 'El taller no respondió a tiempo', tono: 'amber', icono: 'hourglass-outline' } : { texto: 'Finalizada', largo: 'La cita ya terminó', tono: 'green', icono: 'checkmark-done' };
  return estado === 'pending' ? { texto: 'Pendiente', largo: 'Esperando la respuesta del taller', tono: 'amber', icono: 'time-outline' } : { texto: 'Aceptada', largo: 'Confirmada por el taller', tono: 'green', icono: 'checkmark-circle' };
}
