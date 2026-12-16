import React from 'react';
import { conditionLabel } from '../../data/productConditions';
import { dinero } from '../../utils/encargos';

/** Qué repuestos trae una oferta. `nota(linea)` agrega un texto bajo cada uno; `caida(linea)` lo muestra tachado. */
export default function LineasOferta({ lineas, nota, caida }) {
  if (!lineas?.length) return null;
  return (
    <ul className="vr-lineas">
      {lineas.map((linea) => (
        <li key={linea.itemId} className={caida?.(linea) ? 'is-caida' : ''}>
          <div>
            <strong>{linea.repuesto}</strong>
            <span>{[linea.productoTitulo || linea.producto, linea.condicion && conditionLabel(linea.condicion)].filter(Boolean).join(' · ')}</span>
            {nota?.(linea) && <small>{nota(linea)}</small>}
          </div>
          <div><b>{dinero(linea.precioTotal)}</b><small>{linea.cantidad} × {dinero(linea.precioUnitario)}</small></div>
        </li>
      ))}
    </ul>
  );
}
