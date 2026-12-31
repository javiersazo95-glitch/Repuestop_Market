import { useMemo, useSyncExternalStore } from 'react';
import { conTopeDeCitas, planesDe } from '../data/planes';
import { useParametro, useRemoteData } from '../remoteConfig/hooks';
import { oirPlanesTienda, planesTiendaVigentes, soloEnVenta } from '../utils/planesTienda';
import { usePlanAutomotoraEnVenta, usePlanGarageEnVenta } from './usePlanGarage';
import { usePlanesPublicos } from './usePlanesPublicos';

/**
 * Los planes de un perfil. Los de tiendas salen del servidor, sin los que hoy no se ofrecen (`actual`: el que ya tiene se sigue
 * viendo). Los pagados del Garage, los de automotora y el tope de citas se leen «Pronto» hasta que el mantenedor los encienda.
 */
export function usePerfilPlanes(clave, { actual } = {}) {
  const garageEnVenta = usePlanGarageEnVenta();
  const automotoraEnVenta = usePlanAutomotoraEnVenta();
  const topeCitas = useParametro('citas.tope.activo', false) === true;
  useRemoteData();
  // Al llegar la respuesta quedan puestos los planes de tiendas, y la vista se vuelve a dibujar.
  usePlanesPublicos('TIENDA', { activa: clave === 'tiendas' });
  useSyncExternalStore(oirPlanesTienda, planesTiendaVigentes);
  const deHoy = planesDe(clave);
  return useMemo(() => {
    if (clave === 'tiendas') return soloEnVenta(deHoy, actual);
    const perfil = conTopeDeCitas(deHoy, topeCitas);
    const enVenta = { garage: garageEnVenta, automotora: automotoraEnVenta }[clave] ?? true;
    if (enVenta) return perfil;
    return { ...perfil, planes: perfil.planes.map((p) => (p.precio > 0 ? { ...p, pronto: true } : p)) };
  }, [clave, deHoy, actual, garageEnVenta, automotoraEnVenta, topeCitas]);
}
