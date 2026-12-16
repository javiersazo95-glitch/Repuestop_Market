import { describe, it, expect } from 'vitest';
import { sinRepetidos, type Reciente } from './recientes';

const base: Reciente = {
  clave: 'x', patente: null, marca: 'TOYOTA', modelo: 'YARIS', anio: 2018, carroceria: 'Sedán', color: 'GRIS',
  imagenUrl: null, estado: 'CERRADO', fecha: '2026-12-01T10:00:00Z',
};

describe('sinRepetidos', () => {
  it('junta lo guardado con claves viejas del mismo vehículo y deja la consulta más nueva arriba', () => {
    const lista = sinRepetidos([
      { ...base, clave: 'usuario-7-2', usuario: { usuarioId: 7, texto: 'ana', nombre: 'Ana P.', vehiculoId: 2 }, fecha: '2026-12-01T10:00:00Z' },
      { ...base, clave: 'vehiculo-2', vehiculoId: 2, usuario: { usuarioId: 7, texto: 'ana', nombre: 'Ana P.', vehiculoId: 2 }, fecha: '2026-12-01T11:00:00Z' },
      { ...base, clave: 'patente-ABCD11', patente: 'ABCD11', vehiculoId: 2, fecha: '2026-12-01T09:00:00Z' },
      { ...base, clave: 'patente-ZZZZ99', patente: 'ZZZZ99', vehiculoId: 3, fecha: '2026-12-01T08:00:00Z' },
    ]);
    expect(lista).toHaveLength(2);
    expect(lista[0].patente).toBe('ABCD11');
    expect(lista[0].usuario?.usuarioId).toBe(7);
    expect(lista[0].fecha).toBe('2026-12-01T11:00:00Z');
  });
});
