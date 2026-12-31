import React, { useState } from 'react';
import { CalendarClock, Clock, Lock, MessageCircle, Star, Users } from 'lucide-react';
import { formatAgendaDateLong } from '../../data/agendaConfig';
import { describeAppointment, isAppointmentChangeLocked } from '../../utils/appointmentHistory';
import { confirmWhatsappContact } from '../../utils/whatsappContact';
import AuctionAvatar from '../AuctionAvatar';
import { Aviso, Estado, Etapas, HojaVista } from '../vista';
import { AppointmentResultDetail } from './AppointmentResult';
import { mapaDe, notaDeCita, plazoDeCita, servicioDeCita, TONO_CITA, vehiculoDeCita } from '../../utils/textosCita';
import { Link } from 'react-router-dom';
import CerrarCita from '../taller/CerrarCita';
import { useMesa } from '../taller/useMesa';
import RecordatorioCita from './RecordatorioCita';

const capitalize = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text);

function Dato({ nombre, children }) {
  if (!children) return null;
  return <div><dt>{nombre}</dt><dd>{children}</dd></div>;
}

/**
 * Todo sobre una cita, para el taller (`viewer` 'provider') o el cliente ('customer'): en qué va, quién y cuándo, vehículo y
 * falla, cómo se cerró y el resultado. El taller lo registra en su mesa de trabajo (`MesaTrabajo`) o, si su plan
 * no la trae, aquí mismo.
 */
