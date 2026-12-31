import React, { useState } from 'react';
import { usePerfilPlanes } from '../../hooks/usePerfilPlanes';
import { baseRateLabel, calculateSimplePricingSummary, flowRateLabel, pricingRates } from '../../utils/pricing';
import { montoCLP } from '../../utils/activacionTienda';
import ComisionGrande from './ComisionGrande';
import RepuestinDice from './RepuestinDice';

/** Rango de la calculadora: de un repuesto chico a uno de alto valor. */
const PRECIO_MIN = 5000;
const PRECIO_MAX = 500000;
const PRECIO_PASO = 5000;
const PRECIO_INICIAL = 100000;

/** Cuánto queda de una venta con la comisión de cada plan. Mientras los planes no rijan, con la tarifa vigente. */
export default function PlanesCalculadora() {
  const [precio, setPrecio] = useState(PRECIO_INICIAL);
  const perfil = usePerfilPlanes('tiendas');
  const planes = perfil.planes.filter((p) => !p.pronto && p.comision != null);
  const [codigo, setCodigo] = useState('');
  const plan = planes.find((p) => p.codigo === codigo) ?? planes[0];
  const r = calculateSimplePricingSummary(precio, false, plan ? plan.comision / 100 : pricingRates().baseRate);
  const avance = ((precio - PRECIO_MIN) / (PRECIO_MAX - PRECIO_MIN)) * 100;
  return (
    <section className="pl-ancho pl-seccion" id="calculadora" aria-labelledby="pl-costo">
      <div className="pl-calc">
        <div className="pl-calc-texto">
          <h2 id="pl-costo">Cuánto recibes por cada venta</h2>
          <RepuestinDice size={92} texto="Mueve la barra y saca tus cuentas. La comisión se descuenta de esa misma venta: si no vendes, no la pagas." />
        </div>
        <div className="pl-calc-caja">
          {planes.length > 1 && (
            <div className="pl-calc-planes" role="group" aria-label="Plan">
              {planes.map((p) => <button key={p.codigo} type="button" aria-pressed={p === plan} onClick={() => setCodigo(p.codigo)}>{p.nombre}</button>)}
            </div>
          )}
          {plan && <ComisionGrande porcentaje={plan.comision} chica />}
          <label htmlFor="pl-precio"><span>Precio del repuesto</span><strong>{montoCLP(precio)}</strong></label>
          <input id="pl-precio" type="range" min={PRECIO_MIN} max={PRECIO_MAX} step={PRECIO_PASO} value={precio}
            aria-valuetext={montoCLP(precio)} style={{ '--avance': `${avance}%` }} onChange={(e) => setPrecio(Number(e.target.value))} />
          <p aria-live="polite"><span>Recibes</span><strong>{montoCLP(r.netEarnings)}</strong></p>
          <dl>
            <div><dt>Comisión de RepuesTop, {plan ? `${plan.comision.toLocaleString('es-CL')}%` : baseRateLabel()} + IVA</dt><dd>− {montoCLP(r.breakdown.repuestopWithIva)}</dd></div>
            <div><dt>Procesamiento de pago Flow, {flowRateLabel()} + IVA</dt><dd>− {montoCLP(r.breakdown.flowWithIva)}</dd></div>
          </dl>
        </div>
      </div>
    </section>
  );
}
