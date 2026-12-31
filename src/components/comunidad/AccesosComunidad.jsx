import React from 'react';
import { Link } from 'react-router-dom';
import { CarFront, Crown, Lock, MessagesSquare } from 'lucide-react';
import { COMUNIDAD_ACTIVA } from '../../config/comunidad';
import { profilePath, ROUTES } from '../../routes/paths';
import '../../styles/accesos-comunidad.css';
import { useAuth } from '../../context/AuthContext';
import useTieneGarage from '../../hooks/useTieneGarage';
import { useMiPlan } from '../../hooks/useMiPlan';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { permisoMirarGarage } from '../../utils/permisosTienda';
import { garageDirecto } from '../../hooks/useEntradaDirecta';

/**
 * Comunidad, Garage y los planes a un toque, en la portada de los cuatro perfiles: reemplazan a su grupo del menú. En el celular no hay
 * portada, así que van en el resumen con `enFila`. La automotora, la tienda y el taller no tienen Garage: ahí se consulta el de otro auto.
 * `activa`: la pestaña en la que se está, para marcar el Garage.
 */
export default function AccesosComunidad({ enFila = false, esAutomotora = false, activa }) {
  const consulta = !useTieneGarage() || esAutomotora;
  const { role } = useAuth();
  const { clave, permitido } = usePermisosCuenta();
  const cerrado = !permitido(consulta ? permisoMirarGarage(clave) : 'garage.acceso');
  const mio = useMiPlan();
  const planes = <Link to={mio?.ruta ?? profilePath('planes')} className="is-planes" aria-current={activa === 'planes' ? 'page' : undefined}><Crown size={19} aria-hidden="true" /> {mio ? 'Mi plan' : 'Planes y precios'}</Link>;
  // Sin la Comunidad encendida no hay Garage ni automotoras: solo la tienda y el taller tienen planes.
  if (!COMUNIDAD_ACTIVA) return role === 'SELLER' || role === 'WORKSHOP' ? <nav className={`accesos-portada ${enFila ? 'is-fila' : ''}`} aria-label="Planes">{planes}</nav> : null;
  return (
    <nav className={`accesos-portada ${enFila ? 'is-fila' : ''}`} aria-label="Comunidad, Garage y planes">
      {planes}
      <Link to={ROUTES.community}><MessagesSquare size={19} aria-hidden="true" /> Comunidad</Link>
      <Link to={consulta ? ROUTES.garageConsult : (activa === 'garage' ? profilePath('garage') : garageDirecto(profilePath('garage')))} className="is-garage" aria-current={activa === 'garage' ? 'page' : undefined}>{cerrado ? <Lock size={19} aria-hidden="true" /> : <CarFront size={19} aria-hidden="true" />} {consulta ? 'Consultar Garage' : 'Mi Garage'}</Link>
    </nav>
  );
}
