import React, { useEffect, useState } from 'react';
import {
  Banknote, Clock, Truck, ShieldCheck, AlertCircle, XCircle,
  RotateCcw, FileText, User, Store, Package, Info, Check,
  Phone, MapPin, Boxes, Loader2, ReceiptText, FileCheck, ShieldAlert, KeyRound,
  FileMinus,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { resolveMediaUrl, startSellerChatApi } from '../services/api';
import { isCancelledItem, orderDeliverySummary, orderDisplayCode, subOrderDeliveryMethod } from '../data/orderIdentity';
import { buyerClaimState, getControlledOrderAction, isStorePickupOrder, orderPaymentWindow, sellerClaimState } from '../data/orderStatusFlow';
import { buyerCaseChatPath, currentPathForBack, sellerCaseChatPath } from '../routes/paths';
import ConfirmDialog from './ConfirmDialog';
import SaleReceiptModal from './SaleReceiptModal';
import CreditNoteModal from './CreditNoteModal';
import { saleMayNeedCreditNote } from '../data/refundStatus';
import OrderRefundsMenu from './OrderRefundsMenu';
import SellerChargesBreakdownModal from './SellerChargesBreakdownModal';
import useSellerChecklist from '../hooks/useSellerChecklist';
import { cancellationReasonLabel } from '../data/cancellationReason';
import { resolveShippingService } from '../data/shippingMethods';
import { estadoPedido, etapasPedido } from '../data/etapasPedido';
import { Aviso, Estado, Etapas, Ficha } from './vista';
import '../styles/vista-pedidos.css';

function formatCLP(value) {
  return `$${Number(value || 0).toLocaleString('es-CL')}`;
}

function formatOrderDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('es-CL', {
    day: 'numeric',
    month: 'short',
    ...(new Date(value).getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }),
  });
}

