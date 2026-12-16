import React from 'react';

/** Barra de avance hacia un premio: `valor` de `meta` `que` («compradores», «encargos»); `parte` va de 0 a 1. */
export default function Avance({ valor, meta, parte, que, children }) {
  const texto = `${valor} de ${meta} ${que}`;
  return (
    <div className="vg-avance">
      <div role="progressbar" aria-label={texto} aria-valuemin={0} aria-valuemax={meta} aria-valuenow={valor}><i style={{ width: `${Math.round(parte * 100)}%` }} /></div>
      <p><strong>{texto}</strong>{children && <span>{children}</span>}</p>
    </div>
  );
}
