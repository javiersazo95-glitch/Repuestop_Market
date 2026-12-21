import { describe, expect, it } from 'vitest';
import { garageDirecto } from './useEntradaDirecta';
import { elegirAutoEnUso } from './useAutosDelComprador';

describe('entrada directa al auto', () => {
  it('agrega el parámetro sin perder los demás', () => {
    expect(garageDirecto('/perfil/garage')).toBe('/perfil/garage?directo=1');
    expect(garageDirecto('/perfil/garage?ver=x')).toBe('/perfil/garage?ver=x&directo=1');
  });
  it('elige el recordado, la estrella o el primero', () => {
    const autos = [{ id: 1 }, { id: 2 }, { id: 3 }];
    expect(elegirAutoEnUso(autos, 3, 2)).toEqual({ id: 3 });
    expect(elegirAutoEnUso(autos, 9, 2)).toEqual({ id: 2 });
    expect(elegirAutoEnUso(autos, null, null)).toEqual({ id: 1 });
    expect(elegirAutoEnUso([], 1, 1)).toBeNull();
  });
});
