import React from 'react';
import { AlertTriangle, Loader2, Send } from 'lucide-react';
import CommissionSummaryCard from '../CommissionSummaryCard';
import { LoPedido } from './LoPedido';
import { Aviso, HojaVista } from '../vista';
import { pesos } from '../conversacion/Conversacion';
import { conTildes } from '../../utils/estadoCotizacion';
import { QUOTE_AVAILABILITY_OPTIONS, QUOTE_DELIVERY_OPTIONS, QUOTE_VALIDITY_OPTIONS, QUOTE_WARRANTY_OPTIONS } from '../../utils/quoteFlow';

const soloNumeros = (valor) => valor.replace(/[^0-9]/g, '').slice(0, 8);

/** Desplegable que también muestra el valor guardado cuando no está entre las opciones. */
function Lista({ etiqueta, valor, opciones, onCambio, children }) {
  return (
    <label className="vp-campo">{etiqueta}
      <select value={valor} onChange={(event) => onCambio(event.target.value)}>{[...new Set([...opciones, valor])].filter(Boolean).map((opcion) => <option key={opcion} value={opcion}>{conTildes(opcion)}</option>)}</select>
      {children}
    </label>
  );
}

function Dinero({ etiqueta, valor, onCambio, ayuda, ...resto }) {
  return (
    <label className="vp-campo">{etiqueta}
      <span className="vc-dinero"><i aria-hidden="true">$</i><input type="text" inputMode="numeric" value={valor ? Number(valor).toLocaleString('es-CL') : ''} onChange={(event) => onCambio(soloNumeros(event.target.value))} placeholder="0" {...resto} /></span>
      {ayuda && <small>{ayuda}</small>}
    </label>
  );
}

/** La tienda escribe o cambia su precio. La cantidad y la entrega las eligió el cliente: se muestran, no se cambian. */
export default function EditorPrecio({ c, isFounder }) {
  const e = c.editor;
  const envio = e.isLocalDelivery ? e.localShippingCost : 0;
  const total = e.finalPrice + envio;
  const cerrar = () => e.abrir(false);
  return (
    <HojaVista
      ancha titulo={c.activeQuote ? 'Cambiar tu precio' : 'Responder con tu precio'} bajada={`Para ${c.participantName}`} onCerrar={cerrar} fijo={c.isSending}
      pie={(
        <>
          <p className="vc-pie-total"><small>El cliente paga</small><strong>{Number(e.unitPrice) > 0 ? pesos(total) : 'Falta tu precio'}</strong></p>
          <button type="button" className="vp-boton is-suave" onClick={cerrar} disabled={c.isSending}>Cancelar</button>
          <button type="submit" form="vc-editor" className="vp-boton" disabled={c.isSending}>{c.isSending ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />} {c.isSending ? 'Enviando…' : 'Enviar precio'}</button>
        </>
      )}
    >
      <form id="vc-editor" className="vc-formulario" onSubmit={e.enviar}>
        <LoPedido producto={c.productName} requested={c.requested} vehiculo={c.requestedVehicleSheet} esTienda />

        <section className="vc-caja">
          <h4>Tu precio</h4>
          <div className="vp-campos">
            <Dinero etiqueta="Precio de cada unidad" valor={e.unitPrice} onCambio={e.setUnitPrice} required />
            <Dinero etiqueta="Descuento al total (opcional)" valor={e.discount} onCambio={e.setDiscount} ayuda="Déjalo vacío si no hay descuento." />
          </div>
          {Number(e.unitPrice) > 0 && (
            <dl className="vp-cuentas">
              <div><dt>{`${pesos(e.unitPrice)} por ${c.requested.requestedQty}`}</dt><dd>{pesos(e.subtotal)}</dd></div>
              {e.normalizedDiscount > 0 && <div><dt>Descuento</dt><dd>−{pesos(e.normalizedDiscount)}</dd></div>}
              {e.isLocalDelivery && <div><dt>Envío dentro de la comuna</dt><dd>{e.deliveryCost ? pesos(e.localShippingCost) : 'Sin tarifa configurada'}</dd></div>}
              <div className="is-total"><dt>El cliente paga</dt><dd>{pesos(total)}</dd></div>
            </dl>
          )}
          {e.isLocalDelivery && <small className="vc-ayuda">El costo del envío sale de los envíos que configuraste en tu tienda.</small>}
          <div className="vc-comision">
            <CommissionSummaryCard
              basePrice={total} shippingCost={envio} isFounder={isFounder}
              suggestedContextLabel="Al usarlo se ajusta el precio de cada unidad."
              onApplySuggested={(valor) => e.setUnitPrice(String(Math.min(Math.ceil((Math.max(0, valor - envio) + e.normalizedDiscount) / e.quantity), 99999999)))}
            />
          </div>
        </section>

        <section className="vc-caja">
          <h4>Entrega y condiciones</h4>
          <div className="vp-campos">
            {c.stockQuery && (
              <label className="vp-campo">¿Cómo lo vendes?
                <select value={e.encargo ? 'encargo' : 'stock'} onChange={(event) => e.setEncargo(event.target.value === 'encargo')}><option value="encargo">Por encargo: lo mando a pedir</option><option value="stock">Ya lo tengo</option></select>
              </label>
            )}
            {c.stockQuery && e.encargo
              ? <label className="vp-campo">¿En cuántos días llega?<input type="number" min="1" max="120" inputMode="numeric" value={e.encargoDias} onChange={(event) => e.setEncargoDias(event.target.value)} placeholder="Ej: 10" required /><small>Al pagar, el cliente reserva la pieza y tú la mandas a pedir.</small></label>
              : <Lista etiqueta="Disponibilidad" valor={e.availability} opciones={QUOTE_AVAILABILITY_OPTIONS} onCambio={e.setAvailability} />}
            {c.requested.hasRequestedDeliveryTerms
              ? <div className="vp-campo">Entrega<span className="vc-fijo">{e.deliveryTerms}</span><small>La eligió el cliente.</small></div>
              : <label className="vp-campo">Entrega<select value={e.deliveryTerms} onChange={(event) => e.setDeliveryTerms(event.target.value)} required><option value="">Elige cómo lo entregas</option>{QUOTE_DELIVERY_OPTIONS.map((opcion) => <option key={opcion}>{opcion}</option>)}</select></label>}
            <Lista etiqueta="Garantía" valor={e.warranty} opciones={QUOTE_WARRANTY_OPTIONS} onCambio={e.setWarranty} />
            <Lista etiqueta="¿Hasta cuándo vale este precio?" valor={e.validity} opciones={QUOTE_VALIDITY_OPTIONS} onCambio={e.setValidity}><small>Después el cliente ya no puede pagarlo.</small></Lista>
          </div>
          <label className="vp-campo">Nota para el cliente (opcional)
            <textarea rows="3" value={e.responseNotes} onChange={(event) => e.setResponseNotes(event.target.value)} maxLength="500" placeholder="Marca, detalles de la entrega u otra cosa que deba saber" />
            <small>No escribas teléfonos, correos ni enlaces. {e.responseNotes.length}/500</small>
          </label>
        </section>
        {e.error && <Aviso tono="rojo" icono={AlertTriangle}>{e.error}</Aviso>}
      </form>
    </HojaVista>
  );
}
