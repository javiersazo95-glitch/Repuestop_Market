import { isAppointmentCurrent } from './appointmentHistory';

/**
 * La próxima cita vigente que tengo con cada taller (como la tarjeta de la app): solo las mías como cliente, la más
 * cercana primero. Devuelve un Map de tallerId (texto) a la cita.
 */
export function proximaCitaPorTaller(citas, yo, ahora = new Date()) {
  const proximas = new Map();
  (citas || [])
    .filter((c) => String(c.customerUserId || '') === String(yo) && isAppointmentCurrent(c, ahora))
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .forEach((c) => {
      const id = String(c.tallerId ?? '');
      if (id && !proximas.has(id)) proximas.set(id, c);
    });
  return proximas;
}
