import { describe, expect, it } from 'vitest';
import { planesDe } from '../data/planes';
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

  it('los cuatro perfiles la ofrecen, con lo mismo de la tarjeta', () => {
    ['talleres', 'automotora', 'garage'].forEach((clave) => {
      const perfil = planesDe(clave);
      perfil.planes.forEach((plan, i) => {
        const pasos = pasosDelPlan(perfil, i);
        expect(pasos.map((p) => p.clave), plan.codigo).toEqual([...(plan.tope === 0 ? [] : [perfil.medida.clave]), ...puntosDe(perfil, i).map(({ fila }) => fila.permiso)]);
        pasos.forEach((p) => expect(p.titulo && p.detalle && p.animacion, `${plan.codigo} ${p.clave}`).toBeTruthy());
      });
    });
    // El Gratis del comprador solo dice lo que ya puede hacer: no hay nada que animar.
    expect(pasosDelPlan(planesDe('garage'), 0)).toEqual([]);
    expect(pasosDelPlan(planesDe('talleres'), 1)[0].titulo).toBe('Hasta 20 citas nuevas al mes');
  });
});
