import { expect, test } from 'vitest';
import { autoDeCita, borradorNuevo, COMPRAR, datosDeCierre, INSTALADA, listasDeTrabajo, marcarPieza, momentoDeCita, pendientesDeCierre, piezasParaElAuto, quedaEnDiagnostico } from './trabajoTaller';

const catalogo = [{ codigo: 'PASTILLAS', nombre: 'Pastillas de freno' }, { codigo: 'BATERIA', nombre: 'Batería' }];
const cita = { id: '1', status: 'accepted', stage: 'DIAGNOSTICO', date: '2026-12-20', time: '10:00 - 11:00', parts: [] };
const a = (hora) => new Date(`2026-12-20T${hora}:00`);

test('la cita pasa de responder a preparar, trabajar y cerrar', () => {
  expect(momentoDeCita({ ...cita, status: 'pending' }, a('09:00'))).toBe('responder');
  expect(momentoDeCita(cita, a('09:00'))).toBe('preparar');
  expect(momentoDeCita(cita, a('10:05'))).toBe('trabajar');
  expect(momentoDeCita({ ...cita, resultPending: true }, a('12:00'))).toBe('cerrar');
  expect(momentoDeCita({ ...cita, resultAvailable: true }, a('10:30'))).toBe('cerrada');
  expect(momentoDeCita({ ...cita, status: 'cancelled' }, a('09:00'))).toBe('cerrada');
});

test('marcar dos veces la misma pieza la quita, y cambiar de marca conserva la nota', () => {
  let b = marcarPieza(borradorNuevo(cita), 'PASTILLAS', COMPRAR);
  b = { ...b, piezas: { PASTILLAS: { ...b.piezas.PASTILLAS, nota: 'cerámicas' } } };
  b = marcarPieza(b, 'PASTILLAS', INSTALADA);
  expect(b.piezas.PASTILLAS).toEqual({ hecho: INSTALADA, cantidad: 1, nota: 'cerámicas' });
  expect(marcarPieza(b, 'PASTILLAS', INSTALADA).piezas).toEqual({});
  expect(piezasParaElAuto(b, catalogo).map((p) => p.estado)).toEqual(['OK', 'SIN_DATO']);
});

test('lo instalado va al historial con su código y lo que no está en el catálogo queda escrito', () => {
  const b = { ...marcarPieza(borradorNuevo(cita), 'PASTILLAS', INSTALADA), otras: [{ id: 'x', nombre: 'Embrague', hecho: INSTALADA, cantidad: 1, nota: '' }], detalle: 'Cambiamos los frenos delanteros.', nota: 5, km: '84.500' };
  expect(pendientesDeCierre(b, cita, catalogo)).toEqual([]);
  const d = datosDeCierre(b, cita, catalogo);
  expect(d.mode).toBe('RESUELTO');
  expect(d.km).toBe(84500);
  expect(d.maintenanceItems).toEqual(['PASTILLAS']);
  expect(d.detail).toBe('Cambiamos los frenos delanteros. Se instaló: Embrague.');
});

test('con algo por comprar queda en diagnóstico y lo ya instalado va en las observaciones', () => {
  let b = marcarPieza(marcarPieza(borradorNuevo(cita), 'PASTILLAS', INSTALADA), 'BATERIA', COMPRAR);
  expect(quedaEnDiagnostico(b, cita)).toBe(true);
  expect(pendientesDeCierre(b, cita, catalogo).map((p) => p.ver)).toEqual(['diagnostico']);
  b = { ...b, diagnostico: 'La batería no retiene carga.', recomendaciones: 'No la dejes parada.' };
  const d = datosDeCierre(b, cita, catalogo);
  expect(d.notes).toBe('Ya instalado en esta visita: Pastillas de freno. No la dejes parada.');
  expect(d.partsToBuy).toEqual([{ mantencionCodigo: 'BATERIA', nombre: 'Batería', cantidad: 1, nota: null }]);
  expect('maintenanceItems' in d).toBe(false);
  expect('customerRating' in d).toBe(false);
});

test('la cita del arreglo parte con lo que el cliente ya consiguió y no pide más repuestos', () => {
  const arreglo = { ...cita, stage: 'ARREGLO', diagnosis: { items: [{ mantencionCodigo: 'BATERIA', nombre: 'Batería', cantidad: 1, estado: 'COMPRADO' }, { mantencionCodigo: 'PASTILLAS', nombre: 'Pastillas', cantidad: 1, estado: 'PENDIENTE' }] } };
  const b = borradorNuevo(arreglo);
  expect(Object.keys(b.piezas)).toEqual(['BATERIA']);
  expect(quedaEnDiagnostico(marcarPieza(b, 'PASTILLAS', COMPRAR), arreglo)).toBe(false);
  expect(listasDeTrabajo(b, catalogo).instaladas[0].nombre).toBe('Batería');
});

test('si el cliente no vino basta con contar qué pasó', () => {
  const b = { ...borradorNuevo(cita), resultado: 'NO_ASISTIO', detalle: 'corto' };
  expect(pendientesDeCierre(b, cita).length).toBe(1);
  expect(datosDeCierre({ ...b, detalle: 'No llegó ni avisó.' }, cita)).toEqual({ outcome: 'NO_ASISTIO', detail: 'No llegó ni avisó.', customerRating: null });
});

test('sin la ficha del auto se usa lo que escribió el cliente', () => {
  expect(autoDeCita({ vehicle: { marca: 'Toyota', modelo: 'Yaris', anio: 2018 }, vehicleModel: 'yaris' }).nombre).toBe('Toyota Yaris');
  expect(autoDeCita({ vehicle: null, vehicleModel: 'Kia Rio 2020' }).nombre).toBe('Kia Rio 2020');
});
