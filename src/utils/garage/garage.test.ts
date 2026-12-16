import { describe, it, expect } from 'vitest';
import type { EstadoMantencion, GarageMantencion } from '../../services/garageApi';
import {
  bodyKindFromCarroceria,
  estadoVehiculo,
  mesAnioLabel,
  ordenarPorUrgencia,
  patenteVisual,
  saludTone,
  estadoLabel,
  estadoTone,
  faltanteLabel,
  formatearCodigoEntrega,
  formatKm,
  hoyISO,
  fechaHoraLabel,
  origenPermisoLabel,
  paintColorFromName,
  venceEnLabel,
  viaLabel,
  vehiculoTitulo,
  proximaCorta,
} from './garage';

describe('bodyKindFromCarroceria', () => {
  it.each([
    ['Sedán', 'sedan'],
    ['Sed�n', 'sedan'], // la ó rota de algunos CSV del catálogo
    ['Hatchback', 'hatchback'],
    ['SUV', 'suv'],
    ['Suv', 'suv'],
    ['Pickup', 'pickup'],
    ['Camioneta', 'pickup'],
    ['Van', 'van'],
    ['Furgón', 'van'],
    ['Comercial', 'van'],
    ['Moto', 'moto'],
    ['Cuatrimoto', 'moto'],
    ['Coupé', 'sedan'],
  ])('%s -> %s', (carroceria, esperado) => {
    expect(bodyKindFromCarroceria(carroceria)).toBe(esperado);
  });

  it('con varias carrocerías gana la primera que se nombra', () => {
    expect(bodyKindFromCarroceria('Hatchback/Sedan')).toBe('hatchback');
    expect(bodyKindFromCarroceria('Sedan/Hatchback')).toBe('sedan');
    expect(bodyKindFromCarroceria('Pickup/SUV')).toBe('pickup');
    expect(bodyKindFromCarroceria('SUV/Pickup')).toBe('suv');
  });

  it('sin dato o desconocida dibuja un sedán', () => {
    expect(bodyKindFromCarroceria(null)).toBe('sedan');
    expect(bodyKindFromCarroceria('')).toBe('sedan');
    expect(bodyKindFromCarroceria('Cosa rara')).toBe('sedan');
  });
});

describe('paintColorFromName', () => {
  it('reconoce los colores comunes de la patente', () => {
    expect(paintColorFromName('BLANCO PERLA')).toBe('#F4F6F8');
    expect(paintColorFromName('Negro')).toBe('#1B1F24');
    expect(paintColorFromName('ROJO')).toBe('#C62828');
    expect(paintColorFromName('Gris plata')).toBe('#C3C9D0');
    expect(paintColorFromName('GRIS OSCURO')).toBe('#7B8591');
    expect(paintColorFromName('AZUL MARINO')).toBe('#1F5FBF');
  });

  it('un color desconocido o vacío queda en un gris neutro', () => {
    expect(paintColorFromName('Morado eléctrico')).toBe('#9AA5B1');
    expect(paintColorFromName(null)).toBe('#9AA5B1');
  });
});

describe('estado de mantención', () => {
  it('mapea cada estado a un tono y una etiqueta', () => {
    expect(estadoTone('OK')).toBe('green');
    expect(estadoTone('PRONTO')).toBe('amber');
    expect(estadoTone('TOCA')).toBe('red');
    expect(estadoTone('VENCIDO')).toBe('red');
    expect(estadoTone('SIN_DATO')).toBe('neutral');
    expect(estadoLabel('TOCA')).toBe('Toca cambiar');
    expect(estadoLabel('SIN_DATO')).toBe('Sin dato');
  });
});

