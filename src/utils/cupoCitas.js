import { haversineDistanceKm } from './geoDistance';
import { canBookTaller } from './tallerBooking';

const punto = (t) => (t?.latitude != null && t?.longitude != null ? { latitude: t.latitude, longitude: t.longitude } : null);

/** Hasta tres talleres que sí reciben reservas, para quien quería pedir hora en uno que ya no puede: el más cercano primero. */
export function talleresParaReservar(talleres, taller, cuantos = 3) {
  const aqui = punto(taller);
  return (talleres || [])
    .filter((t) => String(t.id) !== String(taller.id) && canBookTaller(t))
    .map((t) => ({ taller: t, km: aqui && punto(t) ? haversineDistanceKm(aqui, punto(t)) : null }))
    // Sin mapa: los de su comuna y después los de su región. De otra región no se ofrecen.
    .filter(({ taller: t }) => t.region === taller.region)
    .sort((a, b) => (a.km ?? (a.taller.commune === taller.commune ? 5 : 500)) - (b.km ?? (b.taller.commune === taller.commune ? 5 : 500)))
    .slice(0, cuantos);
}
