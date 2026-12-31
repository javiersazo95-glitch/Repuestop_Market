/** Lo que Repuestín cuenta de un plan, función por función. La app lo arma igual (`mobile/utils/explicacion-plan.ts`). */
import { detalleFila, puntosDe } from './planesPerfil';
import { leerPermiso, PERMISO_COMISION, permisoPublico, permisoTope } from './planesServidor';

/** Los mismos puntos de la tarjeta, en su orden: la comisión de una tienda, lo que va en grande y lo que suma ese plan. */
export function pasosDelPlan(perfil, indice) {
  const plan = perfil.planes[indice];
  if (!plan) return [];
  const paso = (clave, titulo, detalle) => {
    const permiso = permisoPublico(clave, perfil.clave);
    return permiso ? [{ clave, titulo, detalle: detalle ?? permiso.descripcion, animacion: permiso.animacion }] : [];
  };
  const tope = permisoTope(perfil.clave);
  return [
    ...(plan.comision == null ? [] : paso(PERMISO_COMISION, leerPermiso(PERMISO_COMISION, '', plan.comision))),
    ...(plan.tope === 0 ? [] : paso(tope, leerPermiso(tope, '', plan.tope))),
    ...puntosDe(perfil, indice).flatMap(({ fila, valor }) => (fila.permiso ? paso(fila.permiso, fila.en(valor), detalleFila(fila, valor)) : [])),
  ];
}
