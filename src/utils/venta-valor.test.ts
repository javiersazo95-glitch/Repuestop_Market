import { describe, it, expect } from 'vitest';
import type { ValorVenta } from '../services/ventasApi';
import {
  celularValido,
  diferenciaEnVivo,
  escalaMedidor,
  frasePosicion,
  millones,
  posicionEnVivo,
  proporcion,
  saludTexto,
  usoDeclarado,
} from './ventaValor';

const valor = (extra: Partial<ValorVenta> = {}): ValorVenta => ({
  sugerido: 10_000_000,
  minimo: 9_200_000,
  maximo: 10_800_000,
  fuente: 'MERCADO',
  comparables: null,
  posicion: null,
  diferenciaPct: null,
  retoma: null,
  actualizadoEl: null,
  ...extra,
});

describe('venta-valor', () => {
  it('compara el precio contra la banda del servidor; los bordes cuentan como justos', () => {
    expect(posicionEnVivo(9_000_000, valor())).toBe('BAJO');
    expect(posicionEnVivo(9_200_000, valor())).toBe('EN_RANGO');
    expect(posicionEnVivo(10_800_000, valor())).toBe('EN_RANGO');
    expect(posicionEnVivo(11_000_000, valor())).toBe('SOBRE');
    expect(posicionEnVivo(null, valor())).toBeNull();
    expect(posicionEnVivo(9_000_000, valor({ minimo: null }))).toBeNull();
  });

  it('calcula la diferencia con el sugerido, redondeada y con signo', () => {
    expect(diferenciaEnVivo(9_000_000, valor())).toBe(-10);
    expect(diferenciaEnVivo(10_450_000, valor())).toBe(5);
    expect(diferenciaEnVivo(9_000_000, valor({ sugerido: null }))).toBeNull();
  });

  it('dice la posición en palabras según la fuente y el tipo de vendedor', () => {
    expect(frasePosicion('BAJO', -10, valor())).toBe('10 % bajo el promedio de venta entre particulares.');
    expect(frasePosicion('EN_RANGO', 0, valor())).toBe('Igual al promedio de venta entre particulares.');
    expect(frasePosicion('EN_RANGO', 6, valor(), 'AUTOMOTORA')).toMatch(/esperable para una automotora/);
    expect(frasePosicion('SOBRE', 12, valor({ fuente: 'COMUNIDAD', comparables: 4 }))).toBe('12 % sobre el promedio de 4 vehículos parecidos en RepuesTop.');
    expect(frasePosicion(null, null, valor())).toBe('');
  });

  it('ubica el precio dentro de la barra sin salirse', () => {
    const escala = escalaMedidor(valor());
    expect(escala.desde).toBeLessThan(9_200_000);
    expect(escala.hasta).toBeGreaterThan(10_800_000);
    expect(proporcion(1, escala)).toBe(0);
    expect(proporcion(99_000_000, escala)).toBe(1);
    expect(proporcion(10_000_000, escala)).toBeCloseTo(0.5, 1);
  });

  it('acorta precios a millones', () => {
    expect(millones(9_200_000)).toBe('$9,2 M');
    expect(millones(15_000_000)).toBe('$15 M');
    expect(millones(850_000)).toBe('$850.000');
  });

  it('valida el celular y describe la salud y el uso declarado', () => {
    expect(celularValido('912345678')).toBe(true);
    expect(celularValido('812345678')).toBe(false);
    expect(celularValido('91234567')).toBe(false);
    expect(saludTexto(null)).toMatch(/sin datos/);
    expect(saludTexto(85)).toBe('Muy buen estado de mantención');
    expect(
      usoDeclarado({ uso: 'PARTICULAR', mantencionEn: null, comprobantes: 'TODOS', garantia: null, llaves: 'DOS', estacionamiento: null, choques: 'NUNCA', modificaciones: false }),
    ).toEqual([
      { titulo: 'Uso', valor: 'Particular' },
      { titulo: 'Comprobantes', valor: 'Todos' },
      { titulo: 'Choques', valor: 'Nunca' },
      { titulo: 'Llaves', valor: 'Dos llaves' },
    ]);
  });
});
