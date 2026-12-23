import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Star, X } from 'lucide-react';

/** Un sello que al tocarlo dice qué significa. El borde blanco viene en la imagen: se distingue sobre fotos claras y negras. */
function Sello({ sello, titulo, texto, className }) {
  const [open, setOpen] = useState(false);
  const cerrar = (event) => { event.stopPropagation(); setOpen(false); };

  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={`${titulo}. Ver qué significa`}
        onClick={(event) => {
          event.stopPropagation();
          setOpen(true);
        }}
      >
        {sello ? <img src={sello} alt="" /> : <><Star size={13} fill="currentColor" aria-hidden="true" /> {titulo}</>}
      </button>

      {open && createPortal(
        <div className="product-top-explainer-overlay" role="dialog" aria-modal="true" aria-labelledby="product-top-explainer-title" onClick={cerrar}>
          <section className="product-top-explainer" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="product-top-explainer-close" onClick={cerrar} aria-label="Cerrar"><X size={18} /></button>
            {sello ? <img src={sello} alt="" /> : <Star size={54} fill="#F2A20C" color="#F2A20C" aria-hidden="true" />}
            <h3 id="product-top-explainer-title">{titulo}</h3>
            <p>{texto}</p>
            <button type="button" className="product-top-explainer-understood" onClick={cerrar}>Entendido</button>
          </section>
        </div>,
        document.body
      )}
    </>
  );
}

/** «Promocionado»: la tienda paga (o lo trae su plan) para que el repuesto salga primero. Nunca dice que se vende mas ni que es mejor. */
export default function ProductTopBadge({ compact = false, className = '' }) {
  return (
    <Sello sello="/sello-promocionado.png" titulo="Promocionado" texto="La tienda paga para que este repuesto aparezca primero."
      className={`product-top-badge ${compact ? 'is-compact' : ''} ${className}`.trim()} />
  );
}

const GANADAS = {
  MAS_VENDIDO: { sello: '/sello-top-ventas.png', titulo: 'Más vendido', texto: 'Está entre los más vendidos de su categoría en los últimos meses. Se gana vendiendo: no se puede comprar.' },
  MEJOR_VALORADO: { titulo: 'Mejor valorado', texto: 'Quienes lo compraron le pusieron muy buena nota. Se gana con opiniones: no se puede comprar.' },
};

/** Lo que el repuesto se ganó por ventas u opiniones (`product.etiquetaGanada`, lo calcula el backend). Sin etiqueta, no se muestra nada. */
export function SelloGanado({ etiqueta, className = '' }) {
  const datos = GANADAS[etiqueta];
  if (!datos) return null;
  return <Sello {...datos} className={`${datos.sello ? 'product-top-badge' : 'sello-valorado'} sello-ganado ${className}`.trim()} />;
}
