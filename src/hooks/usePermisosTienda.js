import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { getPermisosTiendaApi } from '../services/api';
import { abrirCandado, leerPermisos } from '../utils/permisosTienda';
import { usarTasaDeLaTienda } from '../utils/pricing';

/** Para volver a leerlos: `queryClient.invalidateQueries({ queryKey: PERMISOS_TIENDA })`. */
export const PERMISOS_TIENDA = ['permisos-tienda'];

async function leer() {
  const datos = await getPermisosTiendaApi();
  // Las calculadoras del vendedor dicen la comisión de su plan, también después de cambiarlo.
  const comision = datos?.permisos?.find((p) => p.clave === 'comision.porcentaje')?.valor;
  if (!datos?.sinRestricciones && comision != null && comision !== '') usarTasaDeLaTienda(Number(comision) / 100);
  return datos;
}

/**
 * Qué puede hacer la tienda con su plan. Mientras no se sabe (o la cuenta no es una tienda) todo se ve abierto.
 * `sabidos`: ya se preguntó; para no mostrar por un momento algo que el plan no trae.
 * `conCandado(clave, accion)`: para un botón; con la función cerrada abre la ventana en vez de hacer lo suyo.
 */
export function usePermisosTienda() {
  const { user, role, isLoggedIn } = useAuth();
  const esTienda = isLoggedIn && String(role || user?.role || '').toUpperCase() === 'SELLER' && Boolean(user?.sellerId);
  const { data, isPending } = useQuery({
    queryKey: [...PERMISOS_TIENDA, user?.sellerId],
    queryFn: leer,
    enabled: esTienda,
    // El mantenedor puede cambiar un permiso en cualquier momento.
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  return useMemo(() => {
    const suyos = leerPermisos(esTienda ? data : null);
    return {
      ...suyos,
      sabidos: !esTienda || !isPending,
      conCandado: (clave, accion) => (suyos.permitido(clave) ? { candado: false, onClick: accion } : { candado: true, onClick: () => abrirCandado(clave) }),
    };
  }, [esTienda, isPending, data]);
}
