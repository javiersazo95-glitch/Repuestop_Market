import React from 'react';
import {
  CalendarPlus, Check, ClipboardList, Flag, Home, Loader2, Lock, MapPin, MessageCircle, RotateCcw, Star, X,
} from 'lucide-react';
import { etiquetaCitaVigente, formatAgendaDateLong, parseIsoDate, weekdayIndexFromDate, WEEKDAYS } from '../../data/agendaConfig';
import { describeAppointment, isAppointmentChangeLocked } from '../../utils/appointmentHistory';
import { mapaDe, plazoDeCita, servicioDeCita, TONO_CITA, vehiculoDeCita } from '../../utils/textosCita';
import AuctionAvatar from '../AuctionAvatar';
import { Estado, Ficha } from '../vista';

function Fecha({ iso }) {
  const fecha = parseIsoDate(iso);
  return (
    <span className="vg-fecha">
      <small>{fecha ? WEEKDAYS[weekdayIndexFromDate(fecha)].short : ''}</small>
      <b>{fecha?.getDate() ?? '--'}</b>
      <small>{(formatAgendaDateLong(iso).split(' de ')[1] || '').slice(0, 3)}</small>
    </span>
  );
}

/**
 * Una cita, como la ve quien la recibió (`recibida`: el taller) o quien la pidió. La usan la lista y el calendario.
 * `al`: { ver, mensaje, aceptar, rechazar, cancelar, cambiarHora, calificar }, cada una recibe la cita.
 */
