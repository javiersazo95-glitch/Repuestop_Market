import { SCHEDULE_DAYS, WEEKEND_DAYS, parseOpeningHours } from '../data/openingHours';
import { isValidClPhone } from '../services/adapters';

/** Los datos guardados, en texto. Lo de la tienda manda sobre lo que quedó en la sesión. */
export function datosDeTienda(user, tienda) {
  return {
    nombre: tienda?.storeName || user?.storeName || '',
    rut: tienda?.taxId || user?.taxId || '',
    calle: tienda?.address || user?.address || '',
    comuna: tienda?.comuna || tienda?.city || user?.comuna || user?.city || '',
    region: tienda?.region || user?.region || '',
    horario: tienda?.hours || user?.hours || '',
    representante: user?.userName || user?.nombre || '',
    telefono: user?.phone || user?.telefono || '',
    correo: user?.email || '',
  };
}

/** La semana del horario: [{ dia, horas }], con `horas` vacío si no atiende. `null` si es un texto libre. */
function semanaDe(horario) {
  const agenda = parseOpeningHours(horario);
  if (!agenda) return null;
  return [
    ...SCHEDULE_DAYS.map((dia) => ({ dia, horas: agenda.weekdays.includes(dia) ? `${agenda.weekdayOpen} a ${agenda.weekdayClose}` : '' })),
    ...WEEKEND_DAYS.map((dia) => ({ dia, horas: agenda.weekendEnabled && agenda.weekendDays.includes(dia) ? `${agenda.weekendOpen} a ${agenda.weekendClose}` : '' })),
  ];
}

/** Posición de hoy en la semana (0 = lunes). */
const indiceDeHoy = (hoy = new Date()) => (hoy.getDay() + 6) % 7;

/** El horario de hoy en una frase; un texto libre se muestra tal cual. */
export function textoDeHoy(horario, hoy) {
  const semana = semanaDe(horario);
  if (!semana) return horario;
  const { horas } = semana[indiceDeHoy(hoy)];
  // «9 a 18 h» cabe en el mosaico; los minutos salen solo si los hay.
  return horas ? `Hoy ${horas.replace(/\b0(\d:)/g, '$1').replace(/:00/g, '')} h` : 'Hoy no atiendes';
}

/** Estado y dato de cada sección: { id: { estado: 'listo' | 'falta', dato } }. */
export function estadoDatos(datos, logo) {
  const segun = (listo, dato, falta) => (listo ? { estado: 'listo', dato } : { estado: 'falta', dato: falta });
  return {
    identidad: segun(datos.nombre && logo, datos.nombre, datos.nombre ? 'Falta tu logo' : 'Falta el nombre'),
    direccion: segun(datos.calle && datos.comuna, datos.comuna, datos.calle ? 'Falta la comuna' : 'Falta la calle'),
    horario: segun(datos.horario, textoDeHoy(datos.horario), 'Por definir'),
    representante: segun(datos.representante && datos.telefono, datos.representante, datos.representante ? 'Falta tu teléfono' : 'Falta el nombre'),
  };
}

/** Por qué un cambio no se puede guardar todavía, o '' si está bien. */
export function errorDeSeccion(seccion, valores) {
  if (seccion === 'identidad' && !valores.nombre.trim()) return 'Escribe el nombre de tu tienda.';
  if (seccion === 'direccion' && (!valores.region || !valores.comuna)) return 'Elige la región y la comuna.';
  if (seccion === 'direccion' && !valores.calle.trim()) return 'Escribe la calle y el número.';
  if (seccion === 'horario' && !valores.horario) return 'Elige al menos un día de atención.';
  if (seccion === 'representante' && valores.representante.trim().length < 2) return 'Escribe el nombre del representante.';
  if (seccion === 'representante' && !isValidClPhone(valores.telefono)) return 'Escribe un celular chileno, por ejemplo +56 9 1234 5678.';
  return '';
}
