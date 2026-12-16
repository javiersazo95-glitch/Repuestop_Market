import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Flag, LifeBuoy, MessageSquare, Package } from 'lucide-react';
import { resolveMediaUrl } from '../services/api';
import { isQuoteRequestMessage, isStockQueryConversation } from '../utils/inquiry';
import { helpContactPath } from '../routes/paths';
import { conTildes, entregaCotizacion, estadoDeConversacion, totalCotizacion } from '../utils/estadoCotizacion';
import { Estado, Ficha } from './vista';
import { SinLeer, fechaHora, pesos } from './conversacion/Conversacion';

/** Una cotización de la lista: con quién, por qué repuesto, cuánto y qué sigue. Toda la ficha abre la conversación. */
export default function QuoteCard({ quote, mode = 'seller', onSelectQuote, onOpenReport }) {
  const navigate = useNavigate();
  const esTienda = mode === 'seller';
  const { clave, tono, estado, titulo, texto } = estadoDeConversacion(quote, esTienda);
  const cotizacion = quote.cotizacion;
  const nombre = quote.otroParticipanteNombre || quote.compradorNombre || (esTienda ? 'Cliente' : 'Tienda');
  const mensaje = quote.ultimoMensaje || quote.mensaje || '';
  const sinLeer = Number(quote.mensajesNoLeidos || 0);
  const tocaHacer = esTienda ? ['pendiente', 'pausada', 'vencida'].includes(clave) : clave === 'respondida';
  const abrir = () => onSelectQuote?.(quote);
  return (
    <Ficha
      className="vc-ficha" icono={Package} foto={resolveMediaUrl(quote.productoImagenUrl || quote.imagenUrl) || undefined} tono={tocaHacer ? tono : undefined} onAbrir={abrir}
      arriba={`${nombre} · ${fechaHora(quote.ultimoMensajeFecha || quote.createdAt)}`} titulo={quote.productoNombre || quote.productName || 'Consulta de repuesto'}
      estado={<>{sinLeer > 0 && <SinLeer cuantos={sinLeer} />}<Estado tono={tono}>{estado}</Estado></>}
      precio={cotizacion ? pesos(totalCotizacion(cotizacion)) : null} precioNota={cotizacion ? entregaCotizacion(cotizacion) : null}
      datos={[isStockQueryConversation(quote) && 'Pregunta si se puede encargar']}
      acciones={(
        <>
          <button type="button" className={`vp-boton ${tocaHacer ? '' : 'is-suave'}`} onClick={abrir}>
            {{ pendiente: esTienda ? 'Responder' : 'Ver conversación', pausada: esTienda ? 'Responder' : 'Ver conversación', vencida: esTienda ? 'Enviar nuevo precio' : 'Ver conversación', respondida: esTienda ? 'Ver conversación' : 'Ver el precio' }[clave] || 'Ver conversación'} <ArrowRight size={17} aria-hidden="true" />
          </button>
          {!esTienda && (
            <details className="vc-mas" onClick={(event) => event.stopPropagation()}>
              <summary>Más opciones</summary>
              <div>
                <button type="button" className="vp-enlace" onClick={() => navigate(helpContactPath('buyer-quote'))}><LifeBuoy size={17} aria-hidden="true" /> Pedir ayuda</button>
                <button type="button" className="vp-enlace is-peligro" onClick={() => onOpenReport?.(quote)}><Flag size={17} aria-hidden="true" /> Reportar a la tienda</button>
              </div>
            </details>
          )}
        </>
      )}
    >
      <p className="vc-siguiente"><b>{titulo}.</b> {conTildes(texto)}</p>
      {mensaje && !isQuoteRequestMessage(mensaje) && <p className="vc-ultimo"><MessageSquare size={16} aria-hidden="true" /><span>{mensaje}</span></p>}
    </Ficha>
  );
}
