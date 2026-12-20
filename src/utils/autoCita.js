import { isValidPlate, normalizePlate } from './quoteFlow';

/** «Toyota Yaris 2020», como lo ve el taller en la cita. */
export const etiquetaAuto = (v) => [v?.marca, v?.modelo, Number(v?.anio) > 0 ? String(v.anio) : ''].filter(Boolean).join(' ').trim();

/**
 * Lo que viaja en la dirección del perfil de un taller para que la reserva parta con el auto: `?vehiculo=` si es uno
 * del Garage (sus datos no se vuelven a pedir) o `?patente=` si se consultó por patente (la reserva la consulta).
 */
export function queryAutoCita(auto) {
  if (Number(auto?.garageVehicleId) > 0) return `?vehiculo=${Number(auto.garageVehicleId)}`;
  const patente = normalizePlate(auto?.patente || '');
  return isValidPlate(patente) ? `?patente=${encodeURIComponent(patente)}` : '';
}

/** Lo contrario de `queryAutoCita`, desde los parámetros de la dirección. */
export function leerAutoCita(params) {
  const vehiculo = Number(params?.get('vehiculo'));
  const patente = normalizePlate(params?.get('patente') || '');
  return { garageVehicleId: vehiculo > 0 ? vehiculo : null, patente: isValidPlate(patente) ? patente : '' };
}

/**
 * Qué falta del vehículo para poder pedir la hora (vacío = listo). Con un auto ya puesto (del Garage, de la falla o de
 * la cita anterior) basta con su nombre. Si no, la patente es obligatoria y se consulta: el vehículo sale de esa consulta
 * y solo si no se encuentra se escribe a mano.
 */
export function errorVehiculoCita({ consultar, patente = '', modelo = '', consulta = 'idle' }) {
  const nombre = modelo.trim().length >= 3;
  if (!consultar) return nombre ? '' : 'Indica la marca y el modelo de tu vehículo.';
  if (!isValidPlate(normalizePlate(patente))) return 'Escribe la patente de tu vehículo para consultarlo.';
  if (consulta === 'searching' || consulta === 'idle') return 'Espera un momento: estamos consultando tu vehículo.';
  if (!nombre) return consulta === 'not-found' ? 'No encontramos esa patente: escribe la marca y el modelo.' : 'Indica la marca y el modelo de tu vehículo.';
  return '';
}
