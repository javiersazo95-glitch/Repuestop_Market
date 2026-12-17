import React from 'react';
import { Link } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { SECCIONES, seccionDe } from '../../data/seccionesComunidad';
import '../../styles/zona-comunidad.css';

/** En la Comunidad ocupa el lugar del menú general (solo escritorio), para que nunca haya dos barras; el botón lo trae de vuelta. */
export default function BarraComunidad({ pathname, onMenuGeneral }) {
  const seccion = seccionDe(pathname);
  return (
    <nav className="zc-encabezado" aria-label="Secciones de la Comunidad">
      <div className="container">
        <button type="button" onClick={onMenuGeneral}><Menu size={20} aria-hidden="true" /> Menú general</button>
        <b>Comunidad</b>
        {SECCIONES.map(({ id, nombre, icono: Icono, to }) => (
          <Link key={id} to={to} className={id === seccion ? 'is-activa' : ''} aria-current={id === seccion ? 'page' : undefined}><Icono size={19} aria-hidden="true" /> {nombre}</Link>
        ))}
      </div>
    </nav>
  );
}
