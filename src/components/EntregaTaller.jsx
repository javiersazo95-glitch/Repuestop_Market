import React from 'react';
import { CheckCircle2, Home, Loader2, Wrench } from 'lucide-react';

/**
 * Repuestos que pidió un taller en su diagnóstico: el comprador elige si llegan a su casa o directo al taller, para no
 * tener que llevarlos él. Igual que en la app (`components/cart/EntregaTaller.tsx`).
 */
export default function EntregaTaller({ taller, alTaller, cargando, error = '', onTaller, onDomicilio }) {
  return (
    <div className="apc-entrega-taller" data-testid="entrega-taller">
      <strong><Wrench size={15} aria-hidden="true" /> Repuestos que pidió {taller}</strong>
      <small>¿Dónde los recibes? Si van al taller, te ahorras llevarlos.</small>
      <div role="radiogroup" aria-label={`Dónde recibir los repuestos que pidió ${taller}`}>
        <button type="button" role="radio" aria-checked={!alTaller} className={!alTaller ? 'is-on' : ''} onClick={onDomicilio} disabled={cargando}>
          {!alTaller ? <CheckCircle2 size={17} aria-hidden="true" /> : <Home size={17} aria-hidden="true" />} A mi domicilio
        </button>
        <button type="button" role="radio" aria-checked={alTaller} className={alTaller ? 'is-on' : ''} onClick={onTaller} disabled={cargando}>
          {cargando ? <Loader2 size={17} className="spin" aria-hidden="true" /> : alTaller ? <CheckCircle2 size={17} aria-hidden="true" /> : <Wrench size={17} aria-hidden="true" />} Al taller
        </button>
      </div>
      {error && <small className="apc-entrega-taller__error" role="alert">{error}</small>}
    </div>
  );
}
