import { fijarPlanesTienda, PLANES_RESPALDO } from './planesTienda';
import { beforeEach, describe, expect, it, vi } from 'vitest';

let datos = { hay: [] as string[], informe: false };
vi.mock('./datosInforme', async (original) => ({ ...(await original<object>()), datosInforme: () => datos }));

import { PLANES_PERFIL, planesDe } from '../data/planes';
import { detalleFila, estadoPunto, loQueIncluye, planConveniente, planesAlDia, puntosDe } from './planesPerfil';

const conviene = (perfil: string, n: number) => {
  const p = planesDe(perfil);
  const r = planConveniente(p.planes as never, n, p.extra)!;
  return [r.plan.nombre, r.total];
};

const TODO = { hay: ['recall', 'multas', 'encargo-robo', 'revisiones', 'soap', 'pasadas-sin-tag', 'remates', 'duenos'], informe: true };
beforeEach(() => { datos = { hay: [], informe: false }; });

describe('los planes nombran solo los datos encendidos', () => {
  it('con todo apagado no promete multas, TAG, SOAP, remates ni informes', () => {
    const { filas, enTodos, adicionales, notas } = planesDe('garage');
    expect(JSON.stringify([filas, enTodos, adicionales, notas])).not.toMatch(/multa|TAG|SOAP|remate|informe|dueños|recall/i);
    const auto = planesDe('automotora');
    expect(JSON.stringify([auto.filas, auto.adicionales, auto.notas])).not.toMatch(/informe/i);
  });

  it('con multas y robo encendidos nombra esos dos y nada más', () => {
    datos = { hay: ['multas', 'encargo-robo'], informe: true };
    const { filas, adicionales } = planesDe('garage');
    expect(filas.slice(-2).map((f: { nombre: string }) => f.nombre)).toEqual(['Avisos de multas, cada 15 días', 'Informes de otros vehículos al mes']);
    expect(filas.at(-1).detalle).toBe('Multas y encargo por robo de un usado, antes de comprarlo. Suelto cuesta $3.990.');
    expect(adicionales.at(-1).titulo).toBe('Informe de otro vehículo');
    expect(JSON.stringify(filas)).not.toMatch(/TAG|SOAP|remate|dueños/i);
    expect(planesDe('automotora').notas[0][1]).toMatch(/1 informe/);
    expect(planesDe('garage')).toBe(planesDe('garage'));
  });
});

describe('planes por perfil', () => {
  it('cada beneficio que trae un plan explica para qué sirve', () => {
    type Fila = { nombre: string; valores: unknown[]; detalle?: string | ((v: unknown) => string) };
    datos = TODO;
    ['tiendas', 'talleres', 'automotora', 'garage'].map(planesDe).forEach((p) => p.filas.forEach((f: Fila) => f.valores.forEach((v) => {
      if (v != null) expect(detalleFila(f, v), f.nombre).toMatch(/^[A-ZÁÉÍÓÚ].*\.$/);
    })));
  });

  it('recomienda el más barato para cada tamaño, contando adicionales', () => {
    expect(conviene('tiendas', 500)).toEqual(['Básico', 9990]);
    expect(conviene('tiendas', 50)).toEqual(['Gratis', 0]);
    expect(conviene('tiendas', 501)).toEqual(['Medio', 49990]);
    expect(conviene('tiendas', 20001)).toEqual(['Avanzado', 99990]);
    expect(conviene('talleres', 25)).toEqual(['Básico', 19990]);
    expect(conviene('talleres', 250)).toEqual(['Súper', 99990]);
    expect(conviene('automotora', 40)).toEqual(['Medio', 99990]);
    expect(conviene('garage', 1)).toEqual(['Gratis', 0]);
  });

  it('cada fila tiene un valor por plan', () => {
    Object.values(PLANES_PERFIL).forEach((p) => p.filas.forEach((f: { valores: unknown[] }) => expect(f.valores).toHaveLength(p.planes.length)));
  });

  it('marca «pronto» lo que el servidor todavía no entrega', () => {
    const servidor = { codigo: 'X', mensualidad: 1, beneficios: { a: 'SI', n: '4', v: 'CONTEO', t: 'SIN_LIMITE' } };
    expect(estadoPunto({ clave: 'a' }, true, servidor)).toBe('');
    expect(estadoPunto({ clave: 'n' }, 8, servidor)).toBe('pronto');
    expect(estadoPunto({ clave: 't' }, 8, servidor)).toBe('');
    expect(estadoPunto({ clave: 'v', acepta: ['BUSQUEDAS'] }, true, servidor)).toBe('pronto');
    expect(estadoPunto({ clave: 'a' }, true, undefined)).toBe('pronto');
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
