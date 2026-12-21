import type { SolicitudAcceso } from '../../services/garageApi';

/** El servidor deja ver el perfil de quien pidió hasta 30 días después de aceptarlo. */
export const DIAS_PERFIL_VISIBLE = 30;

export function conPerfilVisible(s: Pick<SolicitudAcceso, 'estado' | 'respondidaAt'>, ahora: number = Date.now()): boolean {
  return s.estado === 'ACEPTADA' && (!s.respondidaAt || ahora - Date.parse(s.respondidaAt) < DIAS_PERFIL_VISIBLE * 86_400_000);
}

/** Cuándo se resolvió (o se pidió, si no hay respuesta): ordena el historial del más nuevo al más antiguo. */
export const resueltaEn = (s: Pick<SolicitudAcceso, 'respondidaAt' | 'fecha'>): number => Date.parse(s.respondidaAt ?? s.fecha) || 0;
