import { searchVehicleByPatenteApi } from '../services/api';
import { adaptVehicle } from '../services/adapters';
import { normalizePlate, isValidPlate } from './vehicleLookup';

/** Revisa lo escrito antes de consultar: `{ patente }` normalizada o `{ error }` para mostrar. */
export function revisarPatente(valor) {
  const escrito = String(valor || '').trim();
  if (!escrito) return { error: 'Ingresa una patente válida (ej. BB-CL-12)' };
  const patente = normalizePlate(escrito);
  if (!isValidPlate(patente)) return { error: 'Patente no válida. Formato: ABCD12 o BB-CL-12' };
  return { patente };
}

/** Consulta una patente ya revisada: `{ vehiculo }` si se identifico, o `{ error }`. */
export async function consultarPatente(patente) {
  try {
    const vehiculo = adaptVehicle(await searchVehicleByPatenteApi(patente));
    if (vehiculo && !vehiculo.requiereIngresoManual && vehiculo.marca) return { vehiculo };
    return { error: vehiculo?.mensaje || 'No encontramos ese vehículo. Verifica la patente e intenta de nuevo.' };
  } catch (err) {
    return { error: err.message || 'No se pudo consultar la patente. Intenta nuevamente.' };
  }
}

/** "Automatica CVT" -> "Automática"; "Mecánica" -> "Mecánica". Sin dato, nada. */
export function transmisionLabel(value) {
  const text = String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (!text || text.includes('no informad')) return '';
  if (/(^|\W)(mec|mecanic|manual|mt)/.test(text)) return 'Mecánica';
  if (/(^|\W)(aut|automatic|cvt|at)/.test(text)) return 'Automática';
  return value;
}
