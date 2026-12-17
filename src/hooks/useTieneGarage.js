import { useAuth } from '../context/AuthContext';

/**
 * Solo el comprador tiene Garage y solo la automotora tiene flota: son los únicos que venden vehículos. Las tiendas y los
 * talleres se dedican a lo suyo. Quien aún no entra se trata como comprador.
 */
export const rolTieneGarage = (rol) => rol !== 'SELLER' && rol !== 'WORKSHOP';

export default function useTieneGarage() {
  return rolTieneGarage(useAuth().role);
}
