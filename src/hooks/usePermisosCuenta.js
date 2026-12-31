import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import useTieneGarage from './useTieneGarage';
import { perfilDeCuenta } from '../data/guiasPerfil';
import { PLANES_DE_CUENTA } from '../data/planes';
import { getPermisosCuentaApi, getPermisosTiendaApi } from '../services/api';
import { abrirCandado, leerPermisos, pedirPermisos, permisoVender } from '../utils/permisosTienda';
import { claveDePerfil } from '../utils/planesServidor';
import { usarTasaDeLaTienda } from '../utils/pricing';

/** Para volver a leerlos: `queryClient.invalidateQueries({ queryKey: PERMISOS_CUENTA })`. */
export const PERMISOS_CUENTA = ['permisos-cuenta'];

async function leer(esTienda) {
  const datos = await pedirPermisos(getPermisosCuentaApi, esTienda ? getPermisosTiendaApi : null);
  if (!esTienda) return datos;
  // Las calculadoras del vendedor dicen la comisión de su plan, también después de cambiarlo.
  const comision = datos?.permisos?.find((p) => p.clave === 'comision.porcentaje')?.valor;
  if (!datos?.sinRestricciones && comision != null && comision !== '') usarTasaDeLaTienda(Number(comision) / 100);
  return datos;
}

/**
 * Qué puede hacer la cuenta con su plan, sea del perfil que sea. Mientras no se sabe todo se ve abierto.
 * `clave`: sus planes (`planesDe`). `sabidos`: ya se preguntó; para no mostrar por un momento algo que el plan no trae.
 * `porAprobar`: automotora en revisión; hasta aprobarla el servidor la trata como comprador y ningún plan es el suyo.
 * `conCandado(clave, accion)`: para un botón; con la función cerrada abre la ventana en vez de hacer lo suyo.
 */
export function usePermisosCuenta() {
  const { user, role, isLoggedIn } = useAuth();
  const rol = String(role || user?.role || '').toUpperCase();
  const esTienda = rol === 'SELLER';
  const pregunta = Boolean(isLoggedIn && user && (!esTienda || user.sellerId));
  const { data, isPending } = useQuery({
    queryKey: [...PERMISOS_CUENTA, rol, user?.sellerId ?? user?.userId ?? user?.id, user?.dealerId ?? null],
    queryFn: () => leer(esTienda),
    enabled: pregunta,
    // El mantenedor puede cambiar un permiso en cualquier momento.
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const delRol = PLANES_DE_CUENTA[perfilDeCuenta(rol, user)];
  return useMemo(() => {
    const suyos = leerPermisos(pregunta ? data : null);
    return {
      ...suyos,
      clave: claveDePerfil(suyos.plan?.perfil) ?? delRol,
      sabidos: !pregunta || !isPending,
      porAprobar: delRol === 'automotora' && suyos.plan?.perfil === 'GARAGE' && !suyos.permitido('garage.acceso'),
      conCandado: (clave, accion) => (suyos.permitido(clave) ? { candado: false, onClick: accion } : { candado: true, onClick: () => abrirCandado(clave) }),
    };
  }, [pregunta, isPending, data, delRol]);
}

/** La cuenta tiene Garage y su plan lo abre: sus autos se pueden elegir. Cerrado, el vehículo se escribe a mano. */
export function useGarageAbierto() {
  const { permitido } = usePermisosCuenta();
  return useTieneGarage() && permitido('garage.acceso');
}

/** Los «Vender un auto» se ven con candado: al tocarlos, `PublicarVehiculo` ofrece los planes. */
export function useVentaCerrada() {
  const { clave, permitido } = usePermisosCuenta();
  return !permitido(permisoVender(clave));
}
