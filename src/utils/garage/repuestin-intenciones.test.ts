import { describe, it, expect } from 'vitest';
import { DECLARACION_VACIA } from './declaracion';
import type { DocumentoVehiculo, GarageMantencion } from '../../services/garageApi';
import { borradorFalla, contextoRepuesto, vehiculoActivo } from './acciones';
import { cuandoLabel, fechaLarga, leerFecha } from './fechas';
import { botonesDeAccion, consejosPorHistoria, responderRepuestin, type ContextoRepuestin } from './intenciones';

const m = (codigo: string, nombre: string, estado: GarageMantencion['estado'], porcentaje = 0): GarageMantencion => ({
  codigo, nombre, descripcion: null, icono: null, aviso: null, intervaloKm: 10000, intervaloMeses: 12, intervaloPropio: false,
  estado, porcentaje, kmRestantes: 500, diasRestantes: null, ultimoKm: null, ultimaFecha: null,
});

const doc = (estado: DocumentoVehiculo['estado'], dias: number): DocumentoVehiculo => ({
  tipo: 'REVISION_TECNICA', nombre: 'Revisión técnica', vence: '2026-12-31', estimado: false, estado, dias, detalle: '',
});

const ctx = (extra: Partial<ContextoRepuestin> = {}): ContextoRepuestin => ({
  vehiculo: { alias: null, marca: 'TOYOTA', modelo: 'YARIS', anio: 2016, kmActual: 100000, saludPuntaje: 60, combustible: 'Bencina' },
  mantenciones: [m('ACEITE_MOTOR', 'Aceite de motor', 'TOCA', 95), m('PASTILLAS', 'Pastillas de freno', 'PRONTO', 80), m('REFRIGERANTE', 'Refrigerante', 'OK', 10)],
  documentos: [doc('PRONTO', 20)],
  ...extra,
});

describe('responderRepuestin', () => {
  it.each([
    ['me chirrían los frenos', 'FRENOS'],
    ['se calienta mucho el motor en la subida', 'REFRIGERACION'],
    ['en la mañana no parte', 'ELECTRICO'],
    ['el aire acondicionado tiene mal olor', 'CABINA'],
    ['vibra el volante y tira hacia un lado', 'NEUMATICOS'],
    ['sale humo azul del escape', 'MOTOR'],
  ])('"%s" lo lleva a la zona %s', (texto, zona) => {
    const r = responderRepuestin(texto, ctx());
    expect(r.botones[0].accion).toMatchObject({ tipo: 'inspeccionar', zona });
    expect(r.botones[1].accion).toEqual({ tipo: 'falla', titulo: texto });
  });

  it('con un síntoma sugiere la pieza que no está al día y busca talleres para ella', () => {
    const r = responderRepuestin('ruido al frenar', ctx());
    expect(r.texto).toContain('Lo primero que revisaría: pastillas de freno.');
    expect(r.talleresPara).toBe('PASTILLAS');
  });

  it('documentos: dice cuándo vence cada uno', () => {
    const r = responderRepuestin('¿cuándo es la revisión técnica?', ctx());
    expect(r.texto).toContain('Revisión técnica: vence en 20 días (31 dic 2026)');
    expect(r.botones[0].accion).toEqual({ tipo: 'documentos' });
    expect(responderRepuestin('permiso de circulación', ctx({ documentos: [doc('VENCIDO', -3)] })).texto).toContain('está vencido');
  });

  it('venta, encargo, compra y taller', () => {
    expect(responderRepuestin('voy a vender el auto', ctx()).botones[0].accion).toEqual({ tipo: 'traspaso' });
    expect(responderRepuestin('no encuentro el filtro', ctx()).botones[0].accion).toEqual({ tipo: 'encargar', repuesto: undefined });
    expect(responderRepuestin('quiero comprar pastillas', ctx()).botones[0].accion).toEqual({ tipo: 'buscar', repuesto: 'Pastillas de freno' });
    const taller = responderRepuestin('¿a qué taller lo llevo?', ctx());
    expect(taller.talleresPara).toBe('ACEITE_MOTOR');
  });

  it('prioridad, percepción y lo que no entiende', () => {
    expect(responderRepuestin('¿qué hago primero?', ctx()).texto).toMatch(/1\. Aceite de motor/);
    expect(responderRepuestin('¿cómo ves mi auto?', ctx()).texto).toContain('60/100');
    expect(responderRepuestin('asdf qwerty', ctx()).texto).toMatch(/no te entendí/);
  });
});

describe('Repuestín y la historia que contó el dueño', () => {
  it('suma consejos por uso, estacionamiento, choques y arreglos anotados', () => {
    const lista = consejosPorHistoria(
      { ...DECLARACION_VACIA, uso: 'TRABAJO', estacionamiento: 'EXTERIOR', choques: 'MAYOR' },
      [
        { id: 1, tipo: 'REPARACION', titulo: 'Radiador', detalle: null, km: null, fecha: '2024-01-01', costo: null, itemsMantencion: null, origen: 'USUARIO', verificado: false, tallerId: null, tallerNombre: null },
        { id: 2, tipo: 'REPARACION', titulo: 'Embrague', detalle: null, km: null, fecha: '2025-06-01', costo: null, itemsMantencion: null, origen: 'USUARIO', verificado: false, tallerId: null, tallerNombre: null },
      ],
    );
    expect(lista).toHaveLength(4);
    expect(lista[0]).toContain('embrague y la suspensión');
    expect(lista[3]).toContain('2 arreglos; el último, embrague');
    expect(consejosPorHistoria(null, [])).toEqual([]);
  });
});

describe('fechas y acciones', () => {
  it('leerFecha valida fechas reales', () => {
    expect(leerFecha('31/03/2027')).toBe('2027-03-31');
    expect(leerFecha('1-4-2027')).toBe('2027-04-01');
    expect(leerFecha('31/02/2027')).toBeNull();
    expect(leerFecha('marzo')).toBeNull();
  });

  it('fechaLarga y cuandoLabel', () => {
    expect(fechaLarga('2027-03-31')).toBe('31 de marzo de 2027');
    expect(cuandoLabel(0)).toBe('vence hoy');
    expect(cuandoLabel(-1)).toBe('venció ayer');
    expect(cuandoLabel(12)).toBe('vence en 12 días');
  });

  it('las acciones nunca mandan campos vacíos', () => {
    const v = { id: 1, patente: 'ABCD12', marca: 'KIA', modelo: null, anio: null, version: null, vehiculoCatalogoId: null, kmActual: null };
    expect(vehiculoActivo(v)).toMatchObject({ patente: 'ABCD12', marca: 'KIA', modelo: '' });
    expect(contextoRepuesto(v, 'Bujías')).toMatchObject({ patente: 'ABCD12', marca: 'KIA', repuesto: 'Bujías' });
    expect(borradorFalla(v)).toMatchObject({ patente: 'ABCD12', kilometraje: null, seMueve: true });
    expect(borradorFalla(v)).not.toHaveProperty('id');
  });
});

describe('botonesDeAccion', () => {
  it('convierte la acción de la IA en un botón con el repuesto', () => {
    expect(botonesDeAccion('buscar', 'pastillas')).toEqual([
      { label: 'Buscar el repuesto: pastillas', accion: { tipo: 'buscar', repuesto: 'pastillas' } },
    ]);
    expect(botonesDeAccion('falla')[0].accion).toEqual({ tipo: 'falla' });
  });

  it('no pone botón si solo conversa o la acción no existe', () => {
    expect(botonesDeAccion(null)).toEqual([]);
    expect(botonesDeAccion('pagar')).toEqual([]);
  });
});
