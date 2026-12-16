import React from 'react';
import { Check } from 'lucide-react';

/** En qué va algo: los pasos en palabras, con el actual destacado. `actual` es la posición; `listo` marca el último como hecho. */
export default function Etapas({ pasos, actual, listo, chica, tono = 'azul' }) {
  return (
    <ol className={`vp-etapas is-${tono} ${chica ? 'is-chica' : ''}`} aria-label={`Paso ${actual + 1} de ${pasos.length}: ${pasos[actual]}`}>
      {pasos.map((paso, i) => {
        const hecho = i < actual || (listo && i === actual);
        return (
          <li key={paso} className={hecho ? 'is-hecho' : i === actual ? 'is-actual' : ''} aria-current={i === actual ? 'step' : undefined}>
            <i>{hecho ? <Check size={12} strokeWidth={3.5} aria-hidden="true" /> : null}</i>
            <span>{paso}</span>
          </li>
        );
      })}
    </ol>
  );
}
