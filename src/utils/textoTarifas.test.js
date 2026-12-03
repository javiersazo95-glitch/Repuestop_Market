import { afterEach, describe, expect, it, vi } from 'vitest';
import { remoteConfig } from '../remoteConfig/remoteConfig';
import { conTarifas, textoFaq } from './textoTarifas';

const configurar = (valores) => vi.spyOn(remoteConfig, 'parametro')
  .mockImplementation((clave, respaldo) => (clave in valores ? valores[clave] : respaldo));

const faq = { a: 'No tiene costo.', aTaller: 'Con plan: {planTaller}' };

describe('textos con valores configurados', () => {
  afterEach(() => vi.restoreAllMocks());

  it('arma las condiciones del taller con lo de «Precios»', () => {
    configurar({ 'taller.plan.activo': true, 'taller.plan.mensualidad': 19990, 'taller.plan.meses-gratis': 2, 'taller.plan.cupo': 50 });
    expect(textoFaq(faq, null)).toBe(
      'Con plan: hoy sin inscripción y con una mensualidad de $19.990 (IVA incluido). Los primeros 50 talleres no pagan la mensualidad durante 2 meses.',
    );
  });

  it('con el plan de talleres apagado deja el texto de siempre', () => {
    configurar({ 'taller.plan.activo': false });
    expect(textoFaq(faq, null)).toBe('No tiene costo.');
  });

  it('toma el plazo y el cupo de Fundador', () => {
    configurar({ 'fundador.meses': 3, 'fundador.cupo': 40 });
    expect(conTarifas('{fundadorMeses} para {fundadorCupo}')).toBe('3 meses para 40');
  });
});
