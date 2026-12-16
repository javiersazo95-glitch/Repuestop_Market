import React, { useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';

/**
 * Buscador de una lista. `filtros` (opcional) se abre con «Más filtros»; `activos` es cuántos hay puestos. `children` son
 * los desplegables que van siempre a la vista, como el orden. Con `onBuscar` la búsqueda se hace al presionar Enter.
 */
export default function BarraBuscar({ valor, onCambio, placeholder, filtros, activos = 0, onLimpiar, onBuscar, children }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="vp-buscar">
      <form className="vp-buscar-fila" role="search" onSubmit={(event) => { event.preventDefault(); onBuscar?.(event); }}>
        {onCambio && (
          <label className="vp-buscar-campo">
            <Search size={18} aria-hidden="true" />
            <input type="search" value={valor} onChange={(event) => onCambio(event.target.value)} placeholder={placeholder} aria-label={placeholder} enterKeyHint="search" />
            {valor && <button type="button" onClick={() => { onCambio(''); }} aria-label="Borrar la búsqueda"><X size={16} aria-hidden="true" /></button>}
          </label>
        )}
        {children}
        {filtros && (
          <button type="button" className={`vp-boton is-suave ${activos ? 'is-puesto' : ''}`} onClick={() => setAbierto((v) => !v)} aria-expanded={abierto}>
            <SlidersHorizontal size={17} aria-hidden="true" /> {abierto ? 'Cerrar filtros' : 'Más filtros'}{activos > 0 && <b>{activos}</b>}
          </button>
        )}
      </form>
      {filtros && abierto && (
        <div className="vp-filtros">
          {filtros}
          {activos > 0 && onLimpiar && <button type="button" className="vp-enlace" onClick={onLimpiar}><X size={15} aria-hidden="true" /> Quitar los filtros</button>}
        </div>
      )}
    </div>
  );
}

/** Grupo de opciones del panel de filtros. `elegidas` es un valor o una lista. */
export function FiltroOpciones({ titulo, opciones, elegidas, onElegir }) {
  if (!opciones.length) return null;
  const puesta = (id) => (Array.isArray(elegidas) ? elegidas.includes(id) : elegidas === id);
  return (
    <fieldset className="vp-filtro">
      <legend>{titulo}</legend>
      {opciones.map(({ id, texto }) => (
        <button key={id} type="button" className="vp-chip" aria-pressed={puesta(id)} onClick={() => onElegir(id)}>{texto}</button>
      ))}
    </fieldset>
  );
}

/** Desplegable con su nombre escrito, para orden y filtros cortos. */
export function Elegir({ etiqueta, valor, opciones, onCambio }) {
  return (
    <label className="vp-elegir">
      <span>{etiqueta}</span>
      <select value={valor} onChange={(event) => onCambio(event.target.value)}>
        {opciones.map(({ id, texto }) => <option key={id} value={id}>{texto}</option>)}
      </select>
    </label>
  );
}
