import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import TallerRating from '../components/talleres/TallerRating';
import AuctionAvatar from '../components/AuctionAvatar';
import TallerAvatar from '../components/TallerAvatar';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { fetchMyAppointments } from '../services/talleresStorage';
import { citasPorFalla, citasSinRespuestaPorFalla, citaDayLabel, citaTexts } from '../utils/faultAppointments';
import {
  AlertCircle, AlertTriangle, ArrowLeft, Bookmark, Car, CheckCircle2, Clock,
  CalendarCheck, ChevronLeft, ChevronRight, Clock3, Eye, ExternalLink, FileText,
  Loader2, Lock, MapPin, MapPinned, MessageCircle, MessageSquarePlus, Navigation, Pencil, Share2, Star, Tag, Truck, UserRound,
  Maximize2, Wrench, X, XCircle,
} from 'lucide-react';
import AuctionImageViewer from '../components/AuctionImageViewer';
import { useAuth } from '../context/AuthContext';
import {
  closeFault, commentFault, getDiagnosisEligibility, getFault,
  getFaultComments, getPublicDiagnoses, priceRange, timeSince,
} from '../services/faultApi';
import { resolveMediaUrl } from '../services/api';
import { SERVICE_CATEGORIES } from '../data/talleresData';
import ConfirmDialog from '../components/ConfirmDialog';
import ContextualReportButton from '../components/ContextualReportButton';
import CreateFaultModal from '../components/faults/CreateFaultModal';
import { ROUTES, profilePath, workshopPath } from '../routes/paths';
import { useDocumentTitle } from '../routes/useDocumentTitle';
import { useUserLocation } from '../hooks/useUserLocation';
import { useSavedMarketplaceItems } from '../hooks/useSavedMarketplaceItems';
import { formatDistanceKm, haversineDistanceKm } from '../utils/geoDistance';
import { onlyDigits } from '../utils/inputLimits';
import { maskPlate } from '../utils/usePlateLookup';
import CharCount from '../components/faults/CharCount';
import FaultDetailMobile from '../components/faults/FaultDetailMobile';
import Candado from '../components/planes/Candado';
import DiagnosticoDesglose from '../components/tracking/DiagnosticoDesglose';
import { useIsMobile } from '../hooks/useIsMobile';
import { usePermisosCuenta } from '../hooks/usePermisosCuenta';
import '../styles/faults.css';
import '../styles/fault-threads.css';
import '../styles/fallas-vivo.css';
import { RepuestinDice } from '../components/vivo/PortadaVista';
import { dichoFalla } from '../data/repuestinMarket';

const formatMonthYear = (value) => {
  if (!value) return 'No informado';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat('es-CL', { month: 'short', year: 'numeric' }).format(date);
};

function DetailPanel({ icon: Icon, title, tone = '', children }) {
  return <section className={`ft-detail-panel ${tone}`}><h2><Icon size={22} /> {title}</h2>{children}</section>;
}

