import React from 'react';
import { NavLink } from 'react-router-dom';
import { CarFront, MessagesSquare, Trophy, Users } from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import '../../styles/zona-comunidad.css';

export const SECCIONES = [
  { id: 'publicaciones', nombre: 'Publicaciones', icono: MessagesSquare, to: ROUTES.community },
  { id: 'concursos', nombre: 'Concursos', icono: Trophy, to: ROUTES.contests },
  { id: 'vehiculos', nombre: 'Autos en venta', icono: CarFront, to: ROUTES.vehicles },
  { id: 'personas', nombre: 'Personas', icono: Users, to: ROUTES.people },
];

/** El marco de la Comunidad: sus cuatro secciones arriba y la vista debajo. */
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
