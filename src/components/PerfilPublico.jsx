import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Share2, X } from 'lucide-react';
import '../styles/tienda-perfil.css';

/* Piezas que comparten el perfil público de una tienda y el de un taller. */

/** Las pestañas. Cada una: { clave, Icono, texto, elegir }. Si no caben, se deslizan y la elegida queda a la vista. */
export function PerfilPestanas({ id, etiqueta, pestanas, elegida }) {
  const filaRef = useRef(null);
  useEffect(() => {
    const fila = filaRef.current;
    const activa = fila?.querySelector('[aria-current]');
    if (activa) fila.scrollLeft = activa.offsetLeft - (fila.clientWidth - activa.offsetWidth) / 2;
  }, [elegida]);

  return (
    <nav id={id} className="tp-barra" aria-label={etiqueta}>
      <div className="tp-pestanas" ref={filaRef}>
        {pestanas.map(({ clave, Icono, texto, elegir }) => (
          <button key={clave} type="button" className="tp-pestana" aria-current={elegida === clave ? 'page' : undefined} onClick={elegir}>
            <Icono size={22} strokeWidth={1.8} aria-hidden="true" /> {texto}
          </button>
        ))}
      </div>
    </nav>
  );
}

/** La franja de datos: [Icono, título, detalle]. Los vacíos no ocupan espacio. */
export function PerfilCifras({ cifras }) {
  return (
    <div className="container">
      <ul className="tp-cifras">
        {cifras.filter(Boolean).map(([Icono, titulo, detalle]) => (
          <li key={detalle}>
            <Icono size={32} strokeWidth={1.7} aria-hidden="true" />
            <span><strong>{titulo}</strong>{detalle}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** «Compartir» del computador, con su menú. `opciones`: las de `useCompartir`. */
export function MenuCompartir({ opciones, titulo }) {
  const [abierto, setAbierto] = useState(false);
  const cajaRef = useRef(null);

  useEffect(() => {
    if (!abierto) return undefined;
    const cerrar = (evento) => {
      if (evento.type === 'keydown' ? evento.key === 'Escape' : !cajaRef.current?.contains(evento.target)) setAbierto(false);
    };
    const eventos = ['mousedown', 'touchstart', 'keydown'];
    eventos.forEach((nombre) => document.addEventListener(nombre, cerrar));
    return () => eventos.forEach((nombre) => document.removeEventListener(nombre, cerrar));
  }, [abierto]);

  return (
    <div className="store-share-wrap" ref={cajaRef}>
      <button className="tp-boton is-claro" onClick={() => setAbierto((v) => !v)} type="button" title={titulo} aria-haspopup="menu" aria-expanded={abierto}>
        <Share2 size={19} aria-hidden="true" />
        <span>Compartir</span>
      </button>
      {abierto && (
        <ul className="store-share-menu" role="menu">
          {opciones.map(({ clave, texto, Icono, elegir }) => (
            <li key={clave} role="none">
              <button type="button" role="menuitem" className={`store-share-option ${clave}`} onClick={() => { setAbierto(false); elegir(); }}>
                <Icono size={16} /> {texto}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Celular: guardar, compartir y lo demás en una hoja, para que la portada quede limpia. `children` va después de compartir. */
export function HojaOpciones({ nombre, etiqueta, guardar, compartir, onCerrar, children }) {
  useEffect(() => {
    const alTeclear = (evento) => { if (evento.key === 'Escape') onCerrar(); };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [onCerrar]);

  const opcion = ({ clave, texto, Icono, elegir, activa }) => (
    <button key={clave || texto} type="button" className={`store-actions-option ${activa ? 'is-saved' : ''}`} onClick={() => { onCerrar(); elegir(); }}>
      <Icono size={18} className={activa ? 'fill-current' : ''} /> <span>{texto}</span>
    </button>
  );

  return createPortal(
    <div className="store-actions-backdrop" onClick={onCerrar}>
      <div className="store-actions-sheet" role="dialog" aria-modal="true" aria-label={etiqueta} onClick={(evento) => evento.stopPropagation()}>
        <header>
          <strong>{nombre}</strong>
          <button type="button" onClick={onCerrar} aria-label="Cerrar"><X size={20} /></button>
        </header>
        <div className="store-actions-list">
          {opcion(guardar)}
          <small className="store-actions-group-label">Compartir</small>
          {compartir.map(opcion)}
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export const PerfilAviso = ({ texto }) => (texto
  ? <div className="tp-aviso" role="status"><CheckCircle2 size={16} aria-hidden="true" /> {texto}</div>
  : null);
