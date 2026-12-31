import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  cancelQuoteModificationApi, createQuoteShareLinkApi, deleteConversationQuoteApi, getConversationMessagesApi, getConversationQuoteApi,
  getQuoteRequestApi, getSellerStoreApi, getStoreProfileApi, keepOriginalQuoteApi, markConversationReadApi, reportConversationApi,
  resolveMediaUrl, sendConversationMessageApi, sendQuoteRequestApi, uploadConversationImageApi,
} from '../services/api';
import { adaptStore } from '../services/adapters';
import { compressImageFile } from '../utils/imageCompression';
import { vehicleSheetFromQuoteRequest } from '../utils/vehicleSheet';
import { QUOTE_CHASSIS_MISSING_MESSAGE, QUOTE_VEHICLE_REQUIRED_MESSAGE, useQuoteVehicleCheck } from './useQuoteVehicleCheck';
import {
  deliveryTermsLabel, isQuoteExpired, isQuotePaused, quantityFromLabel, quoteRequestChanges, quoteShippingCost as shippingCostOfQuote,
  resolveQuoteRequest, shippingCodeFromText, QUOTE_DELIVERY_OPTIONS, QUOTE_SHIPPING_LABELS,
} from '../utils/quoteFlow';
import { buildQuotePdfBlob, quoteDocumentFilename } from '../utils/quoteDocument';
import { checkoutPath, helpCategoryPath, productPath, storePath } from '../routes/paths';
import { parseShippingMethods, resolveShippingService, shippingMethodCost } from '../data/shippingMethods';
import { isStockQueryConversation } from '../utils/inquiry';
import { yaSeAvisoDelPlan } from '../utils/limitePlan';
import { usePermisosTienda } from './usePermisosTienda';

// Tope del mensaje del chat: 500 caracteres son un párrafo completo y obligan a ser claro.
export const MAX_CHAT_MESSAGE = 500;

// Tope de imágenes por conversación. El límite real lo valida `ConversacionService`.
export const MAX_CHAT_IMAGES = 10;

// Peso máximo DESPUÉS de comprimir. Ver `imageCompression` para el porqué del número.
const MAX_CHAT_IMAGE_BYTES = 3 * 1024 * 1024;

/**
 * Todo lo que hace la conversación de una cotización: mensajes, precio de la tienda, cambios pedidos, documento, pago y
 * reporte. La pantalla está en `components/QuoteDetailModal.jsx`.
 */
