import React, { useEffect, useState } from 'react';
import {
  ArrowLeft, Check, CheckCircle2, ChevronDown, Clock, ExternalLink, FileCheck, FileText, FileUp,
  Info, KeyRound, Loader2, Lock, MessageCircle, PackageCheck, RotateCcw, Send, ShieldAlert, Star,
  Store, ThumbsDown, Timer, Truck, User, Wallet, XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { NO_RETURN_CLAIM_MESSAGE, isNoReturnProduct } from '../utils/noReturnProducts';
import { resolveMediaUrl, startSellerChatApi, getShippingReceiptUrlApi } from '../services/api';
import { activeOrderItems, courierDisplayName, isCancelledItem, orderDeliverySummary, orderDisplayCode, subOrderDeliveryLabel, subOrderDeliveryMethod } from '../data/orderIdentity';
import { buyerClaimState, buyerStoreClaimState, getControlledOrderAction, isStorePickupOrder, normalizeOrderStatus, orderPaymentWindow, sellerClaimState, orderAllowsChat } from '../data/orderStatusFlow';
import { buyerCaseChatPath, currentPathForBack, sellerCaseChatPath } from '../routes/paths';
import ConfirmDialog from './ConfirmDialog';
import SaleReceiptModal from './SaleReceiptModal';
import SaleReceiptViewerModal from './SaleReceiptViewerModal';
import { CreditNoteHeaderButton } from './CreditNoteModal';
import OrderRefundsMenu from './OrderRefundsMenu';
import OrderSupportButton from './OrderSupportButton';
import EncargoTimeNotice from './EncargoTimeNotice';
import { RepuestinAvatar } from './assistant/AssistantBits';
import CalificarCompra from './pedido/CalificarCompra';
import CancelarVenta from './pedido/CancelarVenta';
import DespacharPedido from './pedido/DespacharPedido';
import ElegirTiendaChat from './pedido/ElegirTiendaChat';
import PaquetePedido from './pedido/PaquetePedido';
import ProductoPedido from './pedido/ProductoPedido';
import ReclamarCompra from './pedido/ReclamarCompra';
import { FotoVista, Aviso, Estado, Etapas, Palabra } from './vista';
import useSellerChecklist from '../hooks/useSellerChecklist';
import { cancellationReasonLabel, cancellationReasonHint } from '../data/cancellationReason';
import { estadoPedido, etapasPedido } from '../data/etapasPedido';
import { FLOW_REFUND_NOTICE } from '../data/refundStatus';
import { claimReasonPairs } from '../data/claimReason';
import { carrierTracking } from '../data/carrierTracking';
import { fundsReleaseNotice, orderDeadlineParams, storeAutoCloseNotice } from '../data/orderDeadlines';
import { buildOrderPackages } from '../utils/orderPackages';
import { encargoFecha } from '../utils/inquiry';
import TalleresSugeridos from './talleres/TalleresSugeridos';
import '../styles/vista-perfil.css';
import '../styles/vista-pedidos.css';

// Motivos de reclamo que se le ofrecen al COMPRADOR segun en que punto va el pedido.
// Misma logica que `orderClaimOptions` (rama comprador) de `HelpContactForm`: el codigo
// viaja como `motivo` y el backend lo copia a `Mediacion.motivo`. Los textos son unicos y
// viven en `src/data/claimReason.js`.
function buyerClaimReasons(normStatus, isStorePickup) {
  const status = String(normStatus || '').toUpperCase();
  if (['PENDIENTE', 'PAGADO', 'EN_PREPARACION'].includes(status)) {
    return claimReasonPairs('wrong_purchase', 'delay_preparation', 'other');
  }
  if (['ENVIADO', 'LISTO_PARA_RETIRO', 'DISPATCHED'].includes(status)) {
    return isStorePickup
      ? claimReasonPairs('store_closed', 'refused_delivery', 'no_contact', 'other')
      : claimReasonPairs('not_received', 'other');
  }
  return claimReasonPairs('incompatible', 'defective', 'wrong_product', 'buyer_remorse', 'other');
}

function formatCLP(value) {
  return `$${Number(value || 0).toLocaleString('es-CL')}`;
}

function formatDate(value) {
  if (!value) return 'Fecha no especificada';
  return new Date(value).toLocaleDateString('es-CL', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Los 5 hitos y los textos por rol de la app (`mobile/components/orders/OrderTimeline.tsx`). `PENDIENTE` cubre PAGADO y
// PENDIENTE; `ENTREGADO` es la recepción confirmada y `FINALIZADO` el cierre con fondos liberados.
function buildTimelineSteps(isStorePickup, isSeller, encargo = null) {
  const pick = (buyer, seller) => (isSeller ? seller : buyer);
  // 28-nov: reserva por encargo (consulta por stock). Mismos 5 pasos, contados para que el comprador sepa que
  // reservó la pieza y que la tienda la manda a pedir.
  if (encargo) {
    const llega = encargo.fecha ? `Llega aprox. el ${encargo.fecha}.` : `Llega en aprox. ${encargo.dias} días desde el pago.`;
    return [
      { key: 'PENDIENTE',
        label: 'Reserva',
        description: pick('Tu pago quedó como reserva. La tienda va a mandar a pedir la pieza a su proveedor.', 'El comprador pagó la reserva. Manda a pedir la pieza y confirma el pedido.') },
      { key: 'EN_PREPARACION',
        label: 'Pieza pedida',
        description: pick(`La tienda ya mandó a pedir tu repuesto. ${llega}`, `Despáchala o déjala lista para retiro cuando llegue. ${llega}`) },
      { key: 'ENVIADO',
        label: isStorePickup ? 'Por retirar' : 'En camino',
        description: isStorePickup
          ? pick('Tu repuesto llegó a la tienda. Dicta tu código de retiro al retirarlo.', 'El cliente ya puede retirar en tu local. Pídele su código de retiro al entregarlo.')
          : 'Tu repuesto llegó y está en tránsito al destino.' },
      { key: 'ENTREGADO', label: 'Recibido',
        description: pick('Confirmaste la recepción del repuesto.', 'El cliente confirmó la recepción del pedido.') },
      { key: 'FINALIZADO',
        label: 'Terminado',
        description: pick('¡Gracias por comprar en RepuesTop!', 'Fondos liberados para su liquidación.') },
    ];
  }
  return [
    { key: 'PENDIENTE',
      label: pick('Pago', 'Por confirmar'),
      description: pick('Tu pago ha sido procesado de forma segura.', 'El pago del comprador está asegurado.') },
    { key: 'EN_PREPARACION',
      label: 'Preparación',
      description: pick('El vendedor está empaquetando tus repuestos.', 'Empaqueta los repuestos y registra el envío.') },
    { key: 'ENVIADO',
      label: isStorePickup ? 'Por retirar' : 'En camino',
      description: isStorePickup
        ? pick('Puedes pasar a buscar tu repuesto a la tienda. Dicta tu código de retiro al retirarlo.', 'El cliente ya puede retirar en tu local. Pídele su código de retiro al entregarlo.')
        : 'El paquete está en tránsito al destino.' },
    { key: 'ENTREGADO', label: 'Recibido',
      description: pick('Confirmaste la recepción del repuesto.', 'El cliente confirmó la recepción del pedido.') },
    { key: 'FINALIZADO',
      label: 'Terminado',
      description: pick('¡Gracias por comprar en RepuesTop!', 'Fondos liberados para su liquidación.') },
  ];
}

// Mientras hay un caso postventa VIVO (reclamo abierto o mediacion en curso) la barra cuenta ese
// caso: pago, reclamo, mediador y resolucion. Resuelto -- por el mediador o porque el comprador lo
// dio por cerrado con la tienda --, la barra vuelve a los estados del pedido para que nadie se
// pierda en que va la compra (entregado, finalizado...). Mismo criterio que `TimelineStatus` de la app.
const CLAIM_TIMELINE_STEPS = {
  buyer: [
    { key: 'CASO_PAGO', label: 'Pago confirmado', description: 'Tu pago fue procesado y queda protegido mientras se resuelve el caso.' },
    { key: 'CASO_RECLAMO', label: 'Reclamo abierto', description: 'Abriste un reclamo y lo estás conversando con la tienda en el chat del caso.' },
    { key: 'CASO_MEDIACION', label: 'En mediación', description: 'Un mediador de RepuesTop revisa el reclamo, las evidencias y la conversación de ambas partes.' },
    { key: 'CASO_RESUELTO', label: 'Resuelto', description: 'Cuando el caso se resuelva, esta barra vuelve a mostrar el estado de tu pedido.' },
  ],
  seller: [
    { key: 'CASO_PAGO', label: 'Venta cobrada', description: 'El pago del comprador está asegurado mientras se resuelve el caso.' },
    { key: 'CASO_RECLAMO', label: 'Reclamo abierto', description: 'El comprador abrió un reclamo: respóndele en el chat del caso.' },
    { key: 'CASO_MEDIACION', label: 'En mediación', description: 'Un mediador de RepuesTop revisa el reclamo, las evidencias y la conversación de ambas partes.' },
    { key: 'CASO_RESUELTO', label: 'Resuelto', description: 'Cuando el caso se resuelva, esta barra vuelve a mostrar el estado de la venta.' },
  ],
};

// Para el comprador, pagado ya es «la tienda lo está preparando», igual que en la lista.
function getTimelineIndex(status, pagadoAvanza) {
  const norm = String(status || '').toUpperCase();
  if (norm === 'EN_PREPARACION' || norm === 'PREPARING' || (pagadoAvanza && norm === 'PAGADO')) return 1;
  if (norm === 'ENVIADO' || norm === 'SENT') return 2;
  if (norm === 'ENTREGADO' || norm === 'RECEIVED') return 3;
  if (norm === 'FINALIZADO' || norm === 'FINISHED') return 4;
  return 0; // PENDIENTE / PAGADO
}

/**
 * El detalle de una compra o una venta, dentro de la cuenta: Estado → Entrega → Productos → Pago → ¿Problemas?
 * Con varias tiendas, cada una trae su entrega, sus productos y sus acciones, porque avanzan por separado.
 */
export default function OrderDetailView({
  order,
  mode = 'buyer',
  sellerId,
  userId,
  onClose,
  onUpdateStatus,
  onRetryPayment,
  onCancelBuyerSubOrder,
  onCancelSellerOrder,
  onRegisterDispatch,
  onRegisterSaleReceipt,
  onDeclareDelivery,
  onDisputeDeclaredDelivery,
  onCreateClaim,
  onOpenDispute,
  autoOpenRating = false,
  onRatingPromptShown,
  onOrderRated,
  readOnly = false,
  // H59 fase 5: comprador suspendido; conserva su postventa pero no califica.
  ratingDisabled = false,
}) {
  const rawStatus = order?.estado || order?.status || 'PENDIENTE';
  const normStatus = String(rawStatus).toUpperCase();
  const [isUpdating, setIsUpdating] = useState(false);
  // Clave del paquete cuya dirección se acaba de copiar (sección Entrega).
  const [copiedPackage, setCopiedPackage] = useState('');
  const [pickupPin, setPickupPin] = useState('');
  const [statusError, setStatusError] = useState('');
  const [isRetryingPayment, setIsRetryingPayment] = useState(false);
  const [retryError, setRetryError] = useState('');
  // La tienda que el comprador esta cancelando. Es por suborden, asi que hay que saber
  // CUAL, no solo que se pulso "cancelar".
  const [storeToCancel, setStoreToCancel] = useState(null);
  const [isCancellingStore, setIsCancellingStore] = useState(false);
  const [storeCancelError, setStoreCancelError] = useState('');
  const [confirmStatusAdvance, setConfirmStatusAdvance] = useState(false);
  // La tienda cuya recepcion/finalizacion el comprador esta confirmando. Igual que la
  // cancelacion: es por subordén, asi que hay que saber CUAL y no solo que se pulso.
  const [storeToAdvance, setStoreToAdvance] = useState(null);
  const [isAdvancingStore, setIsAdvancingStore] = useState(false);
  const [storeAdvanceError, setStoreAdvanceError] = useState('');
  const [now, setNow] = useState(Date.now());

  // La ventana de veto de 48 horas: el vendedor declaro que un courier externo ya entrego el
  // pedido, y el comprador confirma o vetea desde el propio banner del bloque -no hay un modal
  // aparte, porque el contexto ya es claro (el vendedor acaba de avisar) y pedirle que lo
  // retipee en un formulario es friccion de mas sobre un caso que ya esta resuelto en su
  // cabeza. `busyDeliveryVetoId` es por tienda: solo esa se deshabilita mientras la accion
  // esta en vuelo.
  const [busyDeliveryVetoId, setBusyDeliveryVetoId] = useState(null);
  // `{ blockId, message } | null`: el error va con SU tienda, porque `busyDeliveryVetoId` ya
  // se limpio para cuando hay que mostrarlo y de otra forma no habria como saber a cual de los
  // bloques le pertenece.
  const [deliveryVetoError, setDeliveryVetoError] = useState(null);
  const [showStoreChatPicker, setShowStoreChatPicker] = useState(false);
  const [chatStoreId, setChatStoreId] = useState(null);
  const [chatStartError, setChatStartError] = useState('');
  const [isDeclaringDelivery, setIsDeclaringDelivery] = useState(false);
  const [declareDeliveryError, setDeclareDeliveryError] = useState('');

  // Modal de reclamo del comprador ("¿Tienes un reclamo?"). Abre una disputa
  // (`PedidoPostVentaSupport.crearReclamo`): el pedido queda "En disputa" y arranca el chat
  // con la tienda. Es un reclamo libre -- motivo + descripcion --, a diferencia del veto de
  // entrega declarada, que ya trae el motivo fijo.
  const [showClaimModal, setShowClaimModal] = useState(false);
  // O71b (pruebas de lanzamiento, 27-sep): la tienda del reclamo ({ id, name, estado, entregadoAt,
  // pickup }). En un pedido de varias el comprador la elige desde el bloque de esa tienda.
  const [claimStore, setClaimStore] = useState(null);
  // Tienda cuyo reclamo espera la advertencia de "producto electrico sin devolucion"
  // (`undefined` = sin advertencia abierta; `null` = el pedido completo).
  const [noReturnClaimBlock, setNoReturnClaimBlock] = useState(undefined);
  const [claimIsNoReturn, setClaimIsNoReturn] = useState(false);

  const [showSellerCancelModal, setShowSellerCancelModal] = useState(false);
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  // Envío dentro de la comuna: cambia los plazos que se le anuncian al comprador.
  const isLocalDispatch = order?.tipoEnvio === 'local_delivery';

  // Boleta de venta. El modal (SaleReceiptModal) se abre al confirmar el pedido (obligatoria)
  // o desde la sección "Despachar a" para cargarla en un pedido ya confirmado / histórico
  // (`receiptUploadOnly`, sin disparar la transición de estado).
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [receiptUploadOnly, setReceiptUploadOnly] = useState(false);
  // El visor de la boleta ya cargada (`SaleReceiptViewerModal`): guarda de que tienda es,
  // porque en un carrito de varias el comprador pide la de cada subordén.
  const [receiptViewer, setReceiptViewer] = useState(null);
  // O87 (pruebas de lanzamiento, 27-sep): comprobante de envío que subió la tienda. O90: es de
  // cada tienda, así que la carga y el error guardan de qué bloque son (`proveedorId`).
  const [shippingReceiptLoadingId, setShippingReceiptLoadingId] = useState(null);
  const [shippingReceiptError, setShippingReceiptError] = useState(null);

  // Buyer Rating Modal State (A4)
  const [showRatingModal, setShowRatingModal] = useState(false);
  // La tienda que se esta calificando. La nota es POR TIENDA: con dos vendedores, una sola
  // estrella no dice a cual se le puso.
  const [storeToRate, setStoreToRate] = useState(null);

  // Cuando el pedido se marca recibido desde la lista, el padre abre este detalle y avisa para ofrecer la calificación.
  useEffect(() => {
    if (!autoOpenRating) return;
    setShowRatingModal(true);
    onRatingPromptShown?.();
  }, [autoOpenRating, onRatingPromptShown]);

  // El reloj corre por minuto solo mientras haya un plazo de pago que mostrar.
  const showsPaymentWindow = mode !== 'seller' && normStatus === 'PENDIENTE' && Boolean(onRetryPayment);
  useEffect(() => {
    if (!showsPaymentWindow) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, [showsPaymentWindow]);

  // Pasos 1 y 2 de "Confirmar pedido" (stock/entrega y compatibilidad). Solo el vendedor
  // recibe `checklistVendedor`; en el comprador queda vacio y no cambia nada.
  const sellerChecklist = useSellerChecklist(order);

  if (!order) return null;

  const isSeller = mode === 'seller';
  // Solo el comprador paga, y solo mientras el pedido siga sin pagarse.
  const canRetryPayment = !isSeller && normStatus === 'PENDIENTE' && Boolean(onRetryPayment);
  const paymentWindow = canRetryPayment ? orderPaymentWindow(order, now) : null;
  // Hasta que la tienda despacha. Despues ya no es cancelar, es devolver -- que es otro
  // flujo-. Es la misma ventana que usan Falabella ("En preparacion") y Mercado Libre
  // (hasta que el vendedor despacha).
  //
  // Se mide contra el estado de SU suborden y no contra el del pedido: que la otra tienda
  // ya haya despachado no tiene nada que ver con esta compra. Sin suborden -pedido de una
  // sola tienda, o historico sin la fila- se cae al estado del pedido.
  const CANCELLABLE_BY_BUYER = ['PENDIENTE', 'PAGADO', 'EN_PREPARACION'];
  const canBuyerCancelStore = (seller) => {
    // `seller.id` se cae al NOMBRE de la tienda cuando el item no trae `proveedorId`, y
    // ese nombre no sirve como id en el endpoint. Sin id real no se ofrece el boton.
    if (isSeller || !onCancelBuyerSubOrder) return false;
    if (!Number.isFinite(Number(seller?.id))) return false;
    const estado = String(seller.subOrder?.estado || normStatus || '').toUpperCase();
    // Reserva por encargo: con la pieza ya pedida, solo si no llegó en el plazo más el margen (el backend lo exige).
    if (order.encargo && estado === 'EN_PREPARACION' && order.encargoCancelableDesde
      && Date.now() < new Date(order.encargoCancelableDesde).getTime()) return false;
    return CANCELLABLE_BY_BUYER.includes(estado);
  };
  // Confirmar la recepcion y finalizar, POR TIENDA. Antes el comprador cerraba el pedido
  // completo de una vez: confirmaba la recepcion de las dos tiendas aunque solo le hubiera
  // llegado una. Ahora cada bloque mueve su propia subordén y el estado del pedido se sigue
  // derivando en el backend (el menos avanzado de las vivas), que es lo que el timeline de
  // arriba muestra.
  //
  // H27 (pruebas de lanzamiento, 25-sep): vale con UNA tienda o con varias. Antes exigia
  // `showSubOrders` (> 1 tienda) suponiendo que con una sola la accion vivia en el pie del
  // modal, pero el pie la oculta para todo comprador con bloques (`buyerActionsPerStore`): con
  // una sola tienda el comprador no veia ni "Confirmar retiro" ni "Finalizar compra" en ningun
  // lado. Ahora la accion vive SIEMPRE en el bloque de su tienda.
  const buyerStoreAction = (seller) => {
    if (isSeller || !onUpdateStatus) return null;
    if (!Number.isFinite(Number(seller?.id))) return null;
    // Con una sola tienda y sin fila de subordén (historicos) se cae al estado del pedido, que
    // en ese caso es el de esa tienda. Con varias, sin subordén no hay estado propio que mover.
    const estado = normalizeOrderStatus({
      estado: seller.subOrder?.estado || (subOrders.length <= 1 ? normStatus : ''),
    });
    const pickup = seller.isPickupStore ?? isStorePickup;
    const unicaTienda = !showSubOrders;
    if (estado === 'ENVIADO' || estado === 'LISTO_PARA_RETIRO' || estado === 'DISPATCHED') {
      return {
        nextStatus: 'ENTREGADO',
        label: pickup ? 'Confirmar retiro' : 'Confirmar recepción',
        title: pickup ? `¿Confirmar el retiro en ${seller.name}?` : `¿Confirmar lo que envió ${seller.name}?`,
        message: unicaTienda
          ? 'Confirma únicamente si ya tienes los repuestos en tus manos. Esta acción no se puede deshacer.'
          : `Confirma únicamente si ya tienes en tus manos los repuestos de ${seller.name}. El resto del pedido sigue su curso. Esta acción no se puede deshacer.`,
      };
    }
    if (estado === 'ENTREGADO') {
      // O62 (pruebas de lanzamiento, 25-sep): finalizar le libera la plata a la tienda; no se
      // ofrece con reclamo abierto, mediacion en curso ni mediacion resuelta con reembolso. El
      // backend lo rechaza igual (PedidoResponseMapper.motivoBloqueoFinalizacionComprador).
      // O71b (27-sep): el bloqueo es de ESTA tienda (`subordenes[].estadoCaso`); con una sola
      // tienda sin subordén (historicos) se cae al del pedido.
      const storeClaim = seller.subOrder
        ? buyerStoreClaimState(seller.subOrder, (order.items || []).filter(
            (item) => String(item.proveedorId ?? item.sellerId ?? '') === String(seller.id)))
        : claimState;
      if (storeClaim?.blocksFinalize) return null;
      return {
        nextStatus: 'FINALIZADO',
        label: 'Finalizar compra',
        title: `¿Finalizar tu compra a ${seller.name}?`,
        // El mensaje dice lo que el comprador DECLARA y lo que CONSERVA. Lo del pago a la tienda
        // es la relacion entre RepuesTop y el vendedor: no le ayuda a decidir y le insinua que su
        // clic es lo que le paga. Y "definitivamente" contradecia al aviso de la misma pantalla,
        // que le promete que el retracto sobrevive al cierre. Mismo texto que en la app
        // (`useOrderDetailScreen`): es la misma accion y tiene que leerse igual en las dos.
        message: unicaTienda
          ? `Confirmas que recibiste todo conforme. Conservas tu derecho a retracto por ${orderDeadlineParams().retractionDays} dias.`
          : `Confirmas que recibiste conforme lo de ${seller.name}. Las otras tiendas siguen su curso y conservas tu derecho a retracto por ${orderDeadlineParams().retractionDays} dias.`,
      };
    }
    return null;
  };

  // Solo PENDIENTE y PAGADO: `PedidoCancelacionSupport` corta ahi ("Solo se pueden
  // cancelar pedidos pendientes") y con EN_PREPARACION el boton salia igual y el POST
  // moria en 400. Si el backend amplia la ventana, hay que ampliarla aca tambien.
  // Tienda bloqueada: el pedido se ve completo pero no se puede mover. `PedidoEnvioSupport`
  // rechaza el despacho del lado del servidor, asi que dejar los botones solo produce un
  // error a mitad de camino.
  const sellerReadOnly = isSeller && readOnly;
  // El vendedor que ya cancelo todas sus lineas no tiene nada que cancelar: el boton le
  // ofrecia repetir una accion sobre una venta que ya no existe. Mismo criterio que
  // `getControlledOrderAction`, que le oculta "Confirmar pedido" por la misma razon.
  const canSellerCancel = isSeller && !sellerReadOnly && ['PENDIENTE', 'PAGADO'].includes(normStatus)
    && Boolean(onCancelSellerOrder)
    && (!Array.isArray(order?.items) || order.items.length === 0 || activeOrderItems(order).length > 0);
  const cancellationReason = normStatus === 'CANCELADO' ? cancellationReasonLabel(order, isSeller ? 'seller' : 'buyer') : null;
  // La explicacion esta escrita para el comprador ("si pagaste, el reembolso...").
  // Al vendedor le basta la etiqueta: el motivo lo declaro el.
  const cancellationHint = cancellationReason && mode !== 'seller' ? cancellationReasonHint(order) : null;
  // O62 (pruebas de lanzamiento, 25-sep): el reclamo del comprador (abierto, en mediacion o
  // resuelto), con enlace a su conversacion.
  // O71 (pruebas de lanzamiento, 25-sep): la tienda ve el caso de SU venta (`estadoCasoTienda`),
  // con enlace a su chat en "Chats con compradores". Sus items ya vienen acotados a ella.
  const claimState = isSeller ? sellerClaimState(order) : buyerClaimState(order);
  // O71b (pruebas de lanzamiento, 27-sep): el caso es de una tienda; el enlace del comprador abre el
  // chat de la tienda cuyo caso resume `estadoCaso` (en un pedido de varias).
  const claimStoreSub = !isSeller
    ? (order.subordenes || []).find((sub) => sub?.estadoCaso && String(sub.estadoCaso).toUpperCase() === String(order.estadoCaso || '').toUpperCase())
      || (order.subordenes || []).find((sub) => sub?.estadoCaso)
    : null;
  const claimChatPath = isSeller
    ? sellerCaseChatPath(order.id, sellerId ?? (order.items || []).find((item) => item.proveedorId != null)?.proveedorId)
    : buyerCaseChatPath(order.id, claimStoreSub?.proveedorId);
  const claimStoreName = claimStoreSub && (order.subordenes || []).length > 1 ? claimStoreSub.nombreTienda : null;

  const orderIdShort = orderDisplayCode(order, isSeller ? 'seller' : 'buyer');
  const items = order.items || [];


  const RATEABLE = ['ENTREGADO', 'FINALIZADO', 'RECEIVED'];
  // Calificable POR TIENDA: sus lineas vivas, sin nota todavia, y su subordén ya entregada. Se
  // mide contra el estado de la subordén y no contra el del pedido, que es el DERIVADO -- el
  // menos avanzado --: con una tienda entregada y otra en viaje no se podia calificar ninguna.
  const canRateStore = (block) => {
    if (isSeller || !block || ratingDisabled) return false;
    // O69 (pruebas de lanzamiento, 25-sep): el veredicto le devolvio todo; no hay compra que calificar.
    if (block.fullyRefundedByVerdict) return false;
    const vivos = (block.items || []).filter((item) => !isCancelledItem(item));
    if (vivos.length === 0) return false;
    if (vivos.some((item) => item.sellerRating != null || item.productRating != null)) return false;
    return RATEABLE.includes(String(block.estado || normStatus || '').toUpperCase());
  };
  // Los repuestos que se califican: los de esa tienda, o todos si se llegó desde la lista. Sin los cancelados, que nunca llegaron.
  const ratingItems = (storeToRate ? storeToRate.items : items).filter((item) => !isCancelledItem(item));

  const buyerName = order.compradorNombre || order.buyerName || order.usuarioNombre || 'Cliente RepuesTop';
  const buyerPhone = order.compradorTelefono || order.buyerPhone || order.telefono || '—';
  const buyerRut = order.facturaRut || order.compradorRut || order.taxId || order.rutEmpresa || '—';

  const sellerName = order.vendedorNombre || order.sellerName || order.nombreTienda || 'Tienda RepuesTop';
  const deliveryAddress = [
    order.compradorDireccion || order.direccionEntrega || order.address,
    order.compradorComuna || order.comuna,
    order.compradorRegion || order.region,
  ].filter(Boolean).join(', ') || 'Dirección de envío no registrada';
  const isStorePickup = isStorePickupOrder(order);
  const documentLabel = String(order.tipoDocumentoTributario || order.tipoDocumento || order.documentType || '').toUpperCase() === 'FACTURA'
    ? 'Factura' : 'Boleta';
  // Sección Entrega: un paquete por tienda + método + destino, cada uno con su vehículo.
  const deliveryPackages = buildOrderPackages(order, {
    fallbackAddress: isStorePickup ? null : deliveryAddress,
    fallbackMethod: orderDeliverySummary(order),
  });
  const copyPackageAddress = (event, pkg) => {
    event.stopPropagation();
    navigator.clipboard?.writeText(pkg.address).then(() => {
      setCopiedPackage(pkg.key);
      setTimeout(() => setCopiedPackage(''), 1500);
    });
  };

  // `??` y no `||`: un subtotal de CERO es legitimo (el vendedor cancelo todas sus lineas)
  // y con `||` se caia a `order.total`, o sea al monto de la venta anulada.
  const subtotal = Number(order.subtotal ?? order.total ?? 0);
  const shippingFee = Number(String(order.shippingFee ?? order.costoEnvio ?? 0).replace(/[^0-9]/g, '')) || 0;
  const discount = Number(String(order.descuento ?? 0).replace(/[^0-9]/g, '')) || 0;
  const totalSeller = Number(order.totalVendedor ?? order.totalSeller ?? (subtotal * 0.93));
  const totalBuyer = Number(order.total || (subtotal + shippingFee - discount));
  // Los manda el backend y la web los ignoraba: `montoReembolsado` es lo que se devuelve por
  // las lineas canceladas y `totalActivo` lo que queda realmente por pagar.
  const refundAmount = Number(order.montoReembolsado || order.refundedAmount || 0);
  const totalActive = Number(order.totalActivo ?? order.activeTotal ?? Math.max(0, totalBuyer - refundAmount));

  // La comision se cobra sobre productos menos descuento mas envio local, igual que en el
  // checkout y en la liquidacion real (RetiroProveedorService.baseComisiones / backend
  // PedidoResponseMapper). Este calculo es solo respaldo para cuando el backend no manda
  // `commissionSeller`/`comisionPasarela` -- en el caso normal se usa el valor real del backend.
  const commissionBase = Math.max(0, subtotal - discount + shippingFee);
  // O65 (pruebas de lanzamiento, 25-sep): la comision real es la del backend (`comisionVendedor`,
  // alias `commissionSeller`, con IVA). Con `||` una comision de CERO -venta reembolsada por
  // veredicto, regla O28- caia al calculo local y se inventaba un cobro que no existe.
  const storedCommissionRate = Number(order.commissionRate ?? order.comisionTasaAplicada ?? 0);
  // Redondeado a 2 decimales: 0.07 * 100 da 7.000000000000001 y se pintaria tal cual en la etiqueta.
  // Respaldo 7% (tarifa estandar desde 2026-10-18; antes 8%) solo cuando el backend no manda tasa.
  const commissionRate = storedCommissionRate > 0
    ? Math.round((storedCommissionRate <= 1 ? storedCommissionRate * 100 : storedCommissionRate) * 100) / 100
    : 7;
  // Marcha blanca de Fundador: la venta se cerro con tarifa 0 (el backend manda `comisionVendedor`
  // 0 y tasa 0) y la tienda era fundadora al comprar. Se rotula "Fundador (0%)" en vez de ocultar
  // la fila, para que el vendedor vea que el beneficio se aplico.
  const sellerFounderAtPurchase = Boolean(order.sellerFounderAtPurchase ?? order.vendedorFundadorAlComprar ?? order.vendedorFundador ?? order.sellerFounder);
  const repuestopFee = Number(order.comisionVendedor ?? order.commissionSeller
    ?? Math.round(commissionBase * (commissionRate / 100) * 1.19));
  const paymentProcessingFee = Number(order.comisionPasarela ?? Math.max(0, Math.round(commissionBase * 0.0289 * 1.19)));
  // O65: cargo fijo de Flow por el reembolso de un veredicto (lo asume la tienda, O28).
  const refundCharge = Number(order.cargoReembolsoPasarela ?? 0);
  // O65: venta devuelta entera (cancelacion o veredicto a favor del comprador).
  const fullyRefundedSale = isSeller && refundAmount > 0 && totalSeller <= 0;
  const sellerAssumedCost = repuestopFee + paymentProcessingFee + refundCharge;

  // En un carrito multitienda no sirve tomar el estado agregado sin validarlo: la barra
  // representa la promesa completa al comprador y debe quedarse en el pedido que aún va más
  // atrás. Solo llega al último hito cuando todas las subórdenes activas lo alcanzaron.
  const timelineSubOrders = !isSeller && Array.isArray(order?.subordenes) ? order.subordenes : [];
  const activeTimelineStatuses = timelineSubOrders
    .map((subOrder) => String(subOrder?.estado || subOrder?.status || '').toUpperCase())
    .filter((status) => status && !['CANCELADO', 'CANCELLED'].includes(status));
  const tracksSlowestStore = timelineSubOrders.length > 1 && activeTimelineStatuses.length > 0;
  // O75 (pruebas de lanzamiento, 27-sep): EN_MEDIACION no es un paso de la barra. Antes caia en el
  // indice 0 y el paso "Pendiente" quedaba marcado con "Recibimos tu pago...". En mediacion la barra
  // marca lo ya recorrido (hasta "Entregado" si se recibio; si no, hasta "Enviado"), ningun paso queda
  // como actual y el texto explica la mediacion. Vale para el comprador y para la tienda.
  // Caso vivo: la barra muestra el flujo del reclamo (ver `CLAIM_TIMELINE_STEPS`).
  const caseIsLive = claimState?.kind === 'open' || claimState?.kind === 'mediation';
  const enMediacion = !caseIsLive && ['EN_MEDIACION', 'MEDIATION'].includes(normStatus);
  const mediacionAlcanzo = enMediacion
    ? ((order.entregadoAt || (order.subordenes || []).some((sub) => sub?.entregadoAt)) ? 3 : 2)
    : null;
  const pagadoAvanza = !isSeller && !order.encargo;
  const timelineIndex = caseIsLive
    ? (claimState.kind === 'mediation' ? 2 : 1)
    : enMediacion
    ? mediacionAlcanzo
    : tracksSlowestStore
      ? Math.min(...activeTimelineStatuses.map((status) => getTimelineIndex(status, pagadoAvanza)))
      : getTimelineIndex(normStatus, pagadoAvanza);
  // O60: con retiro en tienda el paso ENVIADO se llama y se explica como retiro.
  const timelineSteps = caseIsLive
    ? CLAIM_TIMELINE_STEPS[isSeller ? 'seller' : 'buyer']
    : buildTimelineSteps(isStorePickup, isSeller, order.encargo
      ? { dias: order.encargoDias, fecha: encargoFecha(order.encargoFechaEstimada) }
      : null);

  const controlledAction = getControlledOrderAction(order, mode);

  // "Hablar con la tienda": solo el comprador, y solo si el pedido no esta cancelado ni
  // finalizado. Abre el chat postventa; NO cambia el estado del pedido. El pedido pasa a
  // "En mediación" solo si luego, durante los 10 días corridos desde la recepción (O68), alguna de las
  // partes solicita un mediador desde el chat.
  //
  // Una vez FINALIZADO el plazo para reclamar ya venció: el pedido se cerró y se le pagó al
  // vendedor. Es lo que anuncia `storeAutoCloseNotice` mientras está ENTREGADO ("Después del
  // cierre ya no podrás abrir un reclamo"). Aquí se corta el acceso y se explica el motivo.
  //
  // H27 (pruebas de lanzamiento, 25-sep, decision del usuario tras revisar el SERNAC): el cierre
  // automatico (3 dias) no termina los derechos del comprador. Retracto: 10 dias corridos desde
  // la recepcion (Ley 19.496 art. 3 bis b), sin usar y en su embalaje. Garantia legal: 6 meses
  // desde la recepcion por fallas (art. 21). Por eso el reclamo sigue abierto en FINALIZADO
  // hasta los 6 meses, y el motivo "me arrepenti" (retracto) solo dentro de los 10 dias.
  const CLAIM_CLOSED_STATES = ['FINALIZADO', 'FINISHED'];
  const fechaEntrega = (() => {
    const fechas = [order.entregadoAt, ...(order.subordenes || []).map((s) => s?.entregadoAt)]
      .map((f) => (f ? new Date(f).getTime() : NaN))
      .filter((t) => Number.isFinite(t));
    return fechas.length ? Math.max(...fechas) : null;
  })();
  const diasDesdeEntrega = fechaEntrega ? (Date.now() - fechaEntrega) / 86400000 : null;
  const dentroDeRetracto = diasDesdeEntrega == null || diasDesdeEntrega <= 10;
  const dentroDeGarantia = diasDesdeEntrega == null
    || Date.now() <= new Date(fechaEntrega).setMonth(new Date(fechaEntrega).getMonth() + 6);
  // O71b (pruebas de lanzamiento, 27-sep): el caso es por tienda (`estadoCaso`). Un caso con
  // mediador (en curso, resuelto o cerrado) o un reclamo abierto bloquean uno nuevo; uno que el
  // comprador dio por resuelto con la tienda (O79) no: si la falla vuelve, se reabre.
  const casoBloqueaNuevoReclamo = (estadoCaso) => {
    const caso = String(estadoCaso || '').toUpperCase();
    return Boolean(caso) && caso !== 'RECLAMO_RESUELTO';
  };
  const estadoCasoPedido = String(order.estadoCaso || '').toUpperCase();
  const hasOpenClaim = estadoCasoPedido
    ? casoBloqueaNuevoReclamo(estadoCasoPedido)
    : Boolean(order.motivoReclamo || order.claimReason || order.descripcionReclamo);
  const dentroDeGarantiaDesde = (entregadoAt) => {
    const t = entregadoAt ? new Date(entregadoAt).getTime() : NaN;
    return !Number.isFinite(t) || Date.now() <= new Date(t).setMonth(new Date(t).getMonth() + 6);
  };
  const dentroDeRetractoDesde = (entregadoAt) => {
    const t = entregadoAt ? new Date(entregadoAt).getTime() : NaN;
    return !Number.isFinite(t) || (Date.now() - t) / 86400000 <= 10;
  };
  const claimWindowClosed = !isSeller
    && Boolean(onCreateClaim)
    && !hasOpenClaim
    && CLAIM_CLOSED_STATES.includes(normStatus)
    && !dentroDeGarantia;
  // Sin pagar no hay nada que reclamar: se reintenta el pago o se cancela (decision del usuario).
  const claimEntryAllowed = !isSeller
    && Boolean(onCreateClaim)
    && !['CANCELADO', 'PENDIENTE'].includes(normStatus);
  const multiStoreOrder = (order.subordenes || []).filter((sub) => !['CANCELADO', 'CANCELLED'].includes(String(sub?.estado || '').toUpperCase())).length > 1
    || (order.subordenes || []).length > 1;
  // Con UNA tienda, el boton del pie de siempre. Con varias, el reclamo se inicia desde el bloque
  // de cada tienda (`canOpenClaimForStore`), porque el reclamo es de la tienda.
  const canOpenClaim = claimEntryAllowed
    && !multiStoreOrder
    && !['EN_MEDIACION', 'MEDIATION'].includes(normStatus)
    && !(CLAIM_CLOSED_STATES.includes(normStatus) && !dentroDeGarantia)
    && !hasOpenClaim;
  const canOpenClaimForStore = (block) => claimEntryAllowed
    && multiStoreOrder
    && !block.isCancelledStore
    && !['EN_MEDIACION', 'MEDIATION', 'PENDIENTE'].includes(block.estado)
    && !(CLAIM_CLOSED_STATES.includes(block.estado) && !dentroDeGarantiaDesde(block.entregadoAtStore))
    && !casoBloqueaNuevoReclamo(block.subOrder?.estadoCaso);
  // Electricos (2026-10-18): si todo lo vivo de esa tienda es de la categoria Electrico y ya se
  // entrego, no hay devolucion posible (la garantia legal por falla si sigue).
  const claimHasNoReturn = (block) => {
    const estado = String(block?.estado || normStatus || '').toUpperCase();
    if (!['ENTREGADO', 'FINALIZADO', 'RECIBIDO'].includes(estado)) return false;
    const vivos = (block ? block.items : items).filter((item) => !isCancelledItem(item));
    return vivos.length > 0 && vivos.every(isNoReturnProduct);
  };
  const showClaimForm = (block) => {
    setClaimStore(block ? {
      id: block.id, name: block.name, estado: block.estado, entregadoAt: block.entregadoAtStore, pickup: block.isPickupStore,
    } : null);
    setClaimIsNoReturn(claimHasNoReturn(block));
    setShowClaimModal(true);
  };
  const openClaimModal = (block) => {
    // Primero la advertencia: "no tiene derecho a devolucion"; se puede seguir por falla.
    if (!isSeller && claimHasNoReturn(block)) {
      setNoReturnClaimBlock(block || null);
      return;
    }
    showClaimForm(block);
  };
  const claimNoReturn = !isSeller && claimIsNoReturn;
  // Los motivos se ofrecen segun el estado y la entrega de LA TIENDA reclamada (con una sola, la del pedido).
  const claimContextStatus = claimStore?.estado || normStatus;
  const claimReasons = buyerClaimReasons(claimContextStatus, claimStore ? claimStore.pickup : isStorePickup)
    .filter(([, code]) => (claimStore ? dentroDeRetractoDesde(claimStore.entregadoAt) : dentroDeRetracto) || code !== 'buyer_remorse')
    .filter(([, code]) => !claimNoReturn || code !== 'buyer_remorse');

  const handleClaimSubmit = async ({ motivo, descripcion }) => {
    // La tienda del reclamo. Con una sola se manda igual, para que el chat que se abre después sea el suyo.
    const proveedorId = claimStore?.id ?? (order.subordenes || [])[0]?.proveedorId
      ?? (order.items || []).find((item) => item.proveedorId != null)?.proveedorId;
    await onCreateClaim(order, { motivo, descripcion, proveedorId });
    setShowClaimModal(false);
    // El reclamo abre la conversación del caso: se lleva al comprador directo ahí.
    if (onOpenDispute) onOpenDispute(proveedorId);
    else onClose?.();
  };

  // Ruta B fase 2: el avance de CADA tienda. El backend lo manda solo al comprador; al
  // vendedor le llega `undefined` a proposito, porque su DTO esta acotado a el y esta lista
  // le pintaria la otra tienda dentro de su propia venta.
  //
  // `estado` de arriba sigue siendo el DERIVADO -el menos avanzado de las subordenes vivas-
  // y asi se queda: es la promesa que se le hace al comprador ("tu pedido esta completo
  // cuando llego todo"). Esto es el desglose de esa unica cifra, no su reemplazo.
  const subOrders = Array.isArray(order?.subordenes) ? order.subordenes : [];
  // Con UNA tienda -que son casi todos los pedidos- no se pinta nada nuevo: el desglose de
  // un solo bloque repite lo que la pildora de arriba ya dice.
  const showSubOrders = subOrders.length > 1;
  // Con mas de una tienda, confirmar y finalizar dejan de vivir en el pie del modal: cada
  // bloque tiene el suyo. Un boton suelto abajo no dice a que tienda le pega.
  const subOrderByStore = new Map(subOrders.map((sub) => [String(sub.proveedorId), sub]));
  // El orden manda: el del backend es el de creacion del checkout y es estable. Si las
  // tarjetas se ordenaran por los items, se reacomodarian solas segun lo que devuelva la BD.
  const subOrderIndex = new Map(subOrders.map((sub, i) => [String(sub.proveedorId), i]));

  const sellers = [...new Map(items.map((item) => {
    const name = item.proveedorNombre || item.sellerName || sellerName;
    const id = item.proveedorId || item.sellerId || name;
    const subOrder = subOrderByStore.get(String(id));
    return [String(id), {
      id,
      name,
      subOrder,
      // El PIN que el comprador le dicta a ESTA tienda. Sale de la suborden, que es donde
      // lo escribe el backend al despachar: con dos tiendas cada una genera el suyo y solo
      // cuando le toca, asi que la que todavia no despacha viene sin codigo.
      //
      // Se cae a `order.codigoRetiro` SOLO con una tienda. Ese campo plano ya no sale de un
      // PIN del pedido -no existe: cada tienda genera el suyo desde V2026090103- sino de la
      // unica suborden viva, y el backend lo manda NULO cuando hay varias. Con dos, un codigo
      // que no dice de quien es pinta un PIN bajo la tienda equivocada, que es peor que
      // ninguno.
      pickupCode: subOrder?.codigoRetiro || (subOrders.length <= 1 ? order.codigoRetiro : null),
      logo: resolveMediaUrl(item.proveedorLogoUrl || item.sellerLogoUrl),
      phone: item.proveedorTelefono || item.sellerPhone || '',
      email: item.proveedorEmail || item.sellerEmail || '',
      address: [
        item.proveedorDireccion || item.sellerAddress,
        item.proveedorComuna || item.sellerCity,
        item.proveedorRegion || item.sellerRegion,
      ].filter(Boolean).join(', '),
      giro: item.proveedorGiro || '',
      horario: item.proveedorHorario || '',
    }];
  })).values()]
    .sort((a, b) => (subOrderIndex.get(String(a.id)) ?? 0) - (subOrderIndex.get(String(b.id)) ?? 0));

  // Un BLOQUE por tienda: sus repuestos, su entrega, su plata y sus acciones, todo junto.
  //
  // Antes eso vivia en tres tarjetas separadas -"Participantes", "Repuestos en el Pedido" y
  // "Entrega y Despacho"-, asi que para saber que le compro a una tienda, como le llega y si
  // puede cancelarla, el comprador tenia que cruzar tres bloques a ojo. Es como lo resuelven
  // Mercado Libre (un paquete por vendedor) y Falabella (el estado al lado del producto).
  //
  // Aplica a TODO el modo comprador, con una tienda o con cinco: dejar dos diseños distintos
  // segun cuantas tiendas tenga el pedido obliga al usuario a reaprender la pantalla. Con una
  // sola es un unico bloque, que es exactamente lo que necesita.
  //
  // Al VENDEDOR no se le toca nada: su DTO ya viene acotado a el -- no tiene con quien agrupar --
  // y ademas necesita la tarjeta del comprador con la direccion para despachar.
  const storeBlocks = sellers.map((seller) => {
    const storeItems = items.filter(
      (item) => String(item.proveedorId ?? item.sellerId ?? '') === String(seller.id),
    );
    // El subtotal cuenta solo las lineas VIVAS: una cancelada ya se reembolso y sumarla
    // prometeria un cobro que no existe. Se usa `??` y no `||` porque un cero es legitimo.
    const subtotalStore = storeItems
      .filter((item) => !isCancelledItem(item))
      .reduce((sum, item) => sum + Number(item.precioUnitario ?? item.precio ?? item.unitPrice ?? 0)
        * Number(item.cantidad ?? item.quantity ?? 1), 0);
    const refundStore = storeItems.reduce(
      (sum, item) => sum + Number(item.montoReembolsado ?? item.refundedAmount ?? 0), 0);
    // O69 (pruebas de lanzamiento, 25-sep): un veredicto de mediacion que devolvio TODO lo de esta
    // tienda (sus lineas siguen vivas, con `montoReembolsado` igual a su valor). Ahi ya no aplican
    // el cierre automatico, el retracto ni la calificacion. Un reembolso PARCIAL no entra.
    const liveRefundStore = storeItems
      .filter((item) => !isCancelledItem(item))
      .reduce((sum, item) => sum + Number(item.montoReembolsado ?? item.refundedAmount ?? 0), 0);
    const fullyRefundedByVerdict = subtotalStore > 0 && liveRefundStore >= subtotalStore;
    // Al VENDEDOR el backend no le manda `subordenes` -- su respuesta esta acotada a el y esa
    // lista le pintaria la otra tienda dentro de su propia venta --, asi que sus datos se leen
    // del pedido, que para el YA viene acotado a lo suyo desde la fase 3.1: su estado, su
    // envio, su courier y su tracking. Sin este respaldo su bloque salia sin seguimiento y con
    // el envio en cero.
    const subOrder = seller.subOrder;
    const estado = String(subOrder?.estado || (isSeller ? normStatus : '')).toUpperCase();
    const isCancelledStore = estado === 'CANCELADO';
    return {
      ...seller,
      items: storeItems,
      estado,
      isCancelledStore,
      subtotalStore,
      refundStore,
      fullyRefundedByVerdict,
      trackingStore: subOrder?.trackingNumber || (isSeller ? order.trackingNumber : null),
      courierStore: courierDisplayName(subOrder?.courier || (isSeller ? order.courier : null)),
      // Los dos relojes de ESTA tienda, con los que se anuncia lo que el backend va a hacer
      // solo. Al vendedor le llegan planos en el pedido, que desde la fase 3.1 ya viene
      // acotado a el; al comprador, uno por subordén. Los del pedido NO sirven para el
      // comprador: son los de la tienda mas atrasada del carrito.
      updatedAtStore: subOrder?.updatedAt || (isSeller ? order.updatedAt : null),
      entregadoAtStore: subOrder?.entregadoAt || (isSeller ? order.entregadoAt : null),
      entregaDeclaradaAtStore: subOrder?.entregaDeclaradaAt || (isSeller ? order.entregaDeclaradaAt : null),
      // El envio de ESTA tienda. El del pedido es la SUMA de todas, asi que solo sirve de
      // respaldo para el vendedor, donde ya viene acotado al suyo.
      shippingStore: Number(subOrder?.costoEnvio ?? (isSeller ? shippingFee : 0)),
      // La boleta de venta de ESTA tienda. Para el vendedor viene plana en el pedido (ya
      // acotado a lo suyo); para el comprador, por subordén.
      boletaVentaDisponible: subOrder?.boletaVentaDisponible ?? (isSeller ? order.boletaVentaDisponible : false),
      boletaVentaNombre: subOrder?.boletaVentaNombre || (isSeller ? order.boletaVentaNombre : null),
      // O90 (pruebas de lanzamiento, 27-sep): el comprobante de envío de ESTA tienda, solo para el
      // comprador (la tienda ya lo ve en su despacho). Nulo si la respuesta no trae el dato por
      // subordén (respaldo más abajo).
      comprobanteEnvioDisponibleStore: isSeller ? false : (subOrder?.comprobanteEnvioDisponible ?? null),
      // Como entrega ESTA tienda (H8). Con subordén manda la suya; sin ella (vista del vendedor,
      // historicos) el del pedido, que para el vendedor ya viene acotado a lo suyo.
      deliveryLabelStore: subOrderDeliveryLabel(subOrder, order),
      isPickupStore: subOrder?.tipoEnvio ? subOrderDeliveryMethod(subOrder, order) === 'store_pickup' : isStorePickup,
    };
  }).filter((block) => block.items.length > 0);

  // Con bloques por tienda, las acciones del comprador van en la de cada tienda; con una sola, arriba, en el estado.
  const buyerActionsPerStore = !isSeller && storeBlocks.length > 0;
  const unicaTienda = !isSeller && storeBlocks.length === 1 ? storeBlocks[0] : null;

  // O87 / O90 (pruebas de lanzamiento, 27-sep): el comprobante de envío es de cada tienda. El
  // backend informa por subordén si esa tienda subió uno (`subordenes[].comprobanteEnvioDisponible`)
  // y el botón va en el bloque de CADA tienda que lo tenga, pidiéndolo con su `proveedorId`. Sin el
  // dato por subordén (respuesta antigua) solo se puede atribuir el del pedido con una sola tienda.
  const storeHasShippingReceipt = (block) => {
    if (isSeller || !block) return false;
    if (block.comprobanteEnvioDisponibleStore != null) return Boolean(block.comprobanteEnvioDisponibleStore);
    return storeBlocks.length === 1 && Boolean(order?.comprobanteEnvioDisponible);
  };
  // Datos de la venta para el modal de boleta: la tienda del vendedor (su único bloque vivo),
  // lo que le compraron y su envío. El formateo y el "copiar datos" viven en SaleReceiptModal.
  const receiptBlock = isSeller
    ? (storeBlocks.find((b) => !b.isCancelledStore) || storeBlocks[0] || null)
    : null;

  // Sube la boleta y, si el modal se abrió desde "Confirmar pedido" (no en `receiptUploadOnly`),
  // encadena la transición a EN_PREPARACION.
  const submitSaleReceipt = async (file) => {
    if (!onRegisterSaleReceipt) return;
    // Sin archivo solo cuando la boleta ya estaba cargada: se confirma sin volver a subirla.
    if (file) await onRegisterSaleReceipt(order, file);
    if (!receiptUploadOnly && onUpdateStatus) {
      await onUpdateStatus(order.id, 'EN_PREPARACION');
    }
  };

  // El comprador confirma la entrega que declaro el vendedor: mismo `onUpdateStatus` de
  // siempre, con el `proveedorId` de ESA tienda -- no pasa por `storeToAdvance`/el modal de
  // confirmacion generico, porque el contexto ya es claro (el vendedor acaba de avisar que
  // entrego) y un modal aparte encima del banner seria un paso de mas sobre algo que el
  // comprador ya decidio al tocar el boton.
  const handleConfirmDeliveredVeto = async (block) => {
    if (!onUpdateStatus || busyDeliveryVetoId) return;
    setDeliveryVetoError(null);
    setBusyDeliveryVetoId(block.id);
    try {
      await onUpdateStatus(order.id, 'ENTREGADO', undefined, block.id);
    } catch (error) {
      setDeliveryVetoError({ blockId: block.id, message: error.message || 'No se pudo confirmar la recepción.' });
    } finally {
      setBusyDeliveryVetoId(null);
    }
  };

  // El comprador vetea: un solo tap abre el reclamo con motivo `not_received`. Sin pedirle
  // que retipee nada -ya lo dijo con el boton mismo-, a diferencia del reclamo libre de
  // "Reportes/Disputa".
  const handleDisputeDeliveredVeto = async (block) => {
    if (!onDisputeDeclaredDelivery || busyDeliveryVetoId) return;
    setDeliveryVetoError(null);
    setBusyDeliveryVetoId(block.id);
    try {
      // O71b: el veto es de la tienda que declaro la entrega.
      await onDisputeDeclaredDelivery(order, block.id);
    } catch (error) {
      setDeliveryVetoError({ blockId: block.id, message: error.message || 'No se pudo registrar tu respuesta.' });
    } finally {
      setBusyDeliveryVetoId(null);
    }
  };

  // El vendedor reporta que un courier externo (Uber Flash, Didi, un fletero propio) ya
  // entrego el pedido. No cambia el estado -sigue "Enviado"-: solo arranca la ventana de veto
  // del comprador. `PedidoEntregaDeclaradaSupport` es idempotente, asi que un reclic devuelve
  // un error legible en vez de reiniciarle el plazo al comprador.
  const handleDeclareDelivery = async () => {
    if (!onDeclareDelivery || isDeclaringDelivery) return;
    setDeclareDeliveryError('');
    setIsDeclaringDelivery(true);
    try {
      await onDeclareDelivery(order);
    } catch (error) {
      setDeclareDeliveryError(error.message || 'No se pudo reportar la entrega.');
    } finally {
      setIsDeclaringDelivery(false);
    }
  };

  const openRatingModal = (block = null) => {
    setStoreToRate(block);
    setShowRatingModal(true);
  };

  // Avanza el estado de verdad. La confirmacion previa la pide `handleStatusSubmit`.
  const runStatusUpdate = async (pin) => {
    setIsUpdating(true);
    setStatusError('');
    try {
      await onUpdateStatus(order.id, controlledAction.nextStatus, controlledAction.requiresPin ? pin : undefined);
      setPickupPin('');
      setConfirmStatusAdvance(false);
      // Ofrecer la calificacion no se decide aca: lo hace el padre via `autoOpenRating`,
      // porque el comprador tambien puede marcar recibido desde la tarjeta del listado
      // y ahi este modal ni existe. Un solo camino evita que se abra dos veces.
    } catch (error) {
      setStatusError(error.message || 'No se pudo actualizar el estado del pedido.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleStatusSubmit = async () => {
    if (!onUpdateStatus || !controlledAction?.nextStatus || controlledAction.disabled) return;
    const pin = pickupPin.trim();
    if (controlledAction.requiresPin && !/^\d{6}$/.test(pin)) {
      setStatusError('Ingresa el código de retiro de 6 dígitos entregado al comprador.');
      return;
    }
    // Con PIN la confirmacion es el PIN mismo; sin PIN se pregunta con `ConfirmDialog`.
    // Antes esto era un `window.confirm`, que en un navegador embebido devuelve `false`
    // sin abrir nada: el boton quedaba mudo y parecia que no estaba cableado.
    if (!controlledAction.requiresPin) {
      setStatusError('');
      // Confirmar un pedido recien pagado abre el popup "Confirmar pedido": 1) stock y
      // entrega, 2) compatibilidad con el vehiculo del comprador y 3) boleta, en ese orden
      // (emitir la boleta y recien despues descubrir una incompatibilidad obliga a una nota
      // de credito). El backend rechaza la transicion si falta alguno, asi que el
      // ConfirmDialog simple solo queda cuando los tres ya estan listos.
      if (isSeller && controlledAction.nextStatus === 'EN_PREPARACION' && onRegisterSaleReceipt
          && (!sellerChecklist.stepsReady || !order.boletaVentaDisponible)) {
        setReceiptUploadOnly(false);
        setShowReceiptModal(true);
        return;
      }
      setConfirmStatusAdvance(true);
      return;
    }
    await runStatusUpdate(pin);
  };

  // Abre la boleta en una pestana nueva con una URL de un solo uso. `proveedorId` solo lo
  // manda el comprador (para el vendedor el backend resuelve su propia suborden).
  // Abre el visor. Antes esto pedía el token y hacía `window.open`: el token es de un solo
  // uso -- así que "descargar" desde el visor del navegador ya no tenía archivo que pedir -- y
  // el `open` después del `await` queda fuera del gesto del usuario, así que los bloqueadores
  // de popup lo mataban sin aviso. Pedir el token y traer el PDF ahora es tarea del modal.
  const handleViewReceipt = (proveedorId = null, storeName = null) => {
    setReceiptViewer({ proveedorId, storeName });
  };

  // O87 (pruebas de lanzamiento, 27-sep): abre el comprobante de envío en una pestaña nueva. No
  // va en el visor de la boleta porque ese solo acepta PDF y el comprobante puede ser una foto.
  // La pestaña se abre ANTES del `await`, dentro del gesto del usuario (si no, el bloqueador de
  // popups la mata), y recién después se le pone la URL firmada.
  // O90: `proveedorId` es la tienda del bloque; el backend lo exige con varias tiendas.
  const handleViewShippingReceipt = async (proveedorId) => {
    const effectiveUserId = userId || order?.compradorId || order?.usuarioId;
    if (!effectiveUserId || shippingReceiptLoadingId != null) return;
    setShippingReceiptError(null);
    const tab = window.open('', '_blank');
    if (!tab) {
      setShippingReceiptError({ storeId: proveedorId, message: 'Tu navegador bloqueó la pestaña nueva. Permite las ventanas emergentes e inténtalo otra vez.' });
      return;
    }
    tab.opener = null;
    setShippingReceiptLoadingId(proveedorId);
    try {
      const { url } = (await getShippingReceiptUrlApi(effectiveUserId, order.id, { proveedorId })) || {};
      if (!url) throw new Error('No se pudo obtener el comprobante.');
      tab.location.href = url;
    } catch (err) {
      tab.close();
      setShippingReceiptError({ storeId: proveedorId, message: err?.message || 'No pudimos abrir el comprobante. Inténtalo de nuevo.' });
    } finally {
      setShippingReceiptLoadingId(null);
    }
  };

  const handleSellerCancel = async (motivo) => {
    await onCancelSellerOrder(order, motivo);
    setShowSellerCancelModal(false);
    onClose?.();
  };

  const startSellerChat = async (proveedorId, draftMessage) => {
    if (chatStoreId) return;
    setChatStoreId(proveedorId ?? 'single-store');
    setChatStartError('');
    try {
      await startSellerChatApi(order.id, proveedorId);
      setShowStoreChatPicker(false);
      onOpenDispute?.(proveedorId, draftMessage);
    } catch (error) {
      setChatStartError(error?.message || 'No se pudo abrir el chat.');
    } finally {
      setChatStoreId(null);
    }
  };

  // "Chatear con comprador": el vendedor escribe desde que la venta esta pagada, igual que el
  // comprador con la tienda. Un PENDIENTE no es venta (el backend lo rechaza) y con la tienda
  // bloqueada el backend no deja escribir en el chat.
  const canSellerChat = isSeller
    && Boolean(onOpenDispute)
    && !sellerReadOnly
    && orderAllowsChat(normStatus);
  // "Chatear con vendedor": misma regla que la tienda y que la app (`pedidoAdmiteChat`): desde que
  // el pago esta aprobado y mientras el pedido no este cancelado.
  const canBuyerChat = !isSeller && Boolean(onOpenDispute) && orderAllowsChat(normStatus);

  const handleSellerChatClick = () => {
    setChatStartError('');
    if (showSubOrders) {
      setShowStoreChatPicker(true);
      return;
    }
    void startSellerChat();
  };

  const estado = estadoPedido(rawStatus, isStorePickup);
  const cancelado = ['CANCELADO', 'CANCELLED'].includes(normStatus);
  const origen = order.origen === 'SUBASTA' ? 'Encargo de repuestos' : order.encargo ? 'Reserva por encargo' : order.source === 'quote' || order.origen === 'COTIZACION' ? 'Cotización' : 'Carrito';
  const pasoActual = timelineSteps[timelineIndex];
  // Lo que Repuestín dice arriba: qué está pasando y qué sigue.
  const sigue = cancelado
    ? cancellationReason || (isSeller ? 'Esta venta se canceló.' : 'Esta compra se canceló.')
    : enMediacion
      ? 'Un mediador de RepuesTop está revisando el caso.'
      : caseIsLive || order.encargo
        ? normStatus === 'PENDIENTE' && !caseIsLive ? 'Págala para que la tienda mande a pedir tu pieza.' : pasoActual.description
        : paymentWindow?.expired
          ? 'No se pagó a tiempo.'
          : etapasPedido(order, mode).sigue || pasoActual.description;

  // El vendedor dijo que ya lo entregó: el comprador tiene que responder antes de que venza el plazo.
  const avisoEntrega = (block) => {
    if (isSeller || block.isCancelledStore || block.fullyRefundedByVerdict) return null;
    const aviso = storeAutoCloseNotice({
      estado: block.estado,
      updatedAt: block.updatedAtStore,
      entregadoAt: block.entregadoAtStore,
      entregaDeclaradaAt: block.entregaDeclaradaAtStore,
      isStorePickup,
      isLocalDelivery: isLocalDispatch,
    });
    return aviso?.kind === 'delivery_veto' ? aviso : null;
  };
  const accionesTienda = (block) => {
    if (isSeller || block.isCancelledStore) return null;
    const aviso = avisoEntrega(block);
    const accion = buyerStoreAction(block);
    const ocupado = busyDeliveryVetoId === block.id;
    const calificar = canRateStore(block);
    if (!aviso && !accion && !calificar) return null;
    return (
      <>
        {aviso && <Aviso tono={aviso.urgent ? 'rojo' : 'ambar'} icono={Timer} titulo={`La tienda dice que ya te lo entregó. ${aviso.label}.`}>Si lo recibiste, confírmalo. Si no, avísanos antes de que venza el plazo.</Aviso>}
        <div className="vp-ficha-acciones">
          {aviso ? (
            <>
              <button type="button" className="vp-boton is-verde" disabled={ocupado} onClick={() => handleConfirmDeliveredVeto(block)}>{ocupado ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <Check size={18} aria-hidden="true" />} Sí, lo recibí</button>
              {onDisputeDeclaredDelivery && <button type="button" className="vp-boton is-peligro" disabled={ocupado} onClick={() => handleDisputeDeliveredVeto(block)}><ThumbsDown size={18} aria-hidden="true" /> No me ha llegado</button>}
            </>
          ) : accion && (
            <button type="button" className="vp-boton is-verde" onClick={() => { setStoreAdvanceError(''); setStoreToAdvance(block); }}><PackageCheck size={18} aria-hidden="true" /> {accion.label}</button>
          )}
          {calificar && <button type="button" className="vp-boton is-suave" onClick={() => openRatingModal(block)}><Star size={18} aria-hidden="true" /> Calificar</button>}
        </div>
        {deliveryVetoError?.blockId === block.id && <Aviso tono="rojo">{deliveryVetoError.message}</Aviso>}
      </>
    );
  };

  const avisoCaso = (caso, { enlace, nombre, entregado }) => caso && (
    <Aviso tono={caso.kind === 'resolved' ? 'verde' : caso.kind === 'mediation' ? 'morado' : 'ambar'} icono={ShieldAlert} titulo={[caso.title, nombre].filter(Boolean).join(' · ')}
      accion={<Link to={enlace} state={{ from: currentPathForBack() }} className="vp-boton is-suave">{caso.linkLabel}</Link>}>
      {[caso.detail, caso.blocksFinalize && entregado && (caso.blockedReason || (caso.kind === 'resolved'
        ? 'Podrás finalizar la compra cuando se complete la devolución.'
        : 'Mientras el caso siga abierto no se puede finalizar la compra.'))].filter(Boolean).join(' ') || null}
    </Aviso>
  );

  const documento = ({ icono: Icono, nombre, detalle, accion, pendiente }) => (
    <div className={`vped-documento ${pendiente ? 'is-pendiente' : ''}`}>
      <i><Icono size={20} aria-hidden="true" /></i>
      <span><strong>{nombre}</strong><small>{detalle}</small></span>
      {accion}
    </div>
  );

  const seguimiento = (block) => {
    // En pedidos antiguos quedó guardada aquí la forma de envío: eso no es un número de seguimiento.
    if (!block.trackingStore || /^(local_delivery|store_pickup|courier_por_pagar)$/.test(block.trackingStore)) return null;
    // El nombre de la empresa es texto libre: sin portal conocido, el número se muestra igual.
    const carrier = carrierTracking(block.courierStore, block.trackingStore);
    return documento({
      icono: Truck,
      nombre: <><Palabra id="seguimiento">Seguimiento</Palabra> {block.trackingStore}</>,
      detalle: block.courierStore || 'Empresa de envíos no informada',
      accion: carrier && <a className="vp-boton is-suave" href={carrier.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={17} aria-hidden="true" /> Ver en {carrier.name}</a>,
    });
  };

  const entregaTienda = (block) => {
    const paquetes = deliveryPackages.filter((pkg) => pkg.sellerId === String(block.id));
    const recibe = [buyerName, buyerPhone !== '—' && buyerPhone].filter(Boolean).join(' · ');
    const comprobante = storeHasShippingReceipt(block);
    const cargando = shippingReceiptLoadingId != null && String(shippingReceiptLoadingId) === String(block.id);
    return (
      <>
        {paquetes.length > 0
          ? paquetes.map((pkg, i) => <PaquetePedido key={pkg.key} paquete={pkg} nombre={paquetes.length > 1 ? `Paquete ${i + 1}` : ''} recibe={recibe} />)
          : <p>{block.isPickupStore ? 'Retiro en tienda' : block.deliveryLabelStore}</p>}
        {block.isPickupStore && block.pickupCode && !block.isCancelledStore && (
          <div className="vped-codigo-caja"><KeyRound size={24} aria-hidden="true" /><span><Palabra id="pin">Tu código de retiro</Palabra><small>Díctalo en la tienda cuando te entreguen el repuesto.</small></span><b>{block.pickupCode}</b></div>
        )}
        {seguimiento(block)}
        {!block.isCancelledStore && (block.boletaVentaDisponible
          ? documento({
            icono: FileText, nombre: documentLabel, detalle: block.boletaVentaNombre || 'La emitió la tienda',
            accion: <button type="button" className="vp-boton is-suave" onClick={() => handleViewReceipt(block.id, block.name)} aria-label={`Ver y descargar la ${documentLabel.toLowerCase()} de ${block.name}`}>Ver</button>,
          })
          : documento({ icono: FileText, pendiente: true, nombre: `Tu ${documentLabel.toLowerCase()}`, detalle: ['PENDIENTE', 'PAGADO'].includes(block.estado || normStatus) ? 'La tienda la adjunta al confirmar tu pedido. La verás aquí.' : 'La tienda todavía no la sube. Puedes pedírsela por el chat.' }))}
        {comprobante && documento({
          icono: FileCheck, nombre: 'Comprobante de envío', detalle: 'Lo subió la tienda',
          accion: <button type="button" className="vp-boton is-suave" onClick={() => handleViewShippingReceipt(block.id)} disabled={shippingReceiptLoadingId != null} aria-label={`Ver el comprobante de envío de ${block.name}`}>{cargando && <Loader2 size={17} className="spin-icon" aria-hidden="true" />} Ver</button>,
        })}
        {shippingReceiptError && String(shippingReceiptError.storeId) === String(block.id) && <Aviso tono="rojo">{shippingReceiptError.message}</Aviso>}
      </>
    );
  };

  const boletaCerrada = ['CANCELADO', 'FINALIZADO'].includes(normStatus);
  // Mientras falte revisar el stock y la compatibilidad, la boleta se sube solo desde «Confirmar pedido».
  const puedeCargarBoleta = onRegisterSaleReceipt && !boletaCerrada
    && !(!sellerChecklist.stepsReady && (normStatus === 'PAGADO' || normStatus === 'PENDIENTE'));
  const productos = (block) => (
    <ul className="vped-productos">{block.items.map((item, i) => <ProductoPedido key={item.id || i} item={item} order={order} onNavigate={onClose} />)}</ul>
  );
  const contacto = (block) => [block.address, block.phone].filter(Boolean).join(' · ');
  const botonCancelar = (block) => canBuyerCancelStore(block) && (
    <button type="button" className="vp-boton is-peligro" onClick={() => { setStoreCancelError(''); setStoreToCancel(block); }}><XCircle size={18} aria-hidden="true" /> Cancelar esta compra</button>
  );
  const avisoFondos = isSeller && storeBlocks.map((block) => !block.isCancelledStore && fundsReleaseNotice({ status: block.estado, entregadoAt: block.entregadoAtStore })).find(Boolean);
  const cuenta = (nombre, monto, resta, total) => <div className={total ? 'is-total' : ''}><dt>{nombre}</dt><dd>{resta ? '−' : ''}{formatCLP(monto)}</dd></div>;
  const empresaEnvio = courierDisplayName(order?.courier);
  const esperar = (icono, texto) => { const Icono = icono; return <p className="vped-espera"><Icono size={18} aria-hidden="true" /> {texto}</p>; };

  // Lo que le toca hacer a la tienda, con su botón. Para el comprador solo en pedidos antiguos sin tienda en sus productos.
  const accionPedido = controlledAction && !controlledAction.disabled && !sellerReadOnly && !buyerActionsPerStore && (
    controlledAction.waiting ? (
      isSeller && !isStorePickup && onDeclareDelivery && (order?.entregaDeclaradaAt
        ? esperar(Send, 'Avisaste que ya se entregó. Falta que el comprador lo confirme o que venza el plazo.')
        : (
          <>
            <div className="vp-ficha-acciones">
              <button type="button" className="vp-boton is-suave" disabled={isDeclaringDelivery} onClick={handleDeclareDelivery}>
                {isDeclaringDelivery ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />} Avisar que ya se entregó{empresaEnvio ? ` (por ${empresaEnvio})` : ''}
              </button>
            </div>
            {declareDeliveryError && <Aviso tono="rojo">{declareDeliveryError}</Aviso>}
          </>
        ))
    ) : isSeller && normStatus === 'EN_PREPARACION' && !isStorePickup ? (
      <div className="vp-ficha-acciones"><button type="button" className="vp-boton" onClick={() => setShowDispatchModal(true)}><Truck size={18} aria-hidden="true" /> Registrar el envío</button></div>
    ) : controlledAction.requiresPin ? (
      // El código es la prueba de que se entregó a la persona correcta.
      <form className="vped-pin" onSubmit={(event) => { event.preventDefault(); handleStatusSubmit(); }}>
        <div className="vp-campo"><span><Palabra id="pin" /></span>
          <input type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" aria-label="Código de retiro de 6 dígitos" value={pickupPin} onChange={(event) => setPickupPin(event.target.value.replace(/\D/g, ''))} />
        </div>
        <button type="submit" className="vp-boton" disabled={isUpdating || pickupPin.trim().length !== 6}>{isUpdating ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />} {controlledAction.label}</button>
      </form>
    ) : (
      <div className="vp-ficha-acciones"><button type="button" className="vp-boton" disabled={isUpdating} onClick={handleStatusSubmit}>{isUpdating ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />} {controlledAction.label}</button></div>
    )
  );

  return (
    <div className="vp vped">
      <header className="vped-cabeza">
        <button type="button" className="vped-volver" onClick={onClose} aria-label="Volver"><ArrowLeft size={22} aria-hidden="true" /></button>
        <div>
          <h2>{isSeller ? 'Venta' : 'Compra'} {orderIdShort}</h2>
          <p>{formatDate(order.createdAt || order.fecha)} · {origen}</p>
        </div>
        {(canBuyerChat || canSellerChat) && (
          <button type="button" className="vp-boton is-suave" disabled={Boolean(chatStoreId)} onClick={() => (isSeller ? void startSellerChat(sellerId) : handleSellerChatClick())}>
            {chatStoreId && !showStoreChatPicker ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <MessageCircle size={18} aria-hidden="true" />} {isSeller ? 'Hablar con el comprador' : 'Hablar con la tienda'}
          </button>
        )}
      </header>
      {chatStartError && !showStoreChatPicker && <Aviso tono="rojo">{chatStartError}</Aviso>}

      <div className="vped-columnas">
        <div className="vped-principal">
          <section className="vp-caja vped-estado" aria-label="Estado">
            <div className="vped-sigue">
              <RepuestinAvatar size={52} />
              <div>
                <Estado tono={estado.tono}>{estado.texto}</Estado>
                <p role="status">{sigue}</p>
                {cancellationHint && <small>{cancellationHint}</small>}
              </div>
            </div>

            {avisoCaso(claimState, {
              enlace: claimChatPath,
              nombre: claimStoreName,
              entregado: normStatus === 'ENTREGADO' || subOrders.some((sub) => String(sub?.estado || '').toUpperCase() === 'ENTREGADO'),
            })}
            {!claimState && normStatus === 'EN_MEDIACION' && onOpenDispute && (
              <div className="vp-ficha-acciones"><button type="button" className="vp-boton is-suave" onClick={() => onOpenDispute(subOrders.find((sub) => String(sub?.estado || '').toUpperCase() === 'EN_MEDIACION')?.proveedorId)}><ExternalLink size={18} aria-hidden="true" /> Ver el caso</button></div>
            )}

            {paymentWindow && (
              <Aviso tono={paymentWindow.expired ? 'rojo' : 'ambar'} icono={Clock} titulo={paymentWindow.expired ? 'Se acabó el plazo para pagar' : paymentWindow.label}>
                {paymentWindow.expired ? 'Este pedido se cancela y el repuesto vuelve a la venta. Puedes comprarlo de nuevo.' : 'Pasado ese plazo el pedido se cancela y el repuesto vuelve a la venta.'}
              </Aviso>
            )}
            {canRetryPayment && !paymentWindow?.expired && (
              <div className="vp-ficha-acciones">
                <button type="button" className="vp-boton is-verde" disabled={isRetryingPayment} onClick={async () => {
                  if (isRetryingPayment) return;
                  setIsRetryingPayment(true);
                  setRetryError('');
                  try {
                    await onRetryPayment(order);
                  } catch (err) {
                    setRetryError(err?.message || 'No se pudo abrir el pago.');
                  } finally {
                    setIsRetryingPayment(false);
                  }
                }}>{isRetryingPayment ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <RotateCcw size={18} aria-hidden="true" />} {isRetryingPayment ? 'Abriendo el pago…' : `Pagar ${formatCLP(totalBuyer)}`}</button>
              </div>
            )}
            {retryError && <Aviso tono="rojo">{retryError}</Aviso>}
            {sellerReadOnly && esperar(Lock, 'Tu cuenta está bloqueada: puedes ver esta venta, pero no avanzarla.')}
            {accionPedido}
            {unicaTienda && accionesTienda(unicaTienda)}
            {statusError && !confirmStatusAdvance && <Aviso tono="rojo">{statusError}</Aviso>}

            {!cancelado && (
              <>
                <Etapas pasos={timelineSteps.map((paso) => paso.label)} actual={timelineIndex} listo={enMediacion || normStatus === 'FINALIZADO'} tono={caseIsLive ? 'ambar' : 'azul'} />
                {tracksSlowestStore && !caseIsLive && <p className="vped-nota"><Info size={17} aria-hidden="true" /> Muestra la tienda que va más atrás. Cada una avanza por separado: míralas más abajo.</p>}
                <details className="vped-pasos">
                  <summary><ChevronDown size={18} aria-hidden="true" /> Qué pasa en cada paso</summary>
                  <ol className="vp-pasos">{timelineSteps.map((paso) => <li key={paso.key}><span><strong>{paso.label}</strong><br />{paso.description}</span></li>)}</ol>
                </details>
              </>
            )}
            {order.encargo && !['CANCELADO', 'ENTREGADO', 'FINALIZADO'].includes(normStatus) && (
              <EncargoTimeNotice dias={order.encargoDias} fechaEstimada={order.encargoFechaEstimada} cancelableDesde={order.encargoCancelableDesde} mode={isSeller ? 'seller' : 'buyer'} stage="order" estado={normStatus} />
            )}
          </section>

          {/* La tienda, o un pedido antiguo sin tienda en sus productos: a quién y a dónde va. */}
          {(isSeller || storeBlocks.length === 0) && (
            <section className="vp-caja">
              <h3>Entrega</h3>
              <p className="vped-quien"><User size={18} aria-hidden="true" /> <span>{isSeller ? 'Para ' : 'Recibe '}<b>{buyerName}</b>{buyerPhone !== '—' ? ` · ${buyerPhone}` : ''}</span></p>
              {deliveryPackages.map((pkg, i) => (
                <PaquetePedido key={pkg.key} paquete={pkg} nombre={deliveryPackages.length > 1 ? `Paquete ${i + 1}` : ''} esTienda={isSeller} conTienda={!isSeller} copiado={copiedPackage === pkg.key} onCopiar={(event) => copyPackageAddress(event, pkg)} />
              ))}
              {isSeller && storeBlocks.map((block) => <React.Fragment key={block.id}>{seguimiento(block)}</React.Fragment>)}
              {isSeller && (order.boletaVentaDisponible || !boletaCerrada) && documento({
                icono: order.boletaVentaDisponible ? FileCheck : FileText,
                pendiente: !order.boletaVentaDisponible,
                nombre: order.boletaVentaDisponible ? `${documentLabel} de venta lista` : <Palabra id="boleta">Falta la {documentLabel.toLowerCase()} de venta</Palabra>,
                detalle: order.boletaVentaDisponible
                  ? order.boletaVentaNombre || 'El comprador ya la ve en su pedido'
                  : ['PAGADO', 'PENDIENTE'].includes(normStatus) ? 'La subes al confirmar el pedido' : 'Súbela para dejar la venta documentada',
                accion: order.boletaVentaDisponible
                  ? <button type="button" className="vp-boton is-suave" onClick={() => handleViewReceipt()} aria-label={`Ver y descargar la ${documentLabel.toLowerCase()} de venta`}>Ver</button>
                  : puedeCargarBoleta && <button type="button" className="vp-boton" onClick={() => { setReceiptUploadOnly(true); setShowReceiptModal(true); }}><FileUp size={17} aria-hidden="true" /> Subir</button>,
              })}
              {documentLabel === 'Factura' && <p className="vped-nota"><Info size={17} aria-hidden="true" /> {isSeller ? 'El comprador pidió' : 'Pediste'} factura · RUT {buyerRut}</p>}
            </section>
          )}

          {isSeller && storeBlocks.map((block) => (
            <section key={block.id} className="vp-caja">
              <h3>Productos</h3>
              {productos(block)}
              {block.isCancelledStore && <Aviso tono="gris" icono={XCircle}>Venta cancelada · devolución de {formatCLP(block.refundStore)}</Aviso>}
            </section>
          ))}

          {unicaTienda && (
            <>
              <section className="vp-caja"><h3>Entrega</h3>{entregaTienda(unicaTienda)}</section>
              <section className="vp-caja">
                <h3>Productos</h3>
                <p className="vped-quien"><Store size={18} aria-hidden="true" /> <span>De <b>{unicaTienda.name}</b>{contacto(unicaTienda) && <small>{contacto(unicaTienda)}</small>}</span></p>
                {productos(unicaTienda)}
                {unicaTienda.isCancelledStore && <Aviso tono="gris" icono={XCircle}>{unicaTienda.refundStore > 0 ? `Cancelado · te devuelven ${formatCLP(unicaTienda.refundStore)}` : 'Cancelado: no se te cobró nada'}</Aviso>}
              </section>
            </>
          )}

          {!isSeller && storeBlocks.length > 1 && storeBlocks.map((block) => {
            const suyo = estadoPedido(block.estado, block.isPickupStore);
            const reclamar = canOpenClaimForStore(block);
            const cancelar = !block.isCancelledStore && botonCancelar(block);
            return (
              <section key={block.id} className={`vp-caja vped-tienda ${block.isCancelledStore ? 'is-cancelada' : ''}`}>
                <header>
                  <span className="vp-ficha-foto"><FotoVista src={block.logo} icono={Store} /></span>
                  <div><h3>{block.name}</h3>{contacto(block) && <small>{contacto(block)}</small>}</div>
                  {block.estado && <Estado tono={suyo.tono}>{suyo.texto}</Estado>}
                </header>
                {avisoCaso(buyerStoreClaimState(block.subOrder, block.items), { enlace: buyerCaseChatPath(order.id, block.id), entregado: block.estado === 'ENTREGADO' })}
                {accionesTienda(block)}
                <h4>Entrega</h4>
                {entregaTienda(block)}
                <h4>Productos</h4>
                {productos(block)}
                <dl className="vp-cuentas">
                  {block.isCancelledStore ? cuenta('Cancelado: te devuelven', block.refundStore) : (
                    <>{cuenta('Productos de esta tienda', block.subtotalStore)}{!block.isPickupStore && block.shippingStore > 0 && cuenta('Su envío', block.shippingStore)}</>
                  )}
                </dl>
                {(reclamar || cancelar) && (
                  <div className="vp-ficha-acciones">
                    {reclamar && <button type="button" className="vp-boton is-suave" onClick={() => openClaimModal(block)}><ShieldAlert size={18} aria-hidden="true" /> Tengo un problema</button>}
                    {cancelar}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        <div className="vped-lado">
          {/* Dónde instalar lo comprado: solo la compra pagada y vigente, vista por quien compró (como en la app). */}
          {!isSeller && !ratingDisabled && !['PENDIENTE', 'CANCELADO'].includes(normStatus) && (
            <TalleresSugeridos key={order.id} pedido={order} codigo={orderIdShort} usuarioId={userId} />
          )}
          <section className="vp-caja">
            <h3>Pago</h3>
            <dl className="vp-cuentas">
              {cuenta('Productos', subtotal)}
              {shippingFee > 0 && cuenta('Envío', shippingFee)}
              {discount > 0 && cuenta('Descuento', discount, true)}
              {isSeller && (
                <>
                  {repuestopFee > 0
                    ? cuenta(`Tarifa de RepuesTop (${commissionRate}% + IVA)`, repuestopFee, true)
                    : sellerFounderAtPurchase && storedCommissionRate === 0 && cuenta('Tarifa RepuesTop Fundador (0%)', 0)}
                  {paymentProcessingFee > 0 && cuenta('Costo del pago con tarjeta', paymentProcessingFee, true)}
                  {refundAmount > 0 && cuenta('Devolución al comprador', refundAmount, true)}
                  {refundCharge > 0 && cuenta('Cargo de Flow por la devolución', refundCharge, true)}
                </>
              )}
              {!isSeller && refundAmount > 0 && <>{cuenta('Lo que pagaste', totalBuyer)}{cuenta('Te devuelven', refundAmount, true)}</>}
              {cuenta(isSeller ? <Palabra id="neto">Recibes</Palabra> : refundAmount > 0 ? 'Total final' : normStatus === 'PENDIENTE' ? 'Total a pagar' : cancelado ? 'Total' : 'Total pagado', isSeller ? totalSeller : refundAmount > 0 ? totalActive : totalBuyer, false, true)}
            </dl>
            {/* En una venta devuelta entera se dice lo que la tienda asume de verdad. */}
            {fullyRefundedSale && <p className="vped-nota"><Info size={17} aria-hidden="true" /> {sellerAssumedCost > 0 ? `Venta devuelta: tu tienda asume ${formatCLP(sellerAssumedCost)} del costo del pago.` : 'Venta devuelta, sin descuentos para tu tienda.'}</p>}
            {avisoFondos && <Aviso tono="azul" icono={Wallet} titulo={avisoFondos.label}>{avisoFondos.detail}</Aviso>}
            {!isSeller && <OrderRefundsMenu order={order} trigger="button" />}
            {isSeller && (refundAmount > 0 || normStatus === 'CANCELADO') && <CreditNoteHeaderButton key={order.id} order={order} />}
          </section>

          <section className="vp-caja">
            <h3>¿Problemas?</h3>
            <p className="vped-ayuda">
              {isSeller
                ? 'Primero conversa con el comprador: casi todo se resuelve ahí.'
                : canBuyerChat
                  ? 'Primero conversa con la tienda. Si no llegan a acuerdo, al recibir el producto puedes pedir un mediador de RepuesTop durante 10 días.'
                  : 'Aquí están las respuestas sobre este pedido.'}
            </p>
            <div className="vped-ayudas">
              {canOpenClaim && <button type="button" className="vp-boton is-suave" onClick={() => openClaimModal(unicaTienda)}><ShieldAlert size={18} aria-hidden="true" /> Iniciar un reclamo</button>}
              <OrderSupportButton order={order} mode={isSeller ? 'seller' : 'buyer'} orderCode={orderIdShort} />
              {unicaTienda && !unicaTienda.isCancelledStore && botonCancelar(unicaTienda)}
              {canSellerCancel && <button type="button" className="vp-boton is-peligro" onClick={() => setShowSellerCancelModal(true)}><XCircle size={18} aria-hidden="true" /> Cancelar esta venta</button>}
            </div>
            {claimWindowClosed && <p className="vped-nota"><Info size={17} aria-hidden="true" /> La garantía legal de 6 meses ya terminó. Si lo necesitas, habla con soporte.</p>}
          </section>
        </div>
      </div>

      {showStoreChatPicker && (
        <ElegirTiendaChat tiendas={storeBlocks.filter((block) => orderAllowsChat(subOrderByStore.get(String(block.id))?.estado ?? normStatus))}
          abriendo={chatStoreId} error={chatStartError} onElegir={(id) => void startSellerChat(id)} onCerrar={() => setShowStoreChatPicker(false)} />
      )}
      {showClaimModal && (
        <ReclamarCompra codigo={orderIdShort} tienda={storeBlocks.length > 1 ? claimStore?.name : ''} variasTiendas={storeBlocks.length > 1} sinDevolucion={claimNoReturn} motivos={claimReasons}
          onEnviar={handleClaimSubmit} onCerrar={() => setShowClaimModal(false)} />
      )}
      {showSellerCancelModal && <CancelarVenta codigo={orderIdShort} onCancelar={handleSellerCancel} onCerrar={() => setShowSellerCancelModal(false)} />}
      {showDispatchModal && <DespacharPedido order={order} codigo={orderIdShort} onDespachar={(envio) => onRegisterDispatch(order, envio)} onCerrar={() => setShowDispatchModal(false)} />}
      {showRatingModal && (
        <CalificarCompra order={order} usuarioId={userId || order?.compradorId || order?.usuarioId} tienda={storeToRate || unicaTienda || { name: sellerName }} items={ratingItems}
          onCalificado={onOrderRated} onCerrar={() => setShowRatingModal(false)} />
      )}

      {/* «Confirmar pedido»: stock, compatibilidad y boleta. Con `receiptUploadOnly` solo sube el archivo. */}
      {showReceiptModal && (
        <SaleReceiptModal
          order={sellerChecklist.orderWithChecklist}
          items={receiptBlock?.items || []}
          shipping={receiptBlock?.shippingStore || 0}
          discount={discount}
          uploadOnly={receiptUploadOnly}
          sellerChecklist={!receiptUploadOnly ? sellerChecklist.checklist : null}
          isStorePickup={isStorePickup}
          onConfirmStock={sellerChecklist.confirmStock}
          onConfirmCompatibility={sellerChecklist.confirmCompatibility}
          onUnconfirmCompatibility={sellerChecklist.unconfirmCompatibility}
          onOpenBuyerChat={onOpenDispute ? (draftMessage) => startSellerChat(sellerId, draftMessage) : undefined}
          onSubmit={submitSaleReceipt}
          onClose={() => setShowReceiptModal(false)}
        />
      )}
      {receiptViewer && (
        <SaleReceiptViewerModal orderId={order.id} proveedorId={receiptViewer.proveedorId} orderCode={orderIdShort} storeName={receiptViewer.storeName} onClose={() => setReceiptViewer(null)} />
      )}
        <ConfirmDialog
          isOpen={noReturnClaimBlock !== undefined}
          tone="warning"
          title="Producto sin derecho a devolución"
          message={NO_RETURN_CLAIM_MESSAGE}
          confirmLabel="Reclamar por falla"
          cancelLabel="Cancelar"
          onCancel={() => setNoReturnClaimBlock(undefined)}
          onConfirm={() => { const block = noReturnClaimBlock; setNoReturnClaimBlock(undefined); showClaimForm(block); }}
        />

        <ConfirmDialog
          isOpen={confirmStatusAdvance}
          tone="primary"
          title={controlledAction?.title || '¿Confirmar?'}
          message={controlledAction?.message || ''}
          confirmLabel={controlledAction?.label || 'Confirmar'}
          cancelLabel="Volver"
          isBusy={isUpdating}
          error={statusError}
          onCancel={() => { if (!isUpdating) { setConfirmStatusAdvance(false); setStatusError(''); } }}
          onConfirm={() => runStatusUpdate(pickupPin.trim())}
        />

        <ConfirmDialog
          isOpen={Boolean(storeToAdvance)}
          tone="primary"
          title={buyerStoreAction(storeToAdvance || {})?.title || '¿Confirmar?'}
          message={buyerStoreAction(storeToAdvance || {})?.message || ''}
          confirmLabel={buyerStoreAction(storeToAdvance || {})?.label || 'Confirmar'}
          cancelLabel="Volver"
          isBusy={isAdvancingStore}
          error={storeAdvanceError}
          onCancel={() => { if (!isAdvancingStore) { setStoreToAdvance(null); setStoreAdvanceError(''); } }}
          onConfirm={async () => {
            const accion = buyerStoreAction(storeToAdvance || {});
            if (!accion) return;
            setIsAdvancingStore(true);
            setStoreAdvanceError('');
            try {
              // El tercer argumento es el PIN y va vacio: el retiro en tienda solo lo exige
              // cuando lo marca el VENDEDOR. Confirmandolo el comprador, el PIN no prueba
              // nada que el propio comprador no este afirmando ya.
              await onUpdateStatus(order.id, accion.nextStatus, undefined, storeToAdvance.id);
              setStoreToAdvance(null);
            } catch (err) {
              setStoreAdvanceError(err?.message || 'No se pudo actualizar el estado de esta tienda.');
            } finally {
              setIsAdvancingStore(false);
            }
          }}
        />

        <ConfirmDialog
          isOpen={Boolean(storeToCancel)}
          title={showSubOrders ? `¿Cancelar tu compra a ${storeToCancel?.name || 'esta tienda'}?` : '¿Cancelar este pedido?'}
          message={(showSubOrders
            ? `Se cancelan solo los repuestos de ${storeToCancel?.name || 'esta tienda'} y se te devuelve lo que pagaste por ellos${isStorePickup ? '' : ', incluido su envío'}. El resto del pedido sigue su curso. No se puede deshacer.`
            : order.encargo
              // 28-nov: reserva por encargo. No descontó stock, así que no hay unidades que vuelvan.
              ? 'Se cancela tu reserva por encargo y se te devuelve lo que pagaste. Esta acción no se puede deshacer; si aún quieres el repuesto tendrás que consultarlo de nuevo.'
              : 'Las unidades vuelven al stock y se te devuelve lo que pagaste. Esta acción no se puede deshacer; si aún quieres el repuesto tendrás que comprarlo de nuevo.')
            // O57 (pruebas de lanzamiento, 25-sep): la devolucion por Flow exige que el comprador
            // acepte el correo de Flow. Sin pago (PENDIENTE) no hay nada que devolver.
            + (String(storeToCancel?.subOrder?.estado || normStatus || '').toUpperCase() !== 'PENDIENTE'
              ? ` ${FLOW_REFUND_NOTICE}` : '')}
          confirmLabel="Sí, cancelar"
          cancelLabel="No, mantenerla"
          isBusy={isCancellingStore}
          error={storeCancelError}
          onCancel={() => { if (!isCancellingStore) { setStoreToCancel(null); setStoreCancelError(''); } }}
          onConfirm={async () => {
            setIsCancellingStore(true);
            setStoreCancelError('');
            try {
              await onCancelBuyerSubOrder(order, storeToCancel.id);
              setStoreToCancel(null);
              onClose?.();
            } catch (err) {
              setStoreCancelError(err?.message || 'No se pudo cancelar la compra.');
            } finally {
              setIsCancellingStore(false);
            }
          }}
        />
    </div>
  );
}
