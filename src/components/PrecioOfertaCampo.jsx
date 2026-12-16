import React from 'react';
import { ArrowRight } from 'lucide-react';
import { onlyDigits } from '../utils/inputLimits';
import { formatCLP } from '../utils/partAssistant';
import { porcentajeRebaja, precioConRebaja, REBAJAS } from '../utils/promociones';

/**
 * El precio original y, al lado, el que queda con la oferta, en pesos. `valor` es un número o null; `atajos` ofrece
 * descuentos de un toque, cada uno con el precio que deja.
 */
export default function PrecioOfertaCampo({ precio, valor, onCambio, etiqueta, atajos = false, ...resto }) {
  const rebaja = porcentajeRebaja(precio, valor);
  return (
    <span className="pt-oferta-campo">
      <span className="pt-oferta-precio"><small>Precio original</small> <b className={rebaja > 0 ? 'is-antes' : ''}>{formatCLP(precio)}</b></span>
      <ArrowRight className="pt-oferta-flecha" size={18} aria-hidden="true" />
      <span className="pt-oferta-precio">
        <small>Precio con oferta</small>
        <span className={`pt-oferta-monto ${rebaja > 0 ? 'is-valida' : ''}`}>
          $<input type="text" inputMode="numeric" aria-label={etiqueta} placeholder="0" {...resto}
            value={valor ? valor.toLocaleString('es-CL') : ''}
            onChange={(e) => onCambio(Number(onlyDigits(e.target.value, 9)) || null)} />
        </span>
      </span>
      {rebaja > 0 && <span className="pt-oferta-ahorro" key={rebaja}><b className="pt-rebaja">−{rebaja}%</b> Tu cliente ahorra {formatCLP(precio - valor)}</span>}
      {valor > 0 && !rebaja && <small className="pt-alerta">Debe ser menor al normal</small>}
      {atajos && (
        <span className="pt-atajos" role="group" aria-label="Descuentos rápidos">
          {REBAJAS.map((p) => {
            const oferta = precioConRebaja(precio, p);
            return <button key={p} type="button" aria-pressed={valor === oferta} onClick={() => onCambio(oferta)}><b>−{p}%</b> {formatCLP(oferta)}</button>;
          })}
        </span>
      )}
    </span>
  );
}
