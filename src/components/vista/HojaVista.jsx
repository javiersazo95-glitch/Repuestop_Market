import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import '../../styles/vista-perfil.css';

/**
 * Ventana de las vistas de la cuenta: al centro en el computador, desde abajo en el celular. Se cierra con Escape, con la
 * X o tocando afuera; el foco entra al abrir y vuelve a donde estaba al cerrar. Con `fijo` (algo se está guardando) no se cierra.
 */
export default function HojaVista({ titulo, bajada, icono, pie, ancha, fijo, className = '', onCerrar, children }) {
  const cajaRef = useRef(null);
  const cerrarRef = useRef(null);
  cerrarRef.current = fijo ? null : onCerrar;
  const id = useId();

  useEffect(() => {
    const antes = document.activeElement;
    cajaRef.current?.focus();
    const alPresionar = (event) => {
      // Solo la ventana de más arriba responde: puede haber otra encima (una confirmación).
      const capas = document.querySelectorAll('[aria-modal="true"]');
      if (capas[capas.length - 1] !== cajaRef.current) return;
      if (event.key === 'Escape') { event.stopPropagation(); cerrarRef.current?.(); }
      if (event.key !== 'Tab') return;
      const focos = [...cajaRef.current.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')].filter((el) => el.offsetParent !== null);
      if (!focos.length) { event.preventDefault(); return; }
      const primero = focos[0];
      const ultimo = focos[focos.length - 1];
      if (event.shiftKey && (document.activeElement === primero || document.activeElement === cajaRef.current)) { event.preventDefault(); ultimo.focus(); }
      else if (!event.shiftKey && document.activeElement === ultimo) { event.preventDefault(); primero.focus(); }
    };
    document.addEventListener('keydown', alPresionar, true);
    document.body.classList.add('vp-hoja-abierta');
    return () => {
      document.removeEventListener('keydown', alPresionar, true);
      if (!document.querySelector('.vp-hoja')) document.body.classList.remove('vp-hoja-abierta');
      antes?.focus?.();
    };
  }, []);

  return createPortal(
    <div className="vp-velo" onMouseDown={(event) => { if (event.target === event.currentTarget) cerrarRef.current?.(); }} onClick={(event) => event.stopPropagation()} role="presentation">
      <section className={`vp-hoja ${ancha ? 'is-ancha' : ''} ${className}`} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={cajaRef}>
        <header className="vp-hoja-cabeza">
          {icono}
          <div><h3 id={id}>{titulo}</h3>{bajada && <p>{bajada}</p>}</div>
          <button type="button" className="vp-hoja-cerrar" onClick={onCerrar} disabled={fijo} aria-label="Cerrar"><X size={20} aria-hidden="true" /></button>
        </header>
        <div className="vp-hoja-cuerpo">{children}</div>
        {pie && <footer className="vp-hoja-pie">{pie}</footer>}
      </section>
    </div>,
    document.body,
  );
}
