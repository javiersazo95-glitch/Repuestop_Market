import { beforeEach, describe, expect, it, vi } from 'vitest';
import { abrirPlanesDesdeTarjeta, cerrarTarjeta, visitarTarjeta } from './tarjetaPlanes';

const REGLAS = { dias: 7, cierres: 3, diasTrasCierres: 30 };
const dia = (n: number, hora = 12) => new Date(2026, 11, 1 + n, hora).getTime();
const visita = (n: number, hora?: number, reglas = REGLAS) => visitarTarjeta('7', reglas, dia(n, hora));

describe('tarjeta de planes', () => {
  const datos = new Map<string, string>();
  beforeEach(() => {
    datos.clear();
    vi.stubGlobal('localStorage', { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => { datos.set(k, v); } });
  });

  it('el primer día no; después una vez por semana, durante ese día', () => {
    expect(visita(0)).toBe(false);
    expect(visita(0, 23)).toBe(false);
    expect(visita(1, 9)).toBe(true);
    expect(visita(1, 20)).toBe(true);
    expect(visita(2)).toBe(false);
    expect(visita(8)).toBe(true);
  });

  it('con tres cierres seguidos se espacia a un mes', () => {
    visita(0);
    [1, 8, 15].forEach((n) => {
      expect(visita(n)).toBe(true);
      cerrarTarjeta('7');
      expect(visita(n, 22)).toBe(false);
    });
    expect(visita(44)).toBe(false);
    expect(visita(45)).toBe(true);
  });

  it('abrir los planes deja los cierres en cero', () => {
    visita(0);
    [1, 8].forEach((n) => { visita(n); cerrarTarjeta('7'); });
    expect(visita(15)).toBe(true);
    abrirPlanesDesdeTarjeta('7');
    expect(visita(22)).toBe(true);
    cerrarTarjeta('7');
    expect(visita(29)).toBe(true);
  });

  it('con 0 días no se muestra; un dato roto parte de nuevo y cada cuenta lleva la suya', () => {
    visita(0);
    expect(visita(5, 12, { ...REGLAS, dias: 0 })).toBe(false);
    expect(visita(5)).toBe(true);
    expect(visitarTarjeta('8', REGLAS, dia(5))).toBe(false);
    datos.set('repuestopTarjetaPlanes:7', '{roto');
    expect(visita(6)).toBe(false);
  });
});
