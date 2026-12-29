import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { serieOculta } from '../../utils/serieVehiculo';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, CheckCircle2, ChevronRight, Clock, Copy, Loader2, Package, PackageCheck, PackagePlus, PackageX, Repeat2, Tags, TrendingUp,
} from 'lucide-react';
import {
  getConversationApi, getConversationMessagesApi, getSellerFullInventoryApi, markConversationReadApi, markInquiryNoStockApi, offerInquiryExtraProductApi,
  offerInquiryProductApi, resolveMediaUrl, sendConversationMessageApi, uploadConversationImageApi,
} from '../../services/api';
import { compressImageFile } from '../../utils/imageCompression';
import { productPath, profileOrderPath, profilePath, storePath } from '../../routes/paths';
import { formatInquiryPrice, inquiryEventLabel, inquiryStage, inquiryStageLabel, inquiryVehicleIds } from '../../utils/inquiry';
import { EstadoPregunta, SIGUE } from './InquiryCard';
import ConfirmDialog from '../ConfirmDialog';
import NewCatalogProductModal from '../NewCatalogProductModal';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import { FotoVista, Aviso, BarraBuscar, Cargando, HojaVista, Palabra, Vacio } from '../vista';
import { Cara, Cerrada, Escribir, FotoGrande, Globo, Hilo, QueSigue, Respuesta, fechaHora } from '../conversacion/Conversacion';
import { useIsMobile } from '../../hooks/useIsMobile';
import { usePartAssistant } from '../../context/PartAssistantContext';
import { ConditionBadge } from '../ProductCondition';
import { isPreOwned } from '../../data/productConditions';

const MAX_CHAT_MESSAGE = 500;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
/** Cada cuánto se releen los mensajes y la conversación (repuesto ofrecido, "no lo tengo", compra), como la app. */
const REFRESH_MS = 6000;

const normalize = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ICONOS = { waiting: Clock, noStock: PackageX, offered: CheckCircle2, purchased: PackageCheck };
const TONOS = { waiting: 'azul', noStock: 'rojo', offered: 'verde', purchased: 'verde' };

