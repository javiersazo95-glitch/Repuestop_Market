import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Camera, CheckCircle2, Flag, Gavel, Headphones, Info, Loader2, Lock, MessageCircle, Send, ShieldCheck, Store, User, X } from 'lucide-react';
import {
  escalateMediationApi, getMediationChatApi, requestWarrantySupportApi, resolveMediationApi,
  sendConversationMessageApi, sendMediatorMessageApi, startSellerChatApi, uploadMediationEvidenceApi,
  answerMediationQuestionApi,
  uploadMediationChatImageApi, resolveMediaUrl,
} from '../services/api';
import { claimReasonLabel } from '../data/claimReason';
import { ROUTES, profileOrderPath, profilePath, profilePurchasePath } from '../routes/paths';
import DetalleCaso from './MediationCaseDetail';
import compressImageFile from '../utils/imageCompression';
import SaleReceiptViewerModal from './SaleReceiptViewerModal';
import ConfirmDialog from './ConfirmDialog';
import { refundStatusLabel, resolutionFavorLabel } from '../utils/mediationTimeline';
import mediatorAvatar from '../assets/mediator-profile.webp';
import { useBuyerBlocked } from '../hooks/useBuyerBlocked';
import { useIsMobile } from '../hooks/useIsMobile';
import { Aviso, Cargando, ErrorVista, HojaVista, Vacio } from './vista';
import { Cara, Cerrada, Escribir, FotoGrande, Globo, Hilo, QueSigue, Respuesta, fechaCorta, fechaHora } from './conversacion/Conversacion';

/**
 * La conversación de una compra entre el comprador y la tienda, con su reclamo y su mediador. Usa la misma ventana que las
 * cotizaciones y soporte (`vc-`): qué sigue arriba, los mensajes, y el detalle del caso al costado (en el celular, en su
 * propia ventana). Cuando interviene un mediador, la conversación directa queda en pausa y se sigue en su pestaña.
 *
 * El GET del chat responde 404 mientras nadie lo haya abierto: en ese caso se ofrece «Empezar la conversación» (POST
 * idempotente) en vez de una ventana sin contraparte que no envía nada.
 */

const MAX_EVIDENCE_FILES = 5;
// Mismos topes que el chat de cotizaciones (`ConversacionService`): son dos hilos
// equivalentes y no hay razon para que uno acepte el doble que el otro.
const MAX_CHAT_MESSAGE = 500;
const MAX_CHAT_IMAGES = 10;
const MAX_CHAT_IMAGE_SIZE = 3 * 1024 * 1024;
const MAX_DETAIL = 500;
// 13-oct: mismo ritmo que el backoffice, para que el chat se sienta en vivo; se detiene con el caso cerrado.
const POLL_MS = 5000;

// Entradas automaticas que el backend deja en el hilo del mediador: no son
// mensajes de nadie, son asientos de la bitacora del caso.
const LOG_ENTRY_TYPES = new Set(['solicitud_mediador', 'evidencia', 'system', 'nota']);

// Mismos motivos que la app (`mediatorReasonOptions`).
const MEDIATOR_REASONS = [
  { label: 'No hay acuerdo', value: 'no_agreement' },
  { label: 'Falta respuesta', value: 'no_response' },
  { label: 'Evidencia contradictoria', value: 'conflicting_evidence' },
  { label: 'Necesito validación técnica', value: 'technical_review' },
  { label: 'Otro', value: 'other' },
];

const RECEIVED_STATES = ['ENTREGADO', 'RECIBIDO', 'RECEIVED', 'FINALIZADO', 'FINISHED', 'EN_MEDIACION'];

/**
 * El DTO del hilo del mediador serializa con nombres distintos a los campos Java
 * (`@JsonProperty`): el texto llega como `text`, el autor como `author`, el tipo
 * como `noteType` y la fecha como `createdAt`. Se normaliza acá, con los mismos
 * respaldos que usa la app movil, para no depender de una sola forma.
 */
function normalizeMediatorEntry(entry, index) {
  return {
    id: entry.id ?? `entry-${index}`,
    author: entry.author ?? entry.remitente ?? entry.sender ?? '',
    text: entry.text ?? entry.mensaje ?? entry.message ?? '',
    type: entry.noteType ?? entry.tipo ?? entry.type ?? '',
    date: entry.createdAt ?? entry.fecha ?? entry.date ?? null,
    senderRole: entry.senderRole ?? '',
    targetRole: entry.targetRole ?? '',
    // 12-oct (flujos guiados): pregunta con opciones para tocar y, si ya se respondio, la eleccion.
    question: entry.preguntaKey
      ? {
          key: entry.preguntaKey,
          title: entry.preguntaTitulo || '',
          options: (entry.opciones || []).filter((o) => o && o.key).map((o) => ({
            key: String(o.key),
            label: o.label || String(o.key),
            pideTexto: Boolean(o.pideTexto),
            pideFotos: Boolean(o.pideFotos),
            placeholder: o.placeholder || '',
            description: o.descripcion || '',
          })),
          answerKey: entry.respuestaKey || null,
          answerLabel: entry.respuestaLabel || null,
          answerText: entry.respuestaTexto || null,
          plazoTexto: entry.plazoTexto || null,
          vencida: Boolean(entry.vencida),
        }
      : null,
  };
}

/** Nombre de archivo de una URL, para cruzar la evidencia que llega por dos vias. */
function fileKey(url) {
  return String(url || '').split('?')[0].split('/').pop().toLowerCase();
}

/**
 * Valida tipo, comprime la imagen (1600 px / JPEG 80%) y valida el peso final.
 * Comprimir ANTES de guardar en el estado evita subir fotos crudas de 5-8 MB a Cloudflare R2.
 */
async function pickEvidenceFiles(incoming, currentCount, onError) {
  const files = Array.from(incoming || []);
  const accepted = [];
  for (const file of files) {
    if (currentCount + accepted.length >= MAX_EVIDENCE_FILES) {
      onError(`Solo puedes adjuntar ${MAX_EVIDENCE_FILES} imágenes por solicitud.`);
      break;
    }
    if (!file.type?.startsWith('image/')) {
      onError(`"${file.name}" no es una imagen válida (JPG o PNG).`);
      continue;
    }
    const compressed = await compressImageFile(file);
    if (compressed.size > MAX_CHAT_IMAGE_SIZE) {
      onError(`"${file.name}" supera los 3 MB incluso comprimida. Prueba con otra.`);
      continue;
    }
    accepted.push(compressed);
  }
  return accepted;
}

