import React, { useState } from 'react';
import { cancellationReasonLabel } from '../../../data/cancellationReason';
import { isCancelledItem, orderDeliverySummary, orderDisplayCode, orderNumberRef, subOrderDeliveryMethod } from '../../../data/orderIdentity';
import { buyerClaimState, getControlledOrderAction, isStorePickupOrder, normalizeOrderStatus, orderPaymentWindow } from '../../../data/orderStatusFlow';
import { refundState } from '../../../data/refundStatus';
import { buyerCaseChatPath, profileOrderPath } from '../../../routes/paths';
import { resolveMediaUrl } from '../../../services/api';
import { formatCLP } from '../../../utils/garage/base';
import { useAccion } from '../../garage/comun';
import OrderRefundsMenu from '../../OrderRefundsMenu';
import { Boton, Confirmar, Hoja, Ico, Tocable, Txt } from '../ui';
import { Foto } from './repuestosPieza';

/** Los estados como los nombra la app: [texto, tono, icono]. */
export const ESTADOS = {
  pending: ['Pendiente', 'amber', 'time-outline'], preparing: ['En preparación', 'amber', 'construct-outline'], sent: ['Enviado', 'blue', 'cube-outline'], received: ['Recibido', 'green', 'checkmark-circle-outline'],
  finished: ['Finalizado', 'green', 'shield-checkmark-outline'], mediation: ['En mediación', 'purple', 'people-outline'], cancelled: ['Cancelado', 'red', 'close-circle-outline'], retomar: ['Retomar', 'red', 'refresh-outline'],
};
const CLAVE = { PENDIENTE: 'retomar', PAGADO: 'pending', EN_PREPARACION: 'preparing', ENVIADO: 'sent', ENTREGADO: 'received', FINALIZADO: 'finished', EN_MEDIACION: 'mediation', CANCELADO: 'cancelled' };
const claveDe = (estado) => CLAVE[normalizeOrderStatus({ estado })] || 'pending';
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** En qué va un pedido del comprador; uno sin pagar queda en «retomar». */
export const estadoDe = (o) => claveDe(o.estado || o.status);
export const mediacionAbierta = (o) => estadoDe(o) === 'mediation' && !['RESUELTA', 'CERRADA'].includes(String(o.estadoMediacion || '').toUpperCase());
export const nombreItem = (i) => i?.nombreProducto || i?.titulo || i?.nombre || i?.productName || i?.repuestoNombre || 'Repuesto';
export const tiendasDe = (o) => [...new Set([...(o.subordenes || []).map((s) => s?.nombreTienda), ...(o.items || []).map((i) => i.proveedorNombre || i.sellerName || i.nombreTienda), o.vendedorNombre || o.nombreTienda].filter(Boolean))];

function cuando(valor) {
  const f = new Date(valor);
  if (Number.isNaN(f.getTime())) return '';
  return `${f.getDate()} ${MESES[f.getMonth()]}${f.getFullYear() === new Date().getFullYear() ? '' : ` ${f.getFullYear()}`} · ${f.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false })}`;
}

/** La etiqueta de la tarjeta: la devolución manda sobre el estado. */
function etiquetaDe(o, clave, retiro) {
  const anulado = clave === 'cancelled';
  const r = refundState(o);
  if (r === 'SOLICITADO' || r === 'EN_PROCESO') return ['Devolución solicitada · Acepta el correo de Flow', 'amber', 'mail-unread-outline'];
  if (r === 'ACEPTADO') return ['Devolución aceptada', 'green', 'checkmark-circle-outline'];
  if (r === 'RECHAZADO') return ['Devolución rechazada · Contáctanos', 'red', 'alert-circle-outline'];
  if (r === 'ERROR') return ['Devolución en revisión', 'amber', 'time-outline'];
  if (r === 'REEMBOLSADO') return [anulado ? 'Cancelado y reembolsado' : Number(o.montoReembolsado || 0) >= Number(o.total || 0) ? 'Reembolso total' : 'Reembolso parcial', 'red', 'shield-checkmark-outline'];
  if (clave === 'sent' && retiro) return ['Listo para retirar', 'blue', 'storefront-outline'];
  if (clave === 'mediation' && !mediacionAbierta(o)) return ['Resuelta', 'green', 'checkmark-circle-outline'];
  return ESTADOS[clave];
}

const iconoEnvio = (metodo, retiro) => (retiro ? 'storefront-outline' : /local|dentro/i.test(metodo) ? 'bicycle-outline' : 'm:truck-outline');
const Linea = ({ icono, c = 'muted', children }) => <p className="af-linea"><Ico n={icono} s={14} c={c === 'error' ? 'var(--mal)' : 'var(--gris)'} /><Txt v="caption" c={c}>{children}</Txt></p>;

