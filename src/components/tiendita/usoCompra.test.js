import { describe, expect, it } from 'vitest';
import { eligeDe } from './catalogo';
import { paraQue, pasosDe } from './usoCompra';

describe('elegir antes de pagar', () => {
  it('pide un paso por cada cosa que hay que elegir, y nada en lo que no lo necesita', () => {
    const bolsa = [{ id: 'repuesto-top' }, { id: 'perfil-home' }, { id: 'pack-urgente', incluye: ['encargo', 'falla'] }];
    expect(pasosDe(bolsa, eligeDe).map((p) => p.clave)).toEqual(['repuesto-top:REPUESTO', 'pack-urgente:ENCARGO', 'pack-urgente:FALLA']);
    expect(pasosDe([{ id: 'perfil-home' }], eligeDe)).toEqual([]);
  });

  it('dice qué gana lo que elija', () => {
    expect(paraQue('repuesto-top', 'REPUESTO')).toContain('búsquedas');
    expect(paraQue('repuesto-home', 'REPUESTO')).toContain('inicio');
    expect(paraQue('pack-urgente', 'FALLA')).toContain('talleres');
  });
});
