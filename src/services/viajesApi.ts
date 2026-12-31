import { apiRequest } from './appApi';

/**
 * Los viajes, lugares y cargas de combustible del Garage. El planificador vive en la app: aquí solo se ven para terminar un viaje en
 * curso o borrarlo todo, que no piden un plan.
 */

export type EstadoViaje = 'PLANIFICADO' | 'EN_CURSO' | 'EN_DESTINO' | 'FINALIZADO' | 'CANCELADO';
export type ViajeResumen = { id: number; destino: string; estado: EstadoViaje; /** A dónde va ahora si no es el destino. */ rumbo?: string | null };
/** Los ids son lo que se borra. */
export type MisViajes = { viajes: ViajeResumen[]; lugares: number[]; cargas: number[] };

type ConId = { id: number };
type MisLugares = { casa: ConId | null; trabajo: ConId | null; recientes: ConId[] };

async function call<T>(path: string, method: string, fallback: string): Promise<T> {
  const response = await apiRequest(`v1/garage/${path}`, { method }, { suppressFriendlyError: true });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw Object.assign(new Error(body?.message ? String(body.message) : fallback), { status: response.status });
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

const lista = <T,>(valor: T[] | null | undefined): T[] => (Array.isArray(valor) ? valor : []);

/** Todo lo que guardó en sus viajes. Las cargas de combustible se piden por auto. */
export async function leerMisViajes(autos: number[]): Promise<MisViajes> {
  const [viajes, lugares, ...resumenes] = await Promise.all([
    call<ViajeResumen[]>('viajes', 'GET', 'No pudimos cargar tus viajes.'),
    call<MisLugares>('viajes/mis-lugares', 'GET', 'No pudimos cargar tus lugares.'),
    ...autos.map((id) => call<{ cargas: ConId[] }>(`combustible/vehiculos/${id}`, 'GET', 'No pudimos cargar tus cargas.')),
  ]);
  return {
    viajes: lista(viajes),
    lugares: [lugares?.casa, lugares?.trabajo, ...lista(lugares?.recientes)].flatMap((l) => (l ? [l.id] : [])),
    cargas: resumenes.flatMap((r) => lista(r?.cargas).map((c) => c.id)),
  };
}

export async function borrarMisViajes({ viajes, lugares, cargas }: MisViajes): Promise<void> {
  for (const id of cargas) await call(`combustible/cargas/${id}`, 'DELETE', 'No pudimos borrar la carga.');
  for (const { id } of viajes) await call(`viajes/${id}`, 'DELETE', 'No pudimos eliminar el viaje.');
  for (const id of lugares) await call(`viajes/mis-lugares/${id}`, 'DELETE', 'No pudimos quitar el lugar.');
}

/** El que ya partió y nadie ha cerrado; en destino, le falta el regreso. */
export const viajeEnCurso = (viajes: ViajeResumen[]) => viajes.find((v) => v.estado === 'EN_CURSO' || v.estado === 'EN_DESTINO');

/** De ida y vuelta, el primer cierre lo deja en destino, esperando un regreso que sin plan no puede iniciar. */
export async function terminarViaje(id: number): Promise<void> {
  const cerrar = () => call<{ estado?: EstadoViaje }>(`viajes/${id}/finalizar`, 'POST', 'No pudimos terminar el viaje.');
  if ((await cerrar())?.estado === 'EN_DESTINO') await cerrar();
}
