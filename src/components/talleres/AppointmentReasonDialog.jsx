import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Aviso, HojaVista } from '../vista';

const COPY = {
  reject: {
    title: '¿Rechazar esta solicitud?',
    confirm: 'Sí, rechazar',
    reasons: ['Sin disponibilidad a esa hora', 'No realizo ese servicio', 'Falta un repuesto']
  },
  'provider-cancel': {
    title: '¿Cancelar esta cita confirmada?',
    confirm: 'Sí, cancelar',
    reasons: ['Imprevisto en el taller', 'Falta un repuesto', 'Sin personal disponible']
  },
  'customer-cancel': {
    title: '¿Cancelar esta cita?',
    confirm: 'Sí, cancelar',
    reasons: ['Ya no la necesito', 'No podré asistir', 'Lo resolví en otro lugar']
  }
};

/**
 * Confirmación de cancelar o rechazar una cita, con motivo opcional que se le muestra a la
 * contraparte. Contraparte de `AppointmentReasonModal` de la app.
 *
 * `kind`: 'reject' | 'provider-cancel' | 'customer-cancel'. `onConfirm(reason)` puede lanzar;
 * el error se muestra aquí mismo y la ventana sigue abierta.
 */
export default function AppointmentReasonDialog({ kind, message, onConfirm, onClose }) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const copy = COPY[kind];
  if (!copy) return null;

  const confirm = async () => {
    setBusy(true);
    setError('');
    try {
      await onConfirm(reason.trim());
      onClose();
    } catch (err) {
      setError(err?.message || 'No se pudo completar la acción. Inténtalo nuevamente.');
      setBusy(false);
    }
  };

  return (
    <HojaVista titulo={copy.title} fijo={busy} onCerrar={onClose} pie={(
      <>
        <button type="button" className="vp-boton is-suave" onClick={onClose} disabled={busy}>Volver</button>
        <button type="button" className="vp-boton is-peligro" onClick={confirm} disabled={busy}>{busy && <Loader2 size={17} className="spin-icon" aria-hidden="true" />} {copy.confirm}</button>
      </>
    )}>
      <p>{message}</p>
      <fieldset className="vp-filtro">
        <legend>Motivo (opcional, se lo mostraremos)</legend>
        {copy.reasons.map((option) => (
          <button key={option} type="button" className="vp-chip" aria-pressed={reason === option} onClick={() => setReason(reason === option ? '' : option)}>{option}</button>
        ))}
      </fieldset>
      <label className="vp-campo">
        <span>Otro motivo</span>
        <input type="text" value={reason} maxLength={300} onChange={(event) => setReason(event.target.value)} />
      </label>
      {error && <Aviso tono="rojo">{error}</Aviso>}
    </HojaVista>
  );
}
