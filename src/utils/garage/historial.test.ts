import { describe, it, expect } from 'vitest';
import { agruparPorAuto, grupoHistorial, unirHistorial, type ItemHistorial } from './historial';

const item = (clave: string, patente: string | null, fecha: string): ItemHistorial => ({ clave, patente, carroceria: 'Sedan', color: null, detalle: 'Sedan', via: 'PATENTE', fecha, estado: 'COMPLETADA' });

describe('historial de consultas', () => {
  it('deja un auto por línea, el más nuevo, y cuenta las veces', () => {
    const lista = agruparPorAuto([item('a', 'ABCD22', '2026-12-16'), item('b', 'JJSG27', '2026-12-15'), item('c', 'ABCD22', '2026-12-14'), item('d', null, '2026-12-13'), item('e', null, '2026-12-12')]);
    expect(lista.map((i) => [i.clave, i.veces])).toEqual([['a', 2], ['b', 1], ['d', 1], ['e', 1]]);
  });

  it('lo solo mirado no se da por abierto ni cerrado', () => {
    expect(grupoHistorial('CON_ACCESO')).toBe('abiertos');
    expect(grupoHistorial('EN_REVISION')).toBe('espera');
    expect(grupoHistorial('RECHAZADA')).toBe('cerrados');
    expect(grupoHistorial('COMPLETADA')).toBeNull();
  });

  it('nombra el auto por marca y modelo; sin ellos, por su carrocería', () => {
    const c = { id: 1, patente: 'AAAA11', marca: 'KIA', modelo: 'RIO', carroceria: 'Sedan', color: null, via: 'ABIERTO' as const, fecha: '2026-12-16' };
    expect(unirHistorial([c, { ...c, id: 2, patente: 'BBBB22', marca: null, modelo: null }], []).map((i) => i.detalle)).toEqual(['KIA RIO', 'Sedan']);
  });
});
