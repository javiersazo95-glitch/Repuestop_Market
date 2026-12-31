import { apiRequest } from './appApi';

/**
 * Los viajes, lugares y cargas de combustible del Garage. El planificador vive en la app: aquí solo se ven para terminar un viaje en
 * curso o borrarlo todo, que no piden un plan.
 */

export type EstadoViaje = 'PLANIFICADO' | 'EN_CURSO' | 'EN_DESTINO' | 'FINALIZADO' | 'CANCELADO';
export type ViajeResumen = { id: number; destino: string; estado: EstadoViaje; /** A dónde va ahora si no es el destino. */ rumbo?: string | null };
export type MisViajes = { viajes: ViajeResumen[]; /** Si guardó algo al viajar. */ hay: boolean };

async function call<T>(path: string, method: string, fallback: string): Promise<T> {
  const response = await apiRequest(`v1/garage/${path}`, { method }, { suppressFriendlyError: true });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw Object.assign(new Error(body?.message ? String(body.message) : fallback), { status: response.status });
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

/** Sus viajes, y si queda algo por borrar: también las cargas de combustible de un auto que ya no tiene. */
export async function leerMisViajes(): Promise<MisViajes> {
  const [viajes, guardado] = await Promise.all([
    call<ViajeResumen[]>('viajes', 'GET', 'No pudimos cargar tus viajes.'),
    call<{ hay: boolean }>('viajes/guardado', 'GET', 'No pudimos cargar tus viajes.'),
  ]);
  return { viajes: Array.isArray(viajes) ? viajes : [], hay: Boolean(guardado?.hay) };
}

/** Borra de una vez sus viajes, lugares, cargas de combustible y dónde dejó el auto. */
export const borrarMisViajes = () => call<void>('viajes', 'DELETE', 'No pudimos borrar tus viajes.');

/** El que ya partió y nadie ha cerrado; en destino, le falta el regreso. */
export const viajeEnCurso = (viajes: ViajeResumen[]) => viajes.find((v) => v.estado === 'EN_CURSO' || v.estado === 'EN_DESTINO');

/** De ida y vuelta, el primer cierre lo deja en destino, esperando un regreso que sin plan no puede iniciar. */
export async function terminarViaje(id: number): Promise<void> {
  const cerrar = () => call<{ estado?: EstadoViaje }>(`viajes/${id}/finalizar`, 'POST', 'No pudimos terminar el viaje.');
  if ((await cerrar())?.estado === 'EN_DESTINO') await cerrar();
}
