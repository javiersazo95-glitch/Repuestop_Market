import React from 'react';
import { resumenDespacho } from '../utils/despachoTienda';
import '../styles/tienda-perfil.css';

/** Como hablar con la tienda sin salir de RepuesTop, y las dudas de siempre respondidas con sus datos. */
export default function TiendaPreguntas({ tienda, onProductos, onPoliticas }) {
  const despacho = resumenDespacho(tienda.metodosEnvio);
  const dudas = [
    ['¿Cómo sé si el repuesto le sirve a mi vehículo?', 'Busca por patente en esta página y verás lo que la tienda declaró compatible. Si te queda la duda, pregúntale en la ficha del repuesto antes de comprar.'],
    ['¿Cómo recibo mi compra?', `${despacho.titulo}. ${despacho.detalle}. Eliges la forma de entrega al pagar.`],
    ['¿Cómo pago?', 'Dentro de RepuesTop, a través de Flow, con tarjeta de crédito o débito. No pagues por fuera: pierdes la compra protegida.'],
    ['¿Qué pasa si el repuesto llega con falla o no es el que pedí?', 'Abre un reclamo desde el detalle de tu pedido. El pago queda retenido mientras se resuelve.'],
  ];

  return (
    <section className="tp-tarjeta tp-preguntas" aria-label="Preguntas a la tienda">
      <h2>Pregúntale a {tienda.nombre}</h2>
      <p>Las consultas van siempre sobre un repuesto, para que la tienda te responda con precisión.</p>
      <ol>
        <li><strong>Elige el repuesto</strong> que te interesa en los productos de la tienda.</li>
        <li><strong>Escribe tu pregunta</strong> en su ficha, o pide una cotización si no tiene precio.</li>
        <li><strong>Te avisamos</strong> cuando la tienda responda{tienda.responseTimeLabel ? ` (tiempo habitual: ${tienda.responseTimeLabel})` : ''}.</li>
      </ol>
      <button type="button" className="tp-boton" onClick={onProductos}>Elegir un repuesto</button>

      <h3>Preguntas frecuentes</h3>
      {dudas.map(([pregunta, respuesta]) => (
        <details key={pregunta}>
          <summary>{pregunta}</summary>
          <p>{respuesta}</p>
        </details>
      ))}
      <button type="button" className="tp-enlace" onClick={onPoliticas}>Ver todas las políticas de la tienda</button>
    </section>
  );
}
