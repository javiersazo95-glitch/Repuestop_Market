import { beforeEach, describe, expect, it, vi } from 'vitest';
import { borrarMisViajes, leerMisViajes, terminarViaje, viajeEnCurso } from './viajesApi';

const api = vi.hoisted(() => ({ respuestas: {}, pedidas: [] }));
vi.mock('./appApi', () => ({
  apiRequest: async (ruta, { method }) => {
    api.pedidas.push(`${method} ${ruta}`);
    const lista = api.respuestas[`${method} ${ruta}`];
    const [status, cuerpo] = Array.isArray(lista?.[0]) ? lista.shift() : [200, lista ?? {}];
    return { ok: status < 400, status, json: async () => cuerpo };
  },
}));
beforeEach(() => { api.respuestas = {}; api.pedidas = []; });

describe('los viajes guardados', () => {
  it('dice si queda algo aunque ya no haya viajes ni autos, y lo borra todo de una vez', async () => {
    api.respuestas = { 'GET v1/garage/viajes': [[200, []]], 'GET v1/garage/viajes/guardado': { hay: true } };
    expect(await leerMisViajes()).toEqual({ viajes: [], hay: true });
    api.pedidas = [];
    await borrarMisViajes();
    expect(api.pedidas).toEqual(['DELETE v1/garage/viajes']);
  });

  it('si no se pueden leer, dice por qué', async () => {
    api.respuestas['GET v1/garage/viajes'] = [[422, { message: 'Tu plan no lo incluye.' }]];
    await expect(leerMisViajes()).rejects.toThrow('Tu plan no lo incluye.');
  });

  it('termina del todo un viaje de ida y vuelta, y una sola vez el que ya se cerró', async () => {
    const FIN = 'POST v1/garage/viajes/7/finalizar';
    api.respuestas[FIN] = [[200, { estado: 'EN_DESTINO' }], [200, { estado: 'FINALIZADO' }]];
    await terminarViaje(7);
    expect(api.pedidas).toEqual([FIN, FIN]);
    api.pedidas = [];
    api.respuestas[FIN] = [[200, { estado: 'FINALIZADO' }]];
    await terminarViaje(7);
    expect(api.pedidas).toEqual([FIN]);
  });

  it('en curso es el que partió y no se ha cerrado', () => {
    expect(viajeEnCurso([{ id: 1, estado: 'PLANIFICADO' }, { id: 2, estado: 'EN_DESTINO' }])?.id).toBe(2);
    expect(viajeEnCurso([{ id: 1, estado: 'FINALIZADO' }])).toBeUndefined();
  });
});
