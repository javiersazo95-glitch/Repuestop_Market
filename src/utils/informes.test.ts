import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaldoInformes } from '../services/informesApi';
import { fechaInforme, guardarAutoPendiente, leerAutoPendiente, olvidarAutoPendiente, porUsar, resultadoInforme, textoSaldo } from './informes';

const saldo = (cambio: Partial<SaldoInformes> = {}): SaldoInformes => ({ disponible: true, delPlan: 0, usadosDelPlan: 0, comprados: 0, precio: 4990, precioPack: 9990, ...cambio });

describe('informes de otros autos', () => {
  it('cuenta los del plan y los comprados', () => {
    expect(porUsar(saldo())).toBe(0);
    expect(porUsar(saldo({ delPlan: 1, usadosDelPlan: 3 }))).toBe(0);
    expect(porUsar(saldo({ delPlan: 1, comprados: 2 }))).toBe(3);
  });

  it('dice cuántos quedan, y nada si hay que pagar', () => {
    expect(textoSaldo(saldo())).toBe('');
    expect(textoSaldo(saldo({ delPlan: 1 }))).toBe('Te queda 1 informe de este mes');
    expect(textoSaldo(saldo({ delPlan: 3 }))).toBe('Te quedan 3 informes de este mes');
    expect(textoSaldo(saldo({ comprados: 1 }))).toBe('Tienes 1 informe por usar');
    expect(textoSaldo(saldo({ delPlan: 1, comprados: 3 }))).toBe('Tienes 4 informes por usar');
  });

  it('etiqueta cada informe de la lista', () => {
    expect(resultadoInforme({ estado: 'GENERANDO', alertas: null })).toEqual({ texto: 'Preparando', tono: 'ambar' });
    expect(resultadoInforme({ estado: 'FALLIDO', alertas: null }).tono).toBe('gris');
    expect(resultadoInforme({ estado: 'LISTO', alertas: 0 })).toEqual({ texto: 'Sin alertas', tono: 'verde' });
    expect(resultadoInforme({ estado: 'LISTO', alertas: 1 }).texto).toBe('1 alerta');
    expect(resultadoInforme({ estado: 'LISTO', alertas: 4 })).toEqual({ texto: '4 alertas', tono: 'rojo' });
  });

  it('escribe la fecha completa', () => {
    expect(fechaInforme('2026-12-22T15:00:00-03:00')).toBe('22 de diciembre de 2026');
    expect(fechaInforme(null)).toBe('');
  });
});

describe('el auto que se estaba revisando al ir a pagar', () => {
  beforeEach(() => {
    const datos = new Map<string, string>();
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => datos.set(k, v), removeItem: (k: string) => datos.delete(k) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('se recupera al volver y se olvida al usarlo', () => {
    guardarAutoPendiente({ ventaId: 9 });
    expect(leerAutoPendiente()).toEqual({ ventaId: 9 });
    guardarAutoPendiente({ patente: 'ABCD12' });
    expect(leerAutoPendiente()).toEqual({ patente: 'ABCD12' });
    olvidarAutoPendiente();
    expect(leerAutoPendiente()).toBeNull();
  });

  it('ignora lo que no es un auto', () => {
    sessionStorage.setItem('repuestop_informe_pendiente', '{"ventaId":"x"}');
    expect(leerAutoPendiente()).toBeNull();
    sessionStorage.setItem('repuestop_informe_pendiente', 'roto');
    expect(leerAutoPendiente()).toBeNull();
  });
});