export default function useConversacionCotizacion({ quote, mode, user, storeInfo, onSendQuoteResponse, onMarkedRead, initialReport }) {
  const navigate = useNavigate();
  const storeId = quote?.proveedorId || quote?.sellerId || user?.sellerId;
  const [storeDetails, setStoreDetails] = useState(() => (
    storeInfo ? adaptStore(storeInfo) : null
  ));

  useEffect(() => {
    if (storeInfo && (mode === 'seller' || String(storeInfo.id || storeInfo.proveedorId || storeInfo.sellerId) === String(storeId))) {
      setStoreDetails(adaptStore(storeInfo));
      return;
    }
    if (!storeId) return;
    let cancelled = false;
    const fetcher = mode === 'seller'
      ? getSellerStoreApi(storeId)
      : getStoreProfileApi(storeId).catch(() => getSellerStoreApi(storeId));

    fetcher
      .then((data) => {
        if (!cancelled && data) {
          setStoreDetails(adaptStore(data));
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [storeId, storeInfo, mode]);

  const [localQuote, setLocalQuote] = useState(quote?.cotizacion || null);
  // Tras eliminar la cotizacion, la que venia en las props ya no vale.
  const [quoteDeleted, setQuoteDeleted] = useState(false);
  const [isDeletingQuote, setIsDeletingQuote] = useState(false);
  const activeQuote = quoteDeleted ? localQuote : (localQuote || quote?.cotizacion || null);
  const [messages, setMessages] = useState([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [chatMessage, setChatMessage] = useState('');
  const [now, setNow] = useState(Date.now());
  const [quoteEditorOpen, setQuoteEditorOpen] = useState(false);
  // Enviar o cambiar un precio necesita ese permiso del plan; leer y chatear, no.
  const { conCandado } = usePermisosTienda();
  const abrirEditor = (abierto) => (abierto && mode === 'seller' ? conCandado('cotizaciones.usar', () => setQuoteEditorOpen(true)).onClick() : setQuoteEditorOpen(abierto));
  // Error de guardar la cotizacion, mostrado DENTRO del editor: el aviso del chat
  // (`quote-ws-toast`) queda detras del dialogo y no se alcanzaba a leer.
  const [quoteEditorError, setQuoteEditorError] = useState('');
  useEffect(() => { if (!quoteEditorOpen) setQuoteEditorError(''); }, [quoteEditorOpen]);
  const [isSharingQuote, setIsSharingQuote] = useState(false);
  const [reportOpen, setReportOpen] = useState(Boolean(initialReport));
  const [reportReason, setReportReason] = useState('');
  const [reportDetail, setReportDetail] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [reportSuccessOpen, setReportSuccessOpen] = useState(false);
  const [modificationOpen, setModificationOpen] = useState(false);
  const [modificationForm, setModificationForm] = useState(null);
  const [modificationSubmitting, setModificationSubmitting] = useState(false);
  const [modificationError, setModificationError] = useState('');
  // Respuestas a una modificación pendiente: el comprador la cancela o la tienda mantiene la original.
  const [isCancellingModification, setIsCancellingModification] = useState(false);
  const [keepOriginalOpen, setKeepOriginalOpen] = useState(false);
  const [keepOriginalReason, setKeepOriginalReason] = useState('');
  const [keepOriginalError, setKeepOriginalError] = useState('');
  const [isKeepingOriginal, setIsKeepingOriginal] = useState(false);
  // Lo que pide confirmar antes: 'cancelarCambio' o 'eliminar'.
  const [confirmar, setConfirmar] = useState('');
  // Enlace para compartir, cuando el navegador no deja copiarlo.
  const [enlace, setEnlace] = useState('');

  // La miniatura de la burbuja no alcanza para revisar una pieza: el vendedor necesita
  // ver el detalle y a veces guardarse la foto. Se abre a pantalla completa con opcion
  // de descarga.
  const [viewerImage, setViewerImage] = useState(null);
  const [selectedImageFile, setSelectedImageFile] = useState(null);
  const [selectedImagePreview, setSelectedImagePreview] = useState(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef(null);

  // Lo que pidio el comprador sale de la solicitud guardada en el backend (`solicitud`). Antes
  // se releia el texto del chat y, mientras cargaban los mensajes o si no calzaba la regex, la
  // condicion caia en "Retiro en tienda" aunque se hubiera pedido envio dentro de la comuna.
  const [solicitud, setSolicitud] = useState(quote?.solicitud || null);
  const requested = useMemo(
    () => resolveQuoteRequest(solicitud, messages, quote?.ultimoMensaje),
    [solicitud, messages, quote?.ultimoMensaje],
  );
  // 19-oct: la tienda ve la misma ficha del vehículo que en un pedido (VehicleSheet).
  const requestedVehicleSheet = useMemo(() => vehicleSheetFromQuoteRequest(requested), [requested]);
  // 19-oct: la modificación también necesita el chasis. Con la misma patente de la solicitud no se
  // vuelve a consultar; con otra se consulta y, si no trae chasis, se pide.
  const modificationVehicleCheck = useQuoteVehicleCheck(modificationForm?.chassis || '', {
    known: [{ patente: requested.requestedPlate, chasis: requested.requestedChassis }],
    enabled: mode === 'buyer' && modificationOpen,
  });

  const [unitPrice, setUnitPrice] = useState('');
  const [discount, setDiscount] = useState('');
  const [availability, setAvailability] = useState('Stock disponible');
  // 28-nov: en una consulta por stock la tienda cotiza con su stock o por encargo, con los días en que llega.
  const stockQuery = isStockQueryConversation(quote);
  const [encargo, setEncargo] = useState(true);
  const [encargoDias, setEncargoDias] = useState('');
  const [deliveryTerms, setDeliveryTerms] = useState('');
  const [deliveryCost, setDeliveryCost] = useState('');
  const [warranty, setWarranty] = useState('3 meses');
  const [validity, setValidity] = useState('Valida por 24 horas');
  const [responseNotes, setResponseNotes] = useState('');
  // Los metodos de la TIENDA de esta conversacion. El respaldo a `user.shippingMethods` solo
  // vale para el vendedor (es su propia tienda): para un comprador que ademas vende eran los
  // metodos de su tienda, no los de la que cotiza.
  const storeShippingMethods = quote?.sellerShippingMethods || (mode === 'seller' ? user?.shippingMethods : '');
  const localShippingCost = useMemo(() => {
    const methods = parseShippingMethods(storeShippingMethods);
    const localMethod = methods.find((method) => resolveShippingService(method).name === 'Envío dentro de la comuna');
    return shippingMethodCost(localMethod);
  }, [storeShippingMethods]);
  // Metodos de envio de la tienda para el popup de "Solicitar modificación".
  const modificationShippingOptions = useMemo(() => {
    const methods = parseShippingMethods(storeShippingMethods);
    const names = methods.map((method) => QUOTE_SHIPPING_LABELS[shippingCodeFromText(method)]).filter(Boolean);
    return [...new Set(names.length ? names : QUOTE_DELIVERY_OPTIONS)];
  }, [storeShippingMethods]);
  const quoteShippingCost = shippingCostOfQuote(activeQuote);
  const isLocalDelivery = shippingCodeFromText(deliveryTerms) === 'DENTRO_DE_LA_COMUNA';

  useEffect(() => {
    const current = quote?.cotizacion;
    setLocalQuote(current || null);
    setUnitPrice(String(current?.precioUnitario ?? current?.precio ?? ''));
    setDiscount(String(current?.descuento ?? ''));
    setAvailability(current?.disponibilidad || 'Stock disponible');
    setEncargo(current ? Boolean(current.tiempoEncargoDias) : true);
    setEncargoDias(current?.tiempoEncargoDias ? String(current.tiempoEncargoDias) : '');
    setWarranty(current?.garantia || '3 meses');
    setValidity(current?.vigencia || 'Valida por 24 horas');
    setResponseNotes(current?.notas || '');
  }, [quote]);

  // Aparte del efecto anterior: la solicitud se relee cada 8 s y, con todo junto, una
  // modificación del comprador borraba el precio y el descuento que la tienda estaba tipeando.
  useEffect(() => {
    // La condicion es SIEMPRE la que pidio el comprador, tambien si ya habia una cotizacion:
    // si pidio una modificacion, la cotizacion editada debe tomar el metodo nuevo. Antes una
    // cotizacion guardada como "Retiro en tienda" le ganaba a cualquier solicitud posterior.
    setDeliveryTerms(
      requested.hasRequestedDeliveryTerms
        ? requested.requestedDeliveryTerms
        : deliveryTermsLabel(quote?.cotizacion?.condicionesEntrega) || ''
    );
    setDeliveryCost(requested.requestedShippingCode === 'DENTRO_DE_LA_COMUNA' && localShippingCost ? String(localShippingCost) : '');
  }, [quote, requested.requestedDeliveryTerms, requested.hasRequestedDeliveryTerms, requested.requestedShippingCode, localShippingCost]);

  useEffect(() => {
    setSolicitud(quote?.solicitud || null);
    if (!quote?.id) return undefined;
    let cancelled = false;
    getQuoteRequestApi(quote.id)
      .then((current) => { if (!cancelled && current) setSolicitud(current); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [quote?.id, quote?.solicitud]);

  useEffect(() => {
    if (!quote) return undefined;
    let cancelled = false;
    setIsLoadingMessages(true);
    Promise.all([getConversationMessagesApi(quote.id), markConversationReadApi(quote.id).catch(() => null)])
      .then(([items]) => {
        if (!cancelled) {
          setMessages(Array.isArray(items) ? items : []);
          onMarkedRead?.(quote.id);
        }
      })
      .catch((error) => !cancelled && setStatusMessage({ type: 'error', text: error.message || 'No se pudo cargar la conversación.' }))
      .finally(() => !cancelled && setIsLoadingMessages(false));
    return () => { cancelled = true; };
  }, [quote, onMarkedRead]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!quote?.id) return undefined;
    const refreshQuoteDocument = () => {
      getConversationQuoteApi(quote.id)
        .then((current) => {
          if (current) setLocalQuote(current);
        })
        .catch(() => {});
      getQuoteRequestApi(quote.id)
        .then((current) => {
          if (current) setSolicitud(current);
        })
        .catch(() => {});
      // Los mensajes solo se cargaban al abrir: la solicitud de modificación del comprador o la
      // respuesta de la tienda no aparecían hasta reabrir el chat.
      getConversationMessagesApi(quote.id)
        .then((items) => {
          if (Array.isArray(items)) {
            setMessages((previous) => (
              previous.length === items.length && previous[previous.length - 1]?.id === items[items.length - 1]?.id
                ? previous
                : items
            ));
          }
        })
        .catch(() => {});
    };
    const interval = window.setInterval(() => { if (!document.hidden) refreshQuoteDocument(); }, 8000);
    return () => window.clearInterval(interval);
  }, [quote?.id]);

  const quantity = quantityFromLabel(requested.requestedQty);
  const subtotal = (Number(unitPrice) || 0) * quantity;
  const normalizedDiscount = Number(discount) || 0;
  const finalPrice = Math.max(0, subtotal - normalizedDiscount);
  const participantName = quote.otroParticipanteNombre || (mode === 'buyer' ? 'Tienda RepuesTop' : 'Cliente RepuesTop');
  const productName = quote.productoNombre || 'Producto consultado';
  const productImage = resolveMediaUrl(quote.productoImagenUrl);
  // La sesión no siempre trae `storeName` (pruebas E2E en dev, 5-oct: la tienda veía "Mi tienda
  // RepuesTop" en su propia cotización); los datos de la tienda ya cargados sí lo tienen.
  const storeName = mode === 'buyer'
    ? participantName
    : (storeDetails?.nombre || storeDetails?.storeName || user?.storeName || 'Mi tienda RepuesTop');
  const buyerName = mode === 'seller' ? participantName : (user?.userName || user?.nombre || 'Cliente RepuesTop');
  const participantPhoto = resolveMediaUrl(quote.otroParticipanteFotoUrl);
  // El logo va al PDF de la cotización, así que se agotan todos los campos donde
  // el backend o el usuario pueden entregarlo antes de caer en el placeholder.
  const rawStoreLogo = mode === 'buyer'
    ? (quote?.otroParticipanteFotoUrl || quote?.proveedorLogoUrl || quote?.sellerLogoUrl || quote?.tiendaLogoUrl || quote?.logoUrl || quote?.proveedorFotoUrl || quote?.logoTienda || quote?.imagenUrl || activeQuote?.proveedorLogoUrl || activeQuote?.logoUrl || user?.logoUrl || user?.userProfileUrl || user?.storeLogoUrl)
    : (user?.logoUrl || user?.userProfileUrl || user?.storeLogoUrl || user?.avatarUrl || quote?.proveedorLogoUrl || quote?.otroParticipanteFotoUrl || quote?.sellerLogoUrl || quote?.tiendaLogoUrl || quote?.logoUrl || activeQuote?.proveedorLogoUrl || activeQuote?.logoUrl);
  const storePhoto = resolveMediaUrl(rawStoreLogo);
  const myPhoto = resolveMediaUrl(user?.userProfileUrl || user?.logoUrl || user?.storeLogoUrl || user?.avatarUrl);
  const expired = activeQuote ? isQuoteExpired(activeQuote) : false;
  const imageCount = messages.filter((message) => message.imagenUrl).length;
  /**
   * El comprador no escribe hasta que el vendedor entra al hilo. Es la misma regla que
   * la app (`quote-chat.tsx:218`): sin esto el comprador puede llenar la conversacion
   * antes de que haya alguien del otro lado.
   *
   * Adjuntar fotos SI se permite desde el inicio, igual que en la app: al pedir la
   * cotizacion muchas veces hay que mostrar la pieza.
   */
  const sellerHasReplied = messages.some((message) => (
    String(message.emisorId ?? message.autorId ?? '') !== String(user?.userId ?? user?.id ?? '')
  ));
  const closed = quote.estado === 'CERRADA';
  // Ya se compro: el backend manda el pedido pagado que salio de esta cotizacion
  // (`ConversacionResponseDTO.pedidoCotizacionId`). Desde ahi no se ofrece "Revisar y pagar",
  // que hacia creer que faltaba pagar, sino ir a la compra.
  const purchasedOrderId = quote.pedidoCotizacionId ?? null;
  const purchased = mode === 'buyer' && purchasedOrderId != null;
  // Vencida o cerrada, el hilo deja de admitir mensajes: no tiene sentido negociar
  // sobre una oferta que ya no se puede pagar. El backend ya bloquea la CERRADA; la
  // vencida se decide aca, que es donde se interpreta `vigencia`.
  const chatLocked = closed || expired;
  // El comprador pidió una modificación y la tienda aún no responde: la cotización se ve pero
  // no se puede pagar (el backend también la rechaza en el checkout).
  const paused = !closed && isQuotePaused(solicitud, activeQuote);
  const modification = solicitud?.modificacion || null;
  const requestChanges = paused ? quoteRequestChanges(solicitud) : [];
  const canWriteText = !chatLocked && (mode === 'seller' || Boolean(activeQuote) || sellerHasReplied);
  const canAttach = !chatLocked && imageCount < MAX_CHAT_IMAGES;
  const documentName = quoteDocumentFilename(quote.id);
  const openProduct = () => navigate(productPath({ id: quote.productoId, titulo: productName }));
  const openStore = () => {
    if (!storeId) return;
    navigate(storePath({ id: storeId, nombre: storeName }));
  };
  const openHelp = () => {
    navigate(helpCategoryPath('cotizaciones'));
  };

  const submitReport = async (event) => {
    event.preventDefault();
    if (!reportReason || isSubmittingReport) return;
    setIsSubmittingReport(true);
    try {
      // Antes esto creaba un ticket de soporte con motivo "Reporte de chat: ..."
      // como truco para que el backend lo replicara a la tabla real de reportes
      // por coincidencia de texto (frágil: si el texto no calzaba exacto, el
      // reporte no quedaba registrado ahí). Ahora usa el endpoint que ya existía
      // para esto, que crea el reporte directo y resuelve quién es el reportado
      // a partir de la conversación.
      await reportConversationApi(quote.id, {
        motivo: reportReason,
        descripcion: reportDetail.trim() || `Reporte por el motivo: ${reportReason}`,
      });
      setReportReason('');
      setReportDetail('');
      setReportOpen(false);
      setReportSuccessOpen(true);
    } catch (error) {
      setStatusMessage({ type: 'error', text: error.message || 'No se pudo enviar el reporte.' });
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const resolveStoreDetails = async () => {
    if (storeDetails) return storeDetails;
    if (storeInfo) {
      const adapted = adaptStore(storeInfo);
      setStoreDetails(adapted);
      return adapted;
    }
    if (!storeId) return null;
    try {
      const raw = mode === 'seller'
        ? await getSellerStoreApi(storeId)
        : await getStoreProfileApi(storeId).catch(() => getSellerStoreApi(storeId));
      if (raw) {
        const adapted = adaptStore(raw);
        setStoreDetails(adapted);
        return adapted;
      }
    } catch {}
    return null;
  };

  const createDocumentBlob = async () => {
    const details = await resolveStoreDetails();
    return buildQuotePdfBlob({
      conversationId: quote.id,
      quote: activeQuote,
      productName,
      storeName: details?.nombre || details?.storeName || storeName,
      storeTaxId: details?.rut || details?.taxId || (mode === 'seller' ? user?.taxId : ''),
      storeGiro: details?.tipo || details?.giro || details?.especialidad || '',
      storeAddress: details?.direccion || details?.address || '',
      storeCity: details?.ciudad || [details?.comuna, details?.region].filter(Boolean).join(', ') || '',
      storePhone: details?.telefono || details?.phone || (mode === 'seller' ? (user?.phone || user?.telefono) : ''),
      storeEmail: details?.email || (mode === 'seller' ? user?.email : ''),
      storeHours: details?.horario || details?.hours || '',
      buyerName,
      // Corto para que quepa en la línea "Vehículo:" del PDF: "BBCL12 · VIN 9BWZZZ377VT004251".
      vehicleConsulted: [
        requested.requestedPlate,
        requested.requestedChassis ? `VIN ${requested.requestedChassis}` : '',
      ].filter(Boolean).join(' · '),
      storeLogoUrl: details?.logoUrl || storePhoto,
    });
  };

  const viewDocument = async () => {
    if (!activeQuote) return;
    const previewWindow = window.open('', '_blank');
    try {
      const url = URL.createObjectURL(await createDocumentBlob());
      if (previewWindow) previewWindow.location.href = url;
      else window.open(url, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      previewWindow?.close();
      setStatusMessage({ type: 'error', text: error.message || 'No se pudo generar la cotización.' });
    }
  };

  // "Compartir cotizacion" (5-oct): comparte un enlace del Market para ver o descargar el PDF, no
  // un archivo. Con la hoja de compartir del sistema si existe; si no, copia el enlace.
  const shareQuoteLink = async () => {
    if (!activeQuote || isSharingQuote) return;
    setIsSharingQuote(true);
    try {
      const { url } = await createQuoteShareLinkApi(quote.id);
      const title = `Cotización · ${productName}`;
      if (navigator.share) {
        try {
          await navigator.share({ title, text: `${title} en RepuesTop`, url });
          return;
        } catch (shareError) {
          if (shareError?.name === 'AbortError') return;
        }
      }
      try {
        await navigator.clipboard.writeText(url);
        setStatusMessage({ type: 'success', text: 'Copiamos el enlace. Quien lo abra podrá ver y descargar el PDF.' });
      } catch {
        // Sin permiso de portapapeles (pruebas E2E en dev, 5-oct) el enlace ya existe: se muestra
        // para copiarlo a mano en vez del error crudo del navegador ("Failed to execute 'writeText'").
        setEnlace(url);
      }
    } catch (error) {
      setStatusMessage({ type: 'error', text: error.message || 'No se pudo crear el enlace de la cotización.' });
    } finally {
      setIsSharingQuote(false);
    }
  };

  const downloadDocument = async () => {
    if (!activeQuote) return;
    try {
      const url = URL.createObjectURL(await createDocumentBlob());
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = documentName;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setStatusMessage({ type: 'error', text: error.message || 'No se pudo descargar la cotización.' });
    }
  };

  const handleImageSelected = async (e) => {
    const original = e.target.files?.[0];
    if (!original) return;
    if (imageCount >= MAX_CHAT_IMAGES) {
      setStatusMessage({ type: 'error', text: `Esta conversación ya alcanzó el máximo de ${MAX_CHAT_IMAGES} imágenes.` });
      return;
    }
    // Se comprime ANTES de mirar el peso: una foto de celular pesa varios MB en crudo y
    // pasaria el tope solo por no estar redimensionada.
    const file = await compressImageFile(original);
    if (file.size > MAX_CHAT_IMAGE_BYTES) {
      setStatusMessage({ type: 'error', text: 'La imagen supera los 3 MB incluso comprimida. Prueba con otra.' });
      return;
    }
    setSelectedImageFile(file);
    const reader = new FileReader();
    reader.onload = () => setSelectedImagePreview(reader.result);
    reader.readAsDataURL(file);
  };

  const removeSelectedImage = () => {
    setSelectedImageFile(null);
    setSelectedImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const submitChatMessage = async (event) => {
    event.preventDefault();
    const text = chatMessage.trim();
    if (!text && !selectedImageFile) return;
    setIsSending(true);
    try {
      if (selectedImageFile) {
        setIsUploadingImage(true);
        const imageMsg = await uploadConversationImageApi(quote.id, selectedImageFile);
        setMessages((previous) => [...previous, imageMsg]);
        removeSelectedImage();
      }
      if (text) {
        const sent = await sendConversationMessageApi(quote.id, text);
        setMessages((previous) => [...previous, sent]);
        setChatMessage('');
      }
    } catch (error) {
      setStatusMessage({ type: 'error', text: error.message || 'No se pudo enviar el mensaje o imagen.' });
    } finally {
      setIsSending(false);
      setIsUploadingImage(false);
    }
  };

  // "Solicitar modificación" reabre el popup con el pedido ACTUAL (no el original) para
  // que el comprador lo ajuste. Antes solo precargaba el textarea del chat con una frase
  // fija, sin mostrar los datos que ya habia pedido ni dejar editarlos.
  const openModificationRequest = () => {
    // Parte en el metodo VIGENTE. Antes, si no calzaba el texto, tomaba la primera opcion
    // (casi siempre "Retiro en tienda") y la modificacion cambiaba el metodo sin querer.
    const matchedShipping = modificationShippingOptions.find(
      (option) => shippingCodeFromText(option) === requested.requestedShippingCode,
    );
    setModificationForm({
      quantity: quantityFromLabel(requested.requestedQty),
      shippingMethod: matchedShipping || '',
      chassis: requested.requestedPlate || requested.requestedChassis || '',
      vin: '',
      notes: requested.requestedNotes || '',
    });
    setModificationError('');
    setModificationOpen(true);
  };

  const updateModificationField = (field, value) => {
    setModificationForm((previous) => ({ ...previous, [field]: value }));
  };

  const submitModificationRequest = async (event) => {
    event.preventDefault();
    if (!modificationForm?.shippingMethod) {
      setModificationError('Selecciona el método de envío que necesitas.');
      return;
    }
    const nextQuantity = Number(modificationForm.quantity);
    if (!Number.isInteger(nextQuantity) || nextQuantity < 1 || nextQuantity > 999) {
      setModificationError('Ingresa cuántas unidades necesitas (entre 1 y 999).');
      return;
    }
    const currentVehicle = String(requested.requestedPlate || requested.requestedChassis || '').trim().toUpperCase();
    const nextVehicle = String(modificationForm.chassis || '').trim().toUpperCase();
    // 19-oct: la cotización necesita el chasis (patente que lo traiga o el chasis escrito).
    if (!nextVehicle) {
      setModificationError(QUOTE_VEHICLE_REQUIRED_MESSAGE);
      return;
    }
    const vin = String(modificationForm.vin || '').trim();
    const unchanged = nextQuantity === quantityFromLabel(requested.requestedQty)
      && shippingCodeFromText(modificationForm.shippingMethod) === requested.requestedShippingCode
      && nextVehicle === currentVehicle
      && !vin
      && String(modificationForm.notes || '').trim() === String(requested.requestedNotes || '').trim();
    if (activeQuote && unchanged) {
      setModificationError('Cambia al menos un dato para pedir una nueva cotización.');
      return;
    }
    setModificationSubmitting(true);
    setModificationError('');
    const vehicleState = await modificationVehicleCheck.resolve();
    if (vehicleState.needsVin && !vin) {
      setModificationError(QUOTE_CHASSIS_MISSING_MESSAGE);
      setModificationSubmitting(false);
      return;
    }
    try {
      // La modificacion reemplaza la solicitud guardada en el backend, que publica en el chat
      // la lista "Solicitud de cotización actualizada" con unidades, metodo y chasis.
      const saved = await sendQuoteRequestApi(quote.id, {
        cantidad: modificationForm.quantity,
        metodoEnvio: shippingCodeFromText(modificationForm.shippingMethod) || modificationForm.shippingMethod,
        // Una patente se manda como patente con su chasis (el de la consulta o, si no lo trae, el
        // escrito aparte); otro valor, como chasis.
        ...(vehicleState.plate
          ? { patente: vehicleState.plate, chasis: vehicleState.needsVin ? vin : vehicleState.chassis }
          : { patente: '', chasis: modificationForm.chassis }),
        nota: modificationForm.notes,
      });
      if (saved?.solicitud) setSolicitud(saved.solicitud);
      const refreshed = await getConversationMessagesApi(quote.id).catch(() => null);
      if (Array.isArray(refreshed)) setMessages(refreshed);
      setModificationOpen(false);
      onMarkedRead?.(quote.id);
      setStatusMessage({
        type: 'success',
        text: activeQuote
          ? 'Le avisamos a la tienda. El precio queda en pausa hasta que responda.'
          : 'Tu solicitud fue actualizada.',
      });
    } catch (error) {
      setModificationError(error.message || 'No se pudo enviar la modificación. Intenta nuevamente.');
    } finally {
      setModificationSubmitting(false);
    }
  };

  const refreshAfterModification = async (saved) => {
    if (saved?.solicitud) setSolicitud(saved.solicitud);
    const refreshed = await getConversationMessagesApi(quote.id).catch(() => null);
    if (Array.isArray(refreshed)) setMessages(refreshed);
    onMarkedRead?.(quote.id);
  };

  // El comprador retira su solicitud: la cotización original sale de la pausa.
  const cancelModification = async () => {
    if (isCancellingModification) return;
    setIsCancellingModification(true);
    try {
      await refreshAfterModification(await cancelQuoteModificationApi(quote.id));
      setStatusMessage({ type: 'success', text: 'Cancelaste el cambio. Ya puedes pagar el precio original.' });
    } catch (error) {
      setStatusMessage({ type: 'error', text: error.message || 'No se pudo cancelar la solicitud.' });
    } finally {
      setIsCancellingModification(false);
      setConfirmar('');
    }
  };

  // La tienda no hará el cambio: mantiene su cotización, con un motivo para el comprador.
  const submitKeepOriginal = async (event) => {
    event.preventDefault();
    if (!keepOriginalReason.trim()) {
      setKeepOriginalError('Cuéntale al cliente por qué mantienes tu precio.');
      return;
    }
    setIsKeepingOriginal(true);
    setKeepOriginalError('');
    try {
      await refreshAfterModification(await keepOriginalQuoteApi(quote.id, keepOriginalReason));
      setKeepOriginalOpen(false);
      setKeepOriginalReason('');
      setStatusMessage({ type: 'success', text: 'Mantuviste tu precio. Le avisamos al cliente.' });
    } catch (error) {
      setKeepOriginalError(error.message || 'No se pudo completar la acción. Intenta nuevamente.');
    } finally {
      setIsKeepingOriginal(false);
    }
  };

  const submitQuote = async (event) => {
    event.preventDefault();
    if (finalPrice <= 0) {
      setQuoteEditorError('Ingresa un precio por unidad válido.');
      return;
    }
    setIsSending(true);
    setStatusMessage(null);
    setQuoteEditorError('');
    try {
      if (!deliveryTerms) {
        setQuoteEditorError('Selecciona el método de envío de la cotización.');
        setIsSending(false);
        return;
      }
      const dias = Number.parseInt(encargoDias, 10);
      const porEncargo = stockQuery && encargo;
      if (porEncargo && (!Number.isFinite(dias) || dias < 1 || dias > 120)) {
        setQuoteEditorError('Indica en cuántos días llega la pieza (entre 1 y 120).');
        setIsSending(false);
        return;
      }
      // El backend fija el metodo y las unidades desde la solicitud y agrega la tarifa de la
      // tienda al envio dentro de la comuna ("(costo: $X)").
      const normalizedDelivery = deliveryTerms;
      const payload = {
        precio: finalPrice, cantidad: requested.requestedQty, disponibilidad: availability,
        condicionesEntrega: normalizedDelivery, precioUnitario: Number(unitPrice),
        descuento: Number(discount) || 0, precioFinal: finalPrice,
        garantia: warranty, vigencia: validity, notas: responseNotes,
        tiempoEncargoDias: porEncargo ? dias : null,
      };
      const saved = await onSendQuoteResponse?.(quote.id, payload);
      setLocalQuote(saved || { ...payload, id: activeQuote?.id || `local-${quote.id}`, createdAt: activeQuote?.createdAt || new Date().toISOString() });
      setQuoteDeleted(false);
      setQuoteEditorOpen(false);
      // La nueva cotización cierra la modificación pendiente: se relee la solicitud para quitar la pausa.
      getQuoteRequestApi(quote.id).then((current) => { if (current) setSolicitud(current); }).catch(() => {});
      setStatusMessage({ type: 'success', text: activeQuote ? 'Enviaste tu precio actualizado.' : 'Enviaste tu precio. El cliente ya puede verlo.' });
    } catch (error) {
      // 19-oct: el backend rechaza notas con telefono, correo, enlace, redes o RUT; su motivo
      // llega en `error.message` y es lo que el vendedor necesita leer.
      if (!yaSeAvisoDelPlan(error)) setQuoteEditorError(error.message || 'No se pudo guardar la cotización.');
    } finally {
      setIsSending(false);
    }
  };

  // Eliminar la cotizacion enviada (paridad con la app, useMessageDetail.requestDeleteQuote).
  const deleteQuote = async () => {
    if (isDeletingQuote || !activeQuote) return;
    setIsDeletingQuote(true);
    try {
      await deleteConversationQuoteApi(quote.id);
      setLocalQuote(null);
      setQuoteDeleted(true);
      setStatusMessage({ type: 'success', text: 'Eliminaste tu precio. Puedes enviar otro cuando quieras.' });
    } catch (error) {
      setStatusMessage({ type: 'error', text: error.message || 'No se pudo eliminar la cotización.' });
    } finally {
      setIsDeletingQuote(false);
      setConfirmar('');
    }
  };

  /**
   * El pago de la cotizacion vive en /checkout, junto con el del carrito: antes este
   * componente tenia su propia copia de direccion, documento tributario y llamada de
   * checkout. Los datos de display viajan en el state para pintar la vista al instante;
   * si se entra por URL directa, el checkout los recupera solo.
   */
  const goToQuoteCheckout = () => {
    navigate(checkoutPath({ cotizacion: quote.id }), {
      state: {
        quoteContext: {
          conversacionId: quote.id,
          productoId: quote.productoId,
          productoNombre: productName,
          productoCondicion: quote.productoCondicion,
          productoImagenUrl: productImage,
          proveedorId: storeId,
          tiendaNombre: storeName,
        },
      },
    });
  };

  return {
    activeQuote, storeId, storeName, participantName, participantPhoto, myPhoto, storePhoto, productName, productImage, documentName, now,
    solicitud, requested, requestedVehicleSheet, stockQuery, quoteShippingCost,
    closed, expired, paused, purchased, purchasedOrderId, chatLocked, canWriteText, canAttach, modification, requestChanges,
    messages, isLoadingMessages, imageCount, isSending, isUploadingImage, chatMessage, setChatMessage, submitChatMessage,
    fileInputRef, handleImageSelected, removeSelectedImage, selectedImageFile, selectedImagePreview, viewerImage, setViewerImage,
    statusMessage, setStatusMessage, confirmar, setConfirmar, enlace, setEnlace,
    openProduct, openStore, openHelp, viewDocument, downloadDocument, shareQuoteLink, isSharingQuote, goToQuoteCheckout,
    isCancellingModification, cancelModification, isDeletingQuote, deleteQuote,
    // Los formularios que se abren encima, cada uno con lo suyo.
    reporte: { abierto: reportOpen, abrir: setReportOpen, enviado: reportSuccessOpen, cerrarEnviado: () => setReportSuccessOpen(false), motivo: reportReason, setMotivo: setReportReason, detalle: reportDetail, setDetalle: setReportDetail, enviando: isSubmittingReport, enviar: submitReport },
    mantener: { abierto: keepOriginalOpen, abrir: (valor) => { setKeepOriginalError(''); setKeepOriginalOpen(valor); }, motivo: keepOriginalReason, setMotivo: setKeepOriginalReason, error: keepOriginalError, enviando: isKeepingOriginal, enviar: submitKeepOriginal },
    cambio: { abierto: modificationOpen, abrir: openModificationRequest, cerrar: () => setModificationOpen(false), datos: modificationForm, poner: updateModificationField, revision: modificationVehicleCheck, envios: modificationShippingOptions, error: modificationError, enviando: modificationSubmitting, enviar: submitModificationRequest },
    editor: {
      abierto: quoteEditorOpen, abrir: abrirEditor, error: quoteEditorError, enviar: submitQuote,
      unitPrice, setUnitPrice, discount, setDiscount, availability, setAvailability, encargo, setEncargo, encargoDias, setEncargoDias,
      deliveryTerms, setDeliveryTerms, deliveryCost, warranty, setWarranty, validity, setValidity, responseNotes, setResponseNotes,
      quantity, subtotal, normalizedDiscount, finalPrice, isLocalDelivery, localShippingCost,
    },
  };
}