export default function OrderCard({
  order,
  mode = 'buyer',
  onSelectOrder,
  onUpdateStatus,
  onRetryPayment,
  onCancelOrder,
  onRegisterSaleReceipt,
  withdrawalDate,
}) {
  const [showCommissionModal, setShowCommissionModal] = useState(false);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [showCreditNote, setShowCreditNote] = useState(false);
  const [actionError, setActionError] = useState('');
  const [isRetryingPayment, setIsRetryingPayment] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmAdvance, setConfirmAdvance] = useState(false);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [now, setNow] = useState(Date.now());
  const isSeller = mode === 'seller';

  // El reloj corre por minuto, como en el chip de vigencia de las cotizaciones.
  // Solo se monta si esta tarjeta muestra un plazo de pago.
  const showsPaymentWindow = !isSeller
    && String(order?.estado || order?.status || '').toUpperCase() === 'PENDIENTE'
    && Boolean(onRetryPayment);
  useEffect(() => {
    if (!showsPaymentWindow) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, [showsPaymentWindow]);

  // Pasos 1 y 2 de "Confirmar pedido": el mismo popup que el detalle.
  const sellerChecklist = useSellerChecklist(order);
  const navigate = useNavigate();
  // Aviso de repuesto incompatible: el chat con el comprador también desde la preview, no solo
  // desde el detalle de la venta. Abre el mismo chat ("Chats con compradores") con el mensaje
  // listo; si falla, el error lo muestra el propio checklist.
  const openBuyerChat = async (draftMessage) => {
    const proveedorId = (order?.items || []).find((item) => item.proveedorId != null)?.proveedorId;
    await startSellerChatApi(order.id, proveedorId);
    navigate(sellerCaseChatPath(order.id, proveedorId), {
      state: { from: currentPathForBack(), ...(draftMessage ? { draftMessage } : {}) },
    });
  };

  if (!order) return null;

  const items = order.items || [];
  const firstItem = items[0] || {};
  const extraCount = Math.max(0, items.length - 1);

  // Normalización de campos según comprador vs vendedor
  const rawStatus = order.estado || order.status || 'PENDIENTE';
  const normStatus = String(rawStatus).toUpperCase();
  // Solo el comprador paga, y solo mientras el pedido siga sin pagarse.
  const canRetryPayment = !isSeller && normStatus === 'PENDIENTE' && Boolean(onRetryPayment);
  const paymentWindow = canRetryPayment ? orderPaymentWindow(order, now) : null;
  // Solo mientras no se haya pagado: un pedido ya pagado necesita reembolso y eso
  // pasa por el vendedor. Es la misma frontera que aplica el backend.
  // Un pedido con mas de una tienda no se cierra ni se cancela desde la tarjeta: sus acciones
  // son POR SUBORDEN y aca no hay forma de decir a cual le pegan. El boton de la tarjeta
  // mandaba la transicion sin `proveedorId`, o sea que confirmaba la recepcion de TODAS las
  // tiendas de una vez -- justo lo que la fase 3 partio en el modal-, y el de cancelar movia
  // el pedido entero. Con mas de una tienda la tarjeta manda al detalle, que es donde estan
  // los botones que sí saben de quien hablan.
  const buyerMultiStore = !isSeller && Array.isArray(order?.subordenes) && order.subordenes.length > 1;
  // Las subórdenes traen el avance, pero la identidad visual de la tienda llega en sus
  // ítems. Se indexa una vez para que el selector de estados muestre la foto correcta.
  const storeProfileById = new Map(items.map((item) => [String(item.proveedorId ?? item.sellerId ?? ''), {
    logo: resolveMediaUrl(item.proveedorLogoUrl || item.sellerLogoUrl || item.storeLogoUrl),
    name: item.proveedorNombre || item.sellerName || item.nombreTienda,
  }]));
  const canCancelOrder = !isSeller && !buyerMultiStore && normStatus === 'PENDIENTE' && Boolean(onCancelOrder);
  // Solo cuando el backend registro la causa. Los cancelados historicos no la
  // tienen y se quedan con "Cancelado" a secas, sin explicacion inventada.
  const cancellationReason = normStatus === 'CANCELADO' ? cancellationReasonLabel(order, isSeller ? 'seller' : 'buyer') : null;
  // Lo que el comprador eligio en el checkout, por tienda (H8). El courier ("Starken") es otro
  // dato: dice quien lleva el paquete, no como se compro.
  const deliveryTerms = orderDeliverySummary(order);
  // Ícono del método: bicicleta dentro de la comuna, camión fuera (antes siempre camión).
  const DeliveryIcon = resolveShippingService(deliveryTerms).icon;
  const isStorePickup = isStorePickupOrder(order);
  // El codigo de retiro del comprador tambien en la tarjeta: antes solo salia al abrir el
  // detalle. Mismas reglas que el bloque por tienda de `OrderDetailView`: cada tienda genera
  // el suyo al quedar lista para retirar, y el `codigoRetiro` plano del pedido solo vale con
  // UNA tienda (con varias el backend lo manda nulo).
  const pickupCodes = (() => {
    if (isSeller || !isStorePickup) return [];
    const subs = Array.isArray(order.subordenes) ? order.subordenes : [];
    const ready = (status) => String(status || '').toUpperCase() === 'ENVIADO';
    const fromSubs = subs
      .filter((sub) => ready(sub?.estado) && sub?.codigoRetiro)
      .map((sub) => ({ code: sub.codigoRetiro, store: subs.length > 1 ? sub.nombreTienda : null }));
    if (fromSubs.length > 0) return fromSubs;
    return subs.length <= 1 && ready(normStatus) && order.codigoRetiro ? [{ code: order.codigoRetiro, store: null }] : [];
  })();

  const orderIdShort = orderDisplayCode(order, isSeller ? 'seller' : 'buyer');
  const orderDate = formatOrderDate(order.createdAt || order.fecha);
  const orderSource = order.origen === 'SUBASTA' ? 'Encargo' : order.encargo ? 'Reserva por encargo' : order.source === 'quote' || order.origen === 'COTIZACION' ? 'Cotización' : 'Carrito';

  const buyerName = order.compradorNombre || order.buyerName || order.usuarioNombre || 'Cliente sin nombre';
  const buyerAvatar = resolveMediaUrl(order.compradorFotoPerfil || order.compradorAvatarUrl || order.buyerAvatarUrl || order.buyerAvatar || null);
  const buyerPhone = order.compradorTelefono || order.buyerPhone || order.telefono || '';
  // O61 (pruebas de lanzamiento, 25-sep): el pedido del comprador no trae un nombre de tienda a
  // nivel pedido (PedidoResponseDTO), asi que la tarjeta caia siempre en "Tienda RepuesTop". El
  // nombre real viene en cada subordén (`nombreTienda`) y en cada item (`proveedorNombre`), que es
  // de donde lo lee el detalle.
  const storeNames = [...new Set([
    ...(Array.isArray(order.subordenes) ? order.subordenes : []).map((sub) => sub?.nombreTienda),
    ...items.map((item) => item.proveedorNombre || item.sellerName || item.nombreTienda),
  ].filter(Boolean))];
  const sellerName = order.vendedorNombre || order.sellerName || order.nombreTienda
    || (storeNames.length > 1 ? `${storeNames[0]} y ${storeNames.length - 1} más` : storeNames[0])
    || 'Tienda RepuesTop';
  // O62 (pruebas de lanzamiento, 25-sep): tras reclamar, nada en "Mis pedidos" lo decia.
  // O71 (pruebas de lanzamiento, 25-sep): la tienda tambien ve el caso de SU venta, con enlace a
  // su chat en "Chats con compradores". Sus items ya vienen acotados a ella: de ahi sale su id.
  const claimState = isSeller ? sellerClaimState(order) : buyerClaimState(order);
  // El chat es por (pedido, tienda): el comprador abre el de la tienda con caso (multi-tienda).
  const claimChatPath = isSeller
    ? sellerCaseChatPath(order.id, items.find((item) => item.proveedorId != null)?.proveedorId)
    : buyerCaseChatPath(order.id, (order.subordenes || []).find((sub) => sub?.estadoCaso)?.proveedorId);

  // Dirección real de despacho (no solo la etiqueta genérica "Despacho a domicilio"):
  // el vendedor la necesita para preparar el envío sin tener que abrir el detalle.
  const deliveryAddress = [
    order.compradorDireccion || order.direccionEntrega || order.address,
    order.compradorComuna || order.comuna,
    order.compradorRegion || order.region,
  ].filter(Boolean).join(', ');
  // Checkout por producto: con dos o más destinos la dirección del pedido es solo la del primer
  // paquete; la tarjeta avisa cuántos son y el detalle los muestra uno por uno.
  const lineAddresses = new Set(items
    .filter((item) => item.entregaDireccion && !isCancelledItem(item))
    .map((item) => `${item.entregaDireccion}|${item.entregaComuna || ''}`));
  const deliveryAddressLabel = lineAddresses.size > 1
    ? `${lineAddresses.size} direcciones de entrega (ver detalle)`
    : deliveryAddress;
  const shippingFee = Number(String(order.shippingFee ?? order.costoEnvio ?? 0).replace(/[^0-9]/g, '')) || 0;
  const discount = Number(String(order.descuento ?? 0).replace(/[^0-9]/g, '')) || 0;
  // Se cuentan las unidades VIVAS. Decir "2 productos" cuando uno ya no llega contradice al
  // aviso de reembolso que esta dos lineas mas arriba en la misma tarjeta.
  const countUnits = (list) => list.reduce((total, item) => total + Number(item.cantidad || item.quantity || 1), 0);
  const itemsCount = countUnits(items.filter((item) => !isCancelledItem(item)));
  const cancelledCount = countUnits(items.filter(isCancelledItem));

  const firstItemPhoto = resolveMediaUrl(firstItem.imagenUrl || firstItem.imageUrl || firstItem.productPhotoUri || (firstItem.imageUrls && firstItem.imageUrls[0]));
  const firstItemName = firstItem.nombre || firstItem.productName || firstItem.name || 'Repuesto de auto';
  const firstItemBrand = firstItem.marca || firstItem.productBrand || firstItem.brand || '';
  const firstItemSku = firstItem.sku || firstItem.productSku || '';
  const firstItemPrice = Number(firstItem.precioUnitario || firstItem.precio || firstItem.unitPrice || 0);
  const firstItemQty = Number(firstItem.cantidad || firstItem.quantity || 1);
  const isFirstItemCancelled = isCancelledItem(firstItem);

  // Solo las lineas vivas: una cancelada no suma a lo que el vendedor va a cobrar.
  const itemsSubtotal = items
    .filter((item) => !isCancelledItem(item))
    .reduce((total, item) => total + (Number(item.precioUnitario || item.precio || item.unitPrice || 0) * Number(item.cantidad || item.quantity || 1)), 0);
  // `??` y no `||`: un subtotal de CERO es un dato legitimo -el vendedor cancelo todo lo
  // suyo- y con `||` se tomaba como "no vino" y se caia al calculo local, que devolvia el
  // monto original. Asi el neto salia $0 pero los descuentos seguian cobrandose sobre la
  // venta anulada.
  const subtotal = Number(order.subtotal ?? itemsSubtotal ?? order.total ?? 0);
  const totalSeller = Number(order.totalVendedor ?? order.totalSeller ?? (subtotal * 0.93));
  const totalBuyer = Number(order.total || subtotal);
  // Se declara antes de `totalActive`, que lo usa como respaldo (con `const` leerlo antes de su
  // declaracion revienta la tarjeta si el backend no manda `totalActivo`).
  const refundAmount = Number(order.montoReembolsado || order.refundedAmount || 0);
  // Con un reembolso en curso la tarjeta se contradecia sola: el aviso de arriba anunciaba la
  // devolucion y el pie seguia rotulando el cobro original como "Total". Peor aun, el detalle
  // del MISMO pedido ya mostraba "Total Final": dos cifras distintas segun donde se mirara.
  const totalActive = Number(order.totalActivo ?? order.activeTotal ?? Math.max(0, totalBuyer - refundAmount));

  // Cálculo de comisiones para el modal de información del vendedor
  const storedCommissionRate = Number(order.commissionRate ?? order.comisionTasaAplicada ?? 0);
  // Respaldo 7% (tarifa estandar desde 2026-10-18; antes 8%) solo cuando el backend no manda tasa.
  const commissionRate = storedCommissionRate > 0 ? (storedCommissionRate <= 1 ? storedCommissionRate * 100 : storedCommissionRate) : 7;
  // Misma base que el detalle del pedido y la liquidacion real: productos menos descuento mas
  // envio local. El calculo es solo respaldo cuando el backend no manda los montos.
  const commissionBase = Math.max(0, subtotal - discount + shippingFee);
  // O65 (pruebas de lanzamiento, 25-sep): la comision real es `comisionVendedor` (alias
  // `commissionSeller`, con IVA), que el backend calcula con la regla O28. Con `||` una comision
  // de CERO -venta reembolsada por veredicto- caia al calculo local: de ahi salian "Descuentos por
  // servicio y pago: -$844" en una venta que no le cobra comision.
  const repuestopFee = Number(order.comisionVendedor ?? order.commissionSeller
    ?? Math.round(commissionBase * (commissionRate / 100) * 1.19));
  const paymentProcessingFee = Number(order.comisionPasarela ?? Math.max(0, Math.round(commissionBase * 0.0289 * 1.19)));
  // O65: cargo fijo de Flow por el reembolso de un veredicto, que la tienda asume (O28).
  const refundCharge = Number(order.cargoReembolsoPasarela ?? 0);
  const totalDeductions = repuestopFee + paymentProcessingFee + refundCharge;
  // O65: venta devuelta entera (cancelacion o veredicto a favor del comprador). Ahi no se habla
  // de "descuentos por servicio": se dice lo que la tienda asume de verdad, si asume algo.
  const fullyRefundedSale = isSeller && refundAmount > 0 && totalSeller <= 0;
  const paymentFailed = String(order.paymentStatus || '').toLowerCase() === 'failed' && !['CANCELADO', 'CANCELLED'].includes(normStatus);
  // `refundStatus` ya viene acotado por el backend a quien le concierne (al vendedor solo
  // si alguno de SUS items quedo cancelado). Aca se agrega el monto, que antes no se decia:
  // "Reembolso en proceso" sin cifra no le sirve a nadie.
  const hasRefund = ['REEMBOLSADO', 'REEMBOLSO_SOLICITADO'].includes(String(order.refundStatus || '').toUpperCase());

  const controlledAction = getControlledOrderAction(order, mode);

  // Recordatorio de boleta de venta, solo para el vendedor. El backend la exige para
  // confirmar el pedido; el chip/banner cambia de estado cuando ya está cargada.
  const boletaRelevant = isSeller
    && ['PAGADO', 'EN_PREPARACION', 'ENVIADO', 'ENTREGADO'].includes(normStatus);
  const boletaLoaded = boletaRelevant && Boolean(order.boletaVentaDisponible);
  const boletaPending = boletaRelevant && !order.boletaVentaDisponible;

  // La app móvil solo permite avanzar al siguiente estado válido para cada rol.
  const handleQuickStatusChange = () => {
    if (!onUpdateStatus || !controlledAction || controlledAction.waiting || controlledAction.disabled) return;
    if (controlledAction.requiresPin) {
      onSelectOrder?.(order);
      return;
    }
    // Fuera de la comuna el envio se registra con seguimiento y comprobante, que viven en el
    // detalle (POST /envio). El ConfirmDialog de abajo lo marcaba ENVIADO sin ninguno de los dos
    // (H15); el backend ya lo rechaza, asi que se lleva al vendedor directo al formulario.
    // En la vista del vendedor `tipoEnvio` es el de SU tienda (H8).
    if (isSeller && controlledAction.nextStatus === 'ENVIADO' && order.tipoEnvio === 'courier_por_pagar') {
      onSelectOrder?.(order);
      return;
    }
    // Antes preguntaba con `window.confirm`, que en un navegador embebido devuelve
    // `false` sin abrir nada: el boton quedaba mudo. Se pregunta con `ConfirmDialog`,
    // que es lo que ya usa la cancelacion del comprador.
    setActionError('');
    // Confirmar un pedido recién pagado abre el mismo popup "Confirmar pedido" que el
    // detalle (stock y entrega, compatibilidad y boleta), no el ConfirmDialog simple.
    if (isSeller && controlledAction.nextStatus === 'EN_PREPARACION' && onRegisterSaleReceipt
        && (!sellerChecklist.stepsReady || !order.boletaVentaDisponible)) {
      setShowReceiptModal(true);
      return;
    }
    setConfirmAdvance(true);
  };

  const submitSaleReceipt = async (file) => {
    // Sin archivo solo cuando la boleta ya estaba cargada: se confirma sin volver a subirla.
    if (file) await onRegisterSaleReceipt(order, file);
    await onUpdateStatus(order.id, 'EN_PREPARACION');
  };

  const runQuickStatusChange = async () => {
    setIsAdvancing(true);
    setActionError('');
    try {
      await onUpdateStatus(order.id, controlledAction.nextStatus);
      setConfirmAdvance(false);
    } catch (error) {
      setActionError(error.message || 'No se pudo actualizar el pedido.');
    } finally {
      setIsAdvancing(false);
    }
  };

  const avanza = onUpdateStatus && controlledAction && !buyerMultiStore ? controlledAction : null;
  const estado = estadoPedido(rawStatus, isStorePickup);
  const { pasos, actual, listo, sigue } = etapasPedido(order, mode);
  const reembolsado = String(order.refundStatus || '').toUpperCase() === 'REEMBOLSADO';
  const nota = isSeller && (fullyRefundedSale
    ? totalDeductions > 0 ? `Venta reembolsada. Asumiste ${formatCLP(totalDeductions)} de pasarela` : 'Venta reembolsada, sin descuentos'
    : totalDeductions > 0 ? `Ya con ${formatCLP(totalDeductions)} de descuentos` : '');

  return (
    <>
      <Ficha
        className="vped-ficha"
        onAbrir={onSelectOrder && (() => onSelectOrder(order))}
        foto={firstItemPhoto || undefined}
        icono={Package}
        arriba={`${isSeller ? 'Venta' : 'Compra'} ${orderIdShort} · ${orderDate}${orderSource === 'Carrito' ? '' : ` · ${orderSource}`}`}
        titulo={<>{firstItemName}{extraCount > 0 && ` y ${extraCount} más`}{isFirstItemCancelled && ' (cancelado)'}</>}
        datos={[
          [firstItemBrand, firstItemSku && `Código ${firstItemSku}`, items.length === 1 && `${firstItemQty} × ${formatCLP(firstItemPrice)}`].filter(Boolean).join(' · '),
          isSeller ? (
            <span key="quien" className="vped-persona">
              {buyerAvatar ? <img src={buyerAvatar} alt="" referrerPolicy="no-referrer" /> : <User size={16} aria-hidden="true" />}
              <b>{buyerName}</b>
              {buyerPhone && <a href={`tel:${buyerPhone}`} aria-label={`Llamar a ${buyerName}`}><Phone size={14} aria-hidden="true" /> {buyerPhone}</a>}
            </span>
          ) : (
            <span key="quien" className="vped-persona"><Store size={16} aria-hidden="true" /> <b>{sellerName}</b></span>
          ),
        ]}
        estado={!buyerMultiStore && <Estado tono={estado.tono}>{estado.texto}</Estado>}
        precio={formatCLP(isSeller ? totalSeller : refundAmount > 0 ? totalActive : totalBuyer)}
        precioNota={isSeller ? (
          <>
            <button type="button" className="vped-cobros" onClick={() => setShowCommissionModal(true)}>Recibes tú <Info size={15} aria-hidden="true" /></button>
            {nota && <span>{nota}</span>}
          </>
        ) : refundAmount > 0 ? 'Total final' : 'Total'}
        acciones={(
          <>
            {canRetryPayment && (
              <button
                type="button"
                className="vp-boton"
                disabled={isRetryingPayment}
                onClick={() => {
                  if (isRetryingPayment) return;
                  setIsRetryingPayment(true);
                  setActionError('');
                  Promise.resolve(onRetryPayment(order))
                    // El 409 del backend dice que el pedido expiro y quedo cancelado;
                    // sin este catch quedaba como promesa rechazada sin mostrar nada.
                    .catch((err) => setActionError(err?.message || 'No se pudo regenerar el intento de pago.'))
                    .finally(() => setIsRetryingPayment(false));
                }}
              >
                {isRetryingPayment ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <RotateCcw size={17} aria-hidden="true" />}
                {isRetryingPayment ? 'Abriendo el pago…' : 'Pagar ahora'}
              </button>
            )}
            {avanza && !avanza.waiting && (
              <button type="button" className={`vp-boton ${isSeller ? '' : 'is-verde'}`} disabled={avanza.disabled || isAdvancing} onClick={handleQuickStatusChange}>
                {avanza.nextStatus === 'ENVIADO' && !isStorePickup ? <Truck size={17} aria-hidden="true" /> : <Check size={17} aria-hidden="true" />}
                {isAdvancing ? 'Actualizando…' : avanza.label}
              </button>
            )}
            {/* Los popups viven en portales, pero sus eventos suben por React hasta la ficha: aquí se cortan. */}
            {!isSeller && <span className="vped-hueco" onClick={(e) => e.stopPropagation()}><OrderRefundsMenu order={order} trigger="button" /></span>}
            {isSeller && saleMayNeedCreditNote(order) && (
              <span className="vped-hueco" onClick={(e) => e.stopPropagation()}>
                <button type="button" className="vp-boton is-suave" onClick={() => setShowCreditNote(true)}><FileMinus size={17} aria-hidden="true" /> Nota de crédito</button>
                {showCreditNote && <CreditNoteModal order={order} onClose={() => setShowCreditNote(false)} />}
              </span>
            )}
            <button type="button" className="vp-boton is-suave" onClick={() => onSelectOrder?.(order)}>Ver detalle</button>
            {canCancelOrder && <button type="button" className="vp-enlace is-peligro" onClick={() => setConfirmCancel(true)}>Cancelar</button>}
          </>
        )}
      >
        {/* Cada tienda avanza por su cuenta: con varias se ve el estado de cada una. */}
        {buyerMultiStore ? (
          <ul className="vped-tiendas" aria-label="Estado en cada tienda">
            {order.subordenes.map((sub, index) => {
              const perfil = storeProfileById.get(String(sub.proveedorId ?? sub.sellerId ?? ''));
              const logo = resolveMediaUrl(sub.proveedorLogoUrl || sub.sellerLogoUrl || sub.logoUrl || perfil?.logo);
              const suyo = estadoPedido(sub.estado, subOrderDeliveryMethod(sub, order) === 'store_pickup');
              return (
                <li key={sub.proveedorId || sub.id || index}>
                  {logo ? <img src={logo} alt="" referrerPolicy="no-referrer" /> : <i><Store size={15} aria-hidden="true" /></i>}
                  <span>{sub.nombreTienda || perfil?.name || 'Tienda RepuesTop'}</span>
                  <Estado tono={suyo.tono}>{suyo.texto}</Estado>
                </li>
              );
            })}
          </ul>
        ) : pasos && !listo && !claimState?.blocksFinalize && (
          <div className="vped-avance">
            <Etapas pasos={pasos} actual={actual} chica tono={estado.tono === 'ambar' ? 'ambar' : 'azul'} />
            {sigue && !paymentFailed && <p>{sigue}</p>}
          </div>
        )}

        <div className="vp-etiquetas">
          <span><Boxes size={15} aria-hidden="true" /> {itemsCount} {itemsCount === 1 ? 'unidad' : 'unidades'}{cancelledCount > 0 && ` · ${cancelledCount} cancelada${cancelledCount === 1 ? '' : 's'}`}</span>
          <span>{isStorePickup ? <><Store size={15} aria-hidden="true" /> Retiro en tienda</> : <><DeliveryIcon size={15} aria-hidden="true" /> {deliveryTerms}{shippingFee > 0 && `: ${formatCLP(shippingFee)}`}</>}</span>
          {isSeller && deliveryAddress && !isStorePickup && <span><MapPin size={15} aria-hidden="true" /> {deliveryAddressLabel}</span>}
          {isSeller && (order.tipoDocumento || order.documentType) && <span><FileText size={15} aria-hidden="true" /> Pide {order.tipoDocumento === 'factura' || order.documentType === 'factura' ? 'factura' : 'boleta'}</span>}
          {boletaLoaded && <span><FileCheck size={15} aria-hidden="true" /> Boleta cargada</span>}
        </div>

        {pickupCodes.length > 0 && (
          <Aviso tono="verde" icono={KeyRound} titulo={pickupCodes.map(({ code, store }) => (
            <span key={`${store || 'unica'}-${code}`} className="vped-codigo">Código de retiro{store ? ` · ${store}` : ''}: <b>{code}</b></span>
          ))}>
            Dícta{pickupCodes.length > 1 ? 'los' : 'lo'} en la tienda al retirar. No {pickupCodes.length > 1 ? 'los' : 'lo'} compartas por chat.
          </Aviso>
        )}
        {paymentFailed && <Aviso tono="rojo" icono={AlertCircle} titulo="El pago no resultó">{isSeller ? 'El comprador puede intentarlo otra vez desde sus compras.' : 'No se completó el cobro. Puedes intentarlo otra vez.'}</Aviso>}
        {paymentWindow && <Aviso tono={paymentWindow.expired ? 'rojo' : 'ambar'} icono={Clock} titulo={paymentWindow.label} />}
        {hasRefund && (
          <Aviso tono={reembolsado ? 'verde' : 'ambar'} icono={ShieldCheck} titulo={reembolsado ? 'Dinero devuelto' : 'Devolución en proceso'}>
            {[
              refundAmount > 0 && (isSeller ? `Se anularon ${formatCLP(refundAmount)} de este pedido.` : `Se te devuelven ${formatCLP(refundAmount)} por los productos cancelados.`),
              // O57 (pruebas de lanzamiento, 25-sep): sin aceptar el correo de Flow la plata no vuelve.
              !isSeller && !reembolsado && 'Acepta el correo de Flow (info@flow.cl) antes de la fecha límite para recibirla.',
            ].filter(Boolean).join(' ')}
          </Aviso>
        )}
        {claimState && (
          <Aviso tono={claimState.kind === 'resolved' ? 'verde' : claimState.kind === 'mediation' ? 'morado' : 'rojo'} icono={ShieldAlert} titulo={claimState.title}
            accion={<Link to={claimChatPath} state={{ from: currentPathForBack() }} className="vp-boton is-suave">{claimState.linkLabel}</Link>}>
            {claimState.detail}
          </Aviso>
        )}
        {boletaPending && normStatus !== 'PAGADO' && <Aviso tono="ambar" icono={ReceiptText} titulo="Falta la boleta de esta venta">Adjúntala desde el detalle.</Aviso>}
        {cancellationReason && <Aviso tono="gris" icono={XCircle}>{cancellationReason}</Aviso>}
        {/* O67 (pruebas de lanzamiento, 25-sep): una venta devuelta entera no tiene nada que retirar. */}
        {isSeller && normStatus === 'FINALIZADO' && !fullyRefundedSale && (
          <Aviso tono="verde" icono={Banknote}>{withdrawalDate
            ? `Tu dinero se deposita el ${new Date(withdrawalDate).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' })}.`
            : 'Ya puedes pedir este dinero en «Retirar dinero».'}</Aviso>
        )}
        {actionError && !confirmAdvance && !confirmCancel && <Aviso tono="rojo" icono={AlertCircle}>{actionError}</Aviso>}
      </Ficha>

      {showReceiptModal && (
        <SaleReceiptModal
          order={sellerChecklist.orderWithChecklist}
          items={items}
          shipping={shippingFee}
          discount={discount}
          sellerChecklist={sellerChecklist.checklist}
          isStorePickup={isStorePickup}
          onConfirmStock={sellerChecklist.confirmStock}
          onConfirmCompatibility={sellerChecklist.confirmCompatibility}
          onUnconfirmCompatibility={sellerChecklist.unconfirmCompatibility}
          onOpenBuyerChat={isSeller ? openBuyerChat : undefined}
          onSubmit={submitSaleReceipt}
          onClose={() => setShowReceiptModal(false)}
        />
      )}

      <ConfirmDialog
        isOpen={confirmAdvance}
        tone="primary"
        title={controlledAction?.title || '¿Confirmar?'}
        message={controlledAction?.message || ''}
        confirmLabel={controlledAction?.label || 'Confirmar'}
        cancelLabel="Volver"
        isBusy={isAdvancing}
        error={actionError}
        onCancel={() => { if (!isAdvancing) { setConfirmAdvance(false); setActionError(''); } }}
        onConfirm={runQuickStatusChange}
      />

      <ConfirmDialog
        isOpen={confirmCancel}
        title="¿Cancelar este pedido?"
        message={order.encargo
          ? 'Se cancela la reserva por encargo. Esta acción no se puede deshacer; si aún quieres el repuesto tendrás que consultarlo de nuevo.'
          : 'Las unidades vuelven al stock y el pedido queda cancelado. Esta acción no se puede deshacer; si aún quieres el repuesto tendrás que comprarlo de nuevo.'}
        confirmLabel="Sí, cancelar pedido"
        cancelLabel="No, mantenerlo"
        isBusy={isCancelling}
        error={actionError}
        onCancel={() => { if (!isCancelling) { setConfirmCancel(false); setActionError(''); } }}
        onConfirm={() => {
          setIsCancelling(true);
          setActionError('');
          Promise.resolve(onCancelOrder(order))
            .then(() => setConfirmCancel(false))
            .catch((err) => setActionError(err?.message || 'No se pudo cancelar el pedido.'))
            .finally(() => setIsCancelling(false));
        }}
      />

      {/* Desglose de cobros del vendedor (ícono "i" junto a "Neto a recibir") */}
      {showCommissionModal && (
        <SellerChargesBreakdownModal
          orderCode={orderIdShort}
          subtotal={subtotal}
          shippingFee={shippingFee}
          discount={discount}
          commissionBase={commissionBase}
          commissionRate={commissionRate}
          commissionWithIva={repuestopFee}
          paymentProcessingFee={paymentProcessingFee}
          refundAmount={refundAmount}
          refundCharge={refundCharge}
          fullyRefunded={fullyRefundedSale}
          netAmount={totalSeller}
          onClose={() => setShowCommissionModal(false)}
        />
      )}
    </>
  );
}
