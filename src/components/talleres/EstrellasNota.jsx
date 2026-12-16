import React, { useState } from 'react';
import { Star } from 'lucide-react';

const NOTAS = ['Malo', 'Regular', 'Bueno', 'Muy bueno', 'Excelente'];

/** Nota de 1 a 5 estrellas para elegir. `etiqueta` la nombra; `conTexto` escribe debajo qué significa la nota. */
export default function EstrellasNota({ valor, onElegir, etiqueta, conTexto }) {
  const [encima, setEncima] = useState(0);
  const vista = encima || valor;
  return (
    <div className="vg-nota">
      <div className="vg-estrellas" role="radiogroup" aria-label={etiqueta} onMouseLeave={() => setEncima(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={valor === n} aria-label={`${n} ${n === 1 ? 'estrella' : 'estrellas'}`}
            className={n <= vista ? 'is-puesta' : ''} onMouseEnter={() => setEncima(n)} onClick={() => onElegir(n)}>
            <Star size={30} fill={n <= vista ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        ))}
      </div>
      {conTexto && <span aria-live="polite">{vista > 0 ? NOTAS[vista - 1] : 'Toca una estrella para calificar'}</span>}
    </div>
  );
}
