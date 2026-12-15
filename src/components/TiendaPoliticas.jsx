import React from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, RefreshCcw, ShieldCheck, Truck } from 'lucide-react';
import { parseShippingMethods, resolveShippingService, shippingMethodPrice } from '../data/shippingMethods';
import { formatMinimo, minimoVigente } from '../utils/minimoDespacho';
import { ROUTES } from '../routes/paths';
import '../styles/tienda-perfil.css';

/** Como entrega, cobra y responde la tienda. Lo propio de la tienda va primero; lo demas son las reglas de RepuesTop. */
export default function TiendaPoliticas({ tienda, sobre }) {
  const metodos = parseShippingMethods(tienda.metodosEnvio);

  return (
    <section className="tp-tarjeta tp-politicas" aria-label="Políticas de la tienda">
      <h2>Políticas de la tienda</h2>

      <h3><Truck size={20} aria-hidden="true" /> Envíos y retiro</h3>
      {metodos.length > 0 ? (
        <ul>
          {metodos.map((metodo) => {
            const precio = shippingMethodPrice(metodo);
            return <li key={metodo}>{resolveShippingService(metodo).label}{precio ? `: ${precio}` : ''}</li>;
          })}
        </ul>
      ) : <p>La tienda no ha informado sus formas de entrega.</p>}
      {minimoVigente(tienda.minimoDespacho) && <p>Compra mínima para despachar: {formatMinimo(tienda.minimoDespacho)}.</p>}
      <p>La tienda despacha o deja listo el pedido dentro de 2 días hábiles desde que se confirma el pago.</p>

      <h3><ShieldCheck size={20} aria-hidden="true" /> Garantía</h3>
      {sobre?.garantia && <p><strong>Garantía de la tienda:</strong> {sobre.garantia}</p>}
      <p>Todo repuesto mantiene la garantía legal si llega con falla, no es compatible o no es el que compraste.</p>

      <h3><RefreshCcw size={20} aria-hidden="true" /> Cambios y devoluciones</h3>
      {sobre?.cambios?.length > 0 && <ul>{sobre.cambios.map((texto) => <li key={texto}>{texto}</li>)}</ul>}
      <p>Puedes arrepentirte de la compra dentro de 10 días corridos desde que la recibes, según los <Link to={ROUTES.terms}>términos de RepuesTop</Link>.</p>
      <p>Los repuestos eléctricos no tienen derecho a devolución, pero mantienen la garantía legal si presentan una falla.</p>

      <h3><CreditCard size={20} aria-hidden="true" /> Pago</h3>
      <p>Pagas dentro de RepuesTop, a través de Flow. El dinero queda retenido durante 11 días desde la entrega, o mientras haya un reclamo abierto.</p>
    </section>
  );
}