export default function AppointmentDetailDialog({ appointment, viewer, ahora, onClose, onEvaluate, onOpenClient }) {
  const mesa = useMesa();
  const [cerrando, setCerrando] = useState(false);
  if (!appointment) return null;
  if (cerrando) return <CerrarCita cita={appointment} ahora={ahora} onCerrar={() => setCerrando(false)} />;
  const asProvider = viewer === 'provider';
  const meta = describeAppointment(appointment, viewer, ahora);
  const vigente = meta.state === 'pending' || meta.state === 'accepted';
  const closed = appointment.status === 'cancelled' || appointment.status === 'rejected';
  const { result } = appointment;
  const canRegister = asProvider && !result && (appointment.resultPending || appointment.canFinish);
  const locked = !asProvider && appointment.resultAvailable && !result;
  const vehicle = vehiculoDeCita(appointment, asProvider, vigente);
  const notes = notaDeCita(appointment);
  const plazo = vigente ? plazoDeCita(appointment, asProvider, ahora) : null;
  const pasos = asProvider ? ['Te pidió hora', 'La aceptas', 'La cita', 'Resultado'] : ['Pediste la hora', 'El taller acepta', 'Tu cita', 'Resultado'];
  const paso = appointment.status === 'pending' ? 1 : result || appointment.resultAvailable ? 3 : vigente ? 2 : 3;
  const persona = asProvider ? appointment.customerName || 'Cliente' : appointment.tallerName || 'Taller';

  return (
    <HojaVista
      titulo={persona}
      bajada={`${capitalize(formatAgendaDateLong(appointment.date))}, ${appointment.time}`}
      icono={asProvider
        ? <AuctionAvatar className="vg-cara is-grande" src={appointment.customerPhotoUrl} name={persona} />
        : <span className="vg-hoja-icono"><CalendarClock size={24} aria-hidden="true" /></span>}
      onCerrar={onClose}
      pie={asProvider && onOpenClient && <button type="button" className="vp-boton is-suave" onClick={() => onOpenClient(appointment)}><Users size={17} aria-hidden="true" /> Ver a este cliente</button>}
    >
      {!closed && (vigente || appointment.status === 'accepted') && <Etapas pasos={pasos} actual={paso} listo={Boolean(result || appointment.resultAvailable)} chica />}
      <div className="vg-linea"><Estado tono={TONO_CITA[meta.tone]}>{meta.label}</Estado> {meta.longLabel}.</div>
      {closed && appointment.cancelReason && !appointment.rescheduledToId && <Aviso tono="rojo" titulo="Motivo">{appointment.cancelReason}</Aviso>}

      {canRegister && <Aviso tono="ambar" titulo="Falta registrar el trabajo" accion={mesa.abierta(appointment) ? <Link className="vp-boton" to={mesa.ruta(appointment)} onClick={onClose}>Abrir el auto</Link>
        : <button type="button" className="vp-boton" onClick={() => setCerrando(true)}>Registrar el trabajo</button>}>{mesa.abierta(appointment) ? 'Anota qué le hiciste en su mesa de trabajo.' : 'Anota qué le hiciste y queda en su historial.'}</Aviso>}
      {result && <section className="vg-seccion"><h4>Resultado de la cita</h4><AppointmentResultDetail result={result} /></section>}
      {locked && (
        <Aviso tono="ambar" icono={Lock} titulo="El resultado ya está listo"
          accion={<button type="button" className="vp-boton" onClick={() => { onClose(); onEvaluate?.(appointment); }}><Star size={17} aria-hidden="true" /> Evaluar y ver resultado</button>}>
          {`${appointment.tallerName || 'El taller'} ya registró el resultado. Para verlo, cuéntanos cómo fue tu experiencia y califica al taller.`}
        </Aviso>
      )}
      {!closed && !vigente && !result && !canRegister && !locked && appointment.status === 'accepted' && <Aviso tono="gris" icono={Clock}>El taller aún no registra el resultado de esta cita.</Aviso>}

      <h4>La cita</h4>
      <dl className="vp-datos">
        <Dato nombre="Servicio">{servicioDeCita(appointment)}</Dato>
        <Dato nombre="Dónde">{appointment.homeService ? `A domicilio: ${appointment.homeAddress || 'dirección por confirmar'}` : 'En el taller'}</Dato>
        <Dato nombre="Cómo llegó">{appointment.fallaId ? 'Desde una falla que respondió el taller' : 'Desde el perfil del taller'}</Dato>
        <Dato nombre="Cambio de hora">{appointment.rescheduledFromId && 'Viene de una cita anterior'}</Dato>
        <Dato nombre="Vehículo">{vehicle}</Dato>
        <Dato nombre="Falla">{appointment.fallaTitle}</Dato>
      </dl>
      {appointment.fallaDescription && <p className="vg-texto">{appointment.fallaDescription}</p>}
      {appointment.parts?.length > 0 && (
        <p className="vg-texto"><strong>{asProvider ? 'Repuestos que trae el cliente' : 'Repuestos que llevas'}:</strong> {appointment.parts.map((p) => ((p.quantity ?? 1) > 1 ? `${p.quantity} × ${p.name}` : p.name)).join(', ')}</p>
      )}
      {notes && <p className="vg-texto"><strong>{asProvider ? 'Nota del cliente' : 'Tu nota'}:</strong> {notes}</p>}

      <h4>{asProvider ? 'Contacto del cliente' : 'Contacto del taller'}</h4>
      <dl className="vp-datos">
        {asProvider ? (
          <>
            <Dato nombre="Teléfono">{appointment.customerPhone && <a href={`tel:${appointment.customerPhone}`}>{appointment.customerPhone}</a>}</Dato>
            <Dato nombre="Correo">{appointment.customerEmail && <a href={`mailto:${appointment.customerEmail}`}>{appointment.customerEmail}</a>}</Dato>
            <Dato nombre="Ubicación">{appointment.customerLocation}</Dato>
          </>
        ) : (
          <>
            <Dato nombre="Dirección">{appointment.workshopAddress && <a href={mapaDe(appointment.workshopAddress)} target="_blank" rel="noopener noreferrer">{appointment.workshopAddress}</a>}</Dato>
            <Dato nombre="Teléfono">{appointment.workshopPhone && <a href={`tel:${appointment.workshopPhone.replace(/\s+/g, '')}`}>{appointment.workshopPhone}</a>}</Dato>
            <Dato nombre="WhatsApp">
              {appointment.workshopWhatsapp && (
                <a href={`https://wa.me/${appointment.workshopWhatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer"
                  onClick={(event) => { if (!confirmWhatsappContact(appointment.tallerName, appointment.workshopWhatsapp)) event.preventDefault(); }}>
                  <MessageCircle size={15} aria-hidden="true" /> Escribir al taller
                </a>
              )}
            </Dato>
          </>
        )}
      </dl>

      {plazo && <Aviso tono="gris" icono={isAppointmentChangeLocked(appointment, ahora) ? Lock : Clock}>{plazo}</Aviso>}
      {!closed && <RecordatorioCita citaId={appointment.id} />}

      {!closed && !vigente && (
        <>
          <h4>Evaluación del cliente</h4>
          {appointment.tallerRating
            ? <p className="vg-linea"><Star size={18} fill="#f5a300" color="#f5a300" aria-hidden="true" /> {appointment.tallerRating} de 5</p>
            : <p>Aún sin evaluar. La evaluación del cliente es pública en el perfil del taller.</p>}
        </>
      )}
    </HojaVista>
  );
}
