import { fijarPlanesTienda, PLANES_RESPALDO } from './planesTienda';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let datos = { hay: [] as string[], informe: false };
vi.mock('./datosInforme', async (original) => ({ ...(await original<object>()), datosInforme: () => datos }));

import { planesDe } from '../data/planes';
import { detalleFila, diferenciasEntre, loQueIncluye, loQueSuma, planConveniente, planesAlDia, puntosDe } from './planesPerfil';

const conviene = (perfil: string, n: number) => {
  const p = planesDe(perfil);
  const r = planConveniente(p.planes as never, n, p.extra)!;
  return [r.plan.nombre, r.total];
};

const PERFILES = ['tiendas', 'talleres', 'automotora', 'garage'];
const TODO = { hay: ['recall', 'multas', 'encargo-robo', 'revisiones', 'soap', 'pasadas-sin-tag', 'remates', 'duenos'], informe: true };
beforeEach(() => { datos = { hay: [], informe: false }; });

describe('los planes nombran solo los datos encendidos', () => {
  const lee = (clave: string) => { const { filas, enTodos, notas } = planesDe(clave); return JSON.stringify([filas, enTodos, notas]); };

  it('con todo apagado no promete multas, robo ni informes', () => {
    expect(lee('garage')).not.toMatch(/multa|robo|informe|revisados|dueños/i);
    expect(lee('automotora')).not.toMatch(/informe/i);
  });

  it('con multas y robo encendidos los nombra, y la prueba suma su informe', () => {
    datos = { hay: ['multas', 'encargo-robo'], informe: true };
    expect(planesDe('garage').filas.map((f: { permiso: string }) => f.permiso)).toEqual(expect.arrayContaining(['avisos.multas_robo', 'informes.autos_mes', 'informes.mes']));
    expect(planesDe('automotora').notas[0][1]).toMatch(/1 informe/);
    expect(planesDe('garage')).toBe(planesDe('garage'));
  });
});

describe('planes por perfil', () => {
  it('cada beneficio que trae un plan explica para qué sirve', () => {
    type Fila = { nombre: string; valores: unknown[]; detalle?: string | ((v: unknown) => string) };
    datos = TODO;
    PERFILES.map(planesDe).forEach((p) => p.filas.forEach((f: Fila) => f.valores.forEach((v) => {
      if (v != null) expect(detalleFila(f, v), f.nombre).toMatch(/^[A-ZÁÉÍÓÚ].*\.$/);
    })));
  });

  it('recomienda el más barato para cada tamaño, contando adicionales', () => {
    expect(conviene('tiendas', 500)).toEqual(['Básico', 9990]);
    expect(conviene('tiendas', 50)).toEqual(['Gratis', 0]);
    expect(conviene('tiendas', 501)).toEqual(['Medio', 49990]);
    expect(conviene('tiendas', 20001)).toEqual(['Avanzado', 99990]);
    expect(conviene('talleres', 25)).toEqual(['Básico', 19990]);
    expect(conviene('talleres', 250)).toEqual(['Avanzado', 99990]);
    expect(conviene('automotora', 1)).toEqual(['Gratis', 0]);
    expect(conviene('automotora', 20)).toEqual(['Básico', 69970]);
    expect(conviene('garage', 1)).toEqual(['Garage', 9990]);
  });

  it('cada fila tiene un valor por plan', () => {
    PERFILES.map(planesDe).forEach((p) => p.filas.forEach((f: { valores: unknown[] }) => expect(f.valores).toHaveLength(p.planes.length)));
  });

  it('al cambiar de plan dice qué se gana y qué queda con otro número', () => {
    const talleres = planesDe('talleres');
    expect(diferenciasEntre(talleres, 'TALLER_MEDIO', 'TALLER_BASICO')).toEqual({ solo: ['WhatsApp en tu perfil', 'Registrar diagnósticos'], cantidades: [{ mayor: '35 citas', menor: '20 citas' }] });
    expect(diferenciasEntre(talleres, 'TALLER_BASICO', 'TALLER_GRATIS').solo).toContain('20 citas');
    expect(diferenciasEntre(talleres, 'OTRO', 'TALLER_BASICO')).toEqual({ solo: [], cantidades: [] });
    expect(loQueSuma(talleres, 'TALLER_MEDIO')).toEqual(['35 citas', 'WhatsApp en tu perfil', 'Registrar diagnósticos']);
  });

  it('está al día solo con el mismo precio y tope', () => {
    const planes = planesDe('tiendas').planes.map((p: object) => ({ ...p, pronto: undefined }));
    const servidor = planes.map((p: { codigo: string; precio: number; tope: number | null }) => ({ codigo: p.codigo, mensualidad: p.precio, beneficios: { 'productos.max': p.tope == null ? 'SIN_LIMITE' : String(p.tope) } }));
    expect(planesAlDia(planes, servidor, 'productos.max')).toBe(true);
    expect(planesAlDia(planes, [...servidor.slice(0, 2), { ...servidor[2], mensualidad: 59990 }, servidor[3]], 'productos.max')).toBe(false);
  });

  it('la comisión de la tienda va aparte y en grande, no entre los beneficios', () => {
    expect(planesDe('tiendas').planes.every((p: { comision: number | null }) => p.comision === null)).toBe(true);
    fijarPlanesTienda(PLANES_RESPALDO, null, true);
    const tiendas = planesDe('tiendas');
    expect(tiendas.planes.map((p: { comision: number }) => p.comision)).toEqual([7, 7, 5, 3]);
    expect(puntosDe(tiendas, 0).map(({ fila }) => (fila as { permiso?: string }).permiso)).toEqual(['retiros.dias_minimos']);
    expect(loQueIncluye(tiendas, 'GRATIS')).toEqual(['50 repuestos', 'Retira tu dinero cada 30 días']);
    expect(loQueIncluye(tiendas, null)).toEqual([]);
  });
});
