import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

// El borde blanco viene en la imagen: se distingue sobre fotos claras y negras.
const SELLO = '/sello-promocionado.png';

/** «Promocionado»: la tienda paga (o lo trae su plan) para que el repuesto salga primero. Nunca dice que se vende mas ni que es mejor. */
export default function ProductTopBadge({ compact = false, className = '' }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className={`product-top-badge ${compact ? 'is-compact' : ''} ${className}`.trim()}
        aria-label="Promocionado. Ver qué significa"
        onClick={(event) => {
          event.stopPropagation();
          setOpen(true);
        }}
      >
        <img src={SELLO} alt="" />
      </button>

      {open && createPortal(
        <div className="product-top-explainer-overlay" role="dialog" aria-modal="true" aria-labelledby="product-top-explainer-title" onClick={() => setOpen(false)}>
          <section className="product-top-explainer" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="product-top-explainer-close" onClick={() => setOpen(false)} aria-label="Cerrar"><X size={18} /></button>
            <img src={SELLO} alt="" />
            <h3 id="product-top-explainer-title">Promocionado</h3>
            <p>La tienda paga para que este repuesto aparezca primero.</p>
            <button type="button" className="product-top-explainer-understood" onClick={() => setOpen(false)}>Entendido</button>
          </section>
        </div>,
        document.body
      )}
    </>
  );
}
