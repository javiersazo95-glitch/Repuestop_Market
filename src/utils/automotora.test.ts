import { describe, it, expect } from 'vitest';
import {
  automotoraAprobada,
  cifraCorta,
  cilindradaDe,
  cupoLleno,
  cupoTexto,
  diasPublicadoTexto,
  fichaCortaFlota,
  tituloSinAnio,
  esCuentaAutomotora,
  rutaProhibidaAutomotora,
  selloSalud,
  totalPendientesAutomotora,
} from './automotora';

describe('cupos de la automotora', () => {
  it('dice lo usado del tope, y un plan sin tope nunca se llena', () => {
    expect([cupoTexto(2, 8), cupoTexto(0, 0), cupoTexto(40, null), cupoTexto(3)]).toEqual(['2 de 8', '0 de 0', '40', '3']);
    expect([cupoLleno(8, 8), cupoLleno(7, 8), cupoLleno(0, 0), cupoLleno(400, null)]).toEqual([true, false, true, false]);
  });
});

describe('modo automotora', () => {
  const comprador = { isLoggedIn: true, role: 'BUYER' as const, dealerId: null, dealerStatus: null };

  it('la cuenta es de automotora desde que se registra, en cualquier estado del expediente', () => {
    expect(esCuentaAutomotora(comprador)).toBe(false);
    expect(esCuentaAutomotora({ ...comprador, dealerId: 3, dealerStatus: 'SIN_SOLICITUD' })).toBe(true);
    expect(esCuentaAutomotora({ ...comprador, dealerId: 3, dealerStatus: 'PENDIENTE' })).toBe(true);
    // No es un rol nuevo: solo aplica a cuentas de comprador con sesión.
    expect(esCuentaAutomotora({ ...comprador, role: 'SELLER', dealerId: 3 })).toBe(false);
    expect(esCuentaAutomotora({ ...comprador, isLoggedIn: false, dealerId: 3 })).toBe(false);
    expect(esCuentaAutomotora(null)).toBe(false);
  });

  it('solo aprobada publica', () => {
    expect(automotoraAprobada({ ...comprador, dealerId: 3, dealerStatus: 'PENDIENTE' })).toBe(false);
    expect(automotoraAprobada({ ...comprador, dealerId: 3, dealerStatus: 'APROBADO' })).toBe(true);
    expect(automotoraAprobada({ ...comprador, dealerStatus: 'APROBADO' })).toBe(false);
  });

  it('no entra a repuestos, carro, talleres, encargos, fallas ni a las funciones del Garage de una persona', () => {
    for (const ruta of ['/repuestos', '/repuestos/12-filtro', '/repuestos-por-patente', '/carrito', '/checkout', '/tiendas/4', '/talleres', '/talleres/8',
      '/subastas', '/subastas/12', '/fallas', '/fallas/3', '/garage/5/repuestin', '/garage/5/viaje', '/garage/5/compras', '/garage/5/mantencion', '/garage/consejos']) {
      expect(`${ruta} ${rutaProhibidaAutomotora(ruta)}`).toBe(`${ruta} true`);
    }
  });

  it('sí entra a su cuenta, la venta de vehículos, la comunidad y la ayuda', () => {
    for (const ruta of ['/', '/perfil/resumen', '/perfil/flota', '/perfil/bandeja', '/comunidad', '/comunidad/vehiculos/9', '/comunidad/personas/1',
      '/garage/5', '/garage/5/documentos', '/garage/5/historial', '/garage/consultar', '/ayuda', '/nosotros', null, undefined]) {
      expect(`${ruta} ${rutaProhibidaAutomotora(ruta)}`).toBe(`${ruta} false`);
    }
  });

  it('suma lo pendiente y escribe el tiempo publicado', () => {
    expect(totalPendientesAutomotora({ preguntas: 3, ofertas: 2, mensajes: 4, comoInteresado: 1 })).toBe(10);
    expect(diasPublicadoTexto(0)).toBe('Hoy');
    expect(diasPublicadoTexto(1)).toBe('1 día');
    expect(diasPublicadoTexto(23)).toBe('23 días');
  });

  it('arma la ficha corta del Panel con la cilindrada del aviso o de la versión', () => {
    expect(cilindradaDe('2.0', null)).toBe('2.0');
    expect(cilindradaDe(null, '1.6 GLS AT')).toBe('1.6');
    expect(cilindradaDe('Turbo', 'Sport')).toBeNull();
    expect(fichaCortaFlota({ anio: 2022, motor: '2.0 MPI', version: null, combustible: 'Gasolina', carroceria: 'SUV' })).toBe('2022 · 2.0 · Gasolina · SUV');
    expect(fichaCortaFlota({ anio: 2021, motor: null, version: '2.0 GT', combustible: null, carroceria: 'Sedán' })).toBe('2021 · 2.0 · Sedán');
    expect(fichaCortaFlota({ anio: 2020, motor: null, version: null, combustible: 'Diésel', carroceria: 'Pickup/SUV' })).toBe('2020 · Diésel · Camioneta');
    expect(fichaCortaFlota({ anio: null, motor: null, version: null, combustible: null, carroceria: null })).toBe('');
  });

  it('el título de la tarjeta deja fuera el año, que ya va en la ficha', () => {
    expect(tituloSinAnio('Hyundai Tucson 2022', 2022)).toBe('Hyundai Tucson');
    expect(tituloSinAnio('Peugeot 2008 2021', 2021)).toBe('Peugeot 2008');
    expect(tituloSinAnio('Peugeot 2008', 2021)).toBe('Peugeot 2008');
    expect(tituloSinAnio('2022', 2022)).toBe('2022');
    expect(tituloSinAnio('Kia Rio 2019', null)).toBe('Kia Rio 2019');
  });

  it('las cifras del Panel caben en una columna', () => {
    expect(cifraCorta(8540)).toBe('8.540');
    expect(cifraCorta(123_456)).toBe('123 mil');
  });

  it('el sello de salud usa los cortes del Garage y dice entero lo que requiere atención', () => {
    expect(selloSalud(null)).toBeNull();
    expect(selloSalud(90)).toEqual({ label: 'Bueno', tone: 'green' });
    expect(selloSalud(55)).toEqual({ label: 'Regular', tone: 'amber' });
    expect(selloSalud(20)).toEqual({ label: 'Requiere atención', tone: 'red' });
  });
});
