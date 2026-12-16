import React from 'react';
import { Link } from 'react-router-dom';
import { AlarmClock, CalendarCheck, ChevronRight, Clock, Home, MapPin, ShieldCheck } from 'lucide-react';
import { WEEKDAYS } from '../../data/agendaConfig';
import { ROUTES, profilePath } from '../../routes/paths';
import { hoyEnChile } from '../../utils/horarioTaller';
import { Calificacion, Dato } from '../TiendaLateral';

/** La semana del taller, con hoy marcado. */
function Semana({ taller }) {
  if (taller.only24Hours) return <p>A toda hora, todos los días</p>;
  if (taller.week.length === 0) return <p>{taller.hours}</p>;
  const hoy = hoyEnChile();
  const pausa = taller.week.find((dia) => dia.open && dia.breakFrom);
  return (
    <>
      <ul className="tf-semana">
        {taller.week.map(({ day, open, close }) => (
          <li key={day} className={open ? '' : 'is-cerrado'} aria-current={day === hoy ? 'date' : undefined}>
            <span>{WEEKDAYS[day].label}{day === hoy && <em>Hoy</em>}</span>
            <span>{open ? `${open} - ${close}` : 'Cerrado'}</span>
          </li>
        ))}
      </ul>
      {pausa && <p>Colación de {pausa.breakFrom} a {pausa.breakTo}</p>}
    </>
  );
}

/** La columna de la derecha: agendar o contactar, horario, ubicación, urgencias, domicilio, garantía y calificación. */
export default function TallerLateral({ taller, contactos, agenda, propio, bloqueo, mapa, onOpiniones, onComoLlegar, reportar }) {
  const garantia = taller.info?.warranty;

  return (
    <aside className="tp-lateral" aria-label="Datos del taller">
      <div className="tp-tarjeta tp-datos">
        <section className="tp-ayuda tf-ayuda">
          <CalendarCheck size={46} strokeWidth={1.6} aria-hidden="true" />
          <div>
            <h2>{agenda ? 'Agenda tu hora gratis' : '¿Necesitas este taller?'}</h2>
            <p>{agenda ? 'Elige el día y la hora. El taller confirma y te avisamos.'
              : contactos.length > 0 ? 'Consúltale directo por tu vehículo.' : 'Por ahora no recibe citas en línea.'}</p>
          </div>
          {contactos.map(({ clave, texto, Icono, elegir }) => (
            <button key={clave} type="button" onClick={elegir}><Icono size={18} aria-hidden="true" /> {texto}</button>
          ))}
          {bloqueo && <p className="tf-bloqueo" role="status">{bloqueo}</p>}
          {contactos.length === 0 && (propio
            ? <Link to={profilePath('diagnostico')}>Activa tu servicio para recibir citas <ChevronRight size={18} aria-hidden="true" /></Link>
            : <Link to={ROUTES.talleres}>Ver otros talleres <ChevronRight size={18} aria-hidden="true" /></Link>)}
        </section>

        {(taller.hours || taller.only24Hours) && <Dato Icono={Clock} titulo="Horario de atención"><Semana taller={taller} /></Dato>}
        {taller.is24Hours && (
          <Dato Icono={AlarmClock} titulo="Urgencias 24/7">
            <p>{taller.services24h.length > 0 ? taller.services24h.join(', ') : 'Atiende a toda hora, todos los días.'}</p>
          </Dato>
        )}
        {(taller.address || taller.commune) && (
          <Dato Icono={MapPin} titulo="Ubicación">
            <p>{[taller.address, taller.commune, taller.region].filter(Boolean).join(', ')}</p>
            {taller.address
              ? <button type="button" onClick={onComoLlegar}>Ver cómo llegar <ChevronRight size={15} aria-hidden="true" /></button>
              : <a href={mapa} target="_blank" rel="noopener noreferrer">Ver la comuna en el mapa <ChevronRight size={15} aria-hidden="true" /></a>}
          </Dato>
        )}
        {taller.homeService && <Dato Icono={Home} titulo="Va a domicilio"><p>Atiende donde está tu vehículo, dentro de {taller.commune || 'su comuna'}.</p></Dato>}
        {garantia && (
          <Dato Icono={ShieldCheck} titulo="Garantía"><p>{garantia === 'Sin garantía' ? 'Sin garantía por ahora.' : `${garantia} en sus trabajos.`}</p></Dato>
        )}
      </div>
      <Calificacion kind="workshop" id={taller.id} titulo="Calificación del taller" vacio="Las escriben los clientes después de su cita." onOpiniones={onOpiniones} />
      {reportar}
    </aside>
  );
}
