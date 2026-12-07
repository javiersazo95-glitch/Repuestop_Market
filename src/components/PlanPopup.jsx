import React, { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/** Popup de «Mi plan», con la misma línea visual que el de la baja. */
export default function PlanPopup({ titulo, ancho = false, bloqueado = false, onCerrar, pie, children }) {
  const id = useId();

  useEffect(() => {
    const alTeclear = (e) => { if (e.key === 'Escape' && !bloqueado) onCerrar(); };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [bloqueado, onCerrar]);

  const cerrar = () => { if (!bloqueado) onCerrar(); };

  return createPortal(
    <div className="commission-modal-backdrop at-popup-fondo" onClick={cerrar}>
      <div className={`commission-modal-card at-popup${ancho ? ' at-popup-ancho' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} onClick={(e) => e.stopPropagation()}>
        <header className="at-popup-cabecera">
          <h2 id={id}>{titulo}</h2>
          <button type="button" className="at-popup-cerrar" aria-label="Cerrar" onClick={cerrar} disabled={bloqueado}><X size={18} aria-hidden="true" /></button>
        </header>
        <div className="at-popup-cuerpo">{children}</div>
        {pie && <footer className="at-popup-pie">{pie}</footer>}
      </div>
    </div>,
    document.body,
  );
}
