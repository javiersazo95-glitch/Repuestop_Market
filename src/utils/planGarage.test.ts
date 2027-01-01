import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let datos = { hay: [] as string[], informe: false };
vi.mock('./datosInforme', async (original) => ({ ...(await original<object>()), datosInforme: () => datos }));
afterEach(() => { datos = { hay: [], informe: false }; });

// Va primero: `datosInforme` llega a él por la configuración remota.
import './planesServidor';
import { alLlegarAlLimite, avisarSiEsLimite } from './limitePlan';
import { avisoSinCupo, barraDeUso, beneficiosPlanGarage, comoSeguir, enDiasGratis, estaEnPausa, planCompletoDesde, planQueSigue, primerCobroTras, proximoCobroDesde, ultimoDia } from './planGarage';

describe('plan del Garage', () => {
  it('promete solo lo que existe', () => {
    const medio = beneficiosPlanGarage('GARAGE_MEDIO');
    expect(medio[0]).toBe('2 autos');
    expect(medio).toContain('100 consultas a Repuestín al mes');
    expect(medio.join(' ')).not.toMatch(/multas|TAG|SOAP|informe/);
  });

  it('ofrece el plan que sigue al que ya tiene', () => {
    expect(planQueSigue(undefined)?.nombre).toBe('Garage');
    expect(planQueSigue('GARAGE_BASICO')?.nombre).toBe('Garage');
    expect(planQueSigue('GARAGE_MEDIO')?.nombre).toBe('Garage Avanzado');
    expect(planQueSigue('GARAGE_AVANZADO')).toBeNull();
  });

  it('al llegar a un tope dice cómo seguir; un auto en pausa ofrece los planes con más autos', () => {
    expect(comoSeguir('viajes.mes').extra).toBe('Sumar 5 viajes');
    expect(comoSeguir('vehiculos.pausa').permiso).toBe('vehiculos.max');
    expect(comoSeguir('valor.estimado')).toEqual({});
    expect(JSON.stringify(comoSeguir('repuestin.mes'))).not.toMatch(/gratis/i);
  });

  it('muestra lo usado y calcula el próximo cobro como el servidor', () => {
    expect(barraDeUso({ clave: 'viajes.km_mes', usado: 750, total: 1500, unaVez: false })).toMatchObject({ texto: 'Te quedan 750 de 1.500', avance: 0.5 });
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
    expect(medio).toEqual(['20 autos', '40 vehículos en tu flota', '20 informes de vehículos al mes', '15 consultas a Garage al mes']);
    expect(beneficiosPlanGarage('AUTOMOTORA_MEDIO', ['informes.mes'])).toEqual(['20 informes de vehículos al mes']);
    expect(barraDeUso({ clave: 'autos.max', usado: 3, total: 10, unaVez: true })).toMatchObject({ nombre: 'Autos publicados', texto: 'Te quedan 7 de 10' });
  });

  it('sin plan ofrece el primero y con plan, el que sigue', () => {
    expect(planQueSigue(null, true)?.nombre).toBe('Básico');
    expect(planQueSigue('AUTOMOTORA_GRATIS', true)?.nombre).toBe('Básico');
    expect(planQueSigue('AUTOMOTORA_BASICO', true)?.nombre).toBe('Medio');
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
