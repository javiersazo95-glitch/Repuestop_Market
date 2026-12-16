import React, { useEffect, useRef } from 'react';
import { Pencil } from 'lucide-react';
import { desplazamiento } from '../../utils/estudioTienda';

/** Una parte de la vista previa: al tocarla se abre su sección. */
export function Zona({ id, abierta, nombre, className = '', onAbrir, children }) {
  return (
    <div className={`tv-zona ${className} ${abierta === id ? 'is-activa' : ''}`} data-zona={id}>
      {children}
      <button type="button" aria-label={`Editar ${nombre}`} onClick={() => onAbrir(id)}><span><Pencil size={12} aria-hidden="true" /> {nombre}</span></button>
    </div>
  );
}

export const Vacio = ({ children }) => <p className="tv-vacio">{children}</p>;

/** El marco de la miniatura. Se desplaza solo (sin mover la página) hasta lo que se está editando; `seguir` lo repite si cambia. */
export function VistaMarco({ abierta, seguir, className = '', children }) {
  const marcoRef = useRef(null);
  useEffect(() => {
    const marco = marcoRef.current;
    const destino = marco?.querySelector(`[data-zona="${abierta}"]`);
    if (destino) marco.scrollTo?.({ top: Math.max(0, destino.offsetTop - marco.clientHeight / 3), behavior: desplazamiento() });
  }, [abierta, seguir]);
  return <div className={`tv ${className}`} ref={marcoRef}>{children}</div>;
}
