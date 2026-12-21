import { describe, expect, it } from 'vitest';
import { proximaCitaPorTaller } from './proximaCita';

const cita = (id, tallerId, date, extra = {}) => ({ id, tallerId, date, time: '10:00', status: 'accepted', durationMinutes: 60, customerUserId: '5', ...extra });

describe('proximaCitaPorTaller', () => {
  it('toma la más cercana vigente de cada taller y solo las mías', () => {
    const ahora = new Date(2026, 11, 21, 8, 0);
    const mapa = proximaCitaPorTaller([
      cita(1, 3, '2026-12-28'),
      cita(2, 3, '2026-12-23'),
      cita(3, 4, '2026-12-20'),
      cita(4, 5, '2026-12-24', { status: 'cancelled' }),
      cita(5, 6, '2026-12-24', { customerUserId: '9' }),
    ], '5', ahora);
    expect(mapa.get('3')?.id).toBe(2);
    expect(mapa.has('4')).toBe(false);
    expect(mapa.has('5')).toBe(false);
    expect(mapa.has('6')).toBe(false);
  });
});
