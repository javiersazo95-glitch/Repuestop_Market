import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, FileText, Headphones, Loader2, Lock, RefreshCw } from 'lucide-react';
import ConfirmDialog from './ConfirmDialog';
import { ErrorVista, HojaVista } from './vista';
import { Cara, Cerrada, Escribir, Globo, Hilo, QueSigue, fechaCorta, fechaHora } from './conversacion/Conversacion';
import {
  getSupportTicketDetailApi,
  getSupportTicketMessagesApi,
  getSupportTicketAttachmentsApi,
  sendSupportTicketMessageApi,
  closeSupportTicketApi,
  markSupportTicketReadApi,
  resolveMediaUrl,
} from '../services/api';
import { formatOrderNumber } from '../data/orderIdentity';

// Solo rutas reales del proxy de archivos (carpeta/archivo). Un ticket de prueba quedó con
// `/api/v1/uploads/upload` como adjunto, que no es un archivo y se mostraría roto.
const ATTACHMENT_PATH = /\/api\/v1\/uploads\/(r2\/)?[^/?]+\/[^?]+/i;
const IMAGE_EXTENSION = /\.(jpe?g|png|gif|webp)$/i;

function attachmentName(item) {
  return item.nombreArchivo || String(item.url || '').split('?')[0].split('/').pop() || 'Archivo';
}

const PLATAFORMA = { SITIO_WEB: ' desde el sitio web', APP_MOBILE: ' desde la app' };

/** Estado de una consulta, en palabras, y su color. */
export const ESTADOS_SOPORTE = {
  ABIERTO: ['Abierta', 'azul'],
  EN_PROCESO: ['La estamos viendo', 'azul'],
  PENDIENTE_VENDEDOR: ['Falta tu respuesta', 'ambar'],
  PENDIENTE_COMPRADOR: ['Falta tu respuesta', 'ambar'],
  SLA_VENCIDO: ['Estamos atrasados', 'rojo'],
  RESUELTO: ['Resuelta', 'verde'],
  CERRADO: ['Cerrada', 'gris'],
  CANCELADO: ['Cancelada', 'gris'],
};

