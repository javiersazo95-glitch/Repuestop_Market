import React from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../routes/paths';
import { APPOINTMENT_CHANGE_LOCK_HOURS } from '../../utils/appointmentHistory';
import '../../styles/tienda-perfil.css';

/** Qué hacer con un taller que hoy no agenda en línea. */
export const sinCitas = (taller, contactos) => (!contactos.length ? 'Por ahora no recibe citas en línea.'
  : taller.bookingFull ? 'Vuelve a recibir citas el próximo mes. Mientras, puedes escribirle.'
    : contactos[0].clave === 'correo' ? 'Este taller no recibe citas en línea. Puedes escribirle o elegir otro taller cercano.' : 'Consúltale directo por tu vehículo.');

/** Cómo atenderse en el taller, y las dudas de siempre respondidas con sus datos. */
export default function TallerPreguntas({ taller, agenda, propio, contactos, onServicios }) {
  const garantia = taller.info?.warranty;
  const principal = contactos[0];
  const dudas = [
    agenda && ['¿Cuánto cuesta agendar?', 'Nada. Pagas el trabajo directo al taller, después de que revise tu vehículo.'],
    ['¿El precio publicado es el final?', 'Es un valor de referencia. El taller confirma el final según tu vehículo y el trabajo que necesite.'],
    agenda && ['¿Puedo cambiar o cancelar mi cita?', `Sí, desde «Mis citas» en tu perfil, hasta ${APPOINTMENT_CHANGE_LOCK_HOURS} horas antes.`],
    ['¿Atiende a domicilio?', taller.homeService ? `Sí, dentro de ${taller.commune || 'su comuna'}.` : 'No por ahora: atiende en el taller.'],
    taller.is24Hours && ['¿Atiende urgencias?', taller.services24h.length > 0 ? `Sí, a toda hora: ${taller.services24h.join(', ')}.` : 'Sí, a toda hora.'],
    garantia && ['¿Da garantía por su trabajo?', garantia === 'Sin garantía' ? 'No por ahora. Conversa las condiciones antes de dejar tu vehículo.' : `Sí: ${garantia}.`],
  ].filter(Boolean);

  return (
    <section className="tp-tarjeta tp-preguntas" aria-label="Preguntas sobre el taller">
      <h2>{agenda ? 'Cómo agendar' : 'Cómo atenderte'} en {taller.name}</h2>
      {agenda ? (
        <ol>
          <li><strong>Elige el día y la hora</strong> entre los bloques disponibles.</li>
          <li><strong>Cuéntale de tu vehículo</strong> y qué necesita.</li>
          <li><strong>El taller confirma tu cita</strong> y te avisamos.</li>
        </ol>
      ) : <p>{sinCitas(taller, contactos)}</p>}
      {!propio && (principal
        ? <button type="button" className="tp-boton" onClick={principal.elegir}><principal.Icono size={18} aria-hidden="true" /> {principal.texto}</button>
        : <Link className="tp-boton" to={ROUTES.talleres}>Ver otros talleres</Link>)}

      <h3>Preguntas frecuentes</h3>
      {dudas.map(([pregunta, respuesta]) => (
        <details key={pregunta}>
          <summary>{pregunta}</summary>
          <p>{respuesta}</p>
        </details>
      ))}
      <button type="button" className="tp-enlace" onClick={onServicios}>Ver los servicios y precios</button>
    </section>
  );
}
