import { fetchApi } from './api';
import type { Autor } from './comunidadApi';

/** Los reels publicados (`/api/v1/reels`). Públicos: se piden sin sesión. */
export type Reel = { id: number; videoId: string; imagenUrl: string; titulo: string };
/** `negocio` vacío: es de RepuesTop. */
export type ReelInicio = Reel & { negocio: Autor | null };
export type DuenoReel = 'tienda' | 'taller' | 'automotora';

const lista = async <T>(ruta: string): Promise<T[]> => {
  const datos: unknown = await fetchApi(`/reels/${ruta}`, { anonymous: true });
  return Array.isArray(datos) ? (datos as T[]) : [];
};

export const listarReelsInicio = () => lista<ReelInicio>('inicio');
/** `id`: la tienda o el taller; en una automotora, la cuenta que la administra. */
export const listarReelsDe = (tipo: DuenoReel, id: number | string) => lista<Reel>(`${tipo}/${encodeURIComponent(id)}`);
