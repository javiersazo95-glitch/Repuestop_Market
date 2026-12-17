import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { listarCatalogoMantenciones } from '../../services/garageApi';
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

/**
 * Formulario del taller: qué pasó, el detalle y, si el servicio se hizo, el kilometraje y las mantenciones que quedaron al
 * día (lo que cubren los repuestos del cliente ya viene marcado). Con eso se actualiza su Garage. Va dentro de un `.vp` o de
 * una ventana.
 */
export function AppointmentResultForm({ appointment, onDone }) {
  const finishing = Boolean(appointment.canFinish);
  const [outcome, setOutcome] = useState(null);
  const [detail, setDetail] = useState('');
  const [km, setKm] = useState('');
  const [catalogo, setCatalogo] = useState([]);
  const [alDia, setAlDia] = useState(() => [...new Set((appointment.parts || []).flatMap((p) => p.maintenanceCodes || []))]);
  const [customerRating, setCustomerRating] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (outcome !== 'REALIZADA' || catalogo.length > 0) return undefined;
    let vigente = true;
    // Si no carga, el resultado se registra igual: el servidor usa lo que cubren los repuestos del cliente.
    listarCatalogoMantenciones().then((lista) => { if (vigente) setCatalogo(lista || []); }).catch(() => undefined);
    return () => { vigente = false; };
  }, [outcome, catalogo.length]);

  const alternar = (codigo) => setAlDia((lista) => (lista.includes(codigo) ? lista.filter((c) => c !== codigo) : [...lista, codigo]));

  const submit = async (event) => {
    event.preventDefault();
    if (!outcome || busy) return;
    if (customerRating < 1) { setError('Califica al cliente como comprador para registrar el resultado.'); return; }
    if (detail.trim().length < 10) { setError('Cuenta en al menos 10 caracteres qué pasó en la cita.'); return; }
    const kilometraje = parseInt(km, 10);
    const hecho = outcome === 'REALIZADA';
    setBusy(true);
    setError('');
    try {
      await registerAppointmentResult(appointment.id, {
        outcome, detail, customerRating,
        km: hecho && Number.isFinite(kilometraje) ? kilometraje : null,
        maintenanceItems: hecho && catalogo.length > 0 ? alDia : null,
      });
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
        <>
          <label className="vp-campo">
            <span>Kilometraje del vehículo (opcional)</span>
            <input inputMode="numeric" maxLength={7} value={km} onChange={(event) => setKm(event.target.value.replace(/\D/g, ''))} placeholder="54200" />
          </label>
          {catalogo.length > 0 && (
            <fieldset className="vg-aldia">
              <legend>¿Qué quedó al día? (opcional)</legend>
              <div>
                {catalogo.map((item) => (
                  <label key={item.codigo} className={alDia.includes(item.codigo) ? 'is-elegida' : ''}>
                    <input type="checkbox" checked={alDia.includes(item.codigo)} onChange={() => alternar(item.codigo)} /> {item.nombre}
                  </label>
                ))}
              </div>
              <small>Queda en el historial del auto con el sello de tu taller y se reinicia su mantención.</small>
            </fieldset>
          )}
        </>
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
