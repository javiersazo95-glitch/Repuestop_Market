import { describe, expect, it } from 'vitest';
import { conPlan, textoFaq } from './textoTarifas';

const plan = {
  modeloActivo: true, nombre: 'Básico', implementacion: 50000, mensualidad: 10000,
  mesesGratis: 6, cupoMesesGratis: 100, diasGratisFueraCupo: 30, garantiaMeses: 6, plazoDias: 7,
};

describe('textos con el plan comercial (I8)', () => {
  it('completa las marcas con los valores del plan', () => {
    expect(conPlan('{implementacion} y {mensualidad} al mes; {meses} meses para {cupo} tiendas; {plazo} días', plan))
      .toBe('$50.000 y $10.000 al mes; 6 meses para 100 tiendas; 7 días');
  });

  it('sin plan el texto queda como está', () => {
    expect(conPlan('Sin cambios {mensualidad}', null)).toBe('Sin cambios {mensualidad}');
  });

  it('una pregunta usa su texto con plan solo cuando el plan está encendido', () => {
    const faq = { q: '¿Cuánto cuesta?', a: 'No hay cargo fijo.', aPlan: 'Mensualidad de {mensualidad}.' };
    expect(textoFaq(faq, null)).toBe('No hay cargo fijo.');
    expect(textoFaq(faq, plan)).toBe('Mensualidad de $10.000.');
  });

  it('una pregunta sin texto con plan no cambia aunque el plan esté encendido', () => {
    expect(textoFaq({ q: 'x', a: 'Igual para todas.' }, plan)).toBe('Igual para todas.');
  });
});
