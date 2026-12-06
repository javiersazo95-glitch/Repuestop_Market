import { describe, expect, it } from 'vitest';
import { historialCobros, inicioDiaChile, textoRestante, tieneMiPlan, tiempoRestante } from './activacionTienda';

describe('contador del año sin mensualidad', () => {
  it('el día empieza a medianoche de Chile: -03 en verano y -04 en invierno', () => {
    expect(inicioDiaChile('2027-01-15').toISOString()).toBe('2027-01-15T03:00:00.000Z');
    expect(inicioDiaChile('2027-07-15').toISOString()).toBe('2027-07-15T04:00:00.000Z');
  });

  it('cuenta días y horas hasta el comienzo del día', () => {
    const ahora = new Date('2026-12-06T22:00:00.000Z'); // 19:00 en Chile
    expect(tiempoRestante('2027-01-15', { ahora })).toEqual({ dias: 39, horas: 5, minutos: 0, termino: false });
  });

  it('un plazo «hasta el 22» vale todo el 22', () => {
    const ahora = new Date('2027-01-22T20:00:00.000Z'); // 17:00 del 22 en Chile
    expect(tiempoRestante('2027-01-22', { ahora, incluirDia: true })).toMatchObject({ dias: 0, horas: 7, termino: false });
    expect(tiempoRestante('2027-01-22', { ahora: new Date('2027-01-23T03:00:00.000Z'), incluirDia: true }).termino).toBe(true);
  });

  it('no baja de cero ni falla sin fecha', () => {
    expect(tiempoRestante('2020-01-01').termino).toBe(true);
    expect(tiempoRestante(null)).toEqual({ dias: 0, horas: 0, minutos: 0, termino: true });
  });

  it('escribe el tiempo en singular y plural', () => {
    expect(textoRestante({ dias: 40, horas: 5, minutos: 3 })).toBe('40 días y 5 horas');
    expect(textoRestante({ dias: 1, horas: 1, minutos: 0 })).toBe('1 día y 1 hora');
    expect(textoRestante({ dias: 0, horas: 5, minutos: 12 })).toBe('5 horas y 12 minutos');
    expect(textoRestante({ dias: 0, horas: 0, minutos: 1 })).toBe('0 horas y 1 minuto');
  });
});

describe('quién ve «Mi plan»', () => {
  it('plan nuevo siempre; tienda actual solo con la inscripción abierta o ya inscrita', () => {
    expect(tieneMiPlan({ modelo: 'SUSCRIPCION' })).toBe(true);
    expect(tieneMiPlan({ modelo: 'LEGADO', finGratis: '2027-01-15', inscripcionAbierta: true })).toBe(true);
    expect(tieneMiPlan({ modelo: 'LEGADO', finGratis: '2027-01-15', inscripcionAbierta: false, estadoSuscripcion: 'PRUEBA' })).toBe(true);
    expect(tieneMiPlan({ modelo: 'LEGADO', finGratis: '2027-01-15', inscripcionAbierta: false })).toBe(false);
    expect(tieneMiPlan({ modelo: 'LEGADO' })).toBe(false);
    expect(tieneMiPlan(null)).toBe(false);
  });
});

describe('cobros en «Mi plan»', () => {
  it('muestra tipo y folio solo cuando el documento ya se emitió, sin tocar el archivo', () => {
    const lista = historialCobros([
      { id: 1, concepto: 'IMPLEMENTACION', estado: 'PAGADO', monto: 50000, pagadoAt: '2026-12-01T12:00:00Z', documentoTipo: 'FACTURA', documentoFolio: '123' },
      { id: 2, concepto: 'MENSUALIDAD', estado: 'PAGADO', monto: 10000, periodoDesde: '2027-01-15', documentoTipo: 'BOLETA', documentoFolio: '9' },
      { id: 3, concepto: 'MENSUALIDAD', estado: 'PAGADO', monto: 10000, periodoDesde: '2027-02-15' },
      { id: 4, concepto: 'IMPLEMENTACION', estado: 'RECHAZADO', monto: 50000 },
    ]);
    expect(lista).toHaveLength(3);
    expect(lista.map((c) => c.documento)).toEqual(['Factura N.º 123', 'Boleta N.º 9', '']);
    expect(lista.map((c) => c.id)).toEqual([1, 2, 3]);
  });
});
