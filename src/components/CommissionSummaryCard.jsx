import React, { useState } from 'react';
import { Award } from 'lucide-react';
import { Aviso } from './vista';
import '../styles/vista-perfil.css';
import { calculateSimplePricingSummary, calculateSuggestedPrice, flowRateLabel, standardRateLabel } from '../utils/pricing';
import { useRemoteData } from '../remoteConfig/hooks';
import { usePermisosTienda } from '../hooks/usePermisosTienda';

function formatCLP(amount) {
  const safe = typeof amount === 'number' && !Number.isNaN(amount) ? Math.max(0, Math.round(amount)) : 0;
  return `$${new Intl.NumberFormat('es-CL').format(safe)}`;
}

/**
 * `basePrice` es lo que paga el comprador y la base de la comision. `shippingCost` es la
 * parte que corresponde al envio dentro de la comuna: la comision se cobra sobre el total
 * pagado, despacho incluido (O86), y se muestra para que el vendedor lo vea en el desglose.
 */
export default function CommissionSummaryCard({
  basePrice = 0,
  shippingCost = 0,
  isFounder = false,
  onApplySuggested,
  suggestedContextLabel,
}) {
  // Suscripcion al bootstrap: las tasas (y sus textos) cambian si el dueno las edita en el
  // mantenedor, y el calculo de abajo las lee de `pricingRates()` en cada render.
  useRemoteData();
  // La comisión es la del plan de la tienda: se vuelve a calcular cuando llega o cambia.
  usePermisosTienda();
  const FLOW_RATE_LABEL = flowRateLabel();
  const STANDARD_RATE_LABEL = standardRateLabel();
  const [calculatorMode, setCalculatorMode] = useState('standard');
  const [desiredNetInput, setDesiredNetInput] = useState('');

  const price = Math.min(Number(basePrice) || 0, 99999999);
  if (price <= 0 && calculatorMode === 'standard') return null;

  const { totalFees, netEarnings, breakdown } = calculateSimplePricingSummary(price, isFounder);
  const suggestedPriceForCurrentBase = Math.min(calculateSuggestedPrice(price, isFounder), 99999999);

  // Inverse calculator
  const desiredNetNumeric = Math.min(parseInt(String(desiredNetInput).replace(/\D/g, ''), 10) || 0, 99999999);
  const suggestedSalePriceFromNet = desiredNetNumeric > 0 ? Math.min(calculateSuggestedPrice(desiredNetNumeric, isFounder), 99999999) : 0;

  const inversa = calculatorMode === 'inverse';
  const fila = (nombre, monto, clase) => <div className={clase}><dt>{nombre}</dt><dd>{monto}</dd></div>;

  return (
    <div className="vp-caja vp-tarifa">
      {isFounder && (
        <Aviso tono="ambar" icono={Award} titulo="Tienda Fundadora: RepuesTop no te cobra tarifa">
          Solo pagas Flow ({FLOW_RATE_LABEL} + IVA). Después: {STANDARD_RATE_LABEL} + IVA por venta.
        </Aviso>
      )}

      <div className="vp-tarifa-modos" role="group" aria-label="Qué quieres calcular">
        <button type="button" aria-pressed={!inversa} onClick={() => setCalculatorMode('standard')}>Cuánto recibo</button>
        <button type="button" aria-pressed={inversa} onClick={() => setCalculatorMode('inverse')}>Qué precio poner</button>
      </div>

      {inversa ? (
        <>
          <label className="vp-campo">
            ¿Cuánto quieres recibir en tu cuenta?
            <input type="text" inputMode="numeric" value={desiredNetInput} onChange={(e) => setDesiredNetInput(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="Ej: 45000" maxLength={8} />
          </label>
          {desiredNetNumeric > 0 && (
            <Aviso
              tono="verde"
              titulo={`Cobra ${formatCLP(suggestedSalePriceFromNet)}`}
              accion={onApplySuggested && (
                <button type="button" className="vp-boton is-suave" onClick={() => { onApplySuggested(suggestedSalePriceFromNet); setCalculatorMode('standard'); }}>Usar este precio</button>
              )}
            >
              Es lo que tendría que pagar el comprador.
            </Aviso>
          )}
        </>
      ) : (
        <>
          <dl className="vp-cuentas">
            {shippingCost > 0 && fila('Productos', formatCLP(price - shippingCost))}
            {shippingCost > 0 && fila('Envío', formatCLP(shippingCost))}
            {fila('Paga el comprador', formatCLP(price))}
            {fila(`Tarifa de RepuesTop (${breakdown.rate === 0 ? '0%' : `${Math.round(breakdown.rate * 100)}% + IVA`})`, breakdown.rate === 0 ? formatCLP(0) : `−${formatCLP(breakdown.repuestopWithIva)}`)}
            {fila(`Pago con Flow (${FLOW_RATE_LABEL} + IVA)`, `−${formatCLP(breakdown.flowWithIva)}`)}
            {fila('Recibes', formatCLP(netEarnings), 'is-total')}
          </dl>
          <small>
            En total se descuentan {formatCLP(totalFees)}{shippingCost > 0 ? ', calculados sobre lo que paga el comprador con el envío incluido' : ''}
            {breakdown.rate === 0 ? '' : ` (la tarifa son ${formatCLP(breakdown.repuestopNet)} más ${formatCLP(breakdown.repuestopIva)} de IVA)`}. Se abona unos 11 días después de la entrega, si no hay reclamos.
          </small>
          {suggestedPriceForCurrentBase > price && onApplySuggested && (
            <Aviso
              titulo={`¿Quieres recibir ${formatCLP(price)}? Cobra ${formatCLP(suggestedPriceForCurrentBase)}`}
              accion={<button type="button" className="vp-boton is-suave" onClick={() => onApplySuggested(suggestedPriceForCurrentBase)}>Usar este precio</button>}
            >
              {suggestedContextLabel}
            </Aviso>
          )}
        </>
      )}
    </div>
  );
}