/** En qué va cada tienda de un pedido repartido. */
function EstadosPorTienda({ pedido: o, onCerrar }) {
  return (
    <Hoja titulo="Estado por tienda" bajada={`Pedido ${orderDisplayCode(o)}`} onCerrar={onCerrar}>
      <ul className="af-tiendas">{o.subordenes.map((s, i) => {
        const [texto, tono, icono] = claveDe(s.estado) === 'sent' && subOrderDeliveryMethod(s, o) === 'store_pickup' ? ['Listo para retirar', 'blue', 'cube-outline'] : ESTADOS[claveDe(s.estado)];
        return <li key={s.proveedorId || i}><Foto src={s.proveedorLogoUrl || s.logoUrl}><Ico n="storefront-outline" s={16} c="var(--p)" /></Foto><Txt l={1}>{s.nombreTienda || 'Tienda'}</Txt><span className={`af-insignia es-${tono}`}><Ico n={icono} s={14} /><Txt v="label">{texto}</Txt></span></li>;
      })}</ul>
    </Hoja>
  );
}

/** Una compra: franja con su estado, resumen de lo comprado y «Ver más» con el resto. */
export default function TarjetaPedido({ pedido: o, abierto, onAbrir, onPagar, onEstado }) {
  const [capa, setCapa] = useState(null);
  const { ocupado, error, correr, setError } = useAccion();
  const clave = estadoDe(o);
  const sinPagar = clave === 'retomar';
  const retiro = isStorePickupOrder(o);
  const [texto, tono, icono] = etiquetaDe(o, clave, retiro);
  const franja = clave === 'finished' ? 'neutral' : clave === 'mediation' && !mediacionAbierta(o) ? 'green' : ESTADOS[clave][1];
  const vivos = (o.items || []).filter((i) => !isCancelledItem(i));
  const items = vivos.length ? vivos : o.items || [];
  const primero = items[0];
  const mas = Math.max(0, items.length - 1);
  const cantidad = (i) => Number(i.cantidad || i.quantity || 1);
  const unidades = items.reduce((n, i) => n + cantidad(i), 0);
  const tiendas = tiendasDe(o);
  const varias = (o.subordenes || []).length > 1;
  const reclamo = clave !== 'cancelled' && buyerClaimState(o);
  const tiendaCaso = (o.subordenes || []).find((s) => String(s?.estadoCaso).toUpperCase() === 'EN_MEDIACION') || (o.subordenes || []).find((s) => s?.estadoCaso);
  const codigo = clave === 'sent' && retiro && !varias && (o.codigoRetiro || o.subordenes?.[0]?.codigoRetiro);
  const avanza = !varias && !(clave === 'sent' && retiro) && getControlledOrderAction(o, 'buyer');
  const envio = orderDeliverySummary(o);
  const metodo = o.tipoEnvio || envio;
  const motivo = clave === 'cancelled' && cancellationReasonLabel(o, 'buyer');
  const plazo = sinPagar && orderPaymentWindow(o);
  const detalle = profileOrderPath(orderNumberRef(o));
  const cerrar = () => { setCapa(null); setError(''); };
  const confirmar = async (estado) => { if (await correr(() => onEstado(o, estado))) setCapa(null); };
  return (
    <article className="af-compra-carta">
      <header className={`es-${franja}`}>
        <div><Txt v="h3" as="h2" l={1}>Pedido {orderDisplayCode(o)}</Txt>{varias ? <button type="button" className="af-insignia es-ver" onClick={() => setCapa('tiendas')}><Ico n="layers-outline" s={14} /><Txt v="label">Ver estados</Txt></button> : <span className={`af-insignia es-${tono}`}><Ico n={icono} s={14} /><Txt v="label" l={1}>{texto}</Txt></span>}</div>
        <p><Ico n="calendar-outline" s={12} /><Txt v="caption">{cuando(o.createdAt || o.fecha)}</Txt><Txt v="caption">•</Txt><Ico n={iconoEnvio(metodo, retiro)} s={12} /><Txt v="caption">{retiro ? 'Retiro' : 'Despacho'}</Txt></p>
      </header>
      <div className="af-orden-cuerpo">
        <Tocable to={detalle} className="af-orden-item" aria-label={`Ver el pedido ${orderDisplayCode(o)}`}>
          <i><Foto src={resolveMediaUrl(primero?.imagenUrl || primero?.imageUrl || primero?.imageUrls?.[0])}><Ico n="cube-outline" s={20} c="var(--p)" /></Foto>{mas > 0 && <b>+{mas}</b>}</i>
          <span><span><Ico n="storefront" s={13} c="var(--marino)" /><Txt v="strong" l={1}>{tiendas.length > 1 ? `${tiendas.length} tiendas` : tiendas[0] || 'Vendedor'}</Txt></span><Txt v="caption" l={1}>{nombreItem(primero)}</Txt><Txt v="caption" c="muted">{unidades} {unidades === 1 ? 'unidad' : 'unidades'}</Txt></span>
          <span><Txt v="caption" c="muted">Total</Txt><Txt v="strong" c="primary">{formatCLP(Number(o.total || 0))}</Txt></span>
        </Tocable>
        {(sinPagar || reclamo) && <p className="af-alertas">{sinPagar && <Txt v="caption" w={700} className="es-mal">Pendiente de pago</Txt>}{reclamo && <Txt v="caption" w={700} className="es-caso">{reclamo.title}</Txt>}</p>}
        {codigo && <p className="af-codigo"><Ico n="key-outline" s={16} c="var(--p)" /><Txt v="caption" c="muted">Código de retiro</Txt><Txt v="h3" c="primary" as="b">{String(codigo).replace(/^(\d{3})(\d{3})$/, '$1 $2')}</Txt></p>}
        {abierto && (
          <div className="af-mas">
            {motivo && <Linea icono="close-circle-outline" c="error">{motivo}</Linea>}
            {sinPagar && <Linea icono="alert-circle-outline">{plazo ? `${plazo.label}. Si no se paga a tiempo, el pedido se cancela solo.` : 'Abre el pedido para retomar el pago.'}</Linea>}
            {reclamo && <Tocable to={buyerCaseChatPath(o.id, tiendaCaso?.proveedorId)} className="af-linea es-caso"><Ico n="shield-outline" s={14} /><Txt v="caption">{reclamo.detail || reclamo.title}</Txt><Txt v="caption" w={700}>{reclamo.linkLabel}</Txt><Ico n="chevron-forward" s={14} /></Tocable>}
            {tiendas.length > 1 && <Linea icono="storefront-outline">{tiendas.join(', ')}</Linea>}
            {envio && <Linea icono={iconoEnvio(metodo, retiro)}>{envio}</Linea>}
            {primero && <Linea icono="pricetag-outline">{[primero.marca || primero.marcaRepuesto, (primero.sku || primero.skuProveedor) && `SKU ${primero.sku || primero.skuProveedor}`, `${formatCLP(Number(primero.precioUnitario || primero.precio || 0))} × ${cantidad(primero)}`, mas > 0 && `y ${mas} ${mas === 1 ? 'producto más' : 'productos más'}`].filter(Boolean).join(' · ')}</Linea>}
          </div>
        )}
        {sinPagar && onPagar && <Boton ancho icono="refresh-outline" cargando={ocupado && !capa} onClick={() => correr(() => onPagar(o))}>Retomar compra</Boton>}
        {sinPagar && !varias && <Boton ancho tipo="borde" className="af-cancelar" icono="close-circle-outline" disabled={ocupado} onClick={() => setCapa('cancelar')}>Cancelar pedido</Boton>}
        {avanza && <Boton ancho icono="checkmark-circle-outline" onClick={() => setCapa('avanzar')}>{avanza.label}</Boton>}
        <OrderRefundsMenu order={o} trigger="button" />
        {error && !capa && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
      </div>
      <footer><button type="button" aria-expanded={abierto} aria-label={abierto ? 'Ocultar información del pedido' : 'Mostrar toda la información del pedido'} onClick={onAbrir}><Ico n={abierto ? 'chevron-up' : 'chevron-down'} s={18} /><Txt v="caption" w={700}>{abierto ? 'Ver menos' : 'Ver más'}</Txt></button><i /><Tocable to={detalle} aria-label="Ir al detalle del pedido"><Txt v="caption" w={700}>Ir al detalle</Txt><Ico n="arrow-forward" s={16} /></Tocable></footer>
      {capa === 'tiendas' && <EstadosPorTienda pedido={o} onCerrar={cerrar} />}
      {capa === 'avanzar' && avanza && <Confirmar titulo={avanza.title} texto={avanza.message} confirmar={avanza.label} ocupado={ocupado} error={error} onCerrar={cerrar} onConfirmar={() => confirmar(avanza.nextStatus)} />}
      {capa === 'cancelar' && (
        <Hoja titulo="Cancelar pedido" fijo={ocupado} onCerrar={cerrar} icono={<i className="ap-redondo es-red"><Ico n="close-circle-outline" s={24} /></i>}
          pie={<><Boton tipo="borde" ancho disabled={ocupado} onClick={cerrar}>No, mantener</Boton><Boton tipo="peligro" ancho cargando={ocupado} onClick={() => confirmar('CANCELADO')}>Sí, cancelar</Boton></>}>
          <Txt c="muted" as="p">¿Estás seguro de que deseas cancelar este pedido? Esta acción liberará los productos reservados y no se puede deshacer.</Txt>{error && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
        </Hoja>
      )}
    </article>
  );
}
