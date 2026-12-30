import { COMUNIDAD_ACTIVA } from '../config/comunidad';
import { useAuth } from '../context/AuthContext';
import { useRemoteData } from '../remoteConfig/hooks';
import { datosInforme } from '../utils/datosInforme';
import useTieneGarage from './useTieneGarage';

/** Si se puede pedir el informe de otro auto: lo enciende el mantenedor, pide sesión y no es para tiendas ni talleres. */
export function useInformeDisponible() {
  useRemoteData();
  const { isLoggedIn } = useAuth();
  const tieneGarage = useTieneGarage();
  return COMUNIDAD_ACTIVA && isLoggedIn && tieneGarage && datosInforme().informe;
}
