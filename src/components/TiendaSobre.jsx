import React, { useState } from 'react';
import '../styles/tienda-perfil.css';

/** Sobre este largo el texto se corta y aparece «Ver más». */
const LARGO_VISIBLE = 220;

/** Quien es la tienda, en sus palabras, con una foto suya al lado. Sin texto propio, solo lo que se sabe de ella. */
export default function TiendaSobre({ nombre, ciudad, descripcion, foto }) {
  const [completa, setCompleta] = useState(false);
  const texto = descripcion || `${nombre} es una casa de repuestos${ciudad && ciudad !== 'Chile' ? ` de ${ciudad}` : ''} que vende en RepuesTop.`;

  return (
    <section className="tp-tarjeta tp-sobre" aria-label="Sobre la tienda">
      <div>
        <h2>Sobre {nombre}</h2>
        <p className={texto.length > LARGO_VISIBLE && !completa ? 'corto' : ''}>{texto}</p>
        {texto.length > LARGO_VISIBLE && (
          <button type="button" className="tp-enlace" aria-expanded={completa} onClick={() => setCompleta((v) => !v)}>
            {completa ? 'Ver menos' : 'Ver más'}
          </button>
        )}
      </div>
      <img src={foto || '/repuestos_hero_bg.jpg'} alt="" loading="lazy" />
    </section>
  );
}
