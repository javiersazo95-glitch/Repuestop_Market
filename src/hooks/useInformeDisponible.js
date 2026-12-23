import { COMUNIDAD_ACTIVA } from '../config/comunidad';
import { useAuth } from '../context/AuthContext';
import { useParametro } from '../remoteConfig/hooks';
import useTieneGarage from './useTieneGarage';

/** Si se puede pedir el informe de otro auto: lo enciende el mantenedor, pide sesión y no es para tiendas ni talleres. */
export function useInformeDisponible() {
  const estado = useParametro('venta.informe-legal.estado', 'PROXIMAMENTE');
  const { isLoggedIn } = useAuth();
  const tieneGarage = useTieneGarage();
  return COMUNIDAD_ACTIVA && isLoggedIn && tieneGarage && estado === 'DISPONIBLE';
}
