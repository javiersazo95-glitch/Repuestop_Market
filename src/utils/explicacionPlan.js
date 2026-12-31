/** Lo que Repuestín cuenta de un plan, función por función. La app lo arma igual (`mobile/utils/explicacion-plan.ts`). */
import { detalleFila, puntosDe } from './planesPerfil';
import { leerPermiso, PERMISO_COMISION, PERMISO_REPUESTOS, permisoPublico } from './planesTienda';

/**
 * Los mismos puntos de la tarjeta, en su orden: la comisión, cuántos repuestos y lo que suma ese plan. Solo los planes de
 * tiendas tienen animaciones; de los demás no hay nada que contar y la tarjeta no ofrece la explicación.
 */
export function pasosDelPlan(perfil, indice) {
  const plan = perfil.planes[indice];
  if (perfil.clave !== 'tiendas' || !plan) return [];
  const paso = (clave, titulo, detalle) => {
    const permiso = permisoPublico(clave);
    return permiso ? [{ clave, titulo, detalle: detalle ?? permiso.descripcion, animacion: permiso.animacion }] : [];
  };
  return [
    ...(plan.comision == null ? [] : paso(PERMISO_COMISION, leerPermiso(PERMISO_COMISION, '', plan.comision))),
    ...paso(PERMISO_REPUESTOS, plan.tope == null ? 'Repuestos publicados sin límite' : `Hasta ${plan.tope.toLocaleString('es-CL')} repuestos publicados`),
    ...puntosDe(perfil, indice).flatMap(({ fila, valor }) => (fila.permiso ? paso(fila.permiso, fila.en(valor), detalleFila(fila, valor)) : [])),
  ];
}
