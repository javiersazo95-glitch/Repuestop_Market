import { describe, expect, it } from 'vitest';
import { datosDelMotivo, detalleDiagnostico, diagnosticosAbiertos, etiquetaMotivo, motivoListo, tituloDiagnostico } from './motivoCita';

const diag = (extra = {}) => ({ id: 7, tallerId: 3, fecha: '2026-12-10', patente: 'ABCD12', estado: 'ABIERTO', citaArregloId: null, total: 2,
  items: [{ nombre: 'Pastillas', estado: 'COMPRADO' }, { nombre: 'Discos', estado: 'PENDIENTE' }], ...extra });

describe('motivo de la cita', () => {
  it('solo ofrece lo abierto de este taller y del auto escrito', () => {
    const lista = [diag(), diag({ id: 8, tallerId: 4 }), diag({ id: 9, citaArregloId: 2 }), diag({ id: 10, estado: 'CERRADO' }), diag({ id: 11, patente: 'ZZZZ99' })];
    expect(diagnosticosAbiertos(lista, '3').map((d) => d.id)).toEqual([7, 11]);
    expect(diagnosticosAbiertos(lista, 3, 'abcd-12').map((d) => d.id)).toEqual([7]);
    expect(diagnosticosAbiertos(null, 3)).toEqual([]);
  });
  it('cuenta los repuestos que ya tiene', () => {
    expect(tituloDiagnostico(diag())).toBe('Hacer el trabajo del diagnóstico del 10-12');
    expect(detalleDiagnostico(diag())).toBe('ABCD12 · Tienes 1 de 2 repuestos: Pastillas, Discos');
  });
  it('arma la etapa, el diagnóstico y los repuestos que viajan', () => {
    const repuestos = [{ orderId: '5', productId: '6', name: 'Filtro' }];
    expect(datosDelMotivo({ motivo: 'DIAGNOSTICO', repuestos })).toEqual({ stage: undefined, diagnosisId: undefined, parts: undefined });
    expect(datosDelMotivo({ motivo: 'REPUESTOS', repuestos })).toEqual({ stage: 'ARREGLO', diagnosisId: undefined, parts: [{ orderId: 5, productId: 6 }] });
    expect(datosDelMotivo({ motivo: 'd:7', diagnosticos: [diag()], repuestos })).toEqual({ stage: 'ARREGLO', diagnosisId: 7, parts: undefined });
    expect(datosDelMotivo({ motivo: null, diagnosisId: '12' })).toMatchObject({ stage: 'ARREGLO', diagnosisId: 12 });
  });
  it('no deja seguir sin contestar y lo nombra en el resumen', () => {
    expect(motivoListo({ preguntar: true, motivo: null })).toBe(false);
    expect(motivoListo({ preguntar: true, motivo: 'd:99', diagnosticos: [diag()] })).toBe(false);
    expect(motivoListo({ preguntar: true, motivo: 'd:7', diagnosticos: [diag()] })).toBe(true);
    expect(motivoListo({ preguntar: false, motivo: null })).toBe(true);
    expect(etiquetaMotivo({ motivo: 'REPUESTOS' })).toBe('Trabajo con mis repuestos');
    expect(etiquetaMotivo({ motivo: null, diagnosisId: 3 })).toBe('Hacer el trabajo del diagnóstico');
    expect(etiquetaMotivo({ motivo: null })).toBeNull();
  });
});
