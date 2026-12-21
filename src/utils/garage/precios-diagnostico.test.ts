import { describe, expect, it } from 'vitest';
import { estimadoDiagnostico, promedioPrecios } from './precios-diagnostico';

describe('valor promedio de lo que pidió el taller', () => {
  it('promedia cada producto una vez y deja fuera los que solo se cotizan', () => {
    expect(promedioPrecios([[{ id: 1, precio: 10000 }, { id: 2, precio: 20001 }], [{ id: 1, precio: 10000 }, { id: 3, precio: 5000, soloCotizacion: true }, { id: 4, precio: 0 }]]))
      .toEqual({ promedio: 15001, avisos: 2 });
    expect(promedioPrecios([[{ id: 1, precio: null }]])).toBeNull();
    expect(promedioPrecios([])).toBeNull();
  });

  it('suma lo que falta por la cantidad, avisa lo que no tiene precio y lo que aún se calcula', () => {
    const piezas = [{ id: 1, cantidad: 2, estado: 'PENDIENTE' }, { id: 2, cantidad: 1, estado: 'NO_ENCONTRADO' }, { id: 3, cantidad: 1, estado: 'COMPRADO' }];
    expect(estimadoDiagnostico(piezas, { 1: { promedio: 1000 }, 2: null, 3: { promedio: 9 } }, false)).toMatchObject({ calculando: false, sinPrecio: 1, total: 2000 });
    expect(estimadoDiagnostico(piezas, { 1: { promedio: 1000 } }, false)).toMatchObject({ calculando: true, total: 2000 });
    expect(estimadoDiagnostico(piezas, {}, true)).toMatchObject({ cuentan: [], total: null, sinPrecio: 0 });
  });
});
