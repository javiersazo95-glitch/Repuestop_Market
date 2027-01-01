import React, { useEffect, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

/** Lo que el servidor pidió corregir en un campo, junto a él. Se desplaza hasta el aviso para que no quede fuera de la vista. */
export default function ErrorDeCampo({ texto }) {
  const ref = useRef(null);
  useEffect(() => { if (texto) ref.current?.scrollIntoView({ block: 'center' }); }, [texto]);
  return texto ? <div ref={ref} className="ad-form-error" role="alert"><AlertTriangle size={15} aria-hidden="true" /><span>{texto}</span></div> : null;
}
