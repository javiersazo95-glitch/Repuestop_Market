import { describe, expect, it } from 'vitest';
import { conPerfilVisible, resueltaEn } from './solicitudes';

const AHORA = Date.parse('2026-12-21T12:00:00Z');

describe('perfil de quien pidió ver mi Garage', () => {
  it('se ve mientras está pendiente de abrir y hasta 30 días después de aceptarla', () => {
    expect(conPerfilVisible({ estado: 'ACEPTADA', respondidaAt: '2026-12-01T12:00:00Z' }, AHORA)).toBe(true);
    expect(conPerfilVisible({ estado: 'ACEPTADA', respondidaAt: '2026-11-20T12:00:00Z' }, AHORA)).toBe(false);
    expect(conPerfilVisible({ estado: 'ACEPTADA', respondidaAt: null }, AHORA)).toBe(true);
    expect(conPerfilVisible({ estado: 'RECHAZADA', respondidaAt: '2026-12-20T12:00:00Z' }, AHORA)).toBe(false);
  });

  it('ordena por la respuesta o, si no hay, por cuándo se pidió', () => {
    expect(resueltaEn({ respondidaAt: '2026-12-02T00:00:00Z', fecha: '2026-12-01T00:00:00Z' })).toBe(Date.parse('2026-12-02T00:00:00Z'));
    expect(resueltaEn({ respondidaAt: null, fecha: '2026-12-01T00:00:00Z' })).toBe(Date.parse('2026-12-01T00:00:00Z'));
    expect(resueltaEn({ fecha: 'no es fecha' })).toBe(0);
  });
});
