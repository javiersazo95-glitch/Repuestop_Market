import { describe, expect, it } from 'vitest';
import { armarPlanesTienda, fijarPlanesTienda, leerPermiso, PERMISO_COMISION, PERMISOS_RESPALDO, PLANES_RESPALDO, planesTiendaAlDia, planesTiendaVigentes, soloEnVenta } from './planesTienda';
import { puntosDe } from './planesPerfil';

const armar = (planes = PLANES_RESPALDO, permisos = PERMISOS_RESPALDO, activo = true) =>
  ({ clave: 'tiendas', soloCambios: true, enTodos: [], adicionales: [], ...armarPlanesTienda(planes, permisos, activo) });
const cambiar = (codigo, beneficios) =>
  PLANES_RESPALDO.map((p) => (p.codigo === codigo ? { ...p, beneficios: { ...p.beneficios, ...beneficios } } : p));

describe('los planes de tienda salen del servidor', () => {
  it('trae los cuatro aprobados, con su precio, su tope y su comisión', () => {
    expect(armar().planes.map((p) => [p.nombre, p.precio, p.tope, p.comision])).toEqual([
      ['Gratis', 0, 50, 7], ['Básico', 9990, 500, 7], ['Medio', 49990, 20000, 5], ['Avanzado', 99990, null, 3],
    ]);
  });

  it('un valor cambiado en el mantenedor se lee distinto, sin tocar el código', () => {
    const perfil = armar(cambiar('BASICO', { 'productos.max': '800', [PERMISO_COMISION]: '6.5', 'cotizaciones.usar': 'SI' }));
    expect(perfil.planes[1]).toMatchObject({ tope: 800, comision: 6.5 });
    expect(perfil.filas.find((f) => f.permiso === 'cotizaciones.usar')?.valores).toEqual([null, true, true, true]);
  });

  it('lo que el mantenedor oculta no se nombra', () => {
    const perfil = armar(PLANES_RESPALDO, PERMISOS_RESPALDO.filter((p) => p.clave !== 'garage.clientes'));
    expect(perfil.filas.some((f) => f.permiso === 'garage.clientes')).toBe(false);
  });

  it('cada tarjeta nombra solo lo que mejora, y la comisión va aparte', () => {
    const perfil = armar();
    const textos = (i) => puntosDe(perfil, i).map(({ fila, valor }) => fila.en(valor));
    expect(textos(1)).toEqual(['Panel del vendedor', 'Editar el perfil de tu tienda', 'Ofertar en encargos', 'Retira tu dinero cada 14 días', 'Promociona hasta 2 repuestos a la vez']);
    expect(textos(3)).toEqual(['Promociona hasta 10 repuestos a la vez', 'Primero en Repuestín', 'Promociones sin límite', 'Repuestos sin límite en cada promoción', 'Soporte prioritario']);
    expect([0, 1, 2, 3].flatMap(textos).join()).not.toMatch(/Comisión/);
  });

  it('con los planes apagados todo se lee «Pronto»; encendidos, el que no se ofrece se quita salvo que ya lo tenga', () => {
    const sinAvanzado = PLANES_RESPALDO.map((p) => ({ ...p, disponible: p.codigo !== 'AVANZADO' }));
    expect(armar(sinAvanzado, PERMISOS_RESPALDO, false).planes.every((p) => p.pronto)).toBe(true);
    const venta = soloEnVenta(armar(sinAvanzado));
    expect(venta.planes.map((p) => p.codigo)).toEqual(['GRATIS', 'BASICO', 'MEDIO']);
    venta.filas.forEach((f) => expect(f.valores).toHaveLength(3));
    expect(soloEnVenta(armar(sinAvanzado), 'AVANZADO').planes).toHaveLength(4);
  });

  it('las notas dicen el ingreso, el mes gratis y qué pasa al dejar de pagar', () => {
    const perfil = armar();
    expect(perfil.lanzamiento).toMatchObject({ titulo: '1 mes gratis', quienes: 'Pagas $50.000 de ingreso, una sola vez' });
    expect(perfil.notas.map(([t]) => t)).toContain('Si cancelas o no pagas, vuelves al Gratis.');
  });

  it('lee un permiso con su valor', () => {
    expect(leerPermiso('retiros.dias_minimos', 'Retiro', '14')).toBe('Retira tu dinero cada 14 días');
    expect(leerPermiso('promociones.max', 'Promociones', 'SIN_LIMITE')).toBe('Promociones sin límite');
    expect(leerPermiso('promocionados.max', 'Destacados', '1')).toBe('Promociona hasta 1 repuesto a la vez');
    expect(leerPermiso('panel.acceso', 'Panel del vendedor', 'SI')).toBe('Panel del vendedor');
    expect(leerPermiso('nueva.clave', 'Algo nuevo', '3')).toBe('Algo nuevo: 3');
  });

  it('una comisión de 0 se dice y una que no viene queda sin mostrar', () => {
    const perfil = armar(cambiar('AVANZADO', { [PERMISO_COMISION]: '0' }).map((p) => (p.codigo === 'MEDIO' ? { ...p, beneficios: {} } : p)));
    expect(perfil.planes.map((p) => p.comision)).toEqual([7, 7, null, 0]);
    expect(perfil.filas.find((f) => f.permiso === PERMISO_COMISION).valores).toEqual([7, 7, null, 0]);
  });

  it('si no se sabe si los planes rigen, conserva lo último y pide preguntar de nuevo', () => {
    fijarPlanesTienda(PLANES_RESPALDO, null, true);
    expect(planesTiendaAlDia()).toBe(true);
    fijarPlanesTienda(PLANES_RESPALDO, null, null);
    expect(planesTiendaAlDia()).toBe(false);
    expect(planesTiendaVigentes().planes.some((p) => p.pronto)).toBe(false);
  });

  it('con los planes apagados el servidor no manda el Gratis y se ve igual, «Pronto»; encendidos solo si lo ofrece', () => {
    const sinGratis = PLANES_RESPALDO.filter((p) => p.codigo !== 'GRATIS').map((p) => ({ ...p, disponible: false }));
    const codigos = () => planesTiendaVigentes().planes.map((p) => p.codigo);
    fijarPlanesTienda(sinGratis, null, false);
    expect(codigos()).toEqual(['GRATIS', 'BASICO', 'MEDIO', 'AVANZADO']);
    expect(planesTiendaVigentes().planes.every((p) => p.pronto)).toBe(true);
    // Cada fila sigue calzando con su plan.
    planesTiendaVigentes().filas.forEach((f) => expect(f.valores).toHaveLength(4));
    fijarPlanesTienda(PLANES_RESPALDO.map((p) => ({ ...p, nombre: `${p.nombre} del servidor` })), null, false);
    expect(planesTiendaVigentes().planes.map((p) => p.nombre)[0]).toBe('Gratis del servidor');
    expect(codigos()).toHaveLength(4);
    fijarPlanesTienda(sinGratis, null, true);
    expect(codigos()).toEqual(['BASICO', 'MEDIO', 'AVANZADO']);
  });
});
