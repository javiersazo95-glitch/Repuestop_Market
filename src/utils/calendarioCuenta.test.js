import { describe, expect, it } from 'vitest';
import { getAgendaSlotsForDate, getUpcomingAgendaDates, normalizeAgendaConfig, toAgendaConfigPayload } from '../data/agendaConfig';
import { conFechaCita, leerFechaCita, queryAutoCita } from './autoCita';
import {
  agruparPorDia, correrMes, cuandoEs, eventosDeAutos, eventosDeCitas, eventosDeCompras, eventosDeEncargos, jornadaDelDia, libresSeguidas, loQueViene,
  marcasDelDia, momentoEnChile, resumenDelMes, resumenDelTaller, semanasDelMes, talleresAnteriores, unirHoras,
} from './calendarioCuenta';

const AHORA = new Date(2026, 11, 21, 10, 30); // lunes 21 de diciembre de 2026
const HOY = '2026-12-21';
const cita = (extra) => ({ id: '1', tallerId: '9', tallerName: 'Frenos del Sur', service: 'Frenos', services: [], date: '2026-12-22', time: '10:00 - 11:00', status: 'accepted', ...extra });
const horario = (extra) => normalizeAgendaConfig({ startDay: 0, endDay: 4, closedDays: [], sameHoursEveryDay: true, defaultHours: { start: '09:00', end: '13:00' }, slotMinutes: 60, ...extra });
const propia = (id, hora, termino, extra) => ({ id, tipo: 'CLIENTE', fecha: HOY, hora, termino, nombre: 'Rosa', ...extra });

