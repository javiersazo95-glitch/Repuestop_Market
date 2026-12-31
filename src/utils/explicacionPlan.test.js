import { describe, expect, it } from 'vitest';
import { PLANES_PERFIL, planesDe } from '../data/planes';
import { escenaDe } from './escenasPermisos';
import { pasosDelPlan } from './explicacionPlan';
import { puntosDe } from './planesPerfil';
import { fijarPlanesTienda, PERMISOS_RESPALDO, PLANES_RESPALDO } from './planesTienda';

describe('Repuestín te explica', () => {
  it('la comisión solo se cuenta cuando la dijo el servidor', () => {
    expect(pasosDelPlan(planesDe('tiendas'), 1)[0].clave).toBe('productos.max');
    fijarPlanesTienda(PLANES_RESPALDO, PERMISOS_RESPALDO, true);
    expect(pasosDelPlan(planesDe('tiendas'), 1)[0].titulo).toBe('Comisión de 7 % + IVA por venta');
  });

  it('cuenta lo mismo que la tarjeta de cada plan, y cada función tiene su animación', () => {
    fijarPlanesTienda(PLANES_RESPALDO, PERMISOS_RESPALDO, true);
    const tiendas = planesDe('tiendas');
    tiendas.planes.forEach((plan, i) => {
      const pasos = pasosDelPlan(tiendas, i);
      expect(pasos.map((p) => p.clave)).toEqual(['comision.porcentaje', 'productos.max', ...puntosDe(tiendas, i).map(({ fila }) => fila.permiso)]);
      pasos.forEach((p) => expect([plan.codigo, p.clave, Boolean(escenaDe(p.animacion, [7, 5, 3]) && p.titulo && p.detalle)]).toEqual([plan.codigo, p.clave, true]));
    });
    expect(pasosDelPlan(tiendas, 1).slice(0, 3).map((p) => p.titulo)).toEqual(['Comisión de 7 % + IVA por venta', 'Hasta 500 repuestos publicados', 'Panel del vendedor']);
  });

  it('los perfiles que aún no tienen animaciones no la ofrecen', () => {
    ['talleres', 'automotora', 'garage'].forEach((clave) => PLANES_PERFIL[clave].planes.forEach((_, i) => expect(pasosDelPlan(PLANES_PERFIL[clave], i)).toEqual([])));
  });
});
