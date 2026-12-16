import React from 'react';
import { Store, Wrench } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../routes/paths';

const PESTANAS = [
  { clave: 'tiendas', texto: 'Casas de repuestos', detalle: 'Vendo repuestos', Icono: Store, ruta: ROUTES.benefitsStores },
  { clave: 'talleres', texto: 'Talleres', detalle: 'Atiendo vehículos', Icono: Wrench, ruta: ROUTES.benefitsWorkshops },
];

/**
 * Cambia entre los beneficios de tiendas y de talleres. Cada pestaña tiene su propia dirección, para que cada
 * anuncio caiga en la suya; al cambiar se conservan los parámetros del anuncio (utm).
 */
export default function BeneficiosPestanas({ activa }) {
  const navigate = useNavigate();
  const { search } = useLocation();
  return (
    <nav className="pl-pestanas" aria-label="Tipo de negocio">
      {PESTANAS.map(({ clave, texto, detalle, Icono, ruta }) => (
        <button
          key={clave}
          type="button"
          aria-current={clave === activa ? 'page' : undefined}
          onClick={() => clave !== activa && navigate(ruta + search, { replace: true })}
        >
          <i><Icono size={22} aria-hidden="true" /></i>
          <span><strong>{texto}</strong><small>{detalle}</small></span>
        </button>
      ))}
    </nav>
  );
}
