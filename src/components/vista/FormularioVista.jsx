import React from 'react';
import '../../styles/vista-perfil.css';

/** Un formulario dentro de una vista, con las mismas partes que `HojaVista` (título, cuerpo y pie con sus botones) pero sin ventana. */
export default function FormularioVista({ titulo, bajada, icono, pie, children }) {
  return (
    <section className="vp-formulario" aria-label={titulo}>
      <header className="vp-hoja-cabeza">{icono}<div><h3>{titulo}</h3>{bajada && <p>{bajada}</p>}</div></header>
      <div className="vp-formulario-cuerpo">{children}</div>
      {pie && <footer className="vp-hoja-pie">{pie}</footer>}
    </section>
  );
}
