import { describe, it, expect } from 'vitest';
import type { GarageRegistro } from '../../services/garageApi';
import {
  arreglosDelDueno,
  DECLARACION_VACIA,
  filasDeclaracion,
  hayDeclaracion,
  respondidas,
  revisionPorDeclaracion,
  validarArreglo,
} from './declaracion';

const reg = (id: number, extra: Partial<GarageRegistro>): GarageRegistro => ({
  id, tipo: 'REPARACION', titulo: 'Arreglo', detalle: null, km: null, fecha: '2026-01-01', costo: null, itemsMantencion: null,
  origen: 'USUARIO', verificado: false, tallerId: null, tallerNombre: null, ...extra,
});

describe('declaración del dueño', () => {
  it('muestra solo lo contestado, en orden y con su tono', () => {
    const filas = filasDeclaracion({ ...DECLARACION_VACIA, llaves: 'UNA', duenos: 'PRIMERO', modificaciones: '  Llantas  ' });
    expect(filas.map((f) => [f.rotulo, f.valor, f.tono])).toEqual([
      ['Dueños anteriores', 'Soy el primer dueño', 'bien'],
      ['Llaves', 'Solo una', 'ojo'],
      ['Modificaciones', 'Llantas', 'ojo'],
    ]);
    expect(filasDeclaracion(null)).toEqual([]);
  });

  it('cuenta respuestas y sabe si hay algo que guardar', () => {
    expect(respondidas(DECLARACION_VACIA)).toBe(0);
    expect(hayDeclaracion(DECLARACION_VACIA)).toBe(false);
    expect(hayDeclaracion({ ...DECLARACION_VACIA, notas: '  ' })).toBe(false);
    expect(hayDeclaracion({ ...DECLARACION_VACIA, notas: 'Factura de todo' })).toBe(true);
    expect(respondidas({ ...DECLARACION_VACIA, uso: 'PARTICULAR', choques: 'NUNCA' })).toBe(2);
  });

  it('los arreglos del dueño son sus reparaciones, no lo de talleres ni otras notas', () => {
    const lista = [reg(1, {}), reg(2, { origen: 'TALLER' }), reg(3, { tipo: 'NOTA' }), reg(4, { titulo: 'Caja' })];
    expect(arreglosDelDueno(lista).map((r) => r.id)).toEqual([1, 4]);
  });

  it('agrega a la visita lo que la declaración vuelve importante', () => {
    expect(revisionPorDeclaracion(null, [])).toEqual([]);
    const lista = revisionPorDeclaracion({ ...DECLARACION_VACIA, uso: 'TRABAJO', llaves: 'DOS', garantia: 'VIGENTE' }, [reg(1, {}), reg(2, {})]);
    expect(lista[0]).toContain('2 arreglos declarados');
    expect(lista.some((t) => t.startsWith('Se usó para trabajar'))).toBe(true);
    expect(lista.some((t) => t.includes('las dos llaves'))).toBe(true);
    expect(lista.some((t) => t.includes('libro de servicio'))).toBe(true);
  });

  it('valida el arreglo antes de agregarlo', () => {
    expect(validarArreglo({ titulo: ' ', meses: '4', costo: '' })).toBe('Escribe o elige qué arreglo se hizo.');
    expect(validarArreglo({ titulo: 'Embrague', meses: '', costo: '' })).toBe('Elige hace cuánto se hizo.');
    expect(validarArreglo({ titulo: 'Embrague', meses: '4', costo: '999999999' })).toBe('El costo no es válido.');
    expect(validarArreglo({ titulo: 'Embrague', meses: '4', costo: '350.000' })).toBeNull();
  });
});
