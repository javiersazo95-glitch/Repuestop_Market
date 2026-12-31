import { afterEach, describe, expect, it } from 'vitest';
import { fijarPlanesTienda, PLANES_RESPALDO } from './planesTienda';
import { baseRateLabel, planRatesText, pricingRates, standardRateLabel, usarTasaDeLaTienda } from './pricing';

// La tienda con sesion paga la comision de su plan, no el 7 % fijo.
describe('comisión de la tienda con sesión', () => {
  afterEach(() => usarTasaDeLaTienda(null));

  it('los textos y calculadoras del vendedor usan la tasa de su plan', () => {
    usarTasaDeLaTienda(0.06);
    expect(standardRateLabel()).toBe('6%');
    expect(pricingRates().standardRate).toBe(0.06);
  });

  it('los textos generales dicen la tarifa vigente y, con los planes encendidos, la de cada uno', () => {
    usarTasaDeLaTienda(0.05);
    expect(baseRateLabel()).toBe('7%');
    expect(planRatesText()).toBe('de 7% + IVA');
    fijarPlanesTienda(PLANES_RESPALDO, null, true);
    expect(planRatesText()).toBe('según tu plan: del 7% + IVA en el Gratis al 3% + IVA en el Avanzado');
    fijarPlanesTienda(PLANES_RESPALDO, null, false);
  });

  it('sin sesión de tienda vuelve a la estándar', () => {
    usarTasaDeLaTienda('');
    expect(standardRateLabel()).toBe('7%');
  });
});
