import { describe, expect, it } from 'vitest';
import {
  agregarPaso, autosEnElTaller, avanceParaGuardar, avanceSugerido, estadoDelAvance, horaDeAvance, marcarPaso, omitirFase, quitarPaso, reabrirFase, terminarFase,
} from './avanceTrabajo';

const AHORA = new Date(2026, 11, 20, 11, 0);

describe('avance del trabajo', () => {
  it('propone cuatro fases según a qué viene el auto', () => {
    const general = avanceSugerido({ service: 'Cita general' });
    expect(general.fases.map((f) => f.id)).toEqual(['recepcion', 'diagnostico', 'reparacion', 'entrega']);
    expect(general.fases[2].pasos.map((p) => p.texto)).toEqual(['Hice el trabajo acordado', 'Probé que quedó funcionando']);
    const conTodo = avanceSugerido({ services: ['Cambio de aceite'], fallaTitle: 'Ruido al frenar', parts: [{ name: 'Filtro' }] });
    expect(conTodo.fases[1].pasos[0].texto).toBe('Revisé la falla: Ruido al frenar');
    expect(conTodo.fases[2].pasos.map((p) => p.texto)).toEqual(['Instalé los repuestos que trajo el dueño', 'Hice: Cambio de aceite', 'Probé que quedó funcionando']);
    expect(avanceSugerido({ stage: 'ARREGLO' }).fases[1].pasos.map((p) => p.texto)).toEqual(['Confirmé el diagnóstico anterior']);
  });

  it('una fase queda lista con su último paso y se reabre al desmarcar', () => {
    let a = avanceSugerido({});
    expect(estadoDelAvance(a)).toMatchObject({ total: 4, hechas: 0, empezado: false, porcentaje: 0 });
    a = a.fases[0].pasos.reduce((acc, _, i) => marcarPaso(acc, 'recepcion', i, true), a);
    expect(a.fases[0].completada).toBe(true);
    expect(estadoDelAvance(a)).toMatchObject({ hechas: 1, empezado: true, indice: 1 });
    expect(estadoDelAvance(a).actual.id).toBe('diagnostico');
    a = marcarPaso(a, 'recepcion', 0, false);
    expect(a.fases[0].completada).toBe(false);
    expect(estadoDelAvance(a).porcentaje).toBe(13);
  });

  it('las fases que no aplican no cuentan y terminar marca todos sus pasos', () => {
    let a = omitirFase(avanceSugerido({}), 'diagnostico', true);
    expect(estadoDelAvance(a).total).toBe(3);
    for (const id of ['recepcion', 'reparacion', 'entrega']) a = terminarFase(a, id);
    expect(estadoDelAvance(a)).toMatchObject({ listo: true, porcentaje: 100, actual: null });
    expect(a.fases[2].pasos.every((p) => p.hecho)).toBe(true);
    expect(reabrirFase(a, 'entrega').fases[3].completada).toBe(false);
  });

  it('agrega pasos propios sin repetir y solo quita los propios', () => {
    const a = agregarPaso(avanceSugerido({}), 'reparacion', '  Prueba   de ruta ');
    expect(a.fases[2].pasos.at(-1)).toMatchObject({ texto: 'Prueba de ruta', propio: true });
    expect(agregarPaso(a, 'reparacion', 'prueba de ruta')).toBeNull();
    expect(agregarPaso(a, 'reparacion', '   ')).toBeNull();
    expect(quitarPaso(a, 'reparacion', 0).fases[2].pasos).toHaveLength(3);
    expect(quitarPaso(a, 'reparacion', 2).fases[2].pasos).toHaveLength(2);
  });

  it('arma el cuerpo para el backend', () => {
    const cuerpo = avanceParaGuardar(marcarPaso(avanceSugerido({}), 'recepcion', 0, true));
    expect(cuerpo.fases[0]).toMatchObject({ id: 'recepcion', omitida: false, completada: false, nota: null });
    expect(cuerpo.fases[0].pasos[0]).toEqual({ texto: 'Recibí el auto', hecho: true, propio: false });
  });

  it('dice la hora de cada paso como se habla', () => {
    expect(horaDeAvance('2026-12-20T10:32:00-03:00', AHORA)).toMatch(/^Hoy \d\d:\d\d$/);
    expect(horaDeAvance(null)).toBe('');
  });

  it('encuentra el auto del Garage que está en el taller', () => {
    const autos = [{ id: 1, patente: 'ABCD12' }, { id: 2, patente: 'KLMN34' }];
    const cita = (id, extra) => ({ id, customerUserId: '41', status: 'accepted', date: '2026-12-20', time: '10:00 - 11:00', vehiclePatent: 'AB-CD-12', ...extra });
    const lista = autosEnElTaller([
      cita('1'),
      cita('2', { date: '2026-12-28' }),
      cita('3', { resultAvailable: true }),
      cita('4', { status: 'pending' }),
      cita('5', { vehiclePatent: 'ZZZZ99' }),
      cita('6', { customerUserId: '99' }),
      cita('7', { date: '2026-12-21', time: '09:00 - 10:00', vehiclePatent: 'KLMN34' }),
    ], autos, '41', AHORA);
    expect(lista.map((l) => [l.cita.id, l.auto.id, l.llego])).toEqual([['1', 1, true], ['7', 2, false]]);
  });
});
