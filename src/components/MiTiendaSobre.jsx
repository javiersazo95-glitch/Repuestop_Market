import React, { useRef } from 'react';
import { PenLine } from 'lucide-react';
import SearchableDropdown from './SearchableDropdown';

const MAX_DESCRIPCION = 500;
// Desde el año en curso hacia atrás; 1900 es el mínimo que acepta el servidor.
const ANIO_ACTUAL = new Date().getFullYear();
const ANIOS = [
  { value: '', label: 'Sin indicar' },
  ...Array.from({ length: ANIO_ACTUAL - 1899 }, (_, i) => ({ value: String(ANIO_ACTUAL - i), label: String(ANIO_ACTUAL - i) })),
];
/** Comienzos de frase para no partir de una hoja en blanco: la tienda los completa. */
const COMIENZOS = ['Nos especializamos en ', 'Trabajamos con las marcas ', 'Lo que nos distingue es ', 'Te ayudamos a '];

/** «Tu historia»: el texto con que se presenta la tienda y desde cuándo está en el rubro. */
export default function MiTiendaSobre({ descripcion, anioInicio, onCampo }) {
  const textoRef = useRef(null);

  const empezar = (frase) => {
    const separador = !descripcion || /\s$/.test(descripcion) ? '' : /[.!?]$/.test(descripcion) ? ' ' : '. ';
    onCampo('descripcion', (descripcion + separador + frase).slice(0, MAX_DESCRIPCION));
    textoRef.current?.focus();
  };

  return (
    <>
      <div className="te-chips" role="group" aria-label="Ideas para empezar">
        <span><PenLine size={15} aria-hidden="true" /> Empieza con</span>
        {COMIENZOS.map((frase) => (
          <button key={frase} type="button" className="te-chip" onClick={() => empezar(frase)}>{frase.trim()}…</button>
        ))}
      </div>
      <label className="pt-campo">
        Tu historia
        <textarea ref={textoRef} rows={6} maxLength={MAX_DESCRIPCION} value={descripcion} onChange={(e) => onCampo('descripcion', e.target.value)}
          placeholder="Qué vendes, para qué vehículos y qué te distingue" />
        <span className="pt-contador">{descripcion.length}/{MAX_DESCRIPCION}</span>
      </label>
      <div className="pt-campo te-anio">
        En el rubro desde
        <SearchableDropdown value={anioInicio} options={ANIOS} placeholder="Elige el año"
          onChange={(valor) => onCampo('anioInicio', String(valor))} />
      </div>
    </>
  );
}
