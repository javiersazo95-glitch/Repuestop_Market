import { describe, expect, it } from 'vitest';
import { conPlan, textoFaq } from './textoTarifas';

const plan = {
  modeloActivo: true, nombre: 'Básico', implementacion: 50000, mensualidad: 9990, mesesGratis: 1, plazoDias: 7,
};

describe('textos con el plan comercial (I8)', () => {
  it('completa las marcas con los valores del plan', () => {
    expect(conPlan('{implementacion} y {mensualidad} al mes; {meses} gratis; {plazo} días; comisión {comisiones}', plan))
      .toBe('$50.000 y $9.990 al mes; 1 mes gratis; 7 días; comisión de 7% + IVA');
  });

  it('sin plan el texto queda como está', () => {
    expect(conPlan('Sin cambios {mensualidad}', null)).toBe('Sin cambios {mensualidad}');
  });

  it('una pregunta usa su texto con plan solo cuando el plan está encendido', () => {
    const faq = { q: '¿Cuánto cuesta?', a: 'No hay cargo fijo.', aPlan: 'Mensualidad de {mensualidad}.' };
    expect(textoFaq(faq, null)).toBe('No hay cargo fijo.');
    expect(textoFaq(faq, plan)).toBe('Mensualidad de $9.990.');
  });

  it('una pregunta sin texto con plan no cambia aunque el plan esté encendido', () => {
    expect(textoFaq({ q: 'x', a: 'Igual para todas.' }, plan)).toBe('Igual para todas.');
  });
});
