import { WEEKDAYS } from '../data/agendaConfig';

const nombrar = (dias) => {
  const seguidos = dias.length > 1 && dias.at(-1) - dias[0] === dias.length - 1;
  return seguidos
    ? `${WEEKDAYS[dias[0]].short} a ${WEEKDAYS[dias.at(-1)].short}`
    : dias.map((dia) => WEEKDAYS[dia].short).join(', ');
};

/** «Lun a Vie · 09:00 - 18:00; Sáb · 10:00 - 14:00», igual que `SemanaAtencion.resumen` del backend. `semana`: [{ day, open, close }]. */
export function resumenSemana(semana) {
  const tramos = new Map();
  semana.filter((dia) => dia.open).forEach(({ day, open, close }) => {
    const horas = `${open} - ${close}`;
    tramos.set(horas, [...(tramos.get(horas) || []), day]);
  });
  return [...tramos].map(([horas, dias]) => `${nombrar(dias)} · ${horas}`).join('; ');
}

/** El día de hoy en Chile (0 = lunes), aunque el equipo esté en otra zona horaria. */
export function hoyEnChile() {
  const hoy = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Santiago', weekday: 'short' }).format(new Date());
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(hoy);
}