describe('faltanteLabel', () => {
  const base = { intervaloKm: 10000, intervaloMeses: 12 };

  it('pide el dato cuando no se sabe el último cambio', () => {
    expect(faltanteLabel({ ...base, estado: 'SIN_DATO', kmRestantes: null, diasRestantes: null })).toMatch(/Cuéntanos/);
  });

  it('muestra los km que faltan o los que se pasó', () => {
    expect(faltanteLabel({ ...base, intervaloMeses: null, estado: 'OK', kmRestantes: 7000, diasRestantes: null })).toBe('Faltan 7.000 km');
    expect(faltanteLabel({ ...base, intervaloMeses: null, estado: 'VENCIDO', kmRestantes: -2000, diasRestantes: null })).toBe(
      'Te pasaste por 2.000 km',
    );
  });

  it('con km y tiempo muestra el que va más avanzado', () => {
    // 5 % por km pero 11 de 12 meses: manda el tiempo.
    expect(faltanteLabel({ ...base, estado: 'TOCA', kmRestantes: 9500, diasRestantes: 31 })).toBe('Faltan 31 días');
    // 90 % por km y apenas 1 mes de 12: manda el km.
    expect(faltanteLabel({ ...base, estado: 'TOCA', kmRestantes: 1000, diasRestantes: 335 })).toBe('Faltan 1.000 km');
  });

  it('solo por tiempo: días, hoy y vencido', () => {
    const sinKm = { intervaloKm: null, intervaloMeses: 36, kmRestantes: null };
    expect(faltanteLabel({ ...sinKm, estado: 'OK', diasRestantes: 1 })).toBe('Falta 1 día');
    expect(faltanteLabel({ ...sinKm, estado: 'TOCA', diasRestantes: 0 })).toBe('Vence hoy');
    expect(faltanteLabel({ ...sinKm, estado: 'VENCIDO', diasRestantes: -1 })).toBe('Venció ayer');
    expect(faltanteLabel({ ...sinKm, estado: 'VENCIDO', diasRestantes: -40 })).toBe('Venció hace 40 días');
  });
});

