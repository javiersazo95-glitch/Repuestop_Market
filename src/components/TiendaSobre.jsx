import React, { useState } from 'react';
import '../styles/tienda-personalizada.css';
import '../styles/tienda-vitrina.css';

/** Sobre este largo el texto se corta y aparece «Ver más». */
const LARGO_VISIBLE = 220;

/** Quien es la tienda, en sus palabras. Horario y año van en «Información de la tienda». */
export default function TiendaSobre({ descripcion }) {
  const [completa, setCompleta] = useState(false);
  if (!descripcion) return null;

  return (
    <section className="tn-tarjeta ts-acerca" aria-label="Sobre la tienda">
      <h2>Acerca de la tienda</h2>
      <p className={`ts-texto ${completa ? '' : 'corto'}`}>{descripcion}</p>
      {descripcion.length > LARGO_VISIBLE && (
        <button type="button" className="ts-mas" aria-expanded={completa} onClick={() => setCompleta((v) => !v)}>
          {completa ? 'Ver menos' : 'Ver más'}
        </button>
      )}
    </section>
  );
}
