import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { useParametro } from '../remoteConfig/hooks';
import { ROUTES, profilePath } from '../routes/paths';
import { getActivacionTiendaApi } from '../services/api';
import { getPlanTallerApi } from '../services/workshopApi';
import { conPlanActivo, tieneMiPlan } from '../utils/activacionTienda';

/**
 * La cuenta que ya es tienda o taller, para no mandarla a registrarse de nuevo. `null` para visitantes y compradores.
 * `clave`: su pestaña de planes · `ruta`: su «Mi plan» · `plan`: el código del que tiene · `puedeCambiar`: si ahí puede elegir otro.
 * `conPlan`: ya contrató uno, aunque deba un pago o esté en pausa. `datos`: la respuesta del servidor, sin definir mientras carga.
 * De la tienda además: `primerPlan` (al contratar paga el ingreso y no la mensualidad).
 * Del taller además: `sinPlan` (no paga ninguno: está en el Gratis), `cargando` y `mesGratis` (al activar hoy no paga nada).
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
    const datos = tienda.data;
    return {
      clave: 'tiendas',
      datos,
      ruta: ROUTES.activateStore,
      // Antes de pagar, o con las condiciones antiguas, todavía no tiene un plan suyo.
      plan: datos && !datos.pendienteActivacion && datos.modelo !== 'LEGADO' ? datos.plan?.codigo || null : null,
      primerPlan: !conPlanActivo(datos) && Boolean(datos?.ofertas?.some((o) => Number(o.implementacionMonto) > 0)),
      puedeCambiar: tieneMiPlan(datos),
      conPlan: conPlanActivo(datos),
    };
  }
  if (esTaller) {
    // Antes de activar, `planCodigo` es solo el que dejó elegido: todavía no es «Tu plan».
    const activo = conPlanActivo(taller.data);
    const opciones = taller.data?.planes || [];
    return {
      clave: 'talleres',
      datos: taller.data,
      ruta: profilePath(activo ? 'diagnostico' : 'planes'),
      plan: activo ? taller.data.planCodigo : planTallerActivo && taller.data ? 'TALLER_GRATIS' : null,
      sinPlan: !activo,
      conPlan: activo,
      cargando: Boolean(planTallerActivo && taller.isPending),
      mesGratis: !activo && opciones.length > 0 && opciones.every((p) => Number(p.cobroHoy) === 0),
      puedeCambiar: Boolean(planTallerActivo && taller.data),
    };
  }
  return null;
}