/** La conversación con soporte: qué sigue, los mensajes y cómo responder o cerrarla. */
export default function SupportTicketDetailModal({ ticketId, userId, user, onClose, onUpdated }) {
  const [ticket, setTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [replyText, setReplyText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [actionError, setActionError] = useState('');
  const [confirmClose, setConfirmClose] = useState(false);

  const loadTicketData = async ({ quiet = false } = {}) => {
    if (!ticketId || !userId) return;
    if (quiet) setIsRefreshing(true); else setLoading(true);
    setError('');
    try {
      const [ticketData, messagesData, attachmentsData] = await Promise.all([
        getSupportTicketDetailApi(userId, ticketId),
        getSupportTicketMessagesApi(userId, ticketId).catch(() => []),
        getSupportTicketAttachmentsApi(userId, ticketId).catch(() => []),
      ]);
      setTicket(ticketData);
      setMessages(Array.isArray(messagesData) ? messagesData : (messagesData?.content || []));
      setAttachments((Array.isArray(attachmentsData) ? attachmentsData : [])
        .filter((item) => ATTACHMENT_PATH.test(String(item?.url || ''))));
      markSupportTicketReadApi(userId, ticketId).catch(() => {});
    } catch (err) {
      if (!quiet) setError(err?.message || 'No se pudo cargar el detalle de la consulta.');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => { loadTicketData(); }, [ticketId, userId]);

  const status = String(ticket?.status || '').toUpperCase();
  // O36: RESUELTO ya no sella el hilo. Soporte lo marca resuelto, pero el cliente todavía puede
  // responder (se reabre) o cerrarlo; si no hace nada, se cierra solo en `autoCloseAt`.
  const isClosed = ['CERRADO', 'CANCELADO'].includes(status);
  const isResolved = status === 'RESUELTO';
  const [estado, tono] = ESTADOS_SOPORTE[status] || ESTADOS_SOPORTE.ABIERTO;

  const handleSendMessage = async (event) => {
    event.preventDefault();
    const text = replyText.trim();
    if (!text || isSending || isClosed) return;
    setIsSending(true);
    setActionError('');
    try {
      const sent = await sendSupportTicketMessageApi(userId, ticketId, {
        mensaje: text,
        autorNombre: user?.nombre || user?.userName || 'Usuario',
      });
      setMessages((prev) => [...prev, sent]);
      setReplyText('');
      // Responder un RESUELTO lo reabre: se recarga para que el sello y el aviso cambien.
      if (isResolved) loadTicketData({ quiet: true });
      onUpdated?.();
    } catch (err) {
      setActionError(err?.message || 'No se pudo enviar el mensaje.');
    } finally {
      setIsSending(false);
    }
  };

  const handleCloseTicket = async () => {
    if (isClosing || isClosed) return;
    if (!confirmClose) { setConfirmClose(true); return; }
    setIsClosing(true);
    setActionError('');
    try {
      const updated = await closeSupportTicketApi(userId, ticketId);
      setTicket(updated);
      setConfirmClose(false);
      onUpdated?.();
    } catch (err) {
      setActionError(err?.message || 'No se pudo cerrar la consulta.');
    } finally {
      setIsClosing(false);
    }
  };

  const sigue = isClosed ? { tono: 'gris', icono: Lock, titulo: `Esta consulta está ${estado.toLowerCase()}`, texto: `${ticket?.closedAt ? `Desde el ${fechaHora(ticket.closedAt)}` : ''}${ticket?.closeReason && ticket?.closedBy !== 'USUARIO' ? ` (${ticket.closeReason})` : ''}` }
    : isResolved ? { tono: 'verde', icono: CheckCircle2, titulo: '¿Quedó resuelto?', texto: `Soporte marcó tu consulta como resuelta. Si todavía necesitas ayuda, responde aquí y la reabrimos.${ticket?.autoCloseAt ? ` Si no, se cierra sola el ${fechaCorta(ticket.autoCloseAt)}.` : ''}` }
      : tono === 'ambar' ? { tono, icono: AlertTriangle, titulo: 'Necesitamos que nos respondas', texto: 'Lee el último mensaje y contéstanos aquí.' }
        : { tono, icono: Clock, titulo: { EN_PROCESO: 'Estamos viendo tu consulta', SLA_VENCIDO: 'Estamos atrasados con tu respuesta' }[status] || 'Recibimos tu consulta', texto: 'Te respondemos en horario hábil, en esta misma conversación.' };
  const respuestaSuelta = messages.length === 0 && ticket?.supportResponse;
  const soporte = <Cara chica><Headphones size={17} /></Cara>;

  return (
    <HojaVista className="vc-ventana is-simple" titulo={ticket?.reason || 'Tu consulta a soporte'} bajada={`Consulta #${ticket?.externalId || ticketId}${ticket?.orderId ? ` · Pedido ${formatOrderNumber(ticket.orderId)}` : ''}`} icono={<Cara><Headphones size={22} /></Cara>} onCerrar={onClose}>
      {error ? <ErrorVista onReintentar={() => loadTicketData()}>{error}</ErrorVista> : (
        <div className="vc-chat">
          <div className="vc-arriba">
            {ticket && (
              <QueSigue
                tono={sigue.tono} icono={sigue.icono} titulo={sigue.titulo}
                acciones={(
                  <>
                    {!isClosed && <button type="button" className={isResolved ? 'vp-boton is-verde' : 'vp-enlace'} onClick={handleCloseTicket} disabled={isClosing}><CheckCircle2 size={17} aria-hidden="true" /> {isResolved ? 'Sí, cerrar la consulta' : 'Ya quedó resuelto'}</button>}
                    <button type="button" className="vp-enlace" onClick={() => loadTicketData({ quiet: true })} disabled={isRefreshing || loading}>{isRefreshing ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <RefreshCw size={17} aria-hidden="true" />} Actualizar</button>
                  </>
                )}
              >
                {sigue.texto && <p>{sigue.texto}</p>}
              </QueSigue>
            )}
          </div>

          <Hilo cantidad={messages.length} cargando={loading} arriba={ticket && <span className="vc-suceso">Escribiste el {fechaHora(ticket.createdAt || ticket.fechaCreacion)}{PLATAFORMA[ticket.platform]}</span>}>
            {attachments.length > 0 && (
              <section className="vc-caja">
                <h4>Archivos que adjuntaste</h4>
                <div className="vc-archivos">
                  {attachments.map((item) => {
                    const name = attachmentName(item);
                    const href = resolveMediaUrl(item.url);
                    const isImage = IMAGE_EXTENSION.test(name) || IMAGE_EXTENSION.test(String(item.url).split('?')[0]);
                    return <a key={item.id || item.url} href={href} target="_blank" rel="noopener noreferrer" title={name}>{isImage ? <img src={href} alt="" loading="lazy" /> : <FileText size={24} aria-hidden="true" />}<span>{name}</span></a>;
                  })}
                </div>
              </section>
            )}
            {messages.map((msg, index) => {
              const isStaff = String(msg.autorTipo || msg.senderRole || '').toUpperCase() === 'SOPORTE';
              return <Globo key={msg.id || index} mio={!isStaff} autor={msg.autorNombre || 'Soporte RepuesTop'} cara={soporte} hora={fechaHora(msg.createdAt || msg.fecha)}>{msg.mensaje || msg.texto}</Globo>;
            })}
            {/* Respuesta de soporte cuando no viene como mensaje. */}
            {respuestaSuelta && <Globo autor="Soporte RepuesTop" cara={soporte} hora={fechaHora(ticket.respondedAt)}>{ticket.supportResponse}</Globo>}
            {messages.length === 0 && !respuestaSuelta && <p className="vc-cargando">Aún no hay respuestas. Te contestaremos por aquí.</p>}
          </Hilo>

          {!ticket ? <span /> : isClosed ? <Cerrada>Ya no se puede responder. Si el problema vuelve, escribe una consulta nueva.</Cerrada> : (
            <div>
              {actionError && !confirmClose && <p className="vc-respuesta is-rojo" role="alert"><span>{actionError}</span></p>}
              <Escribir valor={replyText} onCambio={setReplyText} onEnviar={handleSendMessage} enviando={isSending} maximo={1000} ayuda="Escribe tu respuesta a soporte" bloqueado={isSending} nota={ticket.sla ? `Respuesta en ${String(ticket.sla).toLowerCase().replace(/(\d)\s*h$/, '$1 horas')}` : ''} />
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={confirmClose}
        title="¿Cerrar esta consulta?"
        message="Ya no podrás responder aquí. Si el problema vuelve, tendrás que escribir una consulta nueva."
        confirmLabel="Sí, cerrarla"
        cancelLabel="No, seguir abierta"
        isBusy={isClosing}
        error={actionError}
        onCancel={() => { if (!isClosing) { setConfirmClose(false); setActionError(''); } }}
        onConfirm={handleCloseTicket}
      />
    </HojaVista>
  );
}