describe('formato', () => {
  it('formatKm y vehiculoTitulo', () => {
    expect(formatKm(54200)).toBe('54.200 km');
    expect(formatKm(null)).toBe('—');
    expect(vehiculoTitulo({ alias: 'El Corolla', marca: 'TOYOTA', modelo: 'COROLLA' })).toBe('El Corolla');
    expect(vehiculoTitulo({ alias: null, marca: 'TOYOTA', modelo: 'COROLLA' })).toBe('TOYOTA COROLLA');
    expect(vehiculoTitulo({ alias: null, marca: null, modelo: null })).toBe('Mi vehículo');
  });

  it('hoyISO usa la fecha local con ceros', () => {
    expect(hoyISO(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(hoyISO(new Date(2026, 11, 31))).toBe('2026-12-31');
  });
});

describe('llave digital: etiquetas', () => {
  const ahora = new Date('2026-12-02T12:00:00Z');
  const en = (ms: number) => new Date(ahora.getTime() + ms).toISOString();

  it('venceEnLabel redondea hacia abajo y nunca promete de más', () => {
    expect(venceEnLabel(en(30_000), ahora)).toBe('Vence en 1 min');
    expect(venceEnLabel(en(5 * 60_000 + 59_000), ahora)).toBe('Vence en 5 min');
    expect(venceEnLabel(en(3 * 3_600_000 + 59 * 60_000), ahora)).toBe('Vence en 3 h');
    expect(venceEnLabel(en(24 * 3_600_000), ahora)).toBe('Vence en 1 día');
    expect(venceEnLabel(en(47 * 3_600_000), ahora)).toBe('Vence en 1 día');
    expect(venceEnLabel(en(72 * 3_600_000), ahora)).toBe('Vence en 3 días');
    expect(venceEnLabel(en(30 * 24 * 3_600_000), ahora)).toBe('Vence en 30 días');
  });

  it('venceEnLabel: vencido, justo ahora y fechas inválidas', () => {
    expect(venceEnLabel(en(0), ahora)).toBe('Vencido');
    expect(venceEnLabel(en(-1000), ahora)).toBe('Vencido');
    expect(venceEnLabel('basura', ahora)).toBe('Vencido');
  });

  it('viaLabel y origenPermisoLabel hablan en primera persona del dueño', () => {
    expect(viaLabel('ABIERTO')).toBe('Garage abierto');
    expect(viaLabel('PIN')).toBe('Con tu PIN');
    expect(viaLabel('PERMISO')).toBe('Con tu permiso');
    expect(viaLabel('QR')).toBe('Con tu código QR');
    expect(viaLabel('CITA')).toBe('Por una cita');
    expect(viaLabel('OTRA')).toBe('OTRA');
    expect(origenPermisoLabel('MANUAL')).toBe('Se lo diste tú');
    expect(origenPermisoLabel('QR')).toBe('Código QR');
    expect(origenPermisoLabel('PIN')).toBe('Abrió con tu PIN');
  });

  it('fechaHoraLabel con fecha inválida no rompe', () => {
    expect(fechaHoraLabel('basura')).toBe('');
    expect(fechaHoraLabel('2026-12-02T15:30:00Z')).toMatch(/\d/);
  });
});

describe('rediseño del Garage', () => {
  const m = (estado: EstadoMantencion, porcentaje: number) => ({ estado, porcentaje });

  it('saludTone: verde desde 70, ámbar desde 40, rojo bajo eso', () => {
    expect(saludTone(null)).toBe('neutral');
    expect(saludTone(72)).toBe('green');
    expect(saludTone(70)).toBe('green');
    expect(saludTone(55)).toBe('amber');
    expect(saludTone(10)).toBe('red');
  });

  it('estadoVehiculo según la mantención que toca primero', () => {
    expect(estadoVehiculo(null).label).toBe('Sin datos');
    expect(estadoVehiculo({ estado: 'VENCIDO' } as GarageMantencion).label).toBe('Mantención urgente');
    expect(estadoVehiculo({ estado: 'PRONTO' } as GarageMantencion).tone).toBe('amber');
    expect(estadoVehiculo({ estado: 'OK' } as GarageMantencion).label).toBe('Al día');
  });

  it('ordenarPorUrgencia: vencidas primero, sin dato al final', () => {
    const lista = [m('OK', 10), m('SIN_DATO', 0), m('TOCA', 92), m('PRONTO', 75), m('VENCIDO', 120), m('PRONTO', 85)];
    expect(ordenarPorUrgencia(lista).map((x) => `${x.estado}-${x.porcentaje}`)).toEqual([
      'VENCIDO-120', 'TOCA-92', 'PRONTO-85', 'PRONTO-75', 'OK-10', 'SIN_DATO-0',
    ]);
  });

  it('mesAnioLabel y patenteVisual', () => {
    expect(mesAnioLabel('2025-01-14')).toBe('ene. 2025');
    expect(mesAnioLabel(null)).toBe('');
    expect(patenteVisual('abcd-12')).toBe('AB·CD·12');
  });
});

describe('proximaCorta (píldora de la tarjeta)', () => {
  const base = { estado: 'OK' as const, kmRestantes: null, diasRestantes: null, intervaloKm: null, intervaloMeses: null };

  it('sin mantención o sin dato lo dice', () => {
    expect(proximaCorta(null)).toBe('Sin datos');
    expect(proximaCorta({ ...base, estado: 'SIN_DATO' })).toBe('Sin datos');
    expect(proximaCorta(base)).toBe('Sin datos');
  });

  it('por kilómetros, por venir o atrasada', () => {
    expect(proximaCorta({ ...base, kmRestantes: 4200, intervaloKm: 10000 })).toBe('en 4.200 km');
    expect(proximaCorta({ ...base, estado: 'VENCIDO', kmRestantes: -700, intervaloKm: 10000 })).toBe('atrasada 700 km');
  });

  it('por tiempo: días, meses y vencida', () => {
    const t = { ...base, intervaloMeses: 12 };
    expect(proximaCorta({ ...t, diasRestantes: 0 })).toBe('hoy');
    expect(proximaCorta({ ...t, diasRestantes: 1 })).toBe('en 1 día');
    expect(proximaCorta({ ...t, diasRestantes: 29 })).toBe('en 29 días');
    expect(proximaCorta({ ...t, diasRestantes: 31 })).toBe('en 1 mes');
    expect(proximaCorta({ ...t, diasRestantes: 90 })).toBe('en 3 meses');
    expect(proximaCorta({ ...t, estado: 'VENCIDO', diasRestantes: -2 })).toBe('vencida');
  });

  it('con km y tiempo manda lo que va más avanzado', () => {
    const ambos = { ...base, intervaloKm: 10000, intervaloMeses: 12 };
    expect(proximaCorta({ ...ambos, kmRestantes: 9000, diasRestantes: 30 })).toBe('en 1 mes');
    expect(proximaCorta({ ...ambos, kmRestantes: 500, diasRestantes: 300 })).toBe('en 500 km');
  });
});

describe('formatearCodigoEntrega', () => {
  it('pone el guion solo tras el quinto carácter', () => {
    expect(formatearCodigoEntrega('abcd', 'abc')).toBe('ABCD');
    expect(formatearCodigoEntrega('ABCDE', 'ABCD')).toBe('ABCDE-');
    expect(formatearCodigoEntrega('ABCDE-2', 'ABCDE-')).toBe('ABCDE-2');
  });

  it('corta en 10 caracteres y limpia lo pegado', () => {
    expect(formatearCodigoEntrega('abcde 23456789')).toBe('ABCDE-23456');
    expect(formatearCodigoEntrega('ABCDE-234567', 'ABCDE-23456')).toBe('ABCDE-23456');
  });

  it('deja borrar hacia atrás sin que el guion reaparezca', () => {
    expect(formatearCodigoEntrega('ABCDE', 'ABCDE-')).toBe('ABCDE');
    expect(formatearCodigoEntrega('ABCD', 'ABCDE')).toBe('ABCD');
    expect(formatearCodigoEntrega('ABCDE-', 'ABCDE-2')).toBe('ABCDE');
  });
});
