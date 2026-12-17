import React from 'react';
import { Link } from 'react-router-dom';
import { CarFront, MessagesSquare } from 'lucide-react';
import { COMUNIDAD_ACTIVA } from '../../config/comunidad';
import { profilePath, ROUTES } from '../../routes/paths';
import '../../styles/accesos-comunidad.css';
import useTieneGarage from '../../hooks/useTieneGarage';

/**
 * Comunidad y Garage a un toque, en la portada de los cuatro perfiles: reemplazan a su grupo del menú. En el celular no hay
 * portada, así que van en el resumen con `enFila`. La automotora, la tienda y el taller no tienen Garage: ahí se consulta el de otro auto.
 * `activa`: la pestaña en la que se está, para marcar el Garage.
 */
export default function AccesosComunidad({ enFila = false, esAutomotora = false, activa }) {
  const consulta = !useTieneGarage() || esAutomotora;
  if (!COMUNIDAD_ACTIVA) return null;
  return (
    <nav className={`ac ${enFila ? 'is-fila' : ''}`} aria-label="Comunidad y Garage">
      <Link to={ROUTES.community}><MessagesSquare size={19} aria-hidden="true" /> Comunidad</Link>
      <Link to={consulta ? ROUTES.garageConsult : profilePath('garage')} className="is-garage" aria-current={activa === 'garage' ? 'page' : undefined}><CarFront size={19} aria-hidden="true" /> {consulta ? 'Consultar Garage' : 'Mi Garage'}</Link>
    </nav>
  );
}
