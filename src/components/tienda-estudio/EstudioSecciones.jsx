import React, { useEffect, useRef } from 'react';
import { Check, Lock } from 'lucide-react';
import { desplazamiento, SECCIONES } from '../../utils/estudioTienda';
import Candado from '../planes/Candado';

const TEXTO_ESTADO = { listo: 'Listo', falta: 'Por completar', opcional: 'Opcional', bloqueada: 'No está en tu plan' };

/** Los mosaicos que abren cada sección, con su estado. `textos`: { id: lo que dice bajo el título }; `inicio`: un mosaico extra, primero. */
export default function EstudioSecciones({ secciones = SECCIONES, abierta, estados, textos, inicio, etiqueta = 'Secciones de tu tienda', onAbrir }) {
  const barraRef = useRef(null);

  // En el celular los mosaicos van en una fila: el abierto queda a la vista.
  useEffect(() => {
    const barra = barraRef.current;
    const actual = barra?.querySelector('[aria-current]');
    if (actual) barra.scrollTo?.({ left: actual.offsetLeft - (barra.clientWidth - actual.offsetWidth) / 2, behavior: desplazamiento() });
  }, [abierta]);

  return (
    <nav ref={barraRef} className="te-mosaicos" aria-label={etiqueta}>
      {inicio}
      {secciones.map(({ id, titulo, Icono, tono, permiso }, i) => (
        <button key={id} type="button" className={`is-${estados[id]}`} aria-current={abierta === id ? 'true' : undefined}
          style={{ '--tono': tono, '--i': i }} onClick={() => onAbrir(id)}>
          <i><Icono size={21} aria-hidden="true" /></i>
          <span><strong>{titulo}</strong>{!(permiso && estados[id] === 'bloqueada') && <small>{textos?.[id] ?? TEXTO_ESTADO[estados[id]]}</small>}{permiso && <Candado clave={permiso} />}</span>
          {estados[id] === 'listo' && <Check className="te-marca" size={15} aria-hidden="true" />}
          {estados[id] === 'bloqueada' && !permiso && <Lock className="te-marca" size={14} aria-hidden="true" />}
        </button>
      ))}
    </nav>
  );
}
