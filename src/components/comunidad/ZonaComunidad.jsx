import React from 'react';
import { NavLink } from 'react-router-dom';
import { SECCIONES } from '../../data/seccionesComunidad';
import '../../styles/zona-comunidad.css';

/** El marco de la Comunidad. En escritorio sus secciones van en el encabezado, en lugar del menú general; aquí, en el celular y la tableta. */
export default function ZonaComunidad({ seccion, children }) {
  return (
    <main className="zc">
      <div className="zc-barra">
        <nav className="zc-ancho zc-secciones" aria-label="Secciones de la Comunidad">
          {SECCIONES.map(({ id, nombre, icono: Icono, to }) => (
            <NavLink key={id} to={to} className={id === seccion ? 'is-activa' : ''} aria-current={id === seccion ? 'page' : undefined}>
              <Icono size={20} aria-hidden="true" /> <span>{nombre}</span>
            </NavLink>
          ))}
        </nav>
      </div>
      <div className="zc-ancho zc-vista">{children}</div>
    </main>
  );
}
