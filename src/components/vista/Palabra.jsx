import React, { useEffect, useId, useRef, useState } from 'react';
import { PALABRAS } from '../../data/guiasPerfil';

/** Una palabra difícil con su «?»: al tocarlo dice qué significa. `id` es la clave en `PALABRAS`; `children`, cómo va en el texto. */
export default function Palabra({ id, children }) {
  const [abierta, setAbierta] = useState(false);
  const ref = useRef(null);
  const globo = useId();
  const [nombre, significa] = PALABRAS[id] || [];

  useEffect(() => {
    if (!abierta) return undefined;
    const cerrar = (event) => { if (event.type === 'keydown' ? event.key === 'Escape' : !ref.current?.contains(event.target)) setAbierta(false); };
    document.addEventListener('pointerdown', cerrar);
    document.addEventListener('keydown', cerrar);
    return () => { document.removeEventListener('pointerdown', cerrar); document.removeEventListener('keydown', cerrar); };
  }, [abierta]);

  if (!significa) return children || null;
  return (
    <span className="vp-palabra" ref={ref}>
      {children ?? nombre}
      <button type="button" aria-label={`Qué es ${nombre}`} aria-expanded={abierta} aria-controls={globo}
        onClick={(event) => { event.preventDefault(); event.stopPropagation(); setAbierta((v) => !v); }}>?</button>
      <span id={globo} role="status" className={abierta ? 'vp-palabra-globo' : 'vp-solo-lector'}>{abierta && significa}</span>
    </span>
  );
}
