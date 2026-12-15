import { parseShippingMethods, resolveShippingService } from '../data/shippingMethods';

/** Lo que la tienda ofrece de verdad para entregar, en una frase corta: no se promete «todo Chile» sin envío fuera de la comuna. */
export function resumenDespacho(metodosEnvio) {
  const nombres = parseShippingMethods(metodosEnvio).map((metodo) => resolveShippingService(metodo).name);
  const retiro = nombres.includes('Retiro en tienda');
  if (nombres.includes('Envío fuera de la comuna')) {
    return { titulo: 'Despacho a todo Chile', detalle: retiro ? 'También retiro en tienda' : 'Por courier, por pagar' };
  }
  if (nombres.includes('Envío dentro de la comuna')) {
    return { titulo: 'Despacho en la comuna', detalle: retiro ? 'También retiro en tienda' : 'Directo de la tienda' };
  }
  if (retiro) return { titulo: 'Retiro en tienda', detalle: 'Coordina al comprar' };
  return { titulo: 'Entrega', detalle: 'Se define al comprar' };
}