export default function FichaCita({ cita, recibida, ahora, ocupada, nota, marcada, id, al }) {
  const meta = describeAppointment(cita, recibida ? 'provider' : 'customer', ahora);
  const vigente = meta.state === 'pending' || meta.state === 'accepted';
  // Dentro de las 24 horas previas una cita queda fija para ambos.
  const fija = isAppointmentChangeLocked(cita, ahora);
  const falta = etiquetaCitaVigente(cita.date, cita.time);
  const responder = recibida && meta.state === 'pending';
  // Cita en curso: el taller puede terminarla antes de la hora y anotar el resultado de una vez.
  const terminar = recibida && Boolean(cita.canFinish);
  const anotar = recibida && Boolean(cita.resultPending) && !terminar && !cita.result && !cita.resultAvailable;
  // El taller también puede cancelar una cita que ya confirmó: libera el bloque y se le avisa al cliente.
  const cancelar = vigente && (!recibida || meta.state === 'accepted');
  const otraHora = !recibida && !vigente && !cita.rescheduledToId && Boolean(al.cambiarHora);
  // Se califica una sola vez y solo cuando hubo trabajo: una cita de solo diagnóstico todavía no (`canRate`). La nota ya dada se sigue viendo.
  const calificar = !recibida && cita.status === 'accepted' && meta.state === 'past' && (Boolean(nota) || cita.canRate !== false);
  const conMensajes = vigente && cita.chatAvailable !== false;
  const vehiculo = vehiculoDeCita(cita, recibida, vigente);
  const comoLlegar = !recibida && cita.workshopAddress;
  const fijaTexto = 'Falta menos de 24 horas para la cita: ya no se puede cancelar ni reagendar';

  return (
    <Ficha
      id={id}
      className={`vg-cita ${marcada ? 'is-marcada' : ''}`}
      tono={vigente || anotar ? TONO_CITA[anotar ? 'warning' : meta.tone] : undefined}
      foto={<Fecha iso={cita.date} />}
      arriba={<><b>{cita.time}</b>{vigente && ` · ${falta}`}</>}
      titulo={recibida
        ? <><AuctionAvatar className="vg-cara" src={cita.customerPhotoUrl} name={cita.customerName || 'Cliente'} /> {cita.customerName || 'Cliente'}</>
        : cita.tallerName || 'Taller'}
      datos={[[servicioDeCita(cita), vehiculo].filter(Boolean).join(' · ')]}
      estado={<Estado tono={TONO_CITA[meta.tone]}>{meta.label}</Estado>}
      onAbrir={() => al.ver(cita)}
      acciones={(
        <>
          {responder && (
            <>
              <button type="button" className="vp-boton is-verde" disabled={ocupada} onClick={() => al.aceptar(cita)}>
                {ocupada ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <Check size={17} aria-hidden="true" />} Aceptar
              </button>
              <button type="button" className="vp-boton is-peligro" disabled={ocupada} onClick={() => al.rechazar(cita)}><X size={17} aria-hidden="true" /> Rechazar</button>
            </>
          )}
          {terminar && <button type="button" className="vp-boton" onClick={() => al.ver(cita)}><Flag size={17} aria-hidden="true" /> Trabajar en el auto</button>}
          {anotar && <button type="button" className="vp-boton" onClick={() => al.ver(cita)}><ClipboardList size={17} aria-hidden="true" /> Registrar el trabajo</button>}
          {calificar && (nota
            ? <Estado tono="ambar" icono={Star}>Le pusiste {nota} de 5</Estado>
            : <button type="button" className="vp-boton" onClick={() => al.calificar(cita)}><Star size={17} aria-hidden="true" /> {cita.resultAvailable && !cita.result ? 'Calificar y ver resultado' : 'Calificar taller'}</button>)}
          {vigente && comoLlegar && <a className="vp-boton" href={mapaDe(cita.workshopAddress)} target="_blank" rel="noopener noreferrer"><MapPin size={17} aria-hidden="true" /> Cómo llegar</a>}
          {conMensajes && (
            <button type="button" className={`vp-boton is-suave ${cita.unreadMessages > 0 ? 'is-puesto' : ''}`} onClick={() => al.mensaje(cita)}
              aria-label={cita.unreadMessages > 0 ? `Mensajes, ${cita.unreadMessages} sin leer` : 'Enviar mensaje'}>
              <MessageCircle size={17} aria-hidden="true" /> Mensaje{cita.unreadMessages > 0 && <b>{cita.unreadMessages > 9 ? '9+' : cita.unreadMessages}</b>}
            </button>
          )}
          {cancelar && !recibida && al.cambiarHora && (
            <button type="button" className="vp-boton is-suave" disabled={ocupada || fija} title={fija ? fijaTexto : 'Reservar otra hora y cancelar esta'} onClick={() => al.cambiarHora(cita)}>
              <RotateCcw size={17} aria-hidden="true" /> Cambiar hora
            </button>
          )}
          {otraHora && <button type="button" className="vp-boton is-suave" onClick={() => al.cambiarHora(cita)}><CalendarPlus size={17} aria-hidden="true" /> Pedir otra hora</button>}
          <button type="button" className="vp-enlace" onClick={() => al.ver(cita)}>{cita.result ? 'Ver resultado' : 'Ver detalle'}</button>
          {cancelar && !fija && <button type="button" className="vp-enlace is-peligro vg-cancelar" disabled={ocupada} onClick={() => al.cancelar(cita)}>Cancelar cita</button>}
        </>
      )}
    >
      {comoLlegar && <p className="vg-linea"><MapPin size={16} aria-hidden="true" /> {cita.workshopAddress}</p>}
      {cita.homeService && <p className="vg-linea"><Home size={16} aria-hidden="true" /> A domicilio: {cita.homeAddress || 'dirección por confirmar'}</p>}
      {(!vigente || cita.rescheduledFromId) && (
        <p className="vg-linea">
          {!vigente ? `${meta.longLabel}.` : recibida ? 'El cliente cambió la hora de esta cita.' : 'Cambiaste la hora de esta cita.'}
          {cita.cancelReason && !cita.rescheduledToId ? ` Motivo: ${cita.cancelReason}.` : ''}
        </p>
      )}
      {vigente && fija && falta !== 'En curso' && <p className="vg-linea"><Lock size={16} aria-hidden="true" /> {plazoDeCita(cita, recibida, ahora)}</p>}
    </Ficha>
  );
}
