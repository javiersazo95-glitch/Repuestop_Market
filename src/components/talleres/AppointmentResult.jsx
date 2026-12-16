import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { registerAppointmentResult } from '../../services/talleresStorage';
import { apiErrorMessage } from '../../services/walletStorage';
import { Aviso, Estado } from '../vista';
import EstrellasNota from './EstrellasNota';
import '../../styles/vista-agenda.css';

export const OUTCOMES = [
  { value: 'REALIZADA', label: 'Servicio realizado', hint: 'Se hizo el trabajo o la revisión.' },
  { value: 'NO_ASISTIO', label: 'El cliente no asistió', hint: 'No llegó a la hora de la cita.' },
  { value: 'NO_REALIZADA', label: 'No se pudo realizar', hint: 'Algo impidió hacer el trabajo.' },
];

const outcomeLabel = (outcome) => OUTCOMES.find((item) => item.value === outcome)?.label || outcome;
const outcomeTone = (outcome) => (outcome === 'REALIZADA' ? 'verde' : outcome === 'NO_ASISTIO' ? 'ambar' : 'rojo');
const formatCLP = (value) => (value == null ? 'Sin costo registrado' : `$${Math.round(value).toLocaleString('es-CL')}`);
const formatWhen = (iso) => (iso ? new Date(iso).toLocaleString('es-CL', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

/** Lo que registró el taller, como se ve en el detalle de la cita. */
export function AppointmentResultDetail({ result }) {
  return (
    <div className="vg-resultado">
      <Estado tono={outcomeTone(result.outcome)}>{outcomeLabel(result.outcome)}</Estado>
      {result.detail && <p>{result.detail}</p>}
      <dl className="vp-datos">
        {result.outcome === 'REALIZADA' && <div><dt>Costo final</dt><dd>{formatCLP(result.finalCost)}</dd></div>}
        <div><dt>Registrado</dt><dd>{formatWhen(result.registeredAt)}</dd></div>
      </dl>
    </div>
  );
}

/** Formulario del taller: qué pasó, el detalle y, si el servicio se hizo, el costo final. Va dentro de un `.vp` o de una ventana. */
export function AppointmentResultForm({ appointment, onDone }) {
  const finishing = Boolean(appointment.canFinish);
  const [outcome, setOutcome] = useState(null);
  const [detail, setDetail] = useState('');
  const [cost, setCost] = useState('');
  const [customerRating, setCustomerRating] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    if (!outcome || busy) return;
    if (customerRating < 1) { setError('Califica al cliente como comprador para registrar el resultado.'); return; }
    if (detail.trim().length < 10) { setError('Cuenta en al menos 10 caracteres qué pasó en la cita.'); return; }
    const amount = parseInt(cost.replace(/\D/g, ''), 10);
    setBusy(true);
    setError('');
    try {
      await registerAppointmentResult(appointment.id, { outcome, detail, cost: outcome === 'REALIZADA' && Number.isFinite(amount) ? amount : null, customerRating });
      onDone?.();
    } catch (err) {
      setError(apiErrorMessage(err, 'No pudimos registrar el resultado de la cita.'));
      setBusy(false);
    }
  };

  return (
    <form className="vg-form" onSubmit={submit}>
      <fieldset className="vg-opciones">
        <legend>¿Qué pasó con la cita?</legend>
        {OUTCOMES.map((item) => (
          <label key={item.value} className={outcome === item.value ? 'is-elegida' : ''}>
            <input type="radio" name={`resultado-${appointment.id}`} checked={outcome === item.value} onChange={() => setOutcome(item.value)} />
            <span><strong>{item.label}</strong><small>{item.hint}</small></span>
          </label>
        ))}
      </fieldset>
      <label className="vp-campo">
        <span>Detalle del resultado</span>
        <textarea rows={3} value={detail} maxLength={1000} onChange={(event) => setDetail(event.target.value)}
          placeholder={outcome === 'REALIZADA' ? 'Qué se revisó o se hizo, y qué recomiendas' : 'Cuenta brevemente qué ocurrió'} />
      </label>
      {outcome === 'REALIZADA' && (
        <label className="vp-campo">
          <span>Costo final (opcional)</span>
          <input inputMode="numeric" maxLength={9} value={cost} onChange={(event) => setCost(event.target.value.replace(/\D/g, ''))} placeholder="45000" />
        </label>
      )}
      <div className="vp-campo">
        <span>{`Califica a ${appointment.customerName || 'el cliente'} como comprador`}</span>
        <EstrellasNota valor={customerRating} onElegir={setCustomerRating} etiqueta="Calificación del cliente como comprador" />
        <small>Puntualidad, trato y pago. Otros talleres verán esta calificación en el perfil del cliente.</small>
      </div>
      <p className="vg-nota-pie">Queda en el historial de la cita y se avisa al cliente. Él lo verá cuando evalúe su experiencia con tu taller, y esa evaluación es pública en tu perfil.</p>
      {error && <Aviso tono="rojo">{error}</Aviso>}
      <button type="submit" className="vp-boton" disabled={busy || !outcome || detail.trim().length === 0 || customerRating < 1}>
        {busy && <Loader2 size={17} className="spin-icon" aria-hidden="true" />} {finishing ? 'Finalizar cita y registrar resultado' : 'Registrar resultado'}
      </button>
    </form>
  );
}
