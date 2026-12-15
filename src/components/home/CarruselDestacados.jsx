import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const PAUSA_MS = 3500;

/** Fila de tarjetas que avanza sola cuando no caben todas; se detiene mientras la persona la usa. */
export default function CarruselDestacados({ children }) {
  const fila = useRef(null);
  const [desborda, setDesborda] = useState(false);
  const [detenido, setDetenido] = useState(false);
  const total = React.Children.count(children);

  useEffect(() => {
    const el = fila.current;
    const medir = () => setDesborda(el.scrollWidth - el.clientWidth > 8);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, [total]);

  const mover = useCallback((sentido) => {
    const el = fila.current;
    if (!el?.firstElementChild) return;
    const paso = el.firstElementChild.offsetWidth + parseFloat(getComputedStyle(el).columnGap || 0);
    const alFinal = el.scrollLeft + el.clientWidth >= el.scrollWidth - 8;
    const alInicio = el.scrollLeft <= 8;
    let destino = el.scrollLeft + sentido * paso;
    if (sentido > 0 && alFinal) destino = 0;
    if (sentido < 0 && alInicio) destino = el.scrollWidth;
    el.scrollTo({ left: destino, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (!desborda || detenido || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const reloj = setInterval(() => mover(1), PAUSA_MS);
    return () => clearInterval(reloj);
  }, [desborda, detenido, mover]);

  return (
    <div
      className="hb-carrusel"
      onMouseEnter={() => setDetenido(true)}
      onMouseLeave={() => setDetenido(false)}
      onFocus={() => setDetenido(true)}
      onBlur={() => setDetenido(false)}
      onTouchStart={() => setDetenido(true)}
      onTouchEnd={() => setDetenido(false)}
      onTouchCancel={() => setDetenido(false)}
    >
      {desborda && (
        <button type="button" className="hb-carrusel-flecha is-prev" aria-label="Anterior" onClick={() => mover(-1)}><ChevronLeft size={20} /></button>
      )}
      <div className="hb-carrusel-fila" ref={fila}>{children}</div>
      {desborda && (
        <button type="button" className="hb-carrusel-flecha is-next" aria-label="Siguiente" onClick={() => mover(1)}><ChevronRight size={20} /></button>
      )}
    </div>
  );
}
