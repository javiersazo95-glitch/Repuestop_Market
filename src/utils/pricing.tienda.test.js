import { afterEach, describe, expect, it } from 'vitest';
import { baseRateLabel, planRatesText, pricingRates, standardRateLabel, usarTasaDeLaTienda } from './pricing';

// 18-dic: la tienda con sesion paga la comision de su plan (7/6/5 %), no el 7 % fijo.
describe('comisión de la tienda con sesión', () => {
  afterEach(() => usarTasaDeLaTienda(null));

  it('los textos y calculadoras del vendedor usan la tasa de su plan', () => {
    usarTasaDeLaTienda(0.06);
    expect(standardRateLabel()).toBe('6%');
    expect(pricingRates().standardRate).toBe(0.06);
  });

  it('los textos generales siguen hablando del Básico', () => {
    usarTasaDeLaTienda(0.05);
    expect(baseRateLabel()).toBe('7%');
    expect(planRatesText()).toBe('según tu plan: 7% + IVA en el Básico y menos en Medio y Avanzado');
  });

  it('sin sesión de tienda vuelve a la estándar', () => {
    usarTasaDeLaTienda('');
    expect(standardRateLabel()).toBe('7%');
  });
});
