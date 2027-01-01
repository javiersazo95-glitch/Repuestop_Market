import { describe, expect, it } from 'vitest';
import { esFundadora, sinComisionHasta } from './fundadora';

const ahora = new Date('2027-01-01T13:00:00Z');

describe('Tienda Fundadora: la corona y el 0 % que algunas conservan', () => {
  it('la corona no depende del 0 %', () => {
    expect(esFundadora({ founder: false, founderBadge: true })).toBe(true);
    expect(esFundadora({ founder: false, founderBadge: false })).toBe(false);
    // Un servidor anterior no manda el distintivo.
    expect(esFundadora({ founder: true })).toBe(true);
    expect(esFundadora(null)).toBe(false);
  });

  it('dice hasta cuándo no paga comisión solo mientras lo tiene', () => {
    expect(sinComisionHasta({ founder: true, founderUntil: '2027-01-20T17:01:00Z' }, ahora)).toBe('20 de enero de 2027');
    expect(sinComisionHasta({ founder: true, founderUntil: '2026-12-31T17:01:00Z' }, ahora)).toBe('');
    expect(sinComisionHasta({ founder: false, founderBadge: true, founderUntil: null }, ahora)).toBe('');
    expect(sinComisionHasta(undefined, ahora)).toBe('');
  });
});
