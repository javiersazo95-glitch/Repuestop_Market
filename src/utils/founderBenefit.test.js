import { describe, expect, it } from 'vitest';
import { founderChipLabel, tieneDistintivoFundador } from './founderBenefit';

const AHORA = new Date('2026-12-17T13:00:00Z');

describe('chip Fundador del perfil', () => {
  it('cuenta los dias mientras la marcha blanca sigue vigente', () => {
    expect(founderChipLabel('2026-12-20T17:01:00Z', AHORA)).toBe('Fundador · 4 días gratis');
    expect(founderChipLabel('2026-12-18T12:00:00Z', AHORA)).toBe('Fundador · último día gratis');
  });

  it('terminada la marcha blanca queda solo el distintivo', () => {
    expect(founderChipLabel('2026-12-17T12:30:00Z', AHORA)).toBe('Fundador');
  });

  it('la corona depende del distintivo y no del 0% vigente', () => {
    expect(tieneDistintivoFundador({ founder: false, founderBadge: true })).toBe(true);
    expect(tieneDistintivoFundador({ founder: false, founderBadge: false })).toBe(false);
    expect(tieneDistintivoFundador({ founder: true })).toBe(true);
    expect(tieneDistintivoFundador(null)).toBe(false);
  });
});
