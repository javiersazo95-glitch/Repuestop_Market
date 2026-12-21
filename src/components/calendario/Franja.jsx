import React from 'react';
import { RefreshCw } from 'lucide-react';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import { Aviso } from '../vista';

/** Lo de arriba del panel: Repuestín con una frase útil y, al lado, lo que conviene mirar primero. */
export default function Franja({ frase, children }) {
  return (
    <div className="ca-franja">
      <span className="ca-repuestin"><RepuestinAvatar size={44} /></span>
      <p>{frase}</p>
      {children && <div className="ca-franja-lado">{children}</div>}
    </div>
  );
}

/** Lo que no se pudo cargar; lo demás del calendario se muestra igual. */
export function Faltantes({ fallas, onReintentar }) {
  if (!fallas.length) return null;
  return <Aviso tono="ambar" titulo={`No pudimos cargar ${fallas.join(' ni ')}`} accion={<button type="button" className="vp-enlace" onClick={onReintentar}><RefreshCw size={16} aria-hidden="true" /> Reintentar</button>} />;
}
