import { deliveryTermsLabel, isConversationPaused, isQuoteExpired, quoteChargeBase, quoteExpirationLabel, quoteShippingCost } from './quoteFlow';

/**
 * En qué va una cotización y qué sigue, en palabras: lo usan la lista y la conversación, para que digan lo mismo.
 * `etapa` es la posición en las etapas (preguntar, precio, compra).
 */
export function estadoCotizacion({ cotizacion, cerrada, pausada, vencida, pedidoId, stock }, esTienda, ahora = Date.now()) {
  if (pedidoId != null) return esTienda
    ? { clave: 'comprada', tono: 'verde', estado: 'Te compraron', titulo: 'El cliente pagó tu precio', texto: 'Prepara la entrega desde «Pedidos recibidos».', boton: 'Ver el pedido', etapa: 2, listo: true }
    : { clave: 'comprada', tono: 'verde', estado: 'Comprado', titulo: 'Ya lo compraste', texto: 'Sigue la entrega en «Mis compras».', boton: 'Ver mi compra', etapa: 2, listo: true };
  if (cerrada) return { clave: 'cerrada', tono: 'gris', estado: 'Cerrada', titulo: 'Esta conversación está cerrada', texto: esTienda ? 'Puedes leerla, pero ya no se puede responder.' : 'Si todavía lo necesitas, pide un precio nuevo desde la página del repuesto.', boton: esTienda ? '' : 'Ver el repuesto', etapa: cotizacion ? 1 : 0, listo: Boolean(cotizacion) };
  if (pausada) return esTienda
    ? { clave: 'pausada', tono: 'ambar', estado: 'Pide un cambio', titulo: 'El cliente pidió un cambio', texto: 'No puede pagar hasta que respondas.', boton: 'Enviar nuevo precio', etapa: 1 }
    : { clave: 'pausada', tono: 'ambar', estado: 'Cambio pedido', titulo: 'Pediste un cambio', texto: 'No puedes pagar hasta que la tienda te responda.', boton: 'Cancelar el cambio', etapa: 1 };
  if (cotizacion && vencida) return esTienda
    ? { clave: 'vencida', tono: 'rojo', estado: 'Precio vencido', titulo: 'Tu precio venció', texto: 'El cliente ya no puede pagarlo. Si aún lo tienes, envíalo de nuevo.', boton: 'Enviar nuevo precio', etapa: 1 }
    : { clave: 'vencida', tono: 'rojo', estado: 'Precio vencido', titulo: 'Este precio venció', texto: 'Pide uno nuevo desde la página del repuesto.', boton: 'Ver el repuesto', etapa: 1 };
  if (cotizacion) {
    const vence = vigenciaCotizacion(cotizacion, ahora);
    return esTienda
      ? { clave: 'respondida', tono: 'azul', estado: 'Precio enviado', titulo: 'Ya enviaste tu precio', texto: `Falta que el cliente pague. ${vence}.`, boton: 'Cambiar el precio', etapa: 2 }
      : { clave: 'respondida', tono: 'verde', estado: 'Con precio', titulo: 'La tienda te dio su precio', texto: `${vence}. Revisa la entrega y, si te conviene, paga.`, boton: 'Revisar y pagar', etapa: 2 };
  }
  if (esTienda) return { clave: 'pendiente', tono: 'ambar', estado: 'Por responder', titulo: 'El cliente espera tu precio', texto: stock ? 'Pregunta si puedes encargar este repuesto, que hoy no tienes. Respóndele con el precio y en cuántos días llega.' : 'Respóndele con el precio, la entrega y la garantía.', boton: 'Responder con precio', etapa: 1 };
  return { clave: 'pendiente', tono: 'azul', estado: 'Esperando precio', titulo: 'La tienda está viendo tu consulta', texto: stock ? 'Preguntaste si puede encargar este repuesto, que hoy no tiene. Te responderá aquí con el precio y en cuántos días llega.' : 'Te responderá aquí con el precio y la entrega.', boton: '', etapa: 1 };
}

export const ETAPAS_COTIZACION = {
  comprador: ['Preguntaste', 'Te dan el precio', 'Compras'],
  tienda: ['Te preguntaron', 'Das tu precio', 'Te compran'],
};

/** El estado de una conversación de la lista, con los datos que trae. */
export const estadoDeConversacion = (conversacion, esTienda) => estadoCotizacion({
  cotizacion: conversacion.cotizacion, cerrada: conversacion.estado === 'CERRADA', pausada: isConversationPaused(conversacion),
  vencida: isQuoteExpired(conversacion.cotizacion), pedidoId: conversacion.pedidoCotizacionId, stock: String(conversacion.motivo || '').toUpperCase() === 'STOCK',
}, esTienda);

/** Hasta cuándo vale el precio: desde dos días se cuenta en días («Vence en 6 días», no «en 150 h»). */
export function vigenciaCotizacion(cotizacion, ahora = Date.now()) {
  const texto = quoteExpirationLabel(cotizacion, ahora);
  const horas = Number(texto.match(/(\d+) h\b/)?.[1]);
  if (horas >= 48) return `Vence en ${Math.floor(horas / 24)} días`;
  return texto === 'Cotización vencida' ? 'Ya venció' : conTildes(texto);
}

/** «Envío dentro de la comuna», sin el costo entre paréntesis que guardan algunas. */
export const entregaSola = (cotizacion) => String(deliveryTermsLabel(cotizacion?.condicionesEntrega) || '').replace(/\s*\(\$[\d.,]+\)/, '');

/** Cómo se entrega y si el envío ya está en el total: «Retiro en tienda», «Envío dentro de la comuna, incluido». */
export function entregaCotizacion(cotizacion) {
  const entrega = entregaSola(cotizacion);
  if (!entrega) return 'Entrega por confirmar';
  return quoteShippingCost(cotizacion) > 0 ? `${entrega}, incluido` : entrega;
}

/** Lo que paga el cliente: productos, menos descuento, más el envío dentro de la comuna. */
export const totalCotizacion = quoteChargeBase;

/** Las opciones guardadas vienen sin tildes («Valida por 7 dias»): así se muestran. */
export const conTildes = (texto) => String(texto || '').replace(/\bValida\b/g, 'Válida').replace(/\bdias\b/g, 'días').replace(/\bgarantia\b/g, 'garantía');
