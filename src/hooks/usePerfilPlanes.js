import { useMemo, useSyncExternalStore } from 'react';
import { planesDe } from '../data/planes';
import { useRemoteData } from '../remoteConfig/hooks';
import { oirPlanes, soloEnVenta, versionPlanes } from '../utils/planesServidor';
import { usePlanesPublicos } from './usePlanesPublicos';

/**
 * Los planes de un perfil, como los entrega el servidor y sin los que hoy no se ofrecen (`actual`: el que ya tiene se sigue
 * viendo). Se leen «Pronto» hasta que el mantenedor encienda su cobro.
 */
export function usePerfilPlanes(clave, { actual } = {}) {
  useRemoteData();
  // Al llegar la respuesta quedan puestos los planes, y la vista se vuelve a dibujar.
  usePlanesPublicos(planesDe(clave).perfilServidor);
  useSyncExternalStore(oirPlanes, versionPlanes);
  const deHoy = planesDe(clave);
  return useMemo(() => soloEnVenta(deHoy, actual), [deHoy, actual]);
}