describe('fechas', () => {
  it('lleva a hora de Chile lo que viene con zona y respeta lo que no', () => {
    expect(momentoEnChile('2026-12-22T01:30:00Z')).toEqual({ fecha: '2026-12-21', hora: '22:30' });
    expect(momentoEnChile('2026-12-22T01:30:00.123')).toEqual({ fecha: '2026-12-22', hora: '01:30' });
    expect(momentoEnChile('2026-12-22').fecha).toBe('2026-12-22');
    expect(momentoEnChile(null).fecha).toBe('');
  });
  it('arma el mes de lunes a domingo y corre de mes sin saltarse uno corto', () => {
    const semanas = semanasDelMes('2026-12');
    expect(semanas[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(semanas.every((s) => s.length === 7)).toBe(true);
    expect(correrMes('2026-01-31', 1)).toBe('2026-02-28');
    expect(correrMes('2026-12-15', 1)).toBe('2027-01-15');
    expect([cuandoEs(HOY, HOY), cuandoEs('2026-12-22', HOY), cuandoEs('2026-12-18', HOY)]).toEqual(['Hoy', 'Mañana', 'Hace 3 días']);
  });
});

describe('calendario del comprador', () => {
  const pedido = { id: 7, numeroPedido: '4827193605', createdAt: '2026-12-10T12:00:00', estado: 'ENTREGADO', total: 45990, items: [{ nombre: 'Pastillas', proveedorNombre: 'Tienda A' }], subordenes: [{ entregadoAt: '2026-12-15T10:00:00' }, { entregadoAt: '2026-12-15T18:00:00' }] };

  it('una compra marca el día del pedido y el de llegada, una vez por día', () => {
    const eventos = eventosDeCompras([pedido]);
    expect(eventos.map((e) => [e.clase, e.fecha])).toEqual([['pedido', '2026-12-10'], ['recibida', '2026-12-15']]);
    expect(eventos[0].ir).toBe('/perfil/pedidos/4827193605');
    expect(eventosDeCompras([{ ...pedido, subordenes: [] }])).toHaveLength(1);
  });
  it('gastado no suma lo que no se pagó ni lo cancelado', () => {
    const eventos = eventosDeCompras([pedido, { ...pedido, id: 8, estado: 'PENDIENTE' }, { ...pedido, id: 9, estado: 'CANCELADO' }]);
    expect(resumenDelMes(eventos, '2026-12')).toEqual({ citas: 0, compras: 1, gastado: 45990 });
    expect(resumenDelMes(eventos, '2026-11').compras).toBe(0);
  });
  it('una cita cancelada se lee en el día pero no lo marca', () => {
    const eventos = eventosDeCitas([cita({ status: 'cancelled' })], AHORA);
    expect(eventos).toHaveLength(1);
    expect(marcasDelDia(eventos)).toEqual([]);
    expect(marcasDelDia(eventosDeCitas([cita()], AHORA))).toEqual(['cita']);
  });
  it('documentos y mantenciones: dice lo estimado y deja fuera lo que no tiene fecha', () => {
    const eventos = eventosDeAutos([{ auto: { id: 3, patente: 'ABCD12', marca: 'Toyota', modelo: 'Yaris' }, documentos: [{ tipo: 'SOAP', nombre: 'SOAP', vence: '2026-12-01', estimado: true }, { tipo: 'PERMISO', nombre: 'Permiso', vence: null }],
      mantenciones: [{ codigo: 'ACEITE', nombre: 'Cambio de aceite', diasRestantes: 10 }, { codigo: 'BATERIA', nombre: 'Batería', diasRestantes: null }] }], HOY);
    expect(eventos.map((e) => [e.fecha, e.estado])).toEqual([['2026-12-01', 'Vencido'], ['2026-12-31', 'Se acerca']]);
    expect(eventos[0].frase).toContain('fecha estimada');
  });
  it('un encargo marca su cierre', () => {
    const [e] = eventosDeEncargos([{ id: 4, repuestoSolicitado: 'Focos', estado: 'ACTIVA', fechaLimite: '2026-12-24T18:00:00' }], AHORA);
    expect([e.fecha, e.hora, e.vigente]).toEqual(['2026-12-24', '18:00', true]);
  });
  it('ordena el día por hora y encuentra lo que viene', () => {
    const eventos = [...eventosDeCitas([cita({ id: '2', time: '16:00 - 17:00' }), cita(), cita({ id: '3', date: '2026-12-01' })], AHORA), ...eventosDeCompras([{ ...pedido, createdAt: '2026-12-22T12:00:00' }])];
    expect(agruparPorDia(eventos).get('2026-12-22').map((e) => e.hora)).toEqual(['10:00', '12:00', '16:00']);
    expect(loQueViene(eventos, HOY).cita.id).toBe('cita-1');
    expect(loQueViene([], HOY)).toEqual({ cita: null, avisos: [], sigue: null });
  });
  it('los talleres anteriores van sin repetir y del más reciente', () => {
    expect(talleresAnteriores([cita(), cita({ id: '2', tallerId: '5', date: '2026-12-30' }), cita({ id: '3' })]).map((t) => t.id)).toEqual(['5', '9']);
  });
});

describe('jornada del taller', () => {
  it('reparte el día en ocupado, por responder, anotado, bloqueado y libre', () => {
    const citas = [cita({ date: '2026-12-22', time: '09:00 - 10:00' }), cita({ id: '2', time: '10:00 - 11:00', status: 'pending' }), cita({ id: '3', time: '12:00 - 13:00', status: 'cancelled' })];
    const horas = [{ ...propia(5, '11:00', '12:00'), fecha: '2026-12-22', tipo: 'BLOQUEO', nombre: null }];
    const j = jornadaDelDia({ config: horario(), iso: '2026-12-22', citas, horas, ahora: AHORA });
    expect(j.filas.map((f) => f.clase)).toEqual(['cita', 'solicitud', 'bloqueada', 'libre']);
    expect([j.total, j.ocupados, j.libres, j.solicitudes, j.cerrado]).toEqual([4, 3, 1, 1, null]);
  });
  it('hoy no ofrece lo que ya terminó, pero sí la hora en curso', () => {
    const j = jornadaDelDia({ config: horario(), iso: HOY, ahora: AHORA });
    expect(j.filas.map((f) => f.inicio)).toEqual(['10:00', '11:00', '12:00']);
  });
  it('una hora de otro largo ocupa todos los bloques que toca', () => {
    const j = jornadaDelDia({ config: horario(), iso: '2026-12-22', horas: [{ ...propia(1, '09:30', '10:30'), fecha: '2026-12-22' }], ahora: AHORA });
    expect([j.ocupados, j.libres]).toEqual([2, 2]);
  });
  it('dice por qué no se atiende y no pierde una cita ya tomada ese día', () => {
    expect(jornadaDelDia({ config: horario({ feriados: ['2026-12-25'] }), iso: '2026-12-25', citas: [cita({ date: '2026-12-25' })], ahora: AHORA })).toMatchObject({ cerrado: 'feriado', autos: 1, libres: 0 });
    expect(jornadaDelDia({ config: horario(), iso: '2026-12-26', ahora: AHORA }).cerrado).toBe('dia');
    expect(jornadaDelDia({ config: null, iso: HOY, ahora: AHORA }).cerrado).toBe('sinHorario');
  });
  it('una solicitud que venció sin respuesta no ocupa la hora', () => {
    const j = jornadaDelDia({ config: horario(), iso: HOY, citas: [cita({ date: HOY, time: '10:00 - 11:00', status: 'pending' })], ahora: AHORA });
    expect(j.filas.filter((f) => f.inicio === '10:00').map((f) => f.clase).sort()).toEqual(['libre', 'sinRespuesta']);
    expect(j.ocupados).toBe(0);
  });
  it('une las horas seguidas del mismo cliente y calcula cuánto se puede extender', () => {
    expect(unirHoras([propia(2, '10:00', '11:00'), propia(1, '09:00', '10:00'), propia(3, '11:00', '12:00', { nombre: 'Luis' })]).map((h) => [h.hora, h.termino, h.ids])).toEqual([['09:00', '11:00', [1, 2]], ['11:00', '12:00', [3]]]);
    const { filas } = jornadaDelDia({ config: horario({ breakEnabled: true, breakHours: { start: '11:00', end: '12:00' } }), iso: '2026-12-22', ahora: AHORA });
    expect(libresSeguidas(filas, '09:00').map((f) => f.inicio)).toEqual(['09:00', '10:00']);
  });
  it('resume el mes', () => {
    const citas = [cita({ date: '2026-12-18', time: '09:00 - 10:00' }), cita({ id: '2' })];
    const dias = new Map(['2026-12-18', '2026-12-22'].map((iso) => [iso, jornadaDelDia({ config: horario(), iso, citas, ahora: AHORA })]));
    expect(resumenDelTaller(dias, AHORA)).toEqual({ atendidas: 1, ocupadas: 2, libres: 3 });
  });
});

describe('feriados y fecha puesta', () => {
  it('no se ofrecen horas en un feriado, y la lista no se guarda con el horario', () => {
    const config = horario({ feriados: ['2026-12-25'] });
    expect(getAgendaSlotsForDate(config, '2026-12-25')).toEqual([]);
    expect(getUpcomingAgendaDates(config, { from: AHORA }).some((d) => d.iso === '2026-12-25')).toBe(false);
    expect(getUpcomingAgendaDates(horario(), { from: AHORA }).some((d) => d.iso === '2026-12-25')).toBe(true);
    expect(toAgendaConfigPayload(config)).not.toHaveProperty('feriados');
  });
  it('la fecha viaja con el auto y se descarta si ya pasó o no existe', () => {
    expect(conFechaCita(queryAutoCita({ garageVehicleId: 3 }), '2026-12-24')).toBe('?vehiculo=3&fecha=2026-12-24');
    expect(conFechaCita('', '2026-12-24')).toBe('?fecha=2026-12-24');
    expect(conFechaCita('/talleres', '2026-12-24')).toBe('/talleres?fecha=2026-12-24');
    expect(conFechaCita('/talleres', '')).toBe('/talleres');
    const leer = (f) => leerFechaCita(new URLSearchParams({ fecha: f }), HOY);
    expect([leer('2026-12-24'), leer('2026-12-20'), leer('2026-02-31'), leer('hola')]).toEqual(['2026-12-24', '', '', '']);
  });
});
