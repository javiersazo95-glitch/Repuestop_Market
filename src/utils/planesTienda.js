/** Los planes de tienda, con los nombres que usan sus vistas. Todos los perfiles se arman en `planesServidor`. */
import { armarPlanes, planesVigentes } from './planesServidor';

export {
  fijarPlanes as fijarPlanesTienda, leerPermiso, oirPlanes as oirPlanesTienda, PERMISO_COMISION, PERMISO_REPUESTOS, permisoPublico,
  PERMISOS_RESPALDO, PLAN_TIENDA_GRATIS, PLANES_RESPALDO, planesTiendaAlDia, soloEnVenta,
} from './planesServidor';
export const planesTiendaVigentes = () => planesVigentes('tiendas');
export const armarPlanesTienda = (planes, permisos, activo) => armarPlanes('tiendas', planes, permisos, activo);