/** Elegir un repuesto del inventario para ofrecer (`components/seller-messages/OfferProductSheet.tsx`). */
function OfferProductPicker({ sellerId, initialQuery, title, busy, onClose, onSelect, onCreateNew }) {
  const [query, setQuery] = useState(initialQuery || '');
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!sellerId) { setError('No pudimos identificar tu tienda.'); setLoading(false); return undefined; }
    const controller = new AbortController();
    getSellerFullInventoryApi(sellerId, { signal: controller.signal })
      .then((items) => setProducts(Array.isArray(items) ? items : []))
      .catch((err) => { if (err?.name !== 'AbortError') setError('No pudimos cargar tus repuestos.'); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [sellerId]);

  const nameOf = (product) => product.nombrePublicado || product.repuestoNombre || product.nombre || 'Repuesto';
  const { filtered, sinCoincidencias } = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    if (words.length === 0) return { filtered: products };
    const matches = products.filter((product) => {
      const haystack = normalize(`${nameOf(product)} ${product.marcaRepuesto || ''} ${product.skuProveedor || ''} ${product.referenciaOem || ''}`);
      return words.some((word) => haystack.includes(word));
    });
    // Si el texto del comprador no calza con nada, se muestra todo: mejor elegir a mano que una lista vacía.
    return matches.length > 0 ? { filtered: matches } : { filtered: products, sinCoincidencias: products.length > 0 };
  }, [products, query]);

  return (
    <HojaVista ancha titulo={title} bajada="El que busca o uno que le sirva. El cliente lo compra desde su página." onCerrar={onClose} fijo={busy}
      pie={<button type="button" className="vp-boton is-suave" onClick={onCreateNew} disabled={busy}><PackagePlus size={18} aria-hidden="true" /> Publicar un repuesto nuevo</button>}
    >
      <div className="vp vc-elegir">
        <BarraBuscar valor={query} onCambio={setQuery} placeholder="Busca en tus repuestos" />
        {sinCoincidencias && <p className="vc-ayuda" role="status">Ninguno de tus repuestos calza con esa búsqueda. Estos son todos:</p>}
        {loading ? <Cargando texto="Cargando tus repuestos…" /> : error ? <Aviso tono="rojo" icono={AlertTriangle}>{error}</Aviso> : filtered.length === 0 ? (
          <Vacio icono={Package} titulo="Aún no tienes repuestos publicados">Publica el que vas a ofrecer.</Vacio>
        ) : (
          <ul className="vp-lista">
            {filtered.map((product) => {
              const quoteOnly = /QUOTE_ONLY|COTIZAR/i.test(String(product.pricingMode || product.modoPrecio || ''));
              const price = quoteOnly ? null : formatInquiryPrice(product.precio ?? product.precioVenta);
              const photo = resolveMediaUrl(product.imageUrls?.[0] || product.imagenUrl || '');
              return (
                <li key={product.id}>
                  <button type="button" className="vc-opcion" disabled={!price || busy} onClick={() => onSelect(product)}>
                    <span className="vp-ficha-foto"><FotoVista src={photo} icono={Package} /></span>
                    <span><strong>{nameOf(product)}</strong><small>{price ? [product.marcaRepuesto, `${product.stock ?? 0} disponibles`].filter(Boolean).join(' · ') : 'Solo se cotiza: ponle precio para ofrecerlo'}</small></span>
                    {price && <b>{price}</b>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </HojaVista>
  );
}

/**
 * La conversación de una pregunta de disponibilidad de Repuestín, con las mismas funciones que la app (tienda: ofrecer,
 * publicar y ofrecer, cambiar, ofrecer otro, "no lo tengo"; comprador: abrir el repuesto y comprarlo).
 */
export default function InquiryChatModal({ conversation: initialConversation, mode = 'seller', user, isFounder = false, onClose, onChanged, onMarkedRead }) {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const viewer = mode === 'buyer' ? 'buyer' : 'seller';
  const isSeller = viewer === 'seller';
  const [conversation, setConversation] = useState(initialConversation);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pickerMode, setPickerMode] = useState(null); // 'principal' | 'extra'
  const [createMode, setCreateMode] = useState(null);
  const [confirmNoStock, setConfirmNoStock] = useState(false);
  const [nudgeOpen, setNudgeOpen] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [viewerImage, setViewerImage] = useState(null);
  const fileInputRef = useRef(null);
  const [detalle, setDetalle] = useState(false);
  const [copiado, setCopiado] = useState(false);

  const stage = inquiryStage(conversation);
  const sellerId = user?.sellerId ?? conversation.proveedorId;
  const participantName = conversation.otroParticipanteNombre || (isSeller ? 'Cliente' : 'Tienda');
  const participantPhoto = resolveMediaUrl(conversation.otroParticipanteFotoUrl || '');
  const closed = conversation.estado === 'CERRADA';

  useEffect(() => { setConversation(initialConversation); }, [initialConversation]);

  // Como en la app: mientras este chat está abierto, sus avisos no hacen saltar la burbuja de Repuestín (los de otros chats sí).
  const { setOpenChatId } = usePartAssistant();
  useEffect(() => {
    setOpenChatId(conversation.id);
    return () => setOpenChatId(null);
  }, [conversation.id, setOpenChatId]);

  // Además de los mensajes se relee la conversación (`app/quote-chat.tsx`): así el repuesto que ofrece la tienda,
  // su "no lo tengo" o la compra aparecen en vivo en la cabecera, sin cerrar y volver a abrir el chat.
  const reloadMessages = useCallback(async () => {
    const [items, updated] = await Promise.all([
      getConversationMessagesApi(conversation.id).catch(() => null),
      getConversationApi(conversation.id).catch(() => null),
    ]);
    if (Array.isArray(items)) {
      setMessages((previous) => (
        previous.length === items.length && previous[previous.length - 1]?.id === items[items.length - 1]?.id ? previous : items
      ));
    }
    if (updated && typeof updated === 'object' && updated.id) {
      setConversation((previous) => ({ ...previous, ...updated }));
    }
  }, [conversation.id]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([getConversationMessagesApi(conversation.id), markConversationReadApi(conversation.id).catch(() => null)])
      .then(([items]) => {
        if (cancelled) return;
        setMessages(Array.isArray(items) ? items : []);
        onMarkedRead?.(conversation.id);
      })
      .catch((error) => { if (!cancelled) setStatus({ type: 'error', text: error.message || 'No se pudo cargar la conversación.' }); })
      .finally(() => { if (!cancelled) setLoading(false); });
    const interval = window.setInterval(() => { if (document.visibilityState === 'visible') reloadMessages(); }, REFRESH_MS);
    return () => { cancelled = true; window.clearInterval(interval); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation.id]);

  const applyConversation = (updated) => {
    if (updated && typeof updated === 'object' && updated.id) {
      setConversation((previous) => ({ ...previous, ...updated }));
    }
    onChanged?.();
  };

  const offerProduct = async (product) => {
    setBusy(true);
    setStatus(null);
    try {
      const updated = await offerInquiryProductApi(conversation.id, product.id);
      applyConversation(updated || {
        productoId: product.id,
        productoNombre: product.nombrePublicado || product.repuestoNombre,
        productoPrecio: product.precio,
        productoImagenUrl: product.imageUrls?.[0],
      });
      setPickerMode(null);
      await reloadMessages();
    } catch (error) {
      setStatus({ type: 'error', text: error.message || 'No pudimos ofrecer el repuesto. Inténtalo de nuevo.' });
    } finally {
      setBusy(false);
    }
  };

  const offerExtraProduct = async (product) => {
    setBusy(true);
    setStatus(null);
    try {
      const sent = await offerInquiryExtraProductApi(conversation.id, product.id);
      setPickerMode(null);
      if (sent?.id) setMessages((previous) => [...previous, sent]);
      await reloadMessages();
      onChanged?.();
    } catch (error) {
      setStatus({ type: 'error', text: error.message || 'No pudimos ofrecer el repuesto. Inténtalo de nuevo.' });
    } finally {
      setBusy(false);
    }
  };

  const markNoStock = async () => {
    setConfirmNoStock(false);
    setBusy(true);
    setStatus(null);
    try {
      const updated = await markInquiryNoStockApi(conversation.id);
      applyConversation(updated || { consultaNoLoTiene: true });
      await reloadMessages();
    } catch (error) {
      setStatus({ type: 'error', text: error.message || 'No pudimos marcar que no lo tienes.' });
    } finally {
      setBusy(false);
    }
  };

  const openCreate = (offerMode) => {
    setDetalle(false);
    setPickerMode(null);
    setNudgeOpen(false);
    setCreateMode(offerMode);
  };

  // Recién creado desde la pregunta: se ofrece solo. Sin repuesto principal todavía, queda como principal.
  const handleCreated = (product) => {
    const offerMode = createMode;
    setCreateMode(null);
    if (!product?.id || offerMode === 'catalog') return;
    if (!conversation.productoId || offerMode === 'principal') void offerProduct(product);
    else void offerExtraProduct(product);
  };

  const openProduct = (productId, name) => {
    if (!productId) return;
    onClose();
    navigate(productPath({ id: productId, nombre: name }));
  };
  const openOrder = conversation.consultaCompradaPedidoId != null
    ? () => { onClose(); navigate(profileOrderPath(conversation.consultaCompradaPedidoId)); }
    : undefined;

  const pickImage = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) { setStatus({ type: 'error', text: 'Solo puedes adjuntar imágenes.' }); return; }
    const compressed = await compressImageFile(file).catch(() => file);
    if (compressed.size > MAX_IMAGE_BYTES) { setStatus({ type: 'error', text: 'La imagen supera los 3 MB.' }); return; }
    setImageFile(compressed);
    setImagePreview(URL.createObjectURL(compressed));
  };
  const removeImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    const clean = text.trim();
    if ((!clean && !imageFile) || sending) return;
    setSending(true);
    setStatus(null);
    try {
      if (imageFile) {
        const imageMessage = await uploadConversationImageApi(conversation.id, imageFile);
        if (imageMessage?.id) setMessages((previous) => [...previous, imageMessage]);
        removeImage();
      }
      if (clean) {
        const sent = await sendConversationMessageApi(conversation.id, clean);
        if (sent?.id) setMessages((previous) => [...previous, sent]);
        setText('');
      }
      onChanged?.();
    } catch (error) {
      setStatus({ type: 'error', text: error.message || 'No se pudo enviar el mensaje.' });
    } finally {
      setSending(false);
    }
  };

  const part = conversation.consultaRepuesto || 'Repuesto consultado';
  const vehicle = String(conversation.consultaVehiculo || '').trim();
  const { chassis, hasPlate } = inquiryVehicleIds(conversation);
  const hasProduct = Boolean(conversation.productoId) && (stage === 'offered' || stage === 'purchased');
  const productPhoto = resolveMediaUrl(conversation.productoImagenUrl || '');
  const price = formatInquiryPrice(conversation.productoPrecio);
  const verProducto = () => openProduct(conversation.productoId, conversation.productoNombre);
  const copyChassis = async () => {
    try {
      await navigator.clipboard.writeText(chassis);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1600);
    } catch {
      // Sin permiso de portapapeles: el chasis igual se puede seleccionar a mano.
    }
  };

  const buyerId = Number(conversation.usuarioId);
  // El comprador puede abrir el perfil de la tienda y ver todo lo que ofrece.
  const storeId = conversation.proveedorId;
  const openStoreProfile = !isSeller && storeId ? () => { onClose(); navigate(storePath({ id: storeId, nombre: participantName })); } : undefined;
  const falta = isSeller && (stage === 'waiting' || stage === 'noStock');
  const desdeDetalle = (accion) => () => { setDetalle(false); accion(); };

  const acciones = falta ? (
    <>
      <button type="button" className="vp-boton" onClick={() => setPickerMode('principal')} disabled={busy}>{busy ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <Tags size={18} aria-hidden="true" />} Ofrecer un repuesto mío</button>
      <button type="button" className="vp-boton is-suave" onClick={() => openCreate('principal')} disabled={busy}><PackagePlus size={18} aria-hidden="true" /> Publicar y ofrecer</button>
      {stage === 'waiting' && <button type="button" className="vp-enlace" onClick={() => setConfirmNoStock(true)} disabled={busy}>No lo tengo</button>}
    </>
  ) : stage === 'purchased' && openOrder ? <button type="button" className="vp-boton" onClick={openOrder}>{isSeller ? 'Ver la venta' : 'Ver mi compra'}</button>
    : stage === 'offered' && !isSeller ? <button type="button" className="vp-boton is-verde" onClick={verProducto}>Ver y comprar</button>
      : stage === 'offered' && isSeller ? <button type="button" className="vp-boton is-suave" onClick={() => setPickerMode('principal')} disabled={busy}><Repeat2 size={18} aria-hidden="true" /> Cambiar el repuesto</button> : null;

  const costado = (
    <>
      {hasProduct && (
        <section className="vc-caja">
          <h4>{isSeller ? 'Lo que ofreciste' : 'Lo que te ofrece la tienda'}</h4>
          <button type="button" className="vc-producto" onClick={verProducto}>
            <span className="vp-ficha-foto"><FotoVista src={productPhoto} icono={Package} /></span>
            <span><strong>{conversation.productoNombre || part}</strong>{price && <small>{price}</small>}<b>Ver el repuesto <ChevronRight size={16} aria-hidden="true" /></b></span>
          </button>
        </section>
      )}
      <section className="vc-caja">
        <h4>{isSeller ? 'Lo que busca el cliente' : 'Lo que buscas'}</h4>
        <dl className="vp-datos">
          <div><dt>Repuesto</dt><dd>{part}</dd></div>
          <div><dt>Para el auto</dt><dd>{vehicle || 'Sin indicar'}</dd></div>
          {(chassis || hasPlate) && (
            <div className="vc-ancho">
              <dt><Palabra id="chasis">Número de chasis</Palabra></dt>
              <dd>{chassis || (isSeller ? 'No identificado: pídeselo antes de ofrecer' : 'No identificado')}</dd>
              {chassis && !serieOculta(chassis) && <dd><button type="button" className="vp-enlace" onClick={copyChassis}><Copy size={16} aria-hidden="true" /> <span role="status">{copiado ? 'Copiado' : 'Copiar'}</span></button></dd>}
            </div>
          )}
        </dl>
      </section>
      <nav className="vc-opciones" aria-label="Más opciones">
        {openStoreProfile && <button type="button" onClick={openStoreProfile}><ChevronRight size={18} aria-hidden="true" /><span>Ver la tienda {participantName}</span></button>}
        {isSeller && stage === 'offered' && <button type="button" onClick={desdeDetalle(() => setPickerMode('extra'))}><Tags size={18} aria-hidden="true" /><span>Ofrecer otro repuesto</span></button>}
        {isSeller && <button type="button" onClick={desdeDetalle(() => setNudgeOpen(true))}><TrendingUp size={18} aria-hidden="true" /><span>Más personas buscan repuestos<small>Cómo hacer que te encuentren</small></span></button>}
      </nav>
    </>
  );

  return (
    <>
      <HojaVista className="vc-ventana" titulo={participantName} bajada="Pregunta hecha con Repuestín" icono={<Cara foto={participantPhoto} tienda={!isSeller} />} onCerrar={onClose} fijo={Boolean(createMode)}>
        <div className="vc-chat">
          <div className="vc-arriba">
            <QueSigue
              tono={falta && stage === 'waiting' ? 'ambar' : TONOS[stage]} icono={ICONOS[stage]} titulo={`${hasProduct ? conversation.productoNombre || part : part}: ${inquiryStageLabel(stage, viewer).toLowerCase()}`}
              total={hasProduct ? price : null} acciones={acciones} onDetalle={isMobile ? () => setDetalle(true) : undefined}
            >
              <p>{SIGUE[viewer][stage]}</p>
            </QueSigue>
            <Respuesta estado={status} onCerrar={() => setStatus(null)} />
          </div>

          <Hilo cantidad={messages.length} cargando={loading}>
            {messages.map((message, index) => {
              const fromBuyer = Number(message.emisorId) === buyerId;
              const mine = isSeller ? !fromBuyer : fromBuyer;
              const clave = message.id ?? index;
              const cara = <Cara foto={participantPhoto} tienda={!isSeller} chica />;
              const offered = message.repuestoOfrecido?.productoId ? message.repuestoOfrecido : null;
              if (offered) {
                const foto = resolveMediaUrl(offered.imagenUrl || '');
                return (
                  <Globo key={clave} mio={mine} autor={participantName} cara={cara} hora={fechaHora(message.createdAt)} etiqueta={isSeller ? 'Ofreciste este repuesto' : 'Te ofrece este repuesto'} tono="precio">
                    <div className="vc-ofrecido">
                      <span className="vp-ficha-foto"><FotoVista src={foto} icono={Package} /></span>
                      <span>
                        <strong>{offered.nombre || 'Repuesto'}</strong>
                        {isPreOwned(offered.condicion) && <ConditionBadge condition={offered.condicion} compact />}
                        {formatInquiryPrice(offered.precio) && <b>{formatInquiryPrice(offered.precio)}</b>}
                        {offered.stock != null && Number(offered.stock) <= 0 && <small>Agotado por ahora</small>}
                      </span>
                    </div>
                    <button type="button" className={`vp-boton ${isSeller ? 'is-suave' : 'is-verde'}`} onClick={() => openProduct(offered.productoId, offered.nombre)}>{isSeller ? 'Ver el repuesto' : 'Ver y comprar'}</button>
                  </Globo>
                );
              }
              const body = String(message.texto || '').trim();
              const event = inquiryEventLabel(body, viewer);
              if (event) return <span key={clave} className="vc-suceso"><RepuestinAvatar size={22} />{event}</span>;
              const image = message.imagenUrl ? resolveMediaUrl(message.imagenUrl) : null;
              if (!body && !image) return null;
              return <Globo key={clave} mio={mine} autor={participantName} cara={cara} hora={fechaHora(message.createdAt)} imagen={image} onImagen={() => setViewerImage(image)}>{body || null}</Globo>;
            })}
          </Hilo>

          {closed ? <Cerrada>Esta conversación está cerrada.</Cerrada> : (
            <Escribir
              valor={text} onCambio={setText} onEnviar={submit} enviando={sending} maximo={MAX_CHAT_MESSAGE} ayuda={isSeller ? 'Escribe tu respuesta' : 'Escribe tu mensaje'} enter={!isMobile}
              foto={{ vista: imagePreview, nombre: imageFile?.name, peso: imageFile?.size, quitar: removeImage, elegir: pickImage, puede: true, inputRef: fileInputRef }}
              extra={isSeller && <button type="button" className="vc-icono" onClick={() => setPickerMode(conversation.productoId ? 'extra' : 'principal')} disabled={busy} aria-label="Ofrecer un repuesto mío" title="Ofrecer un repuesto mío"><Tags size={22} aria-hidden="true" /></button>}
            />
          )}
        </div>
        {!isMobile && <aside className="vc-lado" aria-label="Detalle de la pregunta">{costado}</aside>}
      </HojaVista>

      {isMobile && detalle && <HojaVista titulo="Detalle de la pregunta" icono={<EstadoPregunta etapa={stage} perfil={viewer} />} onCerrar={() => setDetalle(false)}>{costado}</HojaVista>}

      {pickerMode && (
        <OfferProductPicker
          sellerId={sellerId}
          initialQuery={pickerMode === 'extra' ? '' : (conversation.consultaRepuesto || '')}
          title={pickerMode === 'extra' ? 'Ofrecer otro repuesto' : conversation.productoId ? 'Cambiar el repuesto ofrecido' : 'Ofrecer un repuesto'}
          busy={busy}
          onClose={() => setPickerMode(null)}
          onSelect={(product) => void (pickerMode === 'extra' ? offerExtraProduct(product) : offerProduct(product))}
          onCreateNew={() => openCreate(pickerMode)}
        />
      )}

      {createMode && (
        <NewCatalogProductModal
          sellerId={sellerId}
          isFounder={isFounder}
          prefill={createMode === 'catalog' ? null : { name: conversation.consultaRepuesto || '' }}
          onClose={() => setCreateMode(null)}
          onCreated={handleCreated}
        />
      )}

      <ConfirmDialog
        isOpen={confirmNoStock} title="¿No tienes este repuesto?" message="Le avisaremos al cliente para que pruebe con otras casas de repuestos o lo encargue. Si más tarde lo consigues, puedes ofrecerlo igual."
        confirmLabel="No lo tengo" cancelLabel="Volver" tone="warning" onCancel={() => setConfirmNoStock(false)} onConfirm={markNoStock}
      />

      {nudgeOpen && (
        <HojaVista
          titulo="Más personas buscan repuestos" icono={<RepuestinAvatar size={46} />} onCerrar={() => setNudgeOpen(false)}
          pie={<><button type="button" className="vp-boton is-suave" onClick={() => setNudgeOpen(false)}>Cerrar</button><button type="button" className="vp-boton" onClick={() => { setNudgeOpen(false); onClose(); navigate(profilePath('productos')); }}>Ir a mis repuestos</button></>}
        >
          <p>Publica tus repuestos y Repuestín los recomendará: te encontrarán más rápido y podrás ofrecerlos en esta conversación.</p>
        </HojaVista>
      )}

      {viewerImage && <FotoGrande src={viewerImage} onCerrar={() => setViewerImage(null)} />}
    </>
  );
}
