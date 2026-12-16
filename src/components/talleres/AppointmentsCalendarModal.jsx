import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { APPOINTMENT_LEGEND, APPOINTMENT_STATE_ORDER, appointmentVisualState, summarizeAppointments } from '../../utils/appointmentHistory';
import { WEEKDAYS, toIsoDate, weekdayIndexFromDate, formatAgendaMonthLabel, formatAgendaDateLong } from '../../data/agendaConfig';
import { HojaVista } from '../vista';

const FILTROS = [['all', 'Todas'], ['recibidas', 'Las que te pidieron'], ['mias', 'Las que pediste']];
const TONO = { pending: 'ambar', accepted: 'verde', cancelled: 'rojo', past: 'gris' };

/** Los días del mes; el índice de día del repo es 0 = Lunes … 6 = Domingo (no `Date.getDay()`). */
function diasDelMes(cursor, porDia) {
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const hoy = toIsoDate(new Date());
  const dias = Array.from({ length: weekdayIndexFromDate(new Date(year, month, 1)) }, () => null);
  for (let n = 1; n <= new Date(year, month + 1, 0).getDate(); n += 1) {
    const iso = toIsoDate(new Date(year, month, n));
    const citas = porDia.get(iso) || [];
    // Un punto por estado presente ese día.
    dias.push({ iso, n, citas, estados: APPOINTMENT_STATE_ORDER.filter((e) => citas.some((i) => appointmentVisualState(i.appointment) === e)), esHoy: iso === hoy, paso: iso < hoy });
  }
  return dias;
}

/**
 * Calendario del mes con las citas de la cuenta: las que pidió en otros talleres y las que le pidieron en el suyo. Las citas
 * del día elegido se pintan con `renderCita(cita, recibida)`, la misma ficha de la lista.
 */
export default function AppointmentsCalendarModal({ bookedAppointments = [], receivedAppointments = [], ahora, onClose, renderCita, initialSegment = 'all' }) {
  const deLosDos = bookedAppointments.length > 0 && receivedAppointments.length > 0;
  const [filtro, setFiltro] = useState(deLosDos ? initialSegment : 'all');
  const [mes, setMes] = useState(() => new Date());
  const [dia, setDia] = useState(() => toIsoDate(new Date()));

  const porDia = useMemo(() => {
    const mapa = new Map();
    const sumar = (kind) => (appointment) => mapa.set(appointment.date, [...(mapa.get(appointment.date) || []), { appointment, kind }]);
    if (filtro !== 'recibidas') bookedAppointments.forEach(sumar('mias'));
    if (filtro !== 'mias') receivedAppointments.forEach(sumar('recibidas'));
    return mapa;
  }, [bookedAppointments, receivedAppointments, filtro]);

  // Los números son el panorama vigente, no todo el historial.
  const mias = summarizeAppointments(bookedAppointments, ahora).current;
  const recibidas = summarizeAppointments(receivedAppointments, ahora).current;
  const cuantas = { all: mias + recibidas, mias, recibidas };
  const dias = diasDelMes(mes, porDia);
  const delDia = [...(porDia.get(dia) || [])].sort((a, b) => a.appointment.time.localeCompare(b.appointment.time));
  const moverMes = (n) => setMes((actual) => new Date(actual.getFullYear(), actual.getMonth() + n, 1));

  return (
    <HojaVista titulo="Calendario de citas" bajada="Toca un día para ver sus citas." ancha onCerrar={onClose}>
      {deLosDos && (
        <div className="vp-pestanas" role="group" aria-label="Qué citas ver">
          {FILTROS.map(([id, texto]) => <button key={id} type="button" aria-pressed={filtro === id} onClick={() => setFiltro(id)}>{texto} ({cuantas[id]})</button>)}
        </div>
      )}
      <div className="vg-calendario">
        <section aria-label="Mes">
          <div className="vg-mes">
            <button type="button" className="vp-boton is-suave" onClick={() => moverMes(-1)} aria-label="Mes anterior"><ChevronLeft size={18} aria-hidden="true" /></button>
            <strong aria-live="polite">{formatAgendaMonthLabel(mes)}</strong>
            <button type="button" className="vp-boton is-suave" onClick={() => moverMes(1)} aria-label="Mes siguiente"><ChevronRight size={18} aria-hidden="true" /></button>
          </div>
          <div className="vg-dias" aria-hidden="true">{WEEKDAYS.map((d) => <small key={d.id}>{d.short}</small>)}</div>
          <div className="vg-dias">
            {dias.map((d, i) => (d ? (
              <button key={d.iso} type="button" aria-pressed={d.iso === dia} onClick={() => setDia(d.iso)}
                className={`${d.esHoy ? 'is-hoy' : ''} ${d.paso ? 'is-paso' : ''} ${d.citas.length ? 'is-con' : ''}`}
                aria-label={`${formatAgendaDateLong(d.iso)}${d.citas.length ? `, ${d.citas.length} ${d.citas.length === 1 ? 'cita' : 'citas'}` : ''}`}>
                {d.n}
                <span>{d.estados.map((e) => <i key={e} className={`is-${TONO[e]}`} />)}</span>
              </button>
            ) : <span key={`vacio-${i}`} />))}
          </div>
          <p className="vg-leyenda">{APPOINTMENT_LEGEND.map(({ state, label }) => <span key={state}><i className={`is-${TONO[state]}`} /> {label}</span>)}</p>
        </section>
        <section className="vg-del-dia" aria-live="polite">
          <h4>{formatAgendaDateLong(dia)}</h4>
          {delDia.length === 0 ? <p>Sin citas este día.</p> : delDia.map(({ appointment, kind }) => renderCita(appointment, kind === 'recibidas'))}
        </section>
      </div>
    </HojaVista>
  );
}
