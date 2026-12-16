import { buyerClaimState, isStorePickupOrder, normalizeOrderStatus, sellerFinalizationAvailability } from './orderStatusFlow';

/** Estado de un pedido en palabras, con su color (`tono` de components/vista). */
const ESTADOS = {
  PENDIENTE: ['Falta pagar', 'ambar'],
  PAGADO: ['Pagado', 'azul'],
  EN_PREPARACION: ['En preparación', 'azul'],
  ENVIADO: ['En camino', 'azul'],
  LISTO_RETIRO: ['Listo para retirar', 'verde'],
  ENTREGADO: ['Recibido', 'verde'],
  FINALIZADO: ['Terminado', 'verde'],
  EN_MEDIACION: ['En mediación', 'morado'],
  CANCELADO: ['Cancelado', 'gris'],
  CANCELLED: ['Cancelado', 'gris'],
  RECHAZADO: ['Pago rechazado', 'rojo'],
  REEMBOLSADO: ['Reembolsado', 'gris'],
};
export function estadoPedido(estado, retiro) {
  const clave = normalizeOrderStatus({ estado });
  const [texto, tono] = ESTADOS[clave === 'ENVIADO' && retiro ? 'LISTO_RETIRO' : clave] || ESTADOS.PENDIENTE;
  return { texto, tono };
}

const ORDEN = { comprador: ['PENDIENTE', 'EN_PREPARACION', 'ENVIADO', 'ENTREGADO', 'FINALIZADO'], tienda: ['PAGADO', 'EN_PREPARACION', 'ENVIADO', 'ENTREGADO', 'FINALIZADO'] };

/**
 * En qué va un pedido: `pasos` y `actual` para `Etapas` (nulos si está cancelado, en mediación o es de varias tiendas, que
 * avanzan por separado) y `sigue`, lo que falta hacer o esperar. Solo describe: las acciones salen de `getControlledOrderAction`.
 */
export function etapasPedido(pedido, modo) {
  const comprador = modo === 'buyer';
  const retiro = isStorePickupOrder(pedido);
  const estado = normalizeOrderStatus(pedido);
  const buscado = comprador && estado === 'PAGADO' ? 'EN_PREPARACION' : estado;
  const actual = ORDEN[comprador ? 'comprador' : 'tienda'].indexOf(buscado);
  const entrega = retiro ? 'Por retirar' : 'En camino';
  const reclamo = comprador && buyerClaimState(pedido)?.blocksFinalize;
  const sigue = {
    PENDIENTE: comprador ? 'Págalo para que la tienda lo reserve.' : '',
    PAGADO: comprador ? 'La tienda está revisando tu pedido para prepararlo.' : 'Revisa que tienes el repuesto, sube la boleta y confirma.',
    EN_PREPARACION: comprador ? 'La tienda está preparando tu pedido.' : retiro ? 'Prepáralo y avisa cuando esté listo para retirar.' : 'Prepáralo y registra el envío.',
    ENVIADO: comprador
      ? retiro ? 'Ya puedes ir a buscarlo. Lleva tu código de retiro.' : 'Cuando llegue, revísalo y marca que lo recibiste.'
      : retiro ? 'Cuando venga el cliente, pídele su código de 6 dígitos.' : 'Esperando que el cliente marque que lo recibió.',
    ENTREGADO: comprador
      ? reclamo ? '' : 'Si todo está bien, finaliza la compra. Si algo falló, abre un reclamo.'
      : sellerFinalizationAvailability(pedido).enabled ? 'Ya puedes finalizarlo para pedir tu dinero.' : 'El cliente ya lo tiene. Podrás finalizarlo 3 días después de que lo recibió.',
  }[estado] || '';
  return {
    pasos: actual < 0 ? null : comprador ? ['Pago', 'Preparación', entrega, 'Recibido', 'Terminado'] : ['Por confirmar', 'Preparación', entrega, 'Recibido', 'Terminado'],
    actual: Math.max(0, actual),
    listo: estado === 'FINALIZADO',
    sigue,
  };
}
