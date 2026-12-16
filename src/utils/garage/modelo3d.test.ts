import { describe, it, expect } from 'vitest';
import {
  encuadre,
  limitarPitch,
  modeloDe,
  normalizarAngulo,
  parecidoAFoto,
  pathsPorProfundidad,
  PITCH_MAX,
  proyector,
  VISTAS,
} from './modelo3d';
import type { BodyKind } from './garage';

const TIPOS: BodyKind[] = ['sedan', 'hatchback', 'suv', 'pickup', 'van', 'moto'];

describe('modelo 3D de la inspección', () => {
  it.each(TIPOS)('%s tiene carrocería, interior y las seis zonas', (kind) => {
    const m = modeloDe(kind);
    expect(m.cuerpo.length).toBeGreaterThan(20);
    expect(m.interior.length).toBeGreaterThan(10);
    expect(Object.keys(m.zonas).sort()).toEqual(['CABINA', 'ELECTRICO', 'FRENOS', 'MOTOR', 'NEUMATICOS', 'REFRIGERACION']);
  });

  it.each(TIPOS)('%s queda dentro de la escena desde cualquier ángulo', (kind) => {
    const m = modeloDe(kind);
    for (let yaw = -Math.PI; yaw <= Math.PI; yaw += Math.PI / 6) {
      for (const pitch of [0, 0.6, PITCH_MAX]) {
        const c = encuadre(m, proyector(m, { yaw, pitch }, 360, 300));
        expect(c.x).toBeGreaterThanOrEqual(0);
        expect(c.y).toBeGreaterThanOrEqual(0);
        expect(c.x + c.ancho).toBeLessThanOrEqual(360);
        expect(c.y + c.alto).toBeLessThanOrEqual(300);
      }
    }
  });

  it('en el 3/4 el frente queda a la izquierda y más cerca que la cola', () => {
    const m = modeloDe('sedan');
    const p = proyector(m, VISTAS.tresCuartos, 360, 300);
    const frente = p(m.zonas.REFRIGERACION);
    const cola = p([2.2, 0.6, 0]);
    expect(frente.x).toBeLessThan(cola.x);
    expect(frente.z).toBeGreaterThan(cola.z);
  });

  it('de frente el radiador queda al centro y desde arriba el techo se ve encima del piso', () => {
    const m = modeloDe('suv');
    const deFrente = proyector(m, VISTAS.frente, 400, 300)(m.zonas.REFRIGERACION);
    expect(Math.abs(deFrente.x - 200)).toBeLessThan(2);
    const arriba = proyector(m, VISTAS.arriba, 400, 300);
    expect(arriba([0, 1.7, 0]).z).toBeGreaterThan(arriba([0, 0, 0]).z);
  });

  it('agrupa las aristas por profundidad sin perder ninguna', () => {
    const m = modeloDe('hatchback');
    const capas = pathsPorProfundidad(m.cuerpo, proyector(m, VISTAS.lado, 300, 200), 3);
    expect(capas).toHaveLength(3);
    const total = capas.join('').match(/M/g)?.length;
    expect(total).toBe(m.cuerpo.length);
  });

  it('normaliza ángulos, limita la altura y transparenta la foto solo cerca del 3/4', () => {
    expect(normalizarAngulo(3 * Math.PI)).toBeCloseTo(Math.PI);
    expect(normalizarAngulo(-Math.PI / 2 - 2 * Math.PI)).toBeCloseTo(-Math.PI / 2);
    expect(limitarPitch(5)).toBe(PITCH_MAX);
    expect(limitarPitch(-5)).toBeLessThan(0);
    expect(parecidoAFoto(VISTAS.tresCuartos)).toBe(1);
    expect(parecidoAFoto(VISTAS.atras)).toBe(0);
    expect(parecidoAFoto(VISTAS.arriba)).toBe(0);
  });
});
