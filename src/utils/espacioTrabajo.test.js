import { describe, expect, it } from 'vitest';
import { autosConTrabajo, contarTrabajos, filtrarTrabajos, trabajosDelTaller } from './espacioTrabajo';

// Viernes 18 de diciembre de 2026, 11:00.
const AHORA = new Date(2026, 11, 18, 11, 0);
const cita = (id, extra) => ({ id, date: '2026-12-18', time: '10:30 - 11:30', status: 'accepted', customerName: 'Ana Pérez', vehiclePatent: 'ABCD12', vehicle: { marca: 'Toyota', modelo: 'Yaris', anio: 2020 }, ...extra });

const CITAS = [
  cita(1, { canFinish: true }),
  cita(2, { resultPending: true, date: '2026-12-16', vehiclePatent: 'KLMN34', vehicle: { marca: 'Kia', modelo: 'Rio' }, customerName: 'Luis Soto' }),
  cita(3, { date: '2026-12-22', vehiclePatent: 'PQRS56', vehicle: { marca: 'Mazda', modelo: '3' }, stage: 'ARREGLO' }),
  cita(4, { status: 'pending', date: '2026-12-21' }),
  cita(5, { date: '2026-12-10', result: { outcome: 'REALIZADA' }, resultAvailable: true, fallaTitle: 'Ruido al frenar' }),
  cita(6, { status: 'cancelled', date: '2026-12-21' }),
];

describe('espacio de trabajo', () => {
  const items = trabajosDelTaller(CITAS, AHORA);

  it('deja fuera las solicitudes y lo cancelado', () => {
    expect(items.map((i) => [i.cita.id, i.estado])).toEqual([[1, 'revisar'], [2, 'registrar'], [3, 'llegar'], [5, 'registrado']]);
    expect(contarTrabajos(items)).toEqual({ revisar: 1, registrar: 1, llegar: 1, registrado: 1 });
  });

  it('sabe de dónde viene cada trabajo', () => {
    expect(Object.fromEntries(items.map((i) => [i.cita.id, i.origen]))).toEqual({ 1: 'perfil', 2: 'perfil', 3: 'arreglo', 5: 'falla' });
  });

  it('sin filtro muestra lo abierto, lo más urgente primero', () => {
    expect(filtrarTrabajos(items, {}, AHORA).map((i) => i.cita.id)).toEqual([1, 2, 3]);
  });

  it('busca por patente, cliente, auto o falla, también en los registrados', () => {
    expect(filtrarTrabajos(items, { texto: 'klmn' }, AHORA).map((i) => i.cita.id)).toEqual([2]);
    expect(filtrarTrabajos(items, { texto: 'luis' }, AHORA).map((i) => i.cita.id)).toEqual([2]);
    expect(filtrarTrabajos(items, { texto: 'frenar' }, AHORA).map((i) => i.cita.id)).toEqual([5]);
    expect(filtrarTrabajos(items, { texto: 'mazda 3' }, AHORA).map((i) => i.cita.id)).toEqual([3]);
  });

  it('filtra por estado, origen y día', () => {
    expect(filtrarTrabajos(items, { estado: 'registrado' }, AHORA).map((i) => i.cita.id)).toEqual([5]);
    expect(filtrarTrabajos(items, { origen: 'arreglo' }, AHORA).map((i) => i.cita.id)).toEqual([3]);
    expect(filtrarTrabajos(items, { cuando: 'hoy' }, AHORA).map((i) => i.cita.id)).toEqual([1]);
    expect(filtrarTrabajos(items, { cuando: 'semana' }, AHORA).map((i) => i.cita.id)).toEqual([1, 2]);
    expect(filtrarTrabajos(items, { orden: 'reciente' }, AHORA).map((i) => i.cita.id)).toEqual([3, 1, 2]);
  });

  it('ofrece cada auto una vez para buscarle repuestos', () => {
    expect(autosConTrabajo(items).map((a) => a.auto.patente)).toEqual(['ABCD12', 'KLMN34', 'PQRS56']);
  });
});
