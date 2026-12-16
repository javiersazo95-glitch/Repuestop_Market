import { describe, it, expect } from 'vitest';
import type { GarageMantencion, GarageVehiculo } from '../../services/garageApi';
import { piezaDe, posicionZona, vidaUtil, zonasDelVehiculo } from './piezas';
import { datosAutocompletados } from './bienvenida';
import {
  consejoPieza,
  edadVehiculo,
  gananciaSalud,
  misiones,
  puntajeSalud,
  respuestaRepuestin,
  saludoPortada,
  saludoRepuestin,
} from './repuestin';

const m = (codigo: string, estado: GarageMantencion['estado'], porcentaje = 0, extra: Partial<GarageMantencion> = {}): GarageMantencion => ({
  codigo, nombre: codigo === 'ACEITE_MOTOR' ? 'Aceite de motor' : codigo === 'PASTILLAS' ? 'Pastillas de freno' : codigo,
  descripcion: null, icono: null, aviso: null, intervaloKm: 10000, intervaloMeses: 12, intervaloPropio: false,
  estado, porcentaje, kmRestantes: 1000, diasRestantes: null, ultimoKm: null, ultimaFecha: null, ...extra,
});

const v = (extra: Partial<GarageVehiculo> = {}): GarageVehiculo => ({
  id: 1, patente: 'ABCD12', marca: 'TOYOTA', modelo: 'YARIS', anio: 2016, version: null, color: null, carroceria: null,
  combustible: 'Bencina', alias: null, kmMensualEstimado: 1000, modoLlave: 'CERRADO', vehiculoCatalogoId: null,
  kmActual: 100000, kmUltimaLectura: null, fechaUltimaLectura: null, saludPuntaje: 70, imagenUrl: null, proxima: null, ...extra,
});

describe('salud y misiones', () => {
  it('usa los mismos pesos que el servidor y no cuenta lo sin dato', () => {
    expect(puntajeSalud(['OK', 'PRONTO', 'TOCA', 'VENCIDO', 'SIN_DATO'])).toBe(53);
    expect(puntajeSalud(['SIN_DATO'])).toBeNull();
  });

  it('gananciaSalud: cuánto sube si esa pieza queda al día', () => {
    const lista = [m('ACEITE_MOTOR', 'VENCIDO', 120), m('PASTILLAS', 'OK', 10)];
    expect(gananciaSalud(lista, 'ACEITE_MOTOR')).toBe(50);
    expect(gananciaSalud(lista, 'PASTILLAS')).toBe(0);
  });

  it('misiones: urgente primero, después pronto y al final los datos; con tope', () => {
    const lista = [m('A', 'OK'), m('B', 'SIN_DATO'), m('C', 'PRONTO', 80), m('D', 'TOCA', 95), m('E', 'SIN_DATO'), m('F', 'SIN_DATO')];
    expect(misiones(lista).map((x) => `${x.codigo}:${x.tipo}`)).toEqual(['D:urgente', 'C:pronto', 'B:dato', 'E:dato']);
  });
});

describe('lo que dice Repuestín', () => {
  it('saluda según lo más urgente', () => {
    expect(saludoRepuestin(v(), [m('ACEITE_MOTOR', 'TOCA', 95)])).toMatch(/aceite de motor necesita atención/);
    expect(saludoRepuestin(v(), [m('ACEITE_MOTOR', 'PRONTO', 75)])).toMatch(/Lo próximo es aceite de motor/);
    expect(saludoRepuestin(v(), [m('ACEITE_MOTOR', 'SIN_DATO')])).toMatch(/Todavía no sé nada/);
    expect(saludoRepuestin(v(), [m('ACEITE_MOTOR', 'OK', 10)])).toMatch(/Impecable/);
  });

  it('percepción: edad, uso por año y salud, sin inventar', () => {
    const texto = respuestaRepuestin('percepcion', v(), [], new Date(2026, 10, 29));
    expect(texto).toContain('Tiene 10 años y unos 10.000 km por año: un uso normal.');
    expect(texto).toContain('70/100: lo veo sano');
    expect(texto).toContain('mangueras, correas y suspensión');
    expect(respuestaRepuestin('percepcion', v({ kmActual: null, saludPuntaje: null }), [])).toMatch(/no sé su kilometraje/);
  });

  it('prioridad lista lo pendiente en orden', () => {
    const texto = respuestaRepuestin('prioridad', v(), [m('PASTILLAS', 'PRONTO', 75), m('ACEITE_MOTOR', 'VENCIDO', 120, { kmRestantes: -1000 })]);
    expect(texto).toMatch(/1\. Aceite de motor[\s\S]*2\. Pastillas de freno/);
  });

  it('consejo por pieza según su estado', () => {
    expect(consejoPieza(m('PASTILLAS', 'TOCA', 92))).toMatch(/^Le queda poco \(8% de vida útil\)/);
    expect(consejoPieza(m('PASTILLAS', 'SIN_DATO'))).toMatch(/^No sé cuándo la cambiaste/);
  });

  it('portada de la lista', () => {
    expect(saludoPortada([])).toMatch(/Estaciona tu primer auto/);
    expect(saludoPortada([v({ proxima: m('ACEITE_MOTOR', 'VENCIDO', 110) })])).toMatch(/Ojo con tu TOYOTA YARIS/);
    expect(saludoPortada([v({ proxima: m('ACEITE_MOTOR', 'OK', 10) })])).toMatch(/buenas manos/);
  });

  it('edadVehiculo', () => {
    expect(edadVehiculo(2020, new Date(2026, 0, 1))).toBe(6);
    expect(edadVehiculo(null)).toBeNull();
  });
});

describe('catálogo de piezas', () => {
  it('agrupa por zona y la zona toma el peor estado', () => {
    const zonas = zonasDelVehiculo([m('ACEITE_MOTOR', 'OK', 10), m('BUJIAS', 'TOCA', 95), m('PASTILLAS', 'SIN_DATO')]);
    expect(zonas.map((z) => `${z.zona.id}:${z.estado}`)).toEqual(['MOTOR:TOCA', 'FRENOS:SIN_DATO']);
    expect(zonas[0].principal?.codigo).toBe('BUJIAS');
  });

  it('una mantención nueva sin ficha cae en Motor con texto genérico', () => {
    expect(piezaDe('NUEVA').zona).toBe('MOTOR');
  });

  it('vidaUtil: lo que le queda, sin inventar cuando no hay dato', () => {
    expect(vidaUtil({ estado: 'PRONTO', porcentaje: 75 })).toBe(25);
    expect(vidaUtil({ estado: 'VENCIDO', porcentaje: 130 })).toBe(0);
    expect(vidaUtil({ estado: 'SIN_DATO', porcentaje: 0 })).toBeNull();
  });

  it('los frenos van en la rueda delantera según hacia dónde mira la silueta', () => {
    expect(posicionZona('FRENOS', 'sedan').x).toBe(62);
    expect(posicionZona('FRENOS', 'van').x).toBe(178);
    expect(posicionZona('FRENOS', 'moto').x).toBe(185);
  });

  it('datos autocompletados: dice lo que no encontró', () => {
    const datos = datosAutocompletados(v({ version: null, kmActual: null }));
    expect(datos.find((d) => d.etiqueta === 'Versión')?.valor).toBeNull();
    expect(datos.find((d) => d.etiqueta === 'Marca y modelo')?.valor).toBe('TOYOTA YARIS');
  });
});
