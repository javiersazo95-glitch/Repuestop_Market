import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { useParametro } from '../remoteConfig/hooks';
import { ROUTES, profilePath } from '../routes/paths';
import { getActivacionTiendaApi } from '../services/api';
import { getPlanTallerApi } from '../services/workshopApi';
import { tieneMiPlan } from '../utils/activacionTienda';

/**
 * La cuenta que ya es tienda o taller, para no mandarla a registrarse de nuevo. `null` para visitantes y compradores.
 * `clave`: su pestaña de planes · `ruta`: su «Mi plan» · `plan`: el código del que tiene · `puedeCambiar`: si ahí puede elegir otro.
 */
export function useCuentaConPlan() {
  const { user, role, isLoggedIn } = useAuth();
  const rol = String(role || user?.role || '').toUpperCase();
  const sellerId = isLoggedIn && rol === 'SELLER' ? user?.sellerId : null;
  const esTaller = Boolean(isLoggedIn && rol === 'WORKSHOP');
  const planTallerActivo = useParametro('taller.plan.activo', false);

  // Misma clave que usa el perfil: se consulta una sola vez.
  const tienda = useQuery({
    queryKey: ['activacion-tienda', sellerId],
    queryFn: () => getActivacionTiendaApi(sellerId),
    enabled: Boolean(sellerId),
    staleTime: 60 * 1000,
  });
  const taller = useQuery({
    queryKey: ['plan-taller', user?.id],
    queryFn: getPlanTallerApi,
    enabled: Boolean(esTaller && planTallerActivo),
    staleTime: 60 * 1000,
  });

  if (sellerId) {
    return {
      clave: 'tiendas',
      ruta: ROUTES.activateStore,
      plan: tienda.data?.plan?.codigo || null,
      puedeCambiar: tieneMiPlan(tienda.data),
    };
  }
  if (esTaller) {
    return {
      clave: 'talleres',
      ruta: profilePath(planTallerActivo ? 'diagnostico' : 'resumen'),
      plan: taller.data?.planCodigo || null,
      puedeCambiar: Boolean(planTallerActivo && taller.data),
    };
  }
  return null;
}
