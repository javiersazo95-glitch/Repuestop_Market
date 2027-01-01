import { describe, expect, it, vi } from 'vitest';
import { avisoPrestado, leerCupo } from './cupos';
import { alPedirCupo, pedirCupo } from './permisosTienda';

const de = (clave, usados, maximo, resto) => leerCupo({ clave, usados, maximo, ...resto });

describe('lo que queda de un plan', () => {
  it('dice cuánto queda, y lleno que ya se usó', () => {
    expect(de('informes.mes', 5, 8, { renuevaEl: '2027-02-01' })).toMatchObject({ quedan: 3, lleno: false, texto: 'Te quedan 3 de 8 informes este mes', renueva: 'Se renuevan el 1 de febrero' });
    expect(de('autos.max', 14, 10)).toMatchObject({ quedan: 0, lleno: true, texto: 'Ya usaste tus 10 publicaciones', renueva: '' });
    expect(de('viajes.mes', 10, 10, { comprado: 'Más 3 viajes comprados, hasta 100 km' }).lleno).toBe(false);
    expect(de('citas.max_mes', 30, 30, { comprado: 'Incluye 10 citas compradas' }).lleno).toBe(true);
  });
  it('sin tope, sin contar o fuera del plan no hay contador', () => {
    [de('autos.max', 4, null), de('autos.max', null, 10), de('viajes.mes', 0, 0), de('perfil.editar', 0, 1), leerCupo(undefined)].forEach((c) => expect(c).toBeNull());
  });
  it('sin la ventana en la página sigue directo; con ella, espera', () => {
    const seguir = vi.fn();
    const pedido = { clave: 'autos.max', seguir };
    pedirCupo(pedido);
    expect(seguir).toHaveBeenCalledTimes(1);
    const eventos = new EventTarget();
    vi.stubGlobal('window', eventos);
    const oir = vi.fn();
    const quitar = alPedirCupo(oir);
    pedirCupo(pedido);
    expect(oir).toHaveBeenCalledWith(pedido);
    expect(seguir).toHaveBeenCalledTimes(1);
    quitar();
    vi.unstubAllGlobals();
  });
});

describe('lo que tiene sin contratar un plan', () => {
  it('dice hasta cuándo y qué pasa después', () => {
    expect(avisoPrestado({ planNombre: 'Básico', diasHasta: '2027-01-05' })).toBe('Tienes lo del plan Básico hasta el 5 de enero, por los días que ya tenías. Después quedas en el plan Gratis.');
    expect(avisoPrestado({ igualHasta: '2027-01-30' })).toBe('Hasta el 30 de enero sigues igual que siempre, con todo abierto. Después quedas en el plan Gratis.');
    expect(avisoPrestado({ planNombre: 'Medio' })).toBe('');
    expect(avisoPrestado(null)).toBe('');
  });
});
