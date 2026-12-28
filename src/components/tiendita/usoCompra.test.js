import { describe, expect, it } from 'vitest';
import { eligeDe, ofertasDe, porId } from './catalogo';
import { cadaCuanto, paraQue, pasosDe } from './usoCompra';

describe('elegir antes de pagar', () => {
  it('pide un paso por cada cosa que hay que elegir, y nada en lo que no lo necesita', () => {
    const bolsa = [{ id: 'repuesto-top' }, { id: 'perfil-home' }, { id: 'pack-urgente', incluye: ['encargo', 'falla'] }];
    expect(pasosDe(bolsa, eligeDe).map((p) => p.clave)).toEqual(['repuesto-top:REPUESTO', 'pack-urgente:ENCARGO', 'pack-urgente:FALLA']);
    expect(pasosDe([{ id: 'perfil-home' }], eligeDe)).toEqual([]);
  });

  it('el pack de tres pide tres del mismo tipo y muestra lo que ahorra', () => {
    const [paso] = pasosDe([porId('repuesto-top-3')], eligeDe);
    expect(paso).toMatchObject({ clave: 'repuesto-top-3:REPUESTO', cuantos: 3 });
    const oferta = ofertasDe([{ id: 'repuesto-top', precio: 7990 }, { id: 'repuesto-top-3', precio: 19990 }]).find((o) => o.id === 'repuesto-top-3');
    expect(oferta.suelto - oferta.precio).toBe(3980);
  });

  it('dice qué gana lo que elija', () => {
    expect(paraQue('repuesto-top', 'REPUESTO')).toContain('búsquedas');
    expect(paraQue('repuesto-home', 'REPUESTO')).toContain('de la web');
    expect(paraQue('pack-urgente', 'FALLA')).toContain('talleres');
  });
});

describe('esperar la confirmación de Flow', () => {
  it('pregunta seguido el primer minuto, después más lento, y nada si no hay pagos por confirmar', () => {
    const esperando = [{ estado: 'PAGADO' }, { estado: 'PENDIENTE' }];
    expect(cadaCuanto(esperando, 1)).toBe(4000);
    expect(cadaCuanto(esperando, 15)).toBe(4000);
    expect(cadaCuanto(esperando, 16)).toBe(30_000);
    expect(cadaCuanto([{ estado: 'PAGADO' }], 1)).toBe(false);
    expect(cadaCuanto(undefined, 0)).toBe(false);
  });
});
