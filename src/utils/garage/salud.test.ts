import { describe, it, expect } from 'vitest';
import { ordenarPorUrgencia, saludDePiezas } from './garage';
import { colorPorVida } from './piezas';

describe('saludDePiezas', () => {
  const m = (estado: 'OK' | 'PRONTO' | 'TOCA' | 'VENCIDO' | 'SIN_DATO', porcentaje: number) => ({ estado, porcentaje });

  it('solo da 100 si todas las piezas están recién cambiadas', () => {
    expect(saludDePiezas([m('OK', 0), m('OK', 0)])).toBe(100);
    expect(saludDePiezas([m('OK', 0), m('OK', 40)])).toBe(80);
  });

  it('una vencida cuenta como 0 y las sin dato no cuentan', () => {
    expect(saludDePiezas([m('VENCIDO', 130), m('OK', 0), m('SIN_DATO', 0)])).toBe(50);
  });

  it('sin ninguna pieza con dato no inventa un puntaje', () => {
    expect(saludDePiezas([m('SIN_DATO', 0)])).toBeNull();
    expect(saludDePiezas([])).toBeNull();
  });
});

describe('colorPorVida', () => {

  it('va del verde al rojo según lo que queda', () => {
    expect(colorPorVida(100)).toBe('#12945a');
    expect(colorPorVida(50)).toBe('#f2a20c');
    expect(colorPorVida(0)).toBe('#d6161d');
  });

  it('dos piezas con distinta vida no tienen el mismo color', () => {
    expect(colorPorVida(90)).not.toBe(colorPorVida(60));
    expect(colorPorVida(35)).not.toBe(colorPorVida(10));
  });

  it('sin dato queda gris', () => {
    expect(colorPorVida(null)).toBe('#c5d0de');
  });
});

describe('ordenarPorUrgencia (Próximas atenciones)', () => {
  it('primero lo más crítico y, dentro del mismo estado, lo más cerca de cambiarse', () => {
    const lista = [
      { codigo: 'a', estado: 'OK' as const, porcentaje: 20 },
      { codigo: 'b', estado: 'OK' as const, porcentaje: 60 },
      { codigo: 'c', estado: 'PRONTO' as const, porcentaje: 75 },
      { codigo: 'd', estado: 'VENCIDO' as const, porcentaje: 120 },
      { codigo: 'e', estado: 'TOCA' as const, porcentaje: 92 },
    ];
    expect(ordenarPorUrgencia(lista).slice(0, 3).map((m) => m.codigo)).toEqual(['d', 'e', 'c']);
    expect(ordenarPorUrgencia(lista).map((m) => m.codigo).slice(3)).toEqual(['b', 'a']);
  });
});