export default function FaultDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const showPlate = !location.state?.fromMural;
  const { user, role, isLoggedIn } = useAuth();
  const { isFaultSaved, toggleFault } = useSavedMarketplaceItems(user?.userId ?? user?.id ?? null);
  const isWorkshop = role === 'WORKSHOP';
  const { conCandado } = usePermisosCuenta();
  useDocumentTitle('Falla automotriz');
  // Posición del taller para medir la distancia al cliente: se lee sola si el permiso ya estaba concedido.
  const userLocation = useUserLocation();

  const [fault, setFault] = useState(null);
  const [comments, setComments] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  // Diagnóstico del taller, igual que en la app: el posible diagnóstico va aparte del comentario con la recomendación.
  const [possibleDiagnosis, setPossibleDiagnosis] = useState('');
  const [text, setText] = useState('');
  const [publicText, setPublicText] = useState('');
  const [diagModal, setDiagModal] = useState(null);
  const [eligibility, setEligibility] = useState(undefined);
  const [priceFrom, setPriceFrom] = useState('');
  const [priceTo, setPriceTo] = useState('');
  // Respuesta del cliente a un diagnostico o comentario: `replyTo` es el id del comentario que responde.
  const [replyTo, setReplyTo] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState('');
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');
  const [activePhoto, setActivePhoto] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [commentFormOpen, setCommentFormOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  // La cita vigente de esta falla: el comprador ve la que pidió y el taller la que le hicieron.
  const [faultCita, setFaultCita] = useState(null);
  const [faultSinRespuesta, setFaultSinRespuesta] = useState(null);
  useEffect(() => {
    if (!isLoggedIn || !fault?.id || (!fault.propia && !isWorkshop)) return undefined;
    let active = true;
    fetchMyAppointments().then((citas) => {
      const mine = citasPorFalla(citas, user?.userId ?? user?.id, !fault.propia && isWorkshop)[String(fault.id)];
      if (!active) return;
      setFaultCita(mine || null);
      setFaultSinRespuesta(fault.propia ? (citasSinRespuestaPorFalla(citas, user?.userId ?? user?.id)[String(fault.id)] || null) : null);
    }).catch(() => {});
    return () => { active = false; };
  }, [isLoggedIn, fault?.id, fault?.propia, isWorkshop, user]);

  // Con un diagnóstico aceptado la falla ya no se edita: el botón sigue visible y explica por qué en un tooltip.
  const startEditing = () => {
    if (fault?.edicion === 'BLOQUEADA') return;
    setEditing(true);
  };
  const [closeConfirm, setCloseConfirm] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState('');
  // Talleres que ya diagnosticaron (sin el contenido): lo ve cualquiera que no sea el dueño.
  const [publicDiagnoses, setPublicDiagnoses] = useState([]);
  const [publicDiagnosesOpen, setPublicDiagnosesOpen] = useState(false);
  const [allDiagnosticsOpen, setAllDiagnosticsOpen] = useState(false);
  const [allCommentsOpen, setAllCommentsOpen] = useState(false);
  // Quién publicó la falla: se despliega desde el ícono junto a la categoría.
  const [userOpen, setUserOpen] = useState(false);
  const userChipRef = useRef(null);
  useEffect(() => {
    if (!userOpen) return undefined;
    const close = (event) => { if (event.type === 'keydown' ? event.key === 'Escape' : !userChipRef.current?.contains(event.target)) setUserOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [userOpen]);

  const load = useCallback(async () => {
    setError('');
    try {
      const [detail, list] = await Promise.all([getFault(id), getFaultComments(id)]);
      setFault(detail);
      setComments(Array.isArray(list) ? list : []);
      if (!detail?.propia) {
        const received = await getPublicDiagnoses(id).catch(() => []);
        setPublicDiagnoses(Array.isArray(received) ? received : []);
      }
    } catch (err) {
      setError(err?.message || 'No pudimos cargar la falla.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (diagModal !== 'new') return undefined;
    let active = true;
    setEligibility(undefined);
    getDiagnosisEligibility().then((value) => { if (active) setEligibility(value); }).catch(() => { if (active) setEligibility(null); });
    return () => { active = false; };
  }, [diagModal]);

  // Desde "Detalle" de Mis fallas se llega con ?diagnostico=<id>: se abre ese diagnóstico (aceptarlo, responder o agendar).
  const autoOpened = useRef(false);
  useEffect(() => {
    if (autoOpened.current || comments.length === 0) return;
    const wanted = Number(new URLSearchParams(location.search).get('diagnostico'));
    if (wanted && comments.some((comment) => comment.id === wanted)) {
      autoOpened.current = true;
      setDiagModal(wanted);
    }
  }, [comments, location.search]);

  const roots = useMemo(() => comments.filter((comment) => comment.respondeAId == null), [comments]);
  const publicComments = useMemo(() => roots.filter((comment) => comment.tipo === 'COMENTARIO'), [roots]);
  const diagnostics = useMemo(() => roots.filter((comment) => comment.tipo !== 'COMENTARIO'), [roots]);
  const repliesOf = (commentId) => comments.filter((comment) => comment.respondeAId === commentId);
  const myId = String(user?.userId ?? user?.id);
  const myDiagnosis = diagnostics.find((comment) => comment.taller && String(comment.taller.usuarioId) === myId) || null;
  const openDiagnosis = typeof diagModal === 'number' ? comments.find((comment) => comment.id === diagModal) : null;

  // Registrar uno depende del plan del taller; ver el suyo y comentar, no.
  const { candado: sinDiagnosticos, onClick: registrarDiagnostico } = conCandado('diagnosticos.registrar', () => setDiagModal('new'));
  const abrirDiagnostico = (cual) => (cual === 'new' ? registrarDiagnostico() : setDiagModal(cual));

  /** Diagnostico privado nuevo (`DIAGNOSTICO`, con precio estimado) o comentario publico (`COMENTARIO`) de un taller. */
  const send = async (event, kind) => {
    event.preventDefault();
    const isDiagnosisForm = kind === 'DIAGNOSTICO';
    // El taller registra su posible diagnóstico y, si quiere, un comentario con la recomendación (mismo formato que la app).
    const body = kind === 'COMENTARIO'
      ? publicText.trim()
      : [`Posible diagnóstico: ${possibleDiagnosis.trim()}`, text.trim()].filter(Boolean).join('\n\n');
    if (!fault || (isDiagnosisForm ? !possibleDiagnosis.trim() : !body)) return;
    setSending(true);
    setFormError('');
    try {
      const from = parseInt(priceFrom.replace(/\D/g, ''), 10);
      const to = parseInt(priceTo.replace(/\D/g, ''), 10);
      const isDiagnosis = kind === 'DIAGNOSTICO';
      if (isDiagnosis && Number.isFinite(from) && Number.isFinite(to) && to < from) {
        setFormError('El precio "hasta" no puede ser menor que el precio "desde".');
        return;
      }
      await commentFault(fault.id, {
        texto: body,
        tipo: kind,
        precioDesde: isDiagnosis && Number.isFinite(from) ? from : null,
        precioHasta: isDiagnosis && Number.isFinite(to) ? to : null,
      });
      setText(''); setPossibleDiagnosis(''); setPublicText(''); setPriceFrom(''); setPriceTo('');
      setDiagModal(null); setCommentFormOpen(false);
      await load();
    } catch (err) {
      setFormError(err?.message || 'No pudimos publicar tu comentario.');
    } finally {
      setSending(false);
    }
  };

  // Solo el cliente que registro la falla responde (al diagnostico o al comentario de un taller); el backend lo exige
  // y avisa al taller. Sin datos de contacto: el telefono se acepta solo en el diagnostico con una cita confirmada.
  const startReply = (commentId) => { setReplyTo(commentId); setReplyText(''); setReplyError(''); };
  const sendReply = async (event) => {
    event.preventDefault();
    const body = replyText.trim();
    if (!body || !fault || replyTo == null) return;
    setSending(true);
    setReplyError('');
    try {
      await commentFault(fault.id, { texto: body, respondeAId: replyTo });
      setReplyText(''); setReplyTo(null);
      await load();
    } catch (err) {
      setReplyError(err?.message || 'No pudimos enviar tu respuesta.');
    } finally {
      setSending(false);
    }
  };
  const canReply = fault?.propia && fault?.vigente;
  const replyForm = (commentId, placeholder) => replyTo === commentId && (
    <form className="ft-detail-comment-form ft-reply-form" onSubmit={sendReply}>
      <textarea rows={2} value={replyText} maxLength={1500} onChange={(event) => setReplyText(event.target.value)} placeholder={placeholder} autoFocus />
      {replyError && <p className="ft-error" role="alert"><AlertCircle size={15} /> {replyError}</p>}
      <div><button type="button" className="ft-btn ft-btn-outline" onClick={() => setReplyTo(null)} disabled={sending}>Cancelar</button><button type="submit" className="ft-btn ft-btn-primary" disabled={sending || !replyText.trim()}>{sending ? 'Enviando…' : 'Responder'}</button></div>
    </form>
  );
  // Reportar es para contenido ajeno: el backend rechaza reportar lo propio.
  const isMine = (comment) => comment.esCreador ? Boolean(fault?.propia) : Boolean(comment.taller && String(comment.taller.usuarioId) === myId);

  const close = async () => {
    if (!fault) return;
    setClosing(true);
    setCloseError('');
    try { setFault(await closeFault(fault.id)); setCloseConfirm(false); }
    catch (err) { setCloseError(err?.message || 'No pudimos cerrar la falla.'); }
    finally { setClosing(false); }
  };

  const share = async () => {
    const data = { title: fault?.titulo || 'Falla automotriz', url: window.location.href };
    if (navigator.share) await navigator.share(data);
    else await navigator.clipboard.writeText(data.url);
  };

  if (loading) return <div className="ft-page"><div className="ft-detail-shell"><div className="ft-empty"><Loader2 size={20} className="spin-icon" /> Cargando falla…</div></div></div>;
  if (error || !fault) return <div className="ft-page"><div className="ft-detail-shell"><div className="ft-empty" role="alert"><AlertCircle size={22} /><strong>No pudimos abrir la falla</strong>{error}<br /><Link className="ft-btn ft-btn-outline" to={ROUTES.faults}>Volver a fallas</Link></div></div></div>;

  const vehicleTitle = [fault.marca, fault.modelo].filter(Boolean).join(' ') || fault.vehiculo || fault.titulo;
  const vehicle = [fault.marca, fault.modelo, fault.anio, fault.version].filter(Boolean).join(' ');
  const place = [fault.comuna, fault.region].filter(Boolean).join(', ');
  // Mapa: el punto exacto del cliente si lo dio; si no, su dirección de recogida o la comuna (aproximado).
  const hasPoint = fault.latitud != null && fault.longitud != null;
  const mapText = [fault.direccionRecogida, place].filter(Boolean).join(', ');
  const mapQuery = hasPoint ? `${fault.latitud},${fault.longitud}` : mapText ? encodeURIComponent(mapText) : '';
  const distanceKm = isWorkshop && hasPoint && userLocation.coords
    ? haversineDistanceKm(userLocation.coords, { latitude: Number(fault.latitud), longitude: Number(fault.longitud) })
    : null;
  const photos = [fault.fotoVehiculo || fault.fotoUrl, ...(fault.fotos || [])].filter(Boolean).filter((photo, index, list) => list.indexOf(photo) === index);
  const selectedCategory = SERVICE_CATEGORIES.find((item) => item.id === fault.categoria && item.id !== 'TODAS');
  const category = selectedCategory?.label || (/fren|abs/i.test(`${fault.titulo} ${fault.sintomas?.join(' ')}`) ? 'Frenos'
    : /el[eé]ctric|bater|luz/i.test(`${fault.titulo} ${fault.sintomas?.join(' ')}`) ? 'Sistema eléctrico'
      : /suspensi|amortigu/i.test(`${fault.titulo} ${fault.sintomas?.join(' ')}`) ? 'Suspensión' : 'Motor');
  const categoryKey = selectedCategory ? 'category' : category === 'Frenos' ? 'brakes' : category === 'Sistema eléctrico' ? 'electric' : category === 'Suspensión' ? 'suspension' : 'motor';
  const mobility = fault.seMueve === true ? 'Sí, se puede mover' : fault.seMueve === false ? 'No se puede mover' : 'No informado';
  const symptomSummary = fault.sintomas?.length ? `${fault.sintomas.slice(0, 3).join(' · ')}${fault.sintomas.length > 3 ? ` +${fault.sintomas.length - 3}` : ''}` : 'Sin síntomas informados';
  const memberSince = fault.autorMiembroDesde || fault.miembroDesde || fault.autorCreadoAt || fault.usuarioCreadoAt;
  // Reputación del comprador (tiendas y talleres lo califican); el backend solo la envía a talleres y al propio dueño.
  const authorRating = fault.autorCalificacion ?? fault.autorRating ?? null;
  const evaluationCount = fault.autorCalificaciones ?? fault.autorEvaluaciones ?? fault.evaluaciones ?? fault.cantidadEvaluaciones;
  // El dueño ve todos los diagnósticos; los demás reciben solo el propio (taller) o ninguno: el total sale del resumen público.
  const diagnosisCount = fault.propia ? diagnostics.length : Math.max(diagnostics.length, publicDiagnoses.length);
  const saved = isFaultSaved(fault.id);
  // Copia para Favoritos (en el navegador, como la app): lo que pinta la tarjeta del mural, sin patente ni ubicacion exacta.
  const toggleSaved = () => toggleFault({
    id: fault.id, titulo: fault.titulo, descripcion: fault.descripcion, antesDelFallo: fault.antesDelFallo,
    marca: fault.marca, modelo: fault.modelo, anio: fault.anio, motor: fault.motor, combustible: fault.combustible,
    comuna: fault.comuna, region: fault.region, categoria: fault.categoria, subcategoria: fault.subcategoria,
    sintomas: fault.sintomas, seMueve: fault.seMueve, requiereRecogida: fault.requiereRecogida, modalidadAtencion: fault.modalidadAtencion,
    fotoVehiculo: fault.fotoVehiculo || fault.fotoUrl, fotos: fault.fotos, cantidadDiagnosticos: diagnosisCount,
    createdAt: fault.createdAt, vigente: fault.vigente,
  });
  // Hasta 3 a la vista; el resto se abre en una ventana con "Ver todos". El diagnostico aceptado va primero.
  const LIMITE_VISIBLE = 3;
  const orderedDiagnostics = [...diagnostics].sort((a, b) => Number(Boolean(b.aceptado)) - Number(Boolean(a.aceptado)));
  // La columna de diagnosticos crece junto con la de comentarios: sin comentarios se resume en 1 registro y "Ver todos (N)".
  const recordLimit = Math.min(LIMITE_VISIBLE, publicComments.length + 1);
  const shownDiagnostics = orderedDiagnostics.slice(0, recordLimit);
  const newestComments = [...publicComments].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const shownComments = newestComments.slice(0, LIMITE_VISIBLE);
  // Solo registros: quien publico la falla ve una fila por taller y abre el diagnostico al tocarla.
  const renderRecord = (diagnosis) => {
    const taller = diagnosis.taller;
    const price = priceRange(diagnosis.precioDesde, diagnosis.precioHasta);
    return (
      <li key={diagnosis.id}>
        <button type="button" className="fdt-record" aria-label={`Ver el diagnóstico de ${diagnosis.autor}`} onClick={() => { setAllDiagnosticsOpen(false); setDiagModal(diagnosis.id); }}>
          <TallerAvatar className="fdt-record-avatar" src={diagnosis.autorFotoUrl || taller?.logoUrl} name={diagnosis.autor} tallerId={taller?.tallerId} />
          <span className="fdt-record-body"><strong>{diagnosis.autor}</strong><small>{[taller?.comuna, timeSince(diagnosis.createdAt), price].filter(Boolean).join(' · ')}</small>{taller && <TallerRating rating={taller.calificacion} count={taller.opiniones} />}</span>
          {diagnosis.aceptado && <em>Aceptado</em>}
          <ChevronRight size={15} />
        </button>
      </li>
    );
  };
  const renderComment = (comment) => (
                    <li key={comment.id} className="fdt-card is-comment">
                      <div className="fdt-top">
                        <AuctionAvatar className="fdt-avatar" src={comment.autorFotoUrl || comment.taller?.logoUrl} name={comment.autor} isStore={Boolean(comment.taller)} tallerId={comment.taller?.tallerId} />
                        <div className="fdt-info">
                          <span className="fdt-name-row">
                            <strong>{comment.autor}</strong>
                            {comment.taller && <Link className="fdt-profile" to={workshopPath(comment.taller.tallerId)} aria-label={`Ver perfil del taller ${comment.autor}`}>Ver perfil <ChevronRight size={12} aria-hidden="true" /></Link>}
                          </span>
                          <span className="fdt-meta">
                            {comment.taller && <TallerRating rating={comment.taller.calificacion} count={comment.taller.opiniones} />}
                            {comment.taller?.comuna && <span><MapPin size={12} /> {comment.taller.comuna}</span>}
                            <span><Clock size={12} /> {timeSince(comment.createdAt)}</span>
                          </span>
                        </div>
                      </div>
                      <p className="fdt-text">{comment.texto}</p>
                      {repliesOf(comment.id).length > 0 && (
                        <div className="fdt-replies">
                          {repliesOf(comment.id).map((reply) => <p key={reply.id}><b>{reply.esCreador ? 'Cliente' : reply.autor}:</b> {reply.texto}</p>)}
                        </div>
                      )}
                      <div className="fdt-foot">
                        <span className="fdt-actions">
                          {canReply && replyTo !== comment.id && <button type="button" className="fdt-btn is-ghost" onClick={() => startReply(comment.id)}><MessageCircle size={14} /> Responder</button>}
                          {!isMine(comment) && <ContextualReportButton tipoObjeto="FALLA_COMENTARIO" objetoId={comment.id} objetoTitulo={`Comentario de ${comment.autor}`} className="ft-link-btn" />}
                        </span>
                      </div>
                      {replyForm(comment.id, 'Responde al taller')}
                    </li>
  );
  const nextPhoto = (step) => setActivePhoto((current) => (current + step + photos.length) % photos.length);

  return (
    <div className={`ft-page ft-detail-page${isMobile ? '' : ' es-vivo'}`}>
      {isMobile ? (
        <FaultDetailMobile
          fault={fault} vehicleTitle={vehicleTitle} place={place} photos={photos}
          diagnostics={diagnostics} publicComments={publicComments} repliesOf={repliesOf} diagnosisCount={diagnosisCount}
          publicDiagnoses={publicDiagnoses} isWorkshop={isWorkshop} isLoggedIn={isLoggedIn} saved={saved} onToggleSaved={toggleSaved}
          myDiagnosis={myDiagnosis} canReply={canReply} onReply={startReply} replyForm={replyForm} isMine={isMine}
          onBack={() => navigate(-1)} onEdit={startEditing} cita={faultCita} sinRespuesta={faultSinRespuesta} onCloseFault={() => { setCloseError(''); setCloseConfirm(true); }}
          onOpenDiagnosis={abrirDiagnostico} sinDiagnosticos={sinDiagnosticos} onOpenPublicList={() => setPublicDiagnosesOpen(true)} onShare={share}
          comment={{ text: publicText, setText: setPublicText, error: formError, sending, submit: (event) => send(event, 'COMENTARIO') }}
          distanceKm={distanceKm} userLocation={userLocation}
          mapHref={hasPoint || place || fault.direccionRecogida ? (hasPoint ? `https://www.google.com/maps/search/?api=1&query=${fault.latitud},${fault.longitud}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([fault.direccionRecogida, place].filter(Boolean).join(', '))}`) : null}
        />
      ) : (
      <div className="ft-detail-shell">
        <nav className="ft-detail-breadcrumb" aria-label="Ruta">
          <button type="button" onClick={() => navigate(-1)}><ArrowLeft size={15} /> Volver a resultados</button><i />
          <Link to={ROUTES.home}>Inicio</Link><ChevronRight size={13} /><Link to={ROUTES.faults}>Fallas Automotrices</Link><ChevronRight size={13} />
          <span>{fault.marca}</span><ChevronRight size={13} /><span aria-current="page">Detalle de falla</span>
        </nav>

        <section className="ft-detail-hero-card">
          <div className="ft-detail-gallery">
            <div className="ft-detail-main-photo">
              {photos.length > 0 ? <img src={resolveMediaUrl(photos[activePhoto])} alt={`${vehicleTitle}, foto ${activePhoto + 1}`} className="is-zoomable" onClick={() => setViewerOpen(true)} /> : <span><Car size={72} /></span>}
              {photos.length > 1 && <><button type="button" className="is-left" onClick={() => nextPhoto(-1)} aria-label="Foto anterior"><ChevronLeft /></button><button type="button" className="is-right" onClick={() => nextPhoto(1)} aria-label="Foto siguiente"><ChevronRight /></button></>}
              {photos.length > 0 && <span className="ft-detail-photo-count"><CameraIcon /> {activePhoto + 1} / {photos.length}</span>}
              {photos.length > 0 && <button type="button" className="ft-view-image" onClick={() => setViewerOpen(true)} aria-label="Ver imagen en grande"><Maximize2 size={15} /> Ver imagen</button>}
            </div>
            {photos.length > 1 && <div className="ft-detail-thumbs">{photos.slice(0, 5).map((photo, index) => <button type="button" key={photo} className={index === activePhoto ? 'is-active' : ''} onClick={() => setActivePhoto(index)}><img src={resolveMediaUrl(photo)} alt={`Miniatura ${index + 1}`} /></button>)}</div>}
          </div>

          <div className="ft-detail-hero-copy">
            <div className="ft-detail-title-row"><h1>{vehicleTitle}</h1>{fault.propia && <span className={`ft-badge ${fault.vigente ? '' : 'is-closed'}`}>{fault.vigente ? 'Abierta' : 'Cerrada'}</span>}<span className={`ft-type-pill is-${categoryKey}`}><Wrench size={16} /> {category}</span><span className="ft-user-chip-wrap" ref={userChipRef}><button type="button" className="ft-user-chip" aria-expanded={userOpen} aria-haspopup="dialog" aria-label="Ver perfil de quien publicó la falla" onClick={() => setUserOpen((value) => !value)}><UserRound size={18} /> <span>Ver perfil</span></button>{userOpen && <div className="ft-user-pop" role="dialog" aria-label="Información del usuario"><div className="ft-user-pop-head"><UserRound size={16} /> Información del usuario<button type="button" aria-label="Cerrar" onClick={() => setUserOpen(false)}><X size={16} /></button></div>              <div className="ft-user-profile"><span>{(fault.autor || 'U').slice(0, 1).toUpperCase()}</span><div><strong>{fault.autor || 'Usuario de RepuesTop'}</strong><small>Persona que registró esta falla</small></div></div>
              <dl className="ft-user-facts">
                <div><dt>Miembro desde</dt><dd>{formatMonthYear(memberSince)}</dd></div>
                <div><dt>Fallas publicadas</dt><dd>{fault.fallasPublicadas ?? '—'}</dd></div>
                <div><dt>Diagnósticos en este caso</dt><dd>{diagnosisCount}</dd></div>
                <div><dt>Ubicación declarada</dt><dd>{place || 'No informada'}</dd></div>
              </dl>
              {authorRating != null && <div className="ft-detail-rating"><span>{[1, 2, 3, 4, 5].map((item) => <Star key={item} size={15} fill={item <= Math.round(authorRating) ? 'currentColor' : 'none'} />)}</span><strong>{Number(authorRating).toFixed(1)}</strong><small>como comprador</small>{evaluationCount != null && <small>({evaluationCount} {evaluationCount === 1 ? 'evaluación' : 'evaluaciones'})</small>}</div>}</div>}</span></div>
            <p className="ft-detail-vehicle-line">{[fault.anio, fault.combustible, fault.kilometraje != null ? `${fault.kilometraje.toLocaleString('es-CL')} km` : null].filter(Boolean).map((item) => <span key={item}>{item}</span>)}</p>
            <p className="ft-detail-lead">{fault.titulo || 'Falla automotriz sin título'}</p>
            <dl className="ft-detail-case-grid">
              {fault.subcategoria && <div><dt>Servicio relacionado</dt><dd>{fault.subcategoria}</dd></div>}
              <div><dt>Estado del vehículo</dt><dd>{mobility}</dd></div>
              {fault.sintomas?.length > 0 && <div><dt>Síntomas informados</dt><dd>{symptomSummary}</dd></div>}
              <div><dt>Diagnósticos recibidos</dt><dd>{diagnosisCount} {diagnosisCount === 1 ? 'diagnóstico' : 'diagnósticos'}</dd></div>
            </dl>
            <div className="ft-detail-meta"><span><MapPin size={18} /> {place}</span>{fault.requiereRecogida && <span className="ft-pickup-meta">{fault.modalidadAtencion === 'DOMICILIO' ? <Wrench size={18} /> : <Truck size={18} />} {fault.modalidadAtencion === 'DOMICILIO' ? 'Mecánico a domicilio' : 'Requiere recogida del vehículo'}</span>}<span><Clock3 size={18} /> Publicado {timeSince(fault.createdAt).toLowerCase()}</span>{fault.visitas != null && <span><Eye size={18} /> {fault.visitas} visitas</span>}</div>
            {fault.requiereRecogida && (
              <p className="ft-pickup-alert" role="note"><Truck size={20} aria-hidden="true" /> {fault.modalidadAtencion === 'DOMICILIO' ? (fault.propia ? 'Pediste que el mecánico vaya donde está tu vehículo.' : 'Este cliente pide un mecánico a domicilio.') : fault.propia ? 'Pediste que el taller vaya a buscar tu vehículo.' : 'Este cliente necesita que vayan a buscar el vehículo.'}</p>
            )}
            {!faultCita && faultSinRespuesta && (
              <div className="ft-detail-cita is-unanswered">
                <AlertCircle size={18} aria-hidden="true" />
                <span><strong>El taller no respondió tu solicitud</strong><small>{faultSinRespuesta.tallerName || 'El taller'} · {citaDayLabel(faultSinRespuesta)}. Elige otra hora desde su diagnóstico.</small></span>
              </div>
            )}
            {faultCita && (() => { const info = citaTexts(faultCita); return (
              <div className={`ft-detail-cita ${info.confirmed ? 'is-ok' : ''}`}>
                <CalendarCheck size={18} aria-hidden="true" />
                <span><strong>{info.status} · {info.when}</strong><small>{info.who}</small></span>
                <Link to={info.to} className="ft-fault-cita-link">Ver cita <ChevronRight size={14} /></Link>
              </div>
            ); })()}
            <div className="ft-detail-hero-actions">{fault.propia && fault.vigente && <button type="button" className={`ft-btn ${fault.edicion === 'BLOQUEADA' ? 'ft-btn-outline is-locked ft-tip' : 'ft-btn-primary'}`} onClick={startEditing} data-tip={fault.edicion === 'BLOQUEADA' ? (fault.motivoEdicion || 'Esta falla ya no se puede editar.') : undefined} aria-label={fault.edicion === 'BLOQUEADA' ? `Editar falla no disponible: ${fault.motivoEdicion || ''}` : undefined}>{fault.edicion === 'BLOQUEADA' ? <Lock size={17} /> : <Pencil size={17} />} Editar falla</button>}{fault.propia && fault.vigente && <button type="button" className="ft-btn ft-btn-danger-outline" onClick={() => { setCloseError(''); setCloseConfirm(true); }}><XCircle size={17} /> Cerrar falla</button>}<button type="button" className="ft-detail-icon-action" onClick={share} aria-label="Compartir"><Share2 size={20} /></button>{!fault.propia && isLoggedIn && <button type="button" className={`ft-btn ft-btn-outline ${saved ? 'is-saved' : ''}`} aria-pressed={saved} onClick={toggleSaved}><Bookmark size={17} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Guardado' : 'Guardar'}</button>}{!fault.propia && <ContextualReportButton tipoObjeto="FALLA" objetoId={fault.id} objetoTitulo={fault.titulo} className="ft-btn ft-btn-outline" />}</div>
            <RepuestinDice claro={false} tamano={56} className="ft-detail-repuestin" texto={dichoFalla({ propia: fault.propia, vigente: fault.vigente, diagnosticos: diagnosisCount, esTaller: isWorkshop, yaDiagnostico: Boolean(myDiagnosis) })} />
          </div>
        </section>

        <div className={`ft-detail-columns ${fault.requiereRecogida ? 'has-location' : ''}`}>
          <div className="ft-detail-column">
            <div className="ft-detail-case-group">
              <DetailPanel icon={AlertTriangle} title="¿Qué pasó?" tone="is-alert"><p>{fault.descripcion || 'El usuario no describió lo que pasó.'}</p></DetailPanel>
              {fault.antesDelFallo && <DetailPanel icon={FileText} title="Qué pasaba antes del fallo"><p>{fault.antesDelFallo}</p></DetailPanel>}
            </div>
            <section className="fdt fdt-comments" aria-label="Comentarios públicos">
              <div className="fdt-banner is-soft">
                <span className="fdt-count">{publicComments.length}</span>
                <div className="fdt-banner-text">
                  <h2>{publicComments.length === 1 ? 'Comentario público' : 'Comentarios públicos'}</h2>
                  <small>Ayudan a afinar el diagnóstico. Todos los talleres pueden verlos y comentar.</small>
                </div>
                {isWorkshop && fault.vigente && <button type="button" className="fdt-banner-btn" onClick={() => setCommentFormOpen((value) => !value)}><MessageSquarePlus size={15} /> Comentar</button>}
              </div>
              {publicComments.length === 0 && !commentFormOpen ? (
                <div className="fdt-empty"><MessageCircle size={22} /><strong>Aún no hay comentarios</strong><p>Las preguntas de los talleres aparecerán aquí.</p></div>
              ) : (
                <ul className="fdt-list">
                  {shownComments.map(renderComment)}
                </ul>
              )}
              {publicComments.length > LIMITE_VISIBLE && <button type="button" className="fdt-more" onClick={() => setAllCommentsOpen(true)}>Ver todos los comentarios ({publicComments.length})</button>}
              {commentFormOpen && <form className="ft-detail-comment-form fdt-form" onSubmit={(event) => send(event, 'COMENTARIO')}><textarea rows={3} value={publicText} maxLength={1500} onChange={(event) => setPublicText(event.target.value)} placeholder="Escribe una pregunta o comentario para afinar el diagnóstico" /><CharCount value={publicText} max={1500} />{formError && <p className="ft-error"><AlertCircle size={15} /> {formError}</p>}<div><button type="button" className="ft-btn ft-btn-outline" onClick={() => setCommentFormOpen(false)}>Cancelar</button><button type="submit" className="ft-btn ft-btn-primary" disabled={sending || !publicText.trim()}>{sending ? 'Publicando…' : 'Publicar comentario'}</button></div></form>}
            </section>
          </div>

          <div className="ft-detail-column is-side">
            <DetailPanel icon={Car} title="Información del vehículo" tone="is-vehicle"><dl className="ft-detail-table"><div><dt>Marca</dt><dd>{fault.marca || '—'}</dd></div><div><dt>Modelo</dt><dd>{fault.modelo || '—'}</dd></div><div><dt>Año</dt><dd>{fault.anio || '—'}</dd></div><div><dt>Combustible</dt><dd>{fault.combustible || '—'}</dd></div>{fault.motor && <div><dt>Motor</dt><dd>{fault.motor}</dd></div>}<div><dt>Kilometraje</dt><dd>{fault.kilometraje != null ? `${fault.kilometraje.toLocaleString('es-CL')} km` : '—'}</dd></div><div><dt>Chasis</dt><dd>{fault.chasis || fault.vin || '—'}</dd></div>{showPlate && fault.propia && <div><dt>Patente</dt><dd>{maskPlate(fault.patente) || '—'}</dd></div>}</dl></DetailPanel>
            {/* El mapa solo aparece si el cliente pidió que vayan por el vehículo: es hasta donde debe llegar el taller. */}
            {fault.requiereRecogida && (
            <DetailPanel icon={MapPinned} title="Ubicación del cliente" tone="is-location">
              <div className={`ft-location-card ${mapQuery ? 'is-live' : ''}`}>
                {mapQuery ? (
                  <div className="ft-live-map">
                    <iframe
                      title="Mapa de la ubicación del cliente"
                      src={`https://maps.google.com/maps?q=${mapQuery}&z=${hasPoint && fault.ubicacionExacta ? 16 : 13}&output=embed`}
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                ) : (
                  <div className="ft-detail-map" aria-hidden="true">
                    <span className="ft-map-marker"><MapsPinIcon /></span>
                  </div>
                )}
                <div className="ft-location-content">
                  {fault.requiereRecogida && (
                    <span className="ft-pickup-badge">{fault.modalidadAtencion === 'DOMICILIO' ? <Wrench size={14} aria-hidden="true" /> : <Truck size={14} aria-hidden="true" />} {fault.modalidadAtencion === 'DOMICILIO' ? 'El cliente pide un mecánico a domicilio' : 'El cliente necesita que vengan por el vehículo'}</span>
                  )}
                  <small>{hasPoint && fault.ubicacionExacta ? 'Ubicación exacta' : 'Ubicación aproximada'}</small>
                  <strong>{fault.direccionRecogida || place || 'Ubicación no informada'}</strong>
                  {fault.direccionRecogida && place && <span className="ft-location-place">{place}</span>}
                  {!fault.propia && !fault.ubicacionExacta && <small className="ft-location-note"><Lock size={12} aria-hidden="true" /> La dirección exacta se muestra cuando el cliente acepta tu diagnóstico.</small>}
                  {isWorkshop && hasPoint && (
                    distanceKm != null ? (
                      <p className="ft-distance"><Navigation size={14} aria-hidden="true" /> A <strong>{formatDistanceKm(distanceKm)}</strong> de ti, en línea recta</p>
                    ) : (
                      <button type="button" className="ft-distance-btn" onClick={userLocation.requestLocation} disabled={userLocation.status === 'loading'}>
                        {userLocation.status === 'loading' ? <Loader2 size={14} className="spin-icon" /> : <Navigation size={14} aria-hidden="true" />}
                        {userLocation.status === 'denied' ? 'Permite tu ubicación para ver la distancia' : 'Ver a qué distancia está'}
                      </button>
                    )
                  )}
                  {(hasPoint || place || fault.direccionRecogida) && (
                    <a href={hasPoint ? `https://www.google.com/maps/search/?api=1&query=${fault.latitud},${fault.longitud}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([fault.direccionRecogida, place].filter(Boolean).join(', '))}`} target="_blank" rel="noreferrer">Abrir ubicación en Google Maps <ExternalLink size={14} /></a>
                  )}
                </div>
              </div>
            </DetailPanel>
            )}
            <section className={`fdt fdt-diag ${fault.requiereRecogida ? '' : 'is-wide'}`} aria-label="Diagnósticos de talleres">
              <div className="fdt-banner">
                <span className="fdt-count">{diagnosisCount}</span>
                <div className="fdt-banner-text">
                  <h2>{diagnosisCount === 1 ? 'Diagnóstico de taller' : 'Diagnósticos de talleres'}</h2>
                  <small>{fault.propia ? 'Compáralos y acepta el que te convenza para agendar.' : isWorkshop ? 'Tu diagnóstico lo ven solo tú y el cliente. De los demás talleres solo se ve que existe un registro.' : 'Cada diagnóstico es privado entre el cliente y el taller. Aquí ves qué talleres ya diagnosticaron.'}</small>
                </div>
                {diagnostics.length > 0 && (
                  <span className="fdt-stack" aria-hidden="true">
                    {diagnostics.slice(0, 4).map((item) => <TallerAvatar key={item.id} className="fdt-stack-avatar" src={item.autorFotoUrl || item.taller?.logoUrl} tallerId={item.taller?.tallerId} name={item.autor} />)}
                  </span>
                )}
                <span className="fdt-private"><Lock size={13} /> Privado</span>
              </div>
              <p className="fdt-note"><Lock size={14} /> {fault.propia ? 'Solo tú y el taller que lo escribió ven cada diagnóstico.' : 'El detalle de cada diagnóstico solo lo ve quien publicó la falla y el taller que lo escribió.'}</p>
              {fault.propia ? (
                diagnostics.length === 0
                  ? <div className="fdt-empty"><Wrench size={22} /><strong>Aún no hay diagnósticos</strong><p>Cuando un taller la diagnostique, lo verás aquí.</p></div>
                  : <div className="fdt-records" aria-label="Talleres que ya diagnosticaron">
                    <h3><Wrench size={14} /> {diagnostics.length === 1 ? '1 taller ya diagnosticó tu falla' : `${diagnostics.length} talleres ya diagnosticaron tu falla`}</h3>
                    <ul>{shownDiagnostics.map(renderRecord)}</ul>
                    {diagnostics.length > recordLimit && <button type="button" className="fdt-more" onClick={() => setAllDiagnosticsOpen(true)}>Ver todos ({diagnostics.length})</button>}
                  </div>
              ) : publicDiagnoses.length === 0 && diagnostics.length === 0 && (
                <div className="fdt-empty"><Wrench size={22} /><strong>Aún no hay diagnósticos</strong><p>Cuando un taller la diagnostique, lo verás aquí.</p></div>
              )}
              {!fault.propia && publicDiagnoses.length > 0 && (
                <div className="fdt-records" aria-label="Talleres que ya diagnosticaron">
                  <h3><Wrench size={14} /> {publicDiagnoses.length === 1 ? '1 taller ya diagnosticó esta falla' : `${publicDiagnoses.length} talleres ya diagnosticaron esta falla`}</h3>
                  <ul>
                    {publicDiagnoses.slice(0, recordLimit).map((item) => (
                      <li key={`${item.tallerId}-${item.createdAt}`}>
                        <Link className="fdt-record" to={workshopPath(item.tallerId)} aria-label={`Ver el perfil del taller ${item.nombre}`}>
                          <TallerAvatar className="fdt-record-avatar" src={item.logoUrl} name={item.nombre} tallerId={item.tallerId} />
                          <span className="fdt-record-body"><strong>{item.nombre}</strong><small>{[item.comuna, timeSince(item.createdAt)].filter(Boolean).join(' · ')}</small><TallerRating rating={item.calificacion} count={item.opiniones} /></span>
                          {item.aceptado && <em>Aceptado</em>}
                          <span className="fdt-record-lock"><Lock size={12} /> Detalle privado</span>
                          <ChevronRight size={15} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {publicDiagnoses.length > recordLimit && <button type="button" className="fdt-more" onClick={() => setPublicDiagnosesOpen(true)}>Ver todos ({publicDiagnoses.length})</button>}
                </div>
              )}
              {isWorkshop && fault.vigente && !myDiagnosis && fault.diagnosticoAceptado && <p className="fdt-closed-note" role="note"><Lock size={14} aria-hidden="true" /> El cliente ya aceptó un diagnóstico: esta falla no recibe diagnósticos nuevos.</p>}
              {isWorkshop && fault.vigente && (myDiagnosis || !fault.diagnosticoAceptado) && <button type="button" className="fdt-cta" onClick={() => abrirDiagnostico(myDiagnosis ? myDiagnosis.id : 'new')}>{myDiagnosis ? 'Ver mi diagnóstico' : <>Agregar diagnóstico <Candado clave="diagnosticos.registrar" /></>}</button>}
            </section>
          </div>
        </div>

        {viewerOpen && photos.length > 0 && (
          <AuctionImageViewer photos={photos.map((photo) => resolveMediaUrl(photo))} startIndex={activePhoto} title={vehicleTitle} onClose={() => setViewerOpen(false)} className="is-top" />
        )}
      </div>
      )}

      {publicDiagnosesOpen && <div className="ft-modal-backdrop" role="dialog" aria-modal="true" onClick={() => setPublicDiagnosesOpen(false)}><div className="ft-modal" onClick={(event) => event.stopPropagation()}>
        <div className="ft-modal-head"><h2><Wrench size={16} /> Diagnósticos recibidos ({publicDiagnoses.length})</h2><button type="button" className="ft-icon-btn" aria-label="Cerrar" onClick={() => setPublicDiagnosesOpen(false)}><X size={20} /></button></div>
        <div className="ft-public-diagnoses">
          <p>Esta falla ya está recibiendo diagnósticos de talleres. El detalle es privado: solo lo ve quien la publicó.</p>
          {publicDiagnoses.map((item) => <Link key={`${item.tallerId}-${item.createdAt}`} className="ft-public-diagnosis" to={workshopPath(item.tallerId)}><TallerAvatar className="fdt-record-avatar" src={item.logoUrl} name={item.nombre} tallerId={item.tallerId} /><strong>{item.nombre}</strong><small>{[item.comuna, timeSince(item.createdAt)].filter(Boolean).join(' · ')}</small><TallerRating rating={item.calificacion} count={item.opiniones} />{item.aceptado && <em>Aceptado</em>}<ChevronRight size={15} /></Link>)}
        </div>
      </div></div>}
      {allDiagnosticsOpen && <div className="ft-modal-backdrop" role="dialog" aria-modal="true" onClick={() => setAllDiagnosticsOpen(false)}><div className="ft-modal fdt-all-modal" onClick={(event) => event.stopPropagation()}>
        <div className="ft-modal-head"><h2><Wrench size={16} /> Diagnósticos de talleres ({diagnostics.length})</h2><button type="button" className="ft-icon-btn" aria-label="Cerrar" onClick={() => setAllDiagnosticsOpen(false)}><X size={20} /></button></div>
        <div className="fdt-records"><ul>{orderedDiagnostics.map(renderRecord)}</ul></div>
      </div></div>}
      {allCommentsOpen && <div className="ft-modal-backdrop" role="dialog" aria-modal="true" onClick={() => setAllCommentsOpen(false)}><div className="ft-modal fdt-all-modal" onClick={(event) => event.stopPropagation()}>
        <div className="ft-modal-head"><h2><MessageCircle size={16} /> Comentarios públicos ({publicComments.length})</h2><button type="button" className="ft-icon-btn" aria-label="Cerrar" onClick={() => setAllCommentsOpen(false)}><X size={20} /></button></div>
        <ul className="fdt-list">{newestComments.map(renderComment)}</ul>
      </div></div>}
      {openDiagnosis && (
        <DiagnosticoDesglose
          key={openDiagnosis.id}
          faultId={fault.id}
          diagnosis={openDiagnosis}
          replies={repliesOf(openDiagnosis.id)}
          canAct={Boolean(fault.propia && fault.vigente)}
          onClose={() => { setDiagModal(null); setReplyTo(null); }}
          onChanged={load}
        />
      )}
      {diagModal === 'new' && <div className="ft-modal-backdrop" role="dialog" aria-modal="true" onClick={() => { setDiagModal(null); setReplyTo(null); }}><div className="ft-modal" onClick={(event) => event.stopPropagation()}>
        <div className="ft-modal-head"><h2><Lock size={16} /> {diagModal === 'new' ? 'Registrar diagnóstico' : 'Diagnóstico privado'}</h2><button type="button" className="ft-icon-btn" aria-label="Cerrar" onClick={() => { setDiagModal(null); setReplyTo(null); }}><X size={20} /></button></div>
        {diagModal === 'new' && eligibility === undefined ? <div className="ft-empty"><Loader2 size={18} className="spin-icon" /> Comprobando…</div>
          : diagModal === 'new' && eligibility?.habilitado !== true ? <div className="ft-form"><p>Para registrar un diagnóstico privado necesitas tener activas tus citas en línea.</p><div className="ft-actions"><Link className="ft-btn ft-btn-primary" to={profilePath('diagnostico')}>Ver mi plan</Link></div></div>
            : diagModal === 'new' ? <form className="ft-form" onSubmit={(event) => send(event, 'DIAGNOSTICO')}><p className="ft-sub">Solo el cliente y tú podrán verlo. Si le gusta, lo acepta y podrá agendar una cita contigo.</p><label className="ft-field"><span>Posible diagnóstico</span><input value={possibleDiagnosis} maxLength={300} onChange={(event) => setPossibleDiagnosis(event.target.value)} placeholder="Ej: Falla en el sensor MAF o inyectores sucios" /><CharCount value={possibleDiagnosis} max={300} /></label><label className="ft-field"><span>Comentario <small>Opcional</small></span><textarea rows={4} value={text} maxLength={1500} onChange={(event) => setText(event.target.value)} placeholder="Qué revisarías y cómo lo resolverías" /><CharCount value={text} max={1500} /></label><div className="ft-row"><label className="ft-field"><span>Precio desde <small>Opcional</small></span><input inputMode="numeric" maxLength={9} value={priceFrom} onChange={(event) => setPriceFrom(onlyDigits(event.target.value, 9))} placeholder="Ej: 25000" /></label><label className="ft-field"><span>Precio hasta <small>Opcional</small></span><input inputMode="numeric" maxLength={9} value={priceTo} onChange={(event) => setPriceTo(onlyDigits(event.target.value, 9))} placeholder="Ej: 45000" /></label></div>{formError && <p className="ft-error"><AlertCircle size={15} /> {formError}</p>}<button type="submit" className="ft-btn ft-btn-primary" disabled={sending || !possibleDiagnosis.trim()}>{sending ? 'Registrando…' : 'Registrar diagnóstico'}</button></form>
              : null}
      </div></div>}

      <ConfirmDialog
        isOpen={closeConfirm}
        title="Cerrar falla"
        message="Al cerrarla dejará de verse en el mural público y los talleres no podrán comentarla ni enviarte más diagnósticos. Si más adelante necesitas más diagnósticos, tendrás que volver a publicarla."
        confirmLabel="Sí, cerrar falla"
        isBusy={closing}
        error={closeError}
        onConfirm={close}
        onCancel={() => setCloseConfirm(false)}
      />
      {fault.propia && <CreateFaultModal isOpen={editing} fault={fault} onClose={() => setEditing(false)} onUpdated={async () => { setEditing(false); await load(); }} />}
    </div>
  );
}

function CameraIcon() {
  return <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14.5 4 16 7h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h3l1.5-3z" /><circle cx="12" cy="13" r="3" /></svg>;
}

function MapsPinIcon() {
  return <svg viewBox="0 0 32 42" width="32" height="42" aria-hidden="true"><path fill="#EA4335" d="M16 1C7.7 1 1 7.7 1 16c0 10.9 15 25 15 25s15-14.1 15-25C31 7.7 24.3 1 16 1Z" /><path fill="#FBBC04" d="M5.4 6.2A14.9 14.9 0 0 0 1 16c0 4.4 2.5 9.5 5.5 13.8L16 16 5.4 6.2Z" /><path fill="#34A853" d="M16 41s15-14.1 15-25c0-3.8-1.4-7.3-3.7-9.9L16 16v25Z" /><circle cx="16" cy="16" r="6.2" fill="#4285F4" stroke="#fff" strokeWidth="3" /></svg>;
}
