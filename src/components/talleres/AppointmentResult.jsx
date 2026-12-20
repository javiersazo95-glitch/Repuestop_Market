import React from 'react';
import { Estado } from '../vista';
import '../../styles/vista-agenda.css';

export const OUTCOMES = [
  { value: 'REALIZADA', label: 'Servicio realizado', hint: 'Se hizo el trabajo o la revisión.' },
  { value: 'NO_ASISTIO', label: 'El cliente no asistió', hint: 'No llegó a la hora de la cita.' },
  { value: 'NO_REALIZADA', label: 'No se pudo realizar', hint: 'Algo impidió hacer el trabajo.' },
];

const outcomeLabel = (outcome) => OUTCOMES.find((item) => item.value === outcome)?.label || outcome;
const outcomeTone = (outcome) => (outcome === 'REALIZADA' ? 'verde' : outcome === 'NO_ASISTIO' ? 'ambar' : 'rojo');
const formatCLP = (value) => `$${Math.round(value).toLocaleString('es-CL')}`;
const formatWhen = (iso) => (iso ? new Date(iso).toLocaleString('es-CL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

/** Lo que registró el taller, como se ve en el detalle de la cita. */
export function AppointmentResultDetail({ result }) {
  return (
    <div className="vg-resultado">
      <Estado tono={outcomeTone(result.outcome)}>{outcomeLabel(result.outcome)}</Estado>
      {result.detail && <p>{result.detail}</p>}
      <dl className="vp-datos">
        {result.outcome === 'REALIZADA' && result.finalCost != null && <div><dt>Costo final</dt><dd>{formatCLP(result.finalCost)}</dd></div>}
        <div><dt>Registrado</dt><dd>{formatWhen(result.registeredAt)}</dd></div>
      </dl>
    </div>
  );
}
