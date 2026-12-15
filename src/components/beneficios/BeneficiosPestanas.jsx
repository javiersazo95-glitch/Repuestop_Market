import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../routes/paths';

const PESTANAS = [
  { clave: 'tiendas', texto: 'Casas de repuestos', ruta: ROUTES.benefitsStores },
  { clave: 'talleres', texto: 'Talleres', ruta: ROUTES.benefitsWorkshops },
];

/**
 * Cambia entre los beneficios de tiendas y de talleres. Cada pestaña tiene su propia dirección, para que cada
 * anuncio caiga en la suya; al cambiar se conservan los parámetros del anuncio (utm).
 */
export default function BeneficiosPestanas({ activa }) {
  const navigate = useNavigate();
  const { search } = useLocation();
  return (
    <nav className="bp-pestanas" aria-label="Tipo de negocio">
      {PESTANAS.map((p) => (
        <button
          key={p.clave}
          type="button"
          aria-current={p.clave === activa ? 'page' : undefined}
          onClick={() => p.clave !== activa && navigate(p.ruta + search, { replace: true })}
        >
          {p.texto}
        </button>
      ))}
    </nav>
  );
}
