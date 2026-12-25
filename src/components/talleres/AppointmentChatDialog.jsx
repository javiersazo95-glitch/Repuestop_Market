import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Lock, MessageCircle, Send } from 'lucide-react';
import { fetchAppointmentMessages, notifyAppointmentsChanged, sendAppointmentMessage } from '../../services/talleresStorage';
import { apiErrorMessage } from '../../services/walletStorage';
import AuctionAvatar from '../AuctionAvatar';
import { Aviso, HojaVista } from '../vista';
import '../../styles/vista-agenda.css';

/** Chat de una cita, entre el taller y el cliente. También se abre desde la reserva (`BookingModal`), por eso va sobre ella. */
export default function AppointmentChatDialog({ appointment, sessionUserId, onClose }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  const loadMessages = useCallback(async (signal, silent = false) => {
    try {
      const next = await fetchAppointmentMessages(appointment.id, { signal });
      setMessages(next);
      setError('');
      if (!silent) notifyAppointmentsChanged();
    } catch (loadError) {
      if (loadError?.name === 'AbortError') return;
      if (loadError?.status === 400 || loadError?.status === 403) setClosed(true);
      setError(apiErrorMessage(loadError, 'No pudimos cargar los mensajes.'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [appointment.id]);

  useEffect(() => {
    const controller = new AbortController();
    loadMessages(controller.signal);
    const timer = setInterval(() => { if (!document.hidden) loadMessages(controller.signal, true); }, 8000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [loadMessages]);

  // Abrir el chat deja leído lo del otro lado (lo marca el backend): las listas de citas actualizan su contador.
  useEffect(() => () => notifyAppointmentsChanged(), []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const submit = async (event) => {
    event.preventDefault();
    const message = text.trim();
    if (!message || sending || closed) return;
    setSending(true);
    setError('');
    try {
      const saved = await sendAppointmentMessage(appointment.id, message);
      setMessages((current) => [...current, saved]);
      setText('');
    } catch (sendError) {
      if (sendError?.status === 400 || sendError?.status === 403) setClosed(true);
      setError(apiErrorMessage(sendError, 'No pudimos enviar el mensaje.'));
    } finally {
      setSending(false);
    }
  };

  const isCustomer = String(appointment.customerUserId) === String(sessionUserId);
  const title = isCustomer
    ? (appointment.tallerName || 'Taller')
    : (appointment.customerName || 'Cliente');
  const appointmentType = appointment.fallaId
    ? `Falla: ${appointment.fallaTitle || 'Falla automotriz'}`
    : 'Cita general';
  const appointmentVehicle = [appointment.vehiclePatent, appointment.vehicleModel].filter(Boolean).join(' · ');

  return (
    <HojaVista
      className="vg-chat"
      titulo={title}
      bajada={`${appointmentType} · ${appointment.time} · ${appointmentVehicle || 'Vehículo no informado'}`}
      onCerrar={onClose}
      pie={closed ? <p className="vg-linea"><Lock size={16} aria-hidden="true" /> El chat terminó junto con la cita.</p> : (
        <form className="vg-escribir" onSubmit={submit}>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Escribe un mensaje…"
            maxLength={2000}
            rows={2}
            aria-label="Mensaje"
          />
          <button type="submit" className="vp-boton" disabled={!text.trim() || sending}>
            {sending ? <Loader2 className="spin-icon" size={18} aria-hidden="true" /> : <Send size={18} aria-hidden="true" />} Enviar
          </button>
        </form>
      )}
    >
      <div className="vg-mensajes" aria-live="polite">
        {loading ? (
          <p className="vg-chat-vacio"><Loader2 className="spin-icon" size={24} aria-hidden="true" /> Cargando mensajes…</p>
        ) : messages.length === 0 ? (
          <p className="vg-chat-vacio"><MessageCircle size={34} aria-hidden="true" /><strong>Coordina los detalles de tu cita</strong>Puedes escribir desde ahora y durante la atención.</p>
        ) : messages.map((message) => {
          const mine = String(message.autorId) === String(sessionUserId);
          const label = message.autorNombre || (mine ? 'Tú' : 'Usuario');
          return (
            <div key={message.id} className={`vg-mensaje ${mine ? 'is-mio' : ''}`}>
              <AuctionAvatar className="vg-cara" src={message.autorFotoUrl} name={label} />
              <div>
                {!mine && <strong>{label}</strong>}
                <p>{message.mensaje}</p>
                <time>{message.creadoEn ? new Date(message.creadoEn).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }) : ''}</time>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      {error && <Aviso tono="rojo">{error}</Aviso>}
    </HojaVista>
  );
}
