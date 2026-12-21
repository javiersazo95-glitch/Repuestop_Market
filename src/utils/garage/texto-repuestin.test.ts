import { describe, expect, it } from 'vitest';
import type { GarageMantencion } from '../../services/garageApi';
import { lineasRepuestin, saludoCorto, trozosNegrita } from './texto-repuestin';

const pieza = (codigo: string, nombre: string, estado: GarageMantencion['estado'], kmRestantes: number | null = null) =>
  ({ codigo, nombre, estado, kmRestantes, diasRestantes: null, intervaloKm: 10000, intervaloMeses: null, porcentaje: 0 }) as unknown as GarageMantencion;

describe('texto de Repuestín', () => {
  it('separa títulos, viñetas y párrafos, y limpia las marcas', () => {
    const lineas = lineasRepuestin('## Lo **primero**\r\n- Revisa el **aceite**\n\n2) Mira los frenos\nTexto con ** suelto');
    expect(lineas.map((l) => l.tipo)).toEqual(['titulo', 'vineta', 'vineta', 'parrafo']);
    expect(lineas[0].trozos).toEqual([{ texto: 'Lo primero', negrita: false }]);
    expect(lineas[1].trozos).toEqual([{ texto: 'Revisa el ', negrita: false }, { texto: 'aceite', negrita: true }]);
    expect(lineas[3].trozos).toEqual([{ texto: 'Texto con  suelto', negrita: false }]);
  });

  it('una línea sin marcas queda igual', () => {
    expect(trozosNegrita('Hola')).toEqual([{ texto: 'Hola', negrita: false }]);
  });

  it('el saludo nombra la pieza más urgente en negrita', () => {
    const auto = { alias: null, marca: 'Toyota', modelo: 'Yaris' };
    const urgentes = [pieza('ACEITE_MOTOR', 'Aceite de motor', 'VENCIDO', -500), pieza('PASTILLAS', 'Pastillas', 'TOCA', 0)];
    expect(saludoCorto(auto, urgentes, 'hola')).toBe('Le eché un ojo a tu Toyota Yaris: **aceite de motor** necesita atención (te pasaste por 500 km) y 1 cosa más.');
    expect(saludoCorto(auto, [pieza('BUJIAS', 'Bujías', 'PRONTO', 1200)], 'hola')).toBe('Tu Toyota Yaris anda bien. Lo próximo es **bujías**: faltan 1.200 km. Te aviso cuando toque.');
    expect(saludoCorto(auto, [pieza('BUJIAS', 'Bujías', 'OK', 9000)], 'hola')).toBe('hola');
  });
});
