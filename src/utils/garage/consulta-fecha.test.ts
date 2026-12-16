import { describe, it, expect } from 'vitest';
import { fechaConsultaLabel } from './garage';

describe('fechaConsultaLabel', () => {
  const ahora = new Date(2026, 11, 1, 18, 0);

  it('distingue hoy, ayer (aun cruzando de mes), este año y otro año', () => {
    expect(fechaConsultaLabel('2026-12-01T16:42:00', ahora)).toBe('Hoy, 16:42');
    expect(fechaConsultaLabel('2026-11-30T11:20:00', ahora)).toBe('Ayer, 11:20');
    expect(fechaConsultaLabel('2026-11-28T09:15:00', ahora)).toBe('28 nov, 09:15');
    expect(fechaConsultaLabel('2025-11-28T09:15:00', ahora)).toBe('28 nov 2025, 09:15');
  });

  it('una fecha ilegible queda vacía', () => {
    expect(fechaConsultaLabel('ayer', ahora)).toBe('');
  });
});
