import React from 'react';
import { Building2, CarFront, Store, Wrench } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { COMUNIDAD_ACTIVA } from '../../config/comunidad';
import { PLANES_PROXIMOS } from '../../data/planesProximos';
import { ROUTES } from '../../routes/paths';

const { automotora, garage } = PLANES_PROXIMOS;

const PESTANAS = [
  { clave: 'tiendas', texto: 'Casas de repuestos', detalle: 'Vendo repuestos', Icono: Store, ruta: ROUTES.benefitsStores },
  { clave: 'talleres', texto: 'Talleres', detalle: 'Atiendo vehículos', Icono: Wrench, ruta: ROUTES.benefitsWorkshops },
  // Van con la Comunidad: con el interruptor apagado no existen.
  ...(COMUNIDAD_ACTIVA ? [[automotora, Building2], [garage, CarFront]].map(([p, Icono]) => ({ clave: p.clave, texto: p.etiqueta, detalle: p.detalle, Icono, ruta: p.ruta })) : []),
];

/**
 * Cambia entre los planes de cada perfil. Cada pestaña tiene su propia dirección, para que cada
 * anuncio caiga en la suya; al cambiar se conservan los parámetros del anuncio (utm).
 */
export default function BeneficiosPestanas({ activa }) {
  const navigate = useNavigate();
  const { search } = useLocation();
  return (
    <nav className={`pl-pestanas ${PESTANAS.length > 2 ? 'son-cuatro' : ''}`} aria-label="Tipo de cuenta">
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