/** Las fotos que se van a mandar, con su botón para quitarlas y el de agregar. */
function FotosParaMandar({ fotos, onCambio, onError, bloqueado, ayuda }) {
  const vistas = useMemo(() => fotos.map((foto) => URL.createObjectURL(foto)), [fotos]);
  useEffect(() => () => vistas.forEach((url) => URL.revokeObjectURL(url)), [vistas]);
  const elegir = async (event) => {
    const nuevas = Array.from(event.target.files || []);
    event.target.value = '';
    // Se valida aquí y no dentro del actualizador: React puede llamarlo dos veces y repetiría el error.
    const buenas = nuevas.length ? await pickEvidenceFiles(nuevas, fotos.length, onError) : [];
    if (buenas.length) onCambio((actuales) => [...actuales, ...buenas]);
  };
  return (
    <div className="vc-fotos">
      {fotos.map((foto, i) => (
        <span key={`${foto.name}-${i}`}>
          <img src={vistas[i]} alt={`Foto ${i + 1} de ${fotos.length}`} />
          <button type="button" onClick={() => onCambio((actuales) => actuales.filter((_, n) => n !== i))} disabled={bloqueado} aria-label={`Quitar la foto ${i + 1}`}><X size={16} aria-hidden="true" /></button>
        </span>
      ))}
      {fotos.length < MAX_EVIDENCE_FILES && (
        <label>
          <Camera size={22} aria-hidden="true" /><span>{fotos.length ? 'Otra foto' : 'Agregar foto'}</span>
          <input type="file" accept="image/*" multiple disabled={bloqueado} onChange={elegir} aria-label={ayuda || 'Agregar fotos'} />
        </label>
      )}
    </div>
  );
}

/**
 * Pregunta del asistente: se elige una opción de la lista y, si la opción lo pide, se escribe un dato o se agregan fotos.
 * `dentro`: va en la ventana de pedir mediador; no envía sola, avisa lo elegido con `onEleccion`.
 */
