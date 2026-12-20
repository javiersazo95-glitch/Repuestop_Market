import React from 'react';

/** Las cifras de la vista. Con `onElegir` filtran la lista; sin él solo informan. `items`: { id, valor, texto, icono, tono, detalle }. */
export default function Contadores({ items, activo, onElegir, etiqueta = 'Filtrar la lista' }) {
  return (
    <div className="vp-contadores" role="group" aria-label={etiqueta}>
      {items.filter(Boolean).map(({ id, valor, texto, icono: Icono, tono = 'azul', detalle, alTocar }) => {
        const tocar = alTocar || (onElegir && (() => onElegir(id)));
        const Caja = tocar ? 'button' : 'div';
        return (
          <Caja key={id} {...(tocar ? { type: 'button', onClick: tocar } : {})} {...(onElegir && !alTocar ? { 'aria-pressed': activo === id } : {})} className={`vp-contador is-${tono} ${activo === id ? 'is-activo' : ''} ${typeof valor === 'string' && valor.length > 9 ? 'is-largo' : ''}`}>
            {Icono && <i><Icono size={19} aria-hidden="true" /></i>}
            <strong>{valor}</strong>
            <span>{texto}</span>
            {detalle && <small>{detalle}</small>}
          </Caja>
        );
      })}
    </div>
  );
}
