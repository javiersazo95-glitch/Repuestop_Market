import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let datos = { hay: [] as string[], informe: false };
vi.mock('./datosInforme', async (original) => ({ ...(await original<object>()), datosInforme: () => datos }));
afterEach(() => { datos = { hay: [], informe: false }; });

import { alLlegarAlLimite, avisarSiEsLimite } from './limitePlan';
import { avisoDeLimite, avisoSinCupo, barraDeUso, beneficiosPlanGarage, enDiasGratis, estaEnPausa, planCompletoDesde, planQueSigue, primerCobroTras, proximoCobroDesde, ultimoDia } from './planGarage';

describe('plan del Garage', () => {
  it('promete solo lo que existe', () => {
    const medio = beneficiosPlanGarage('GARAGE_MEDIO');
    expect(medio[0]).toBe('2 vehículos');
    expect(medio).toContain('100 consultas a Repuestín al mes');
    expect(medio.join(' ')).not.toMatch(/multas|TAG|SOAP|informe/);
  });

  it('ofrece el plan que sigue al que ya tiene', () => {
    expect(planQueSigue(undefined)?.nombre).toBe('Medio');
    expect(planQueSigue('GARAGE_BASICO')?.nombre).toBe('Medio');
    expect(planQueSigue('GARAGE_MEDIO')?.nombre).toBe('Avanzado');
    expect(planQueSigue('GARAGE_AVANZADO')).toBeNull();
  });

  it('las filas de cada aviso existen en la tabla de planes', () => {
    const plan = planQueSigue(null)!;
    ['vehiculos.max', 'viajes.mes', 'viajes.km_mes', 'venta.avisos', 'valor.estimado', 'repuestin.mes'].forEach((clave) => {
      const { filas } = avisoDeLimite(clave);
      expect(plan.beneficios(filas), clave).toHaveLength(filas.length);
    });
    expect(plan.beneficios(['Avisos de multas, cada 15 días'])).toEqual([]);
  });

  it('muestra lo usado y calcula el próximo cobro como el servidor', () => {
    expect(barraDeUso({ clave: 'viajes.km_mes', usado: 750, total: 1500, unaVez: false })).toMatchObject({ texto: '750 de 1.500', avance: 0.5 });
    expect(barraDeUso({ clave: 'viajes.mes', usado: 10, total: 10, unaVez: false, comprado: 'Más 3 viajes comprados, hasta 180 km' }).comprado).toContain('180 km');
    expect(proximoCobroDesde(new Date(2027, 0, 31), 'MENSUAL')).toBe('2027-02-28');
    expect(proximoCobroDesde(new Date(2028, 1, 29), 'ANUAL')).toBe('2029-02-28');
    expect(estaEnPausa(null, 1)).toBe(false);
  });
});

describe('plan de automotora', () => {
  beforeEach(() => { datos = { hay: ['multas', 'encargo-robo'], informe: true }; });

  it('muestra sus autos e informes, sin prometer lo que falta', () => {
    const medio = beneficiosPlanGarage('AUTOMOTORA_MEDIO');
    expect(medio.slice(0, 2)).toEqual(['40 autos publicados', '20 informes de vehículos al mes']);
    expect(medio).toContain('Destacada entre las automotoras del inicio');
    expect(medio.join(' ')).not.toMatch(/Publicidad pagada/);
    expect(barraDeUso({ clave: 'autos.max', usado: 3, total: 10, unaVez: true })).toMatchObject({ nombre: 'Autos publicados', texto: '3 de 10' });
  });

  it('sin plan ofrece el primero y con plan, el que sigue', () => {
    const { filas } = avisoDeLimite('autos.max');
    expect(planQueSigue(null, true)?.nombre).toBe('Básico');
    expect(planQueSigue('AUTOMOTORA_BASICO', true)?.beneficios(filas)).toEqual(['40 autos publicados', '20 informes de vehículos al mes']);
    expect(planQueSigue('AUTOMOTORA_AVANZADO', true)).toBeNull();
  });

  it('en los días gratis dice desde cuándo rige el plan completo; el término es el día anterior al que entrega el servidor', () => {
    const plan = (mas = {}) => ({ planCodigo: 'AUTOMOTORA_MEDIO', terminaEl: null, automotora: { pruebaHasta: '2027-01-07' }, ...mas }) as never;
    const hoy = new Date(2026, 11, 24);
    expect(planCompletoDesde(plan(), hoy)).toBe('2027-01-08');
    expect(planCompletoDesde(plan(), new Date(2027, 0, 7))).toBe('2027-01-08');
    expect(planCompletoDesde(plan(), new Date(2027, 0, 8))).toBe('');
    expect(planCompletoDesde(plan({ terminaEl: '2027-01-08' }), hoy)).toBe('');
    expect(planCompletoDesde(plan({ automotora: null }), hoy)).toBe('');
    // Cancelado, sigue mandando el tope de los días gratis hasta el último.
    expect(enDiasGratis(plan({ terminaEl: '2027-01-08' }), hoy)).toBe(true);
    expect(enDiasGratis(plan({ terminaEl: '2027-01-08' }), new Date(2027, 0, 8))).toBe(false);
    expect(enDiasGratis(plan({ automotora: null }), hoy)).toBe(false);
    expect(avisoSinCupo(2, true)).toBe('2 autos quedaron en pausa porque no caben en tus días gratis.');
    expect(avisoSinCupo(1)).toBe('1 auto quedó en pausa porque no cabe en tu plan.');
    expect(ultimoDia('2027-01-01')).toBe('2026-12-31');
  });

  it('cobra el día siguiente a los días gratis', () => {
    expect(primerCobroTras(new Date(2026, 11, 24), 15)).toBe('2027-01-08');
  });
});

describe('aviso de límite', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('avisa solo cuando el servidor frena algo que la persona hizo', () => {
    vi.stubGlobal('window', new EventTarget());
    const oido = vi.fn();
    const soltar = alLlegarAlLimite(oido);
    const datos = { error: 'LIMITE_PLAN_GARAGE:vehiculos.max', message: 'Tu plan incluye 1 vehículo.' };
    avisarSiEsLimite('GET', 422, datos);
    avisarSiEsLimite(undefined, 422, datos);
    avisarSiEsLimite('POST', 400, datos);
    avisarSiEsLimite('POST', 422, { error: 'BUSINESS_RULE_VIOLATION' });
    expect(oido).not.toHaveBeenCalled();
    avisarSiEsLimite('POST', 422, datos);
    expect(oido).toHaveBeenCalledWith({ clave: 'vehiculos.max', mensaje: 'Tu plan incluye 1 vehículo.' });
    soltar();
    avisarSiEsLimite('POST', 422, datos);
    expect(oido).toHaveBeenCalledTimes(1);
  });
});
