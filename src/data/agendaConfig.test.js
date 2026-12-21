import { describe, expect, it } from 'vitest';
import { etiquetaCitaVigente, getTimeUntilLabel } from './agendaConfig';

describe('etiqueta de una cita', () => {
  const cita = { date: '2026-08-20', time: '09:00' };

  it('distingue una cita en curso de una que ya pasó', () => {
    expect(getTimeUntilLabel(cita.date, cita.time, new Date(2026, 7, 20, 9, 30))).toBe('En curso');
    expect(getTimeUntilLabel(cita.date, cita.time, new Date(2026, 7, 20, 14, 0))).toBe('Ya pasó');
  });

  it('una cita vigente cuya hora pasó sigue «En curso», no «Ya pasó»', () => {
    expect(etiquetaCitaVigente(cita.date, cita.time, new Date(2026, 7, 20, 14, 0))).toBe('En curso');
    expect(etiquetaCitaVigente(cita.date, cita.time, new Date(2026, 7, 20, 8, 35))).toBe('En 25 minutos');
  });
});
