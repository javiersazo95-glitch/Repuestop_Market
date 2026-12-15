import React from 'react';
import { onlyDigits } from '../utils/inputLimits';
import { porcentajeRebaja, precioConRebaja, REBAJAS } from '../utils/promociones';

/** Precio de oferta en pesos, con la rebaja al lado. `valor` es un número o null; `atajos` ofrece descuentos de un toque. */
export default function PrecioOfertaCampo({ precio, valor, onCambio, etiqueta, atajos = false, ...resto }) {
  const rebaja = porcentajeRebaja(precio, valor);
  return (
    <span className="pt-oferta-campo">
      <span className="pt-oferta-monto">
        $<input type="text" inputMode="numeric" aria-label={etiqueta} placeholder="0" {...resto}
          value={valor ? valor.toLocaleString('es-CL') : ''}
          onChange={(e) => onCambio(Number(onlyDigits(e.target.value, 9)) || null)} />
      </span>
      {rebaja > 0 && <b className="pt-rebaja">−{rebaja}%</b>}
      {valor > 0 && !rebaja && <small className="pt-alerta">Debe ser menor al normal</small>}
      {atajos && (
        <span className="pt-atajos" role="group" aria-label="Descuentos rápidos">
          {REBAJAS.map((p) => {
            const oferta = precioConRebaja(precio, p);
            return <button key={p} type="button" aria-pressed={valor === oferta} onClick={() => onCambio(oferta)}>−{p}%</button>;
          })}
        </span>
      )}
    </span>
  );
}