function PreguntaGuiada({ question, canAnswer, onAnswer, answering, dentro = false, onEleccion }) {
  const [elegida, setElegida] = useState('');
  const [texto, setTexto] = useState('');
  const [fotos, setFotos] = useState([]);
  const [error, setError] = useState('');
  const opcion = question.options.find((option) => option.key === elegida) || null;
  const pideTexto = Boolean(opcion?.pideTexto && opcion.key !== 'AYUDA');
  const pideFotos = Boolean(opcion?.pideFotos);
  const lista = Boolean(opcion) && (!pideTexto || texto.trim().length > 0) && (!pideFotos || fotos.length > 0 || dentro);

  useEffect(() => {
    if (!onEleccion) return;
    onEleccion(opcion ? { key: opcion.key, texto: texto.trim(), valid: lista } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elegida, texto, fotos, lista]);

  if (question.answerKey) {
    return (
      <p className={`vc-respondida ${question.vencida ? 'is-ambar' : 'is-verde'}`}>
        {question.vencida ? 'Se acabó el plazo para responder.' : <>Respondiste: <b>{question.answerLabel || question.answerKey}</b>{question.answerText ? ` · ${question.answerText}` : ''}</>}
      </p>
    );
  }

  const enviar = () => {
    if (!lista || answering || !onAnswer) return;
    onAnswer(opcion.key, texto, fotos);
    setElegida(''); setTexto(''); setFotos([]);
  };

  return (
    <div className="vc-pregunta">
      <label className="vp-campo">
        <span className="vp-solo-lector">Tu respuesta</span>
        <select value={elegida} disabled={!canAnswer || answering} onChange={(event) => { setElegida(event.target.value); setTexto(''); setFotos([]); setError(''); }}>
          <option value="">Elige una respuesta…</option>
          {question.options.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
        </select>
        {opcion?.description && <small>{opcion.description}</small>}
      </label>
      {opcion?.pideTexto && (
        <label className="vp-campo">
          <span>{opcion.placeholder || (opcion.key === 'AYUDA' ? 'Cuéntanos (opcional)' : 'Escribe el dato')}</span>
          <textarea value={texto} onChange={(event) => setTexto(event.target.value)} maxLength={300} rows={2} />
        </label>
      )}
      {pideFotos && (dentro ? <p className="vc-ayuda">Agrega las fotos más abajo.</p> : <FotosParaMandar fotos={fotos} onCambio={setFotos} onError={setError} bloqueado={answering} />)}
      {error && <p className="vc-respondida is-rojo" role="alert">{error}</p>}
      {!dentro && (
        <div className="vp-ficha-acciones">
          <button type="button" className="vp-boton" disabled={!lista || answering} onClick={enviar}>{answering ? 'Enviando…' : 'Enviar respuesta'}</button>
          {canAnswer && question.plazoTexto && <small className="vc-ayuda">Tienes {question.plazoTexto} para responder.</small>}
        </div>
      )}
    </div>
  );
}

export default function MediationCaseView({ pedidoId, proveedorId, user, mode: modeProp = 'buyer', initialDraft = '', initialTab = 'chat', onClose, onChanged }) {
  const navigate = useNavigate();
  const [chat, setChat] = useState(null);
  // El rol REAL en esta disputa no se puede sacar de si el usuario tiene tienda: una tienda
  // también compra. El backend ya resolvió la otra parte y el id del comprador en
  // `chat.conversacion`, así que se compara contra eso. Sin datos aún, se usa el prop.
  const viewerUserId = String(user?.userId ?? user?.id ?? '');
  const compradorUserId = chat?.conversacion?.usuarioId != null ? String(chat.conversacion.usuarioId) : null;
  const mode = compradorUserId != null
    ? (compradorUserId === viewerUserId ? 'buyer' : 'seller')
    : modeProp;
  const isBuyer = mode === 'buyer';
  // Comprador suspendido: conversa con la tienda, pero no pide mediador, no le escribe ni pide
  // soporte de garantia (pruebas en dev, 2026-10-09; el backend tambien lo rechaza).
  const { isBlocked: buyerBlocked } = useBuyerBlocked();
  const buyerSuspended = isBuyer && buyerBlocked;
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  // 'missing': el GET respondió 404 porque nadie abrió aún este chat.
  const [notStarted, setNotStarted] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState('');
  const [messageText, setMessageText] = useState(initialDraft);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [pendingImage, setPendingImage] = useState(null);
  const [pendingImagePreview, setPendingImagePreview] = useState('');
  const [viewerImage, setViewerImage] = useState(null);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const celular = useIsMobile();
  const [verDetalle, setVerDetalle] = useState(false);
  // Lo que hay que confirmar antes de enviarlo: { titulo, mensaje, boton, hacer }.
  const [confirmar, setConfirmar] = useState(null);
  const fotoRef = useRef(null);
  // 8-oct: el aviso de un mensaje del mediador abre directo su pestaña.
  const [activeTab, setActiveTab] = useState(initialTab === 'mediator' ? 'mediator' : 'chat');
  const [mediatorText, setMediatorText] = useState('');
  const [mediatorFiles, setMediatorFiles] = useState([]);
  const [mediatorError, setMediatorError] = useState('');
  const [isSendingMediator, setIsSendingMediator] = useState(false);
  const [isUploadingEvidence, setIsUploadingEvidence] = useState(false);

  const [dialog, setDialog] = useState(null); // 'escalate' | 'resolve' (O79)
  const [showMediatorLockedInfo, setShowMediatorLockedInfo] = useState(false);
  const [helpReason, setHelpReason] = useState('no_agreement');
  const [helpCustomReason, setHelpCustomReason] = useState('');
  // 13-oct: la opcion elegida en la primera pregunta del cuestionario (popup de pedir mediador).
  const [helpSelection, setHelpSelection] = useState(null);
  const [detail, setDetail] = useState('');
  const [files, setFiles] = useState([]);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resolveReason, setResolveReason] = useState('');

  // O63 (pruebas de lanzamiento, 25-sep): pedir ayuda a soporte por garantia legal.
  const [warrantyDialog, setWarrantyDialog] = useState(false);
  const [warrantyComment, setWarrantyComment] = useState('');
  const [warrantyError, setWarrantyError] = useState('');
  const [isRequestingWarranty, setIsRequestingWarranty] = useState(false);
  const [warrantyDone, setWarrantyDone] = useState(false);

  const chatImages = useMemo(() => messages.filter((m) => Boolean(m.imagenUrl)), [messages]);
  const imageCount = chatImages.length;

  // `quiet` refresca sin desmontar la vista: se usa en el polling, al cambiar de pestaña y
  // al volver de una acción.
  const load = async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    setLoadError('');
    try {
      const data = await getMediationChatApi(pedidoId, proveedorId);
      setChat(data);
      setMessages(data?.mensajes || []);
      setNotStarted(false);
    } catch (error) {
      if (error?.status === 404) {
        setNotStarted(true);
        setChat(null);
        setMessages([]);
      } else if (!quiet) {
        setLoadError(error.message || 'No se pudo cargar el chat.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [pedidoId, proveedorId]);

  // Como `useSmartPolling` en la app: cada 5 s mientras la pestaña está visible y el caso siga
  // abierto; al volver a la pestaña se relee en el acto.
  const pollingClosed = Boolean(chat?.chatCerrado) || chat?.estadoMediacion === 'RESUELTA' || chat?.estadoMediacion === 'CERRADA' || Boolean(chat?.reclamoResuelto);
  useEffect(() => {
    if (notStarted || loadError || pollingClosed) return undefined;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load({ quiet: true });
    }, POLL_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') void load({ quiet: true }); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pedidoId, proveedorId, notStarted, loadError, pollingClosed]);

  // Deep link o notificación a un chat que nadie abrió todavía: lo crea el POST (idempotente).
  const startConversation = async () => {
    if (isStarting) return;
    setIsStarting(true);
    setStartError('');
    try {
      const data = await startSellerChatApi(pedidoId, proveedorId);
      if (data?.conversacion) {
        setChat(data);
        setMessages(data?.mensajes || []);
        setNotStarted(false);
      } else {
        await load();
      }
      onChanged?.();
    } catch (error) {
      setStartError(error.message || 'No se pudo abrir el chat.');
    } finally {
      setIsStarting(false);
    }
  };

  const estado = chat?.estadoMediacion;
  const isEscalated = Boolean(chat?.escalado);
  const mediationResolved = estado === 'RESUELTA';
  // O79: el comprador dio el reclamo por resuelto con la tienda, sin mediador.
  const reclamoResuelto = Boolean(chat?.reclamoResuelto);
  const claimResolvedByBuyer = reclamoResuelto && !estado;
  // U8: resuelta o cerrada la mediacion, el backend ya no marca `escalado` pero la conversacion
  // sigue cerrada. Mismo criterio que la app (`isCaseClosed` / `isThreadLocked`).
  const caseClosed = Boolean(chat?.chatCerrado) || estado === 'RESUELTA' || estado === 'CERRADA' || reclamoResuelto;
  const threadLocked = isEscalated || caseClosed;
  const resolved = mediationResolved || claimResolvedByBuyer;
  const canMarkResolved = isBuyer && Boolean(chat?.puedeMarcarResuelto) && !isEscalated && !mediationResolved;
  const orderReceived = RECEIVED_STATES.includes(String(chat?.estadoPedido || '').toUpperCase());
  // O63 "modelo mixto": hasta 10 días corridos (O68) desde la recepción se pide un mediador;
  // después, y hasta 6 meses desde la entrega (garantía legal, `garantiaHasta`), el comprador
  // pide ayuda a soporte y RepuesTop coordina con la tienda.
  const warrantyUntil = chat?.garantiaHasta ? new Date(chat.garantiaHasta) : null;
  const warrantyExpired = Boolean(warrantyUntil) && Date.now() > warrantyUntil.getTime();
  const warrantyActive = Boolean(warrantyUntil) && !warrantyExpired;
  const warrantyUntilLabel = warrantyUntil
    ? fechaCorta(chat.garantiaHasta)
    : '';
  const warrantyTicketId = isBuyer ? (chat?.ticketGarantiaId ?? null) : null;
  const canRequestWarrantySupport = isBuyer && !buyerSuspended && Boolean(chat?.soporteGarantiaDisponible) && !warrantyTicketId;
  const sellerWarrantyNotice = !isBuyer && Boolean(chat) && !chat?.mediadorDisponible && warrantyActive;
  const warrantyTicketPath = warrantyTicketId != null
    ? `${profilePath('consultas')}?ticket=${encodeURIComponent(String(warrantyTicketId))}`
    : null;
  const mediatorLockedMessage = warrantyExpired
    ? 'Pasaron más de 6 meses desde la entrega: terminó la garantía legal y ya no se puede pedir un mediador ni ayuda de soporte desde este caso. Puedes seguir conversando con la otra parte.'
    : orderReceived
      ? 'La ayuda del mediador se puede solicitar una vez que recibes el producto y durante los 10 días corridos siguientes. Ese plazo ya venció.'
      : 'La ayuda del mediador se puede solicitar una vez que recibes el producto. Desde ese momento tienes 10 días corridos para pedirla.';

  // La OTRA parte con la que se chatea. El backend ya la resolvió según quién pide el chat
  // (`conversacion.otroParticipante*`): para el comprador es la tienda, para la tienda es el
  // comprador. Nunca hay que mostrarse a uno mismo arriba.
  const participantName = chat?.conversacion?.otroParticipanteNombre
    || (isBuyer ? chat?.vendedorNombre : chat?.compradorNombre);
  const participantPhoto = resolveMediaUrl(
    chat?.conversacion?.otroParticipanteFotoUrl
    || (isBuyer ? chat?.vendedorFotoUrl : chat?.compradorFotoUrl)
  );
  // El número público del pedido lo manda el backend en el propio chat; `codigoMediacion` es el
  // respaldo para expedientes antiguos.
  const codigo = chat?.codigoPedido || chat?.codigoMediacion || '';
  const orderPath = isBuyer && user?.sellerId ? profilePurchasePath(pedidoId) : profileOrderPath(pedidoId);

  // El backend guarda la evidencia de escalación y la de resolución en el mismo
  // campo (urlDocumento, separado por "|"); las de cada parte vienen aparte.
  const ownRole = isBuyer ? 'COMPRADOR' : 'VENDEDOR';
  const withUrl = (list) => (list || []).map((item) => ({ ...item, url: resolveMediaUrl(item.url) }));
  const myEvidence = useMemo(
    () => withUrl(isBuyer ? chat?.evidenciasComprador : chat?.evidenciasVendedor),
    [chat, isBuyer]
  );
  const otherEvidence = useMemo(
    () => withUrl(isBuyer ? chat?.evidenciasVendedor : chat?.evidenciasComprador),
    [chat, isBuyer]
  );
  // `evidenciasEscalacion` es el acumulado de `urlDocumento`, asi que repite los
  // archivos que ya vienen atribuidos a cada parte. Solo se listan los que no
  // estan en ninguna de las dos tiras, para no mostrar la misma foto tres veces.
  const escalationEvidence = useMemo(() => {
    const known = new Set([...myEvidence, ...otherEvidence].map((item) => fileKey(item.url)));
    return (chat?.evidenciasEscalacion || [])
      .map((url) => ({ url: resolveMediaUrl(url) }))
      .filter((item) => !known.has(fileKey(item.url)));
  }, [chat, myEvidence, otherEvidence]);

  // Cada parte ve SOLO su propio hilo con el mediador. `mensajesMediador` trae
  // los de ambas partes y no se usa acá.
  const mediatorThread = useMemo(
    () => ((isBuyer ? chat?.mensajesMediadorComprador : chat?.mensajesMediadorVendedor) || [])
      .map(normalizeMediatorEntry),
    [chat, isBuyer]
  );
  const mediatorClosed = Boolean(chat?.chatCerrado) || buyerSuspended;
  // 13-oct: la primera pregunta del cuestionario para el popup de "pedir mediador".
  const initialQuestion = useMemo(() => {
    const raw = chat?.preguntaInicial;
    if (!raw?.key) return null;
    return {
      key: raw.key,
      title: raw.titulo || '',
      text: raw.texto || '',
      options: (raw.opciones || []).filter((o) => o && o.key).map((o) => ({
        key: String(o.key),
        label: o.label || String(o.key),
        pideTexto: Boolean(o.pideTexto),
        pideFotos: Boolean(o.pideFotos),
        placeholder: o.placeholder || '',
        description: o.descripcion || '',
      })),
    };
  }, [chat]);
  const otherPartyName = isBuyer ? (chat?.vendedorNombre ?? 'Vendedor') : (chat?.compradorNombre ?? 'Comprador');

  // Si el caso deja de estar escalado (o todavía no lo está), la pestaña del mediador no existe.
  // Solo con el caso ya cargado (8-oct): antes de la respuesta `chat` es null, parecía "no
  // escalado" y la notificación que abre la pestaña del mediador volvía al chat pausado.
  useEffect(() => {
    if (chat && !isEscalated && activeTab === 'mediator') setActiveTab('chat');
  }, [chat, isEscalated, activeTab]);

  const openDialog = (kind) => {
    setDialog(kind);
    setHelpReason('no_agreement');
    setHelpCustomReason('');
    setDetail('');
    setResolveReason('');
    setFiles([]);
    setFormError('');
  };

  const submitMessage = async (event) => {
    event?.preventDefault?.();
    const text = messageText.trim();
    const conversacionId = chat?.conversacion?.id;
    if ((!text && !pendingImage) || !conversacionId || isSending || threadLocked) return;
    setIsSending(true);
    setSendError('');
    try {
      if (pendingImage) {
        // Ya viene comprimida desde la seleccion (1600 px / JPEG 80).
        const enviada = await uploadMediationChatImageApi(conversacionId, pendingImage);
        setMessages((previous) => [...previous, enviada]);
        discardPendingImage();
      }
      if (text) {
        const sent = await sendConversationMessageApi(conversacionId, text);
        setMessages((previous) => [...previous, sent]);
        setMessageText('');
      }
    } catch (error) {
      setSendError(error.message || 'No se pudo enviar el mensaje.');
    } finally {
      setIsSending(false);
    }
  };

  // Elegir la imagen ya NO la envia: queda en espera con su miniatura. En una disputa
  // la foto es evidencia que le llega a la contraparte y no se puede deshacer.
  const handleChatImageSelect = async (e) => {
    const original = e.target.files?.[0];
    e.target.value = '';
    if (!original || isSending || threadLocked) return;
    if (imageCount >= MAX_CHAT_IMAGES) {
      setSendError(`Esta conversación ya alcanzó el máximo de ${MAX_CHAT_IMAGES} imágenes.`);
      return;
    }
    if (!original.type?.startsWith('image/')) {
      setSendError('Solo se permiten imágenes (JPG o PNG).');
      return;
    }
    setSendError('');
    const file = await compressImageFile(original);
    if (file.size > MAX_CHAT_IMAGE_SIZE) {
      setSendError('La imagen supera los 3 MB incluso comprimida. Prueba con otra.');
      return;
    }
    if (pendingImagePreview) URL.revokeObjectURL(pendingImagePreview);
    setPendingImage(file);
    setPendingImagePreview(URL.createObjectURL(file));
  };

  const discardPendingImage = () => {
    if (pendingImagePreview) URL.revokeObjectURL(pendingImagePreview);
    setPendingImage(null);
    setPendingImagePreview('');
  };

  const submitMediatorMessage = async (event) => {
    event?.preventDefault?.();
    const text = mediatorText.trim();
    if (!text || isSendingMediator || mediatorClosed) return;
    setIsSendingMediator(true);
    setMediatorError('');
    try {
      await sendMediatorMessageApi(pedidoId, text, proveedorId);
      setMediatorText('');
      // El endpoint devuelve solo el mensaje creado; el hilo que ve cada parte
      // lo arma el backend filtrando por rol, asi que se relee el expediente.
      await load({ quiet: true });
    } catch (error) {
      setMediatorError(error.message || 'No se pudo enviar el mensaje al mediador.');
    } finally {
      setIsSendingMediator(false);
    }
  };

  // 12-oct (flujos guiados): la parte toca una opcion; el backend sigue solo con la otra parte.
  const [answeringQuestionId, setAnsweringQuestionId] = useState(null);
  const submitQuestionAnswer = async (mensajeId, respuesta, texto, fotos) => {
    if (answeringQuestionId || mediatorClosed) return;
    setAnsweringQuestionId(mensajeId);
    setMediatorError('');
    try {
      const data = await answerMediationQuestionApi(pedidoId, mensajeId, { respuesta, texto, fotos, proveedorId });
      if (data?.conversacion) {
        setChat(data);
        setMessages(data?.mensajes || []);
      } else {
        await load({ quiet: true });
      }
      onChanged?.();
    } catch (error) {
      setMediatorError(error.message || 'No se pudo enviar tu respuesta.');
    } finally {
      setAnsweringQuestionId(null);
    }
  };

  const submitMediatorEvidence = async () => {
    if (!mediatorFiles.length || isUploadingEvidence) return;
    setIsUploadingEvidence(true);
    setMediatorError('');
    try {
      const data = await uploadMediationEvidenceApi(pedidoId, mediatorFiles, proveedorId);
      setMediatorFiles([]);
      if (data?.conversacion) {
        setChat(data);
        setMessages(data?.mensajes || []);
      } else {
        await load({ quiet: true });
      }
      onChanged?.();
    } catch (error) {
      setMediatorError(error.message || 'No se pudo adjuntar la evidencia.');
    } finally {
      setIsUploadingEvidence(false);
    }
  };

  const submitEscalate = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    let motivo;
    let respuesta = null;
    let texto = null;
    if (initialQuestion) {
      if (!helpSelection?.valid) {
        setFormError('Elige qué necesitas para pedir el mediador.');
        return;
      }
      const option = initialQuestion.options.find((item) => item.key === helpSelection.key);
      if (option?.pideFotos && files.length === 0) {
        setFormError('Esta opción necesita al menos una foto.');
        return;
      }
      motivo = option?.label || helpSelection.key;
      respuesta = helpSelection.key;
      texto = helpSelection.texto || null;
    } else {
      motivo = helpReason === 'other' ? helpCustomReason.trim() : (MEDIATOR_REASONS.find((o) => o.value === helpReason)?.label ?? helpReason);
      if (!motivo || !detail.trim()) {
        // El backend valida ambos campos (validarTexto en MediacionChatService).
        setFormError('Completa el motivo y el detalle: el mediador necesita los dos para tomar el caso.');
        return;
      }
    }
    setFormError('');
    setConfirmar({
      titulo: '¿Pedir un mediador?',
      mensaje: 'Una persona de RepuesTop tomará el caso. La conversación directa queda en pausa y sigues en la pestaña Mediador.',
      boton: 'Sí, pedirlo',
      hacer: () => enviarMediador({ motivo, respuesta, texto }),
    });
  };

  const enviarMediador = async ({ motivo, respuesta, texto }) => {
    setConfirmar(null);
    setIsSubmitting(true);
    setFormError('');
    try {
      await escalateMediationApi(pedidoId, { motivo, descripcion: detail.trim(), imagenes: files, proveedorId, respuesta, texto });
      setHelpSelection(null);
      // El chat con la otra parte queda pausado: el seguimiento pasa al apartado Mediador.
      setActiveTab('mediator');
      setDialog(null);
      await load();
      onChanged?.();
    } catch (error) {
      setFormError(error.message || 'No se pudo registrar la solicitud.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // O79: el comprador cierra su reclamo con la tienda. Solo pide como se resolvio; la
  // evidencia es opcional. El backend deja constancia en el chat y cierra la conversacion.
  const submitResolve = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    const reason = resolveReason.trim();
    if (!reason) {
      setFormError('Cuenta en pocas palabras cómo se resolvió.');
      return;
    }
    setFormError('');
    setConfirmar({
      titulo: '¿Ya se resolvió?',
      mensaje: 'Queda registrado que llegaste a un acuerdo con la tienda. Esta conversación se cierra y tu compra sigue su curso.',
      boton: 'Sí, se resolvió',
      hacer: () => enviarResuelto(reason),
    });
  };

  const enviarResuelto = async (reason) => {
    setConfirmar(null);
    setIsSubmitting(true);
    setFormError('');
    try {
      await resolveMediationApi(pedidoId, { motivoResolucion: reason, evidencias: files, proveedorId });
      setDialog(null);
      await load();
      onChanged?.();
    } catch (error) {
      setFormError(error.message || 'No se pudo marcar el reclamo como resuelto.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openWarrantyDialog = () => {
    setWarrantyComment('');
    setWarrantyError('');
    setWarrantyDone(false);
    setWarrantyDialog(true);
  };

  const closeWarrantyDialog = () => {
    if (isRequestingWarranty) return;
    setWarrantyDialog(false);
  };

  const submitWarranty = async (event) => {
    event.preventDefault();
    if (isRequestingWarranty) return;
    setIsRequestingWarranty(true);
    setWarrantyError('');
    try {
      const data = await requestWarrantySupportApi(pedidoId, { comentario: warrantyComment.trim(), proveedorId });
      if (data?.conversacion) {
        setChat(data);
        setMessages(data?.mensajes || []);
      } else {
        await load({ quiet: true });
      }
      setWarrantyDone(true);
      onChanged?.();
    } catch (error) {
      setWarrantyError(error.message || 'No se pudo enviar tu solicitud a soporte.');
    } finally {
      setIsRequestingWarranty(false);
    }
  };

  const tituloVentana = participantName || (isBuyer ? 'Conversación con la tienda' : 'Conversación con tu cliente');
  const cara = <Cara foto={participantPhoto} tienda={isBuyer} />;

  if (loading || loadError || notStarted) {
    return (
      <HojaVista className="vc-ventana is-simple" titulo={tituloVentana} bajada="Conversación de una compra" icono={<Cara tienda={isBuyer} />} fijo={isStarting} onCerrar={onClose}>
        <div className="vc-sin-abrir">
          {loading ? <Cargando texto="Abriendo la conversación…" />
            : loadError ? <ErrorVista titulo="No pudimos abrir la conversación" onReintentar={() => void load()}>{loadError}</ErrorVista>
              : (
                <Vacio
                  icono={MessageCircle} titulo="Todavía no conversan"
                  accion={(
                    <button type="button" className="vp-boton" disabled={isStarting} onClick={() => void startConversation()}>
                      {isStarting ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <MessageCircle size={18} aria-hidden="true" />} {isStarting ? 'Abriendo…' : 'Empezar la conversación'}
                    </button>
                  )}
                >
                  {isBuyer ? 'La tienda recibe tus mensajes y te responde aquí mismo.' : 'Tu cliente recibe tus mensajes y te responde aquí mismo.'}
                </Vacio>
              )}
          {startError && <Aviso tono="rojo" icono={AlertTriangle}>{startError}</Aviso>}
        </div>
      </HojaVista>
    );
  }

  const otra = isBuyer ? 'la tienda' : 'tu cliente';
  const tieneReclamo = Boolean(chat?.motivo || chat?.descripcion);
  const reembolso = isBuyer && chat?.resolucionFavor === 'COMPRADOR' && Number(chat?.montoReembolso || 0) > 0;
  const canAskMediator = Boolean(chat) && !isEscalated && !mediationResolved && !claimResolvedByBuyer && !buyerSuspended
    && !warrantyTicketPath && !canRequestWarrantySupport; // vencido el plazo, la ayuda llega por garantía
  // Pregunta del asistente que espera la respuesta de quien mira.
  const pendiente = !mediatorClosed && mediatorThread.find((entry) => entry.question && !entry.question.answerKey && entry.targetRole === ownRole);
  // Los vehiculos de la compra a esta tienda; con un backend anterior, el unico que venia.
  const caseVehicles = Array.isArray(chat?.vehiculos) && chat.vehiculos.length > 0
    ? chat.vehiculos
    : (chat?.vehiculoPatente || chat?.vehiculoChasis || chat?.vehiculoMarca || chat?.vehiculoModelo)
      ? [{
        patente: chat.vehiculoPatente, chasis: chat.vehiculoChasis, marca: chat.vehiculoMarca,
        modelo: chat.vehiculoModelo, version: chat.vehiculoVersion, anio: chat.vehiculoAnio, repuestos: [],
      }]
      : [];
  const irAlMediador = () => { setActiveTab('mediator'); void load({ quiet: true }); };

  const sigue = mediationResolved || (estado === 'CERRADA')
    ? { tono: mediationResolved ? 'verde' : 'gris', icono: CheckCircle2, titulo: mediationResolved ? 'La mediación terminó' : 'El caso está cerrado', texto: [resolutionFavorLabel(chat?.resolucionFavor, isBuyer), reembolso ? `Reembolso: ${refundStatusLabel(chat?.estadoReembolso).toLowerCase()}` : chat?.resolucionOpcionLabel].filter(Boolean).join('. ') }
    : claimResolvedByBuyer
      ? { tono: 'verde', icono: CheckCircle2, titulo: isBuyer ? 'Resolviste el reclamo con la tienda' : 'Tu cliente dio el reclamo por resuelto', texto: `${chat?.reclamoResueltoMotivo ? `«${chat.reclamoResueltoMotivo}» ` : ''}La compra sigue su curso.` }
      : isEscalated
        ? pendiente
          ? { tono: 'ambar', icono: AlertTriangle, titulo: 'El mediador necesita tu respuesta', texto: pendiente.question.title }
          : { tono: 'morado', icono: Gavel, titulo: 'Un mediador está viendo el caso', texto: `La conversación directa con ${otra} está en pausa. Te avisamos cuando haya novedades.` }
        : caseClosed ? { tono: 'gris', icono: Lock, titulo: 'Esta conversación está cerrada' }
          : tieneReclamo
            ? { tono: 'ambar', icono: Flag, titulo: `Reclamo: ${claimReasonLabel(chat?.motivo)}`, texto: isBuyer ? 'Conversa con la tienda y manda fotos. Si no llegan a acuerdo, puedes pedir un mediador sin costo.' : 'Respóndele pronto y ofrécele una solución concreta.' }
            : { tono: 'azul', icono: MessageCircle, titulo: isBuyer ? 'Pregúntale lo que necesites a la tienda' : 'Conversa con tu cliente', texto: 'Todo lo que escriban aquí queda como respaldo de la compra.' };

  const garantia = warrantyTicketPath
    ? { texto: 'Soporte ya está revisando tu caso por garantía legal.', boton: 'Ver la consulta', hacer: () => navigate(warrantyTicketPath) }
    : canRequestWarrantySupport
      ? { texto: `Ya no se puede pedir un mediador, pero tu garantía legal sigue vigente${warrantyUntilLabel ? ` hasta el ${warrantyUntilLabel}` : ''}.`, boton: 'Pedir ayuda a soporte', hacer: openWarrantyDialog }
      : sellerWarrantyNotice
        ? { texto: `Tu cliente conserva su garantía legal${warrantyUntilLabel ? ` hasta el ${warrantyUntilLabel}` : ''}. Si pide ayuda, soporte podría contactarte.` }
        : null;

  const acciones = (
    <>
      {pendiente && activeTab !== 'mediator' && <button type="button" className="vp-boton" onClick={irAlMediador}>Responder</button>}
      {canMarkResolved && <button type="button" className="vp-boton is-verde" onClick={() => openDialog('resolve')}><CheckCircle2 size={18} aria-hidden="true" /> Ya se resolvió</button>}
      {canAskMediator && (
        <button type="button" className="vp-boton is-suave" onClick={() => (chat.mediadorDisponible ? openDialog('escalate') : setShowMediatorLockedInfo(true))}>
          {chat.mediadorDisponible ? <Gavel size={18} aria-hidden="true" /> : <Lock size={18} aria-hidden="true" />} Pedir un mediador
        </button>
      )}
    </>
  );
  const hayAcciones = (pendiente && activeTab !== 'mediator') || canMarkResolved || canAskMediator;

  const detalle = (
    <DetalleCaso
      chat={chat} isBuyer={isBuyer} codigo={codigo} vehicles={caseVehicles} resolved={resolved} isEscalated={isEscalated} otherPartyName={otherPartyName}
      productPhoto={chat?.productoFotoUrl ? resolveMediaUrl(chat.productoFotoUrl) : null}
      mias={myEvidence} suyas={otherEvidence} sueltas={escalationEvidence}
      onPedido={() => navigate(orderPath)} onBoleta={() => setReceiptOpen(true)} onFoto={(url) => setViewerImage(resolveMediaUrl(url))} onAyuda={() => navigate(ROUTES.support)}
    />
  );
  const mediador = <Cara chica foto={mediatorAvatar} />;
  const asistente = <Cara chica><ShieldCheck size={17} /></Cara>;

  return (
    <>
      <HojaVista
        className="vc-ventana" titulo={tituloVentana} icono={cara} onCerrar={onClose}
        bajada={[isBuyer ? 'Tienda' : 'Cliente', codigo && `Pedido ${codigo}`].filter(Boolean).join(' · ')}
      >
        <div className="vc-chat">
          <div className="vc-arriba">
            <QueSigue tono={sigue.tono} icono={sigue.icono} titulo={sigue.titulo} acciones={hayAcciones ? acciones : undefined} onDetalle={celular ? () => setVerDetalle(true) : undefined} textoDetalle="Ver el caso">
              {sigue.texto && <p>{sigue.texto}</p>}
            </QueSigue>
            {garantia && (
              <p className="vc-respuesta is-azul"><span>{garantia.texto}</span>{garantia.boton && <button type="button" className="vp-enlace" onClick={garantia.hacer}><Headphones size={17} aria-hidden="true" /> {garantia.boton}</button>}</p>
            )}
            {isEscalated && (
              <div className="vc-pestanas" role="tablist" aria-label="Conversaciones del caso">
                <button type="button" role="tab" aria-selected={activeTab === 'mediator'} onClick={irAlMediador}><img src={mediatorAvatar} alt="" /> Mediador</button>
                <button type="button" role="tab" aria-selected={activeTab === 'chat'} onClick={() => setActiveTab('chat')}>{isBuyer ? <Store size={18} aria-hidden="true" /> : <User size={18} aria-hidden="true" />} {isBuyer ? 'Tienda' : 'Cliente'}</button>
              </div>
            )}
          </div>

          {activeTab === 'mediator' ? (
            <Hilo key="mediador" cantidad={mediatorThread.length}>
              {mediatorThread.length === 0 && <p className="vc-cargando">El mediador aún no escribe. Te avisamos cuando haya novedades.</p>}
              {mediatorThread.map((entry) => {
                const esPregunta = Boolean(entry.question) || entry.type === 'pregunta';
                const deRepuestop = esPregunta || LOG_ENTRY_TYPES.has(entry.type);
                const mio = !LOG_ENTRY_TYPES.has(entry.type) && entry.senderRole === ownRole;
                return (
                  <Globo key={entry.id} mio={mio} autor={esPregunta ? 'Asistente de RepuesTop' : deRepuestop ? 'RepuesTop' : (entry.author || 'Mediador')} cara={deRepuestop ? asistente : mediador} hora={fechaHora(entry.date)} etiqueta={entry.question?.title || undefined}>
                    <p>{entry.text}</p>
                    {entry.question && (
                      <PreguntaGuiada
                        question={entry.question} canAnswer={!mediatorClosed && entry.targetRole === ownRole} answering={answeringQuestionId === entry.id}
                        onAnswer={(respuesta, texto, fotos) => submitQuestionAnswer(entry.id, respuesta, texto, fotos)}
                      />
                    )}
                  </Globo>
                );
              })}
            </Hilo>
          ) : (
            <Hilo
              key="directo" cantidad={messages.length}
              arriba={tieneReclamo && (
                <Aviso tono="azul" icono={Flag} titulo={`Reclamo: ${claimReasonLabel(chat?.motivo)}`}>
                  {chat?.descripcion}
                  {/* U4: al surgir el reclamo se informa el derecho a acudir a tribunales (art. 3 g Ley 19.496). */}
                  {isBuyer && `${chat?.descripcion ? '\n' : ''}Este proceso es gratuito. Siempre puedes acudir al Juzgado de Policía Local o reclamar en el SERNAC.`}
                </Aviso>
              )}
            >
              {messages.length === 0 && <p className="vc-cargando">Aún no hay mensajes. Escribe el primero.</p>}
              {messages.map((message) => {
                if (message.tipo === 'system') return <span key={message.id} className="vc-suceso is-largo"><Info size={17} aria-hidden="true" /> {message.texto}</span>;
                const mio = String(message.emisorId) === viewerUserId;
                return (
                  <Globo
                    key={message.id} mio={mio} autor={tituloVentana} cara={<Cara chica foto={participantPhoto} tienda={isBuyer} />} hora={fechaHora(message.createdAt)}
                    imagen={message.imagenUrl ? resolveMediaUrl(message.imagenUrl) : undefined} onImagen={() => setViewerImage(resolveMediaUrl(message.imagenUrl))}
                  >
                    {message.texto?.trim() ? message.texto : null}
                  </Globo>
                );
              })}
            </Hilo>
          )}

          {activeTab === 'chat' ? (
            threadLocked ? (
              <Cerrada>{caseClosed ? `El caso está ${resolved ? 'resuelto' : 'cerrado'}: ya no se puede escribir.` : 'En pausa mientras el mediador revisa el caso.'}</Cerrada>
            ) : (
              <div>
                <Respuesta estado={sendError ? { type: 'error', text: sendError } : null} onCerrar={() => setSendError('')} />
                <Escribir
                  valor={messageText} onCambio={setMessageText} onEnviar={submitMessage} enviando={isSending} maximo={MAX_CHAT_MESSAGE} enter
                  ayuda={`Escríbele a ${otra}`}
                  foto={{
                    vista: pendingImagePreview, nombre: pendingImage?.name, peso: pendingImage?.size, quitar: discardPendingImage, elegir: handleChatImageSelect, inputRef: fotoRef,
                    puede: imageCount < MAX_CHAT_IMAGES, ayuda: imageCount >= MAX_CHAT_IMAGES ? `Ya mandaron ${MAX_CHAT_IMAGES} fotos, el máximo` : undefined,
                  }}
                />
              </div>
            )
          ) : mediatorClosed ? (
            <Cerrada>{buyerSuspended && !chat?.chatCerrado ? 'Con tu cuenta suspendida no puedes escribirle al mediador.' : 'La conversación con el mediador está cerrada.'}</Cerrada>
          ) : (
            <div>
              <Respuesta estado={mediatorError ? { type: 'error', text: mediatorError } : null} onCerrar={() => setMediatorError('')} />
              {mediatorFiles.length > 0 && (
                <div className="vc-por-mandar">
                  <FotosParaMandar fotos={mediatorFiles} onCambio={setMediatorFiles} onError={setMediatorError} bloqueado={isUploadingEvidence} />
                  <button type="button" className="vp-boton" disabled={isUploadingEvidence} onClick={submitMediatorEvidence}>
                    {isUploadingEvidence ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />} {isUploadingEvidence ? 'Mandando…' : `Mandar ${mediatorFiles.length === 1 ? 'la foto' : `${mediatorFiles.length} fotos`}`}
                  </button>
                </div>
              )}
              <Escribir
                valor={mediatorText} onCambio={setMediatorText} onEnviar={submitMediatorMessage} enviando={isSendingMediator} maximo={1000} enter ayuda="Escríbele al mediador"
                extra={mediatorFiles.length === 0 && (
                  <label className="vc-icono" title="Agregar fotos para el mediador">
                    <Camera size={22} aria-hidden="true" />
                    <input
                      type="file" accept="image/*" multiple aria-label="Agregar fotos para el mediador"
                      onChange={async (event) => {
                        const nuevas = Array.from(event.target.files || []);
                        event.target.value = '';
                        const buenas = nuevas.length ? await pickEvidenceFiles(nuevas, 0, setMediatorError) : [];
                        if (buenas.length) setMediatorFiles(buenas);
                      }}
                    />
                  </label>
                )}
              />
            </div>
          )}
        </div>
        {!celular && <aside className="vc-lado" aria-label="Detalle del caso">{detalle}</aside>}
      </HojaVista>

      {verDetalle && celular && <HojaVista titulo="El caso" bajada={codigo ? `Pedido ${codigo}` : undefined} onCerrar={() => setVerDetalle(false)}>{detalle}</HojaVista>}

      {showMediatorLockedInfo && (
        <HojaVista titulo="Todavía no puedes pedir un mediador" onCerrar={() => setShowMediatorLockedInfo(false)} pie={<button type="button" className="vp-boton" onClick={() => setShowMediatorLockedInfo(false)}>Entendido</button>}>
          <Aviso tono="ambar" icono={Lock}>{mediatorLockedMessage}</Aviso>
          {!warrantyExpired && <p>Mientras tanto, sigue conversando con {otra}.{isBuyer ? ' Cuando lleguen a un acuerdo, marca el reclamo como resuelto.' : ''}</p>}
        </HojaVista>
      )}

      {dialog === 'escalate' && (
        <HojaVista
          titulo="Pedir un mediador" bajada="Una persona de RepuesTop revisa el caso y decide cómo se resuelve. Es gratis." icono={<Cara foto={mediatorAvatar} />} fijo={isSubmitting} onCerrar={() => setDialog(null)}
          pie={(
            <>
              <button type="button" className="vp-boton is-suave" onClick={() => setDialog(null)} disabled={isSubmitting}>Cancelar</button>
              <button type="submit" form="vc-mediador" className="vp-boton" disabled={isSubmitting}>{isSubmitting ? 'Enviando…' : 'Pedir el mediador'}</button>
            </>
          )}
        >
          <form id="vc-mediador" className="vc-formulario" onSubmit={submitEscalate} noValidate>
            <Aviso tono="morado" icono={Info}>Se puede pedir desde que recibes el producto y hasta 10 días después. Al pedirlo, la conversación directa queda en pausa.</Aviso>
            {initialQuestion ? (
              <div className="vc-grupo">
                <strong>{initialQuestion.title}</strong>
                {initialQuestion.text && <p className="vc-ayuda">{initialQuestion.text}</p>}
                <PreguntaGuiada question={{ options: initialQuestion.options }} canAnswer={!isSubmitting} answering={isSubmitting} dentro onEleccion={setHelpSelection} />
              </div>
            ) : (
              <fieldset className="vc-motivos">
                <legend>¿Por qué lo necesitas?</legend>
                {MEDIATOR_REASONS.map((option) => (
                  <label key={option.value}><input type="radio" name="vc-motivo-mediador" checked={helpReason === option.value} onChange={() => setHelpReason(option.value)} /> {option.label}</label>
                ))}
              </fieldset>
            )}
            {!initialQuestion && helpReason === 'other' && (
              <label className="vp-campo"><span>¿Cuál es el motivo?</span><input type="text" value={helpCustomReason} maxLength={150} onChange={(event) => setHelpCustomReason(event.target.value)} /></label>
            )}
            <label className="vp-campo">
              <span>Cuéntale al mediador{initialQuestion ? ' (opcional)' : ''}</span>
              <textarea value={detail} maxLength={MAX_DETAIL} onChange={(event) => setDetail(event.target.value)} placeholder="Qué pasó, qué conversaron y qué esperas" />
            </label>
            <div className="vc-grupo"><strong>Fotos</strong><FotosParaMandar fotos={files} onCambio={setFiles} onError={setFormError} bloqueado={isSubmitting} /></div>
            {formError && <Aviso tono="rojo" icono={AlertTriangle}>{formError}</Aviso>}
          </form>
        </HojaVista>
      )}

      {dialog === 'resolve' && (
        <HojaVista
          titulo="¿Cómo se resolvió?" bajada="Queda registrado que llegaste a un acuerdo con la tienda." fijo={isSubmitting} onCerrar={() => setDialog(null)}
          pie={(
            <>
              <button type="button" className="vp-boton is-suave" onClick={() => setDialog(null)} disabled={isSubmitting}>Cancelar</button>
              <button type="submit" form="vc-resuelto" className="vp-boton is-verde" disabled={isSubmitting || !resolveReason.trim()}>{isSubmitting ? 'Guardando…' : 'Marcar como resuelto'}</button>
            </>
          )}
        >
          <form id="vc-resuelto" className="vc-formulario" onSubmit={submitResolve} noValidate>
            <label className="vp-campo"><span>Cuéntalo en pocas palabras</span><textarea value={resolveReason} maxLength={MAX_DETAIL} onChange={(event) => setResolveReason(event.target.value)} placeholder="Ej: La tienda me cambió la pieza" /></label>
            <div className="vc-grupo"><strong>Fotos (opcional)</strong><FotosParaMandar fotos={files} onCambio={setFiles} onError={setFormError} bloqueado={isSubmitting} /></div>
            {formError && <Aviso tono="rojo" icono={AlertTriangle}>{formError}</Aviso>}
          </form>
        </HojaVista>
      )}

      {warrantyDialog && (
        <HojaVista
          titulo={warrantyDone ? 'Soporte ya tiene tu caso' : 'Pedir ayuda por garantía legal'} fijo={isRequestingWarranty} onCerrar={closeWarrantyDialog}
          pie={warrantyDone ? (
            <>
              {warrantyTicketPath && <button type="button" className="vp-boton is-suave" onClick={() => navigate(warrantyTicketPath)}>Ver la consulta</button>}
              <button type="button" className="vp-boton" onClick={closeWarrantyDialog}>Entendido</button>
            </>
          ) : (
            <>
              <button type="button" className="vp-boton is-suave" onClick={closeWarrantyDialog} disabled={isRequestingWarranty}>Cancelar</button>
              <button type="submit" form="vc-garantia" className="vp-boton" disabled={isRequestingWarranty}>{isRequestingWarranty ? 'Enviando…' : 'Enviar a soporte'}</button>
            </>
          )}
        >
          {warrantyDone ? <Aviso tono="verde" icono={CheckCircle2}>Revisaremos tu caso y hablaremos con la tienda. Te avisaremos con una notificación.</Aviso> : (
            <form id="vc-garantia" className="vc-formulario" onSubmit={submitWarranty} noValidate>
              <p>Tienes 6 meses desde que recibiste el producto para reclamar por fallas. Soporte revisa tu reclamo y lo coordina con la tienda.</p>
              <label className="vp-campo"><span>¿Cambió algo desde tu reclamo? (opcional)</span><textarea value={warrantyComment} maxLength={MAX_DETAIL} onChange={(event) => setWarrantyComment(event.target.value)} /></label>
              {warrantyError && <Aviso tono="rojo" icono={AlertTriangle}>{warrantyError}</Aviso>}
            </form>
          )}
        </HojaVista>
      )}

      <ConfirmDialog isOpen={Boolean(confirmar)} title={confirmar?.titulo} message={confirmar?.mensaje} confirmLabel={confirmar?.boton} tone="go" onConfirm={() => void confirmar?.hacer()} onCancel={() => setConfirmar(null)} />

      {receiptOpen && (
        <SaleReceiptViewerModal
          orderId={pedidoId} proveedorId={isBuyer ? (chat?.proveedorId ?? proveedorId ?? null) : null} orderCode={codigo}
          storeName={isBuyer ? participantName : undefined} onClose={() => setReceiptOpen(false)}
        />
      )}
      {viewerImage && <FotoGrande src={viewerImage} onCerrar={() => setViewerImage(null)} />}
    </>
  );
}
