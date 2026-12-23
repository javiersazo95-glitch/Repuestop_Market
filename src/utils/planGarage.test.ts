import { afterEach, describe, expect, it, vi } from 'vitest';
import { alLlegarAlLimite, avisarSiEsLimite } from './limitePlan';
import { avisoDeLimite, barraDeUso, beneficiosPlanGarage, estaEnPausa, planQueSigue, proximoCobroDesde } from './planGarage';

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
