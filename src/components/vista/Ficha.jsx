import React, { useState } from 'react';
import { Package } from 'lucide-react';

/** Foto que, si falta o no carga, se reemplaza por el ícono. */
export function FotoVista({ src, icono: Icono = Package, alt = '' }) {
  const [rota, setRota] = useState(null);
  return src && rota !== src
    ? <img src={src} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setRota(src)} />
    : <Icono size={26} aria-hidden="true" />;
}

/** Estado en palabras. `tono`: azul, verde, ambar, rojo, gris o morado. */
export function Estado({ tono = 'gris', icono: Icono, children }) {
  return <span className={`vp-estado is-${tono}`}>{Icono && <Icono size={14} aria-hidden="true" />}{children}</span>;
}

/** Aviso dentro de una ficha o de la vista. */
export function Aviso({ tono = 'azul', icono: Icono, titulo, children, accion }) {
  return (
    <div className={`vp-aviso is-${tono}`} role={tono === 'rojo' ? 'alert' : undefined}>
      {Icono && <Icono size={20} aria-hidden="true" />}
      <div>{titulo && <strong>{titulo}</strong>}{children && <p>{children}</p>}</div>
      {accion}
    </div>
  );
}

/**
 * Una cosa de la lista (compra, cotización, repuesto, cita…). Toda la ficha abre el detalle con `onAbrir`; los botones de
 * `acciones` hacen lo suyo sin abrirlo. `foto` es una dirección o un nodo; sin foto se dibuja `icono`.
 */
export default function Ficha({ foto, icono: Icono, arriba, titulo, estado, datos, precio, precioNota, acciones, onAbrir, tono, className = '', children, ...resto }) {
  const lineas = (Array.isArray(datos) ? datos : [datos]).filter(Boolean);
  return (
    <article className={`vp-ficha ${tono ? `is-${tono}` : ''} ${onAbrir ? 'se-abre' : ''} ${className}`} onClick={onAbrir ? (event) => { if (!event.target.closest('button, a, input, select, label')) onAbrir(); } : undefined} {...resto}>
      <div className="vp-ficha-fila">
        {(foto || Icono) && (
          <span className="vp-ficha-foto">{typeof foto === 'string' ? <FotoVista src={foto} icono={Icono} /> : foto || <Icono size={26} aria-hidden="true" />}</span>
        )}
        <div className="vp-ficha-texto">
          {arriba && <small className="vp-ficha-arriba">{arriba}</small>}
          <h3>{onAbrir ? <button type="button" onClick={onAbrir}>{titulo}</button> : titulo}</h3>
          {lineas.map((linea, i) => <p key={i}>{linea}</p>)}
        </div>
        {(estado || precio) && (
          <div className="vp-ficha-lado">
            {estado}
            {precio && <strong>{precio}</strong>}
            {precioNota && <small>{precioNota}</small>}
          </div>
        )}
      </div>
      {children}
      {acciones && <div className="vp-ficha-acciones">{acciones}</div>}
    </article>
  );
}
