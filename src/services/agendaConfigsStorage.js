/**
 * Agendas con nombre reutilizables. La fuente de verdad es el backend
 * (`/api/v1/agenda-configs`), compartido con la app móvil: una agenda creada en
 * un cliente aparece en el otro. `localStorage` es solo caché de respaldo para
 * cuando falla la red.
 *
 * Contraparte de `mobile/services/agenda-configs-storage.ts`.
 */
import { fetchAgendaConfigsApi } from './api';
import { normalizeAgendaConfig, createDefaultAgendaConfig } from '../data/agendaConfig';

const CACHE_KEY = 'repuestop_agenda_configs';

/** Item del backend (plano) -> forma que usa la UI (schedule + id/name/fechas). */
function adaptAgendaConfig(item) {
  if (!item) return null;
  const schedule = normalizeAgendaConfig(item) || createDefaultAgendaConfig();
  return {
    id: String(item.id || ''),
    name: String(item.name || 'Agenda sin nombre'),
    ...schedule,
    createdAt: item.createdAt || null,
    updatedAt: item.updatedAt || null,
  };
}

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCache(list) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(list));
  } catch {
    /* almacenamiento lleno o no disponible: la próxima lectura vuelve al backend */
  }
}

/** Lista las agendas del usuario. Si la red falla, devuelve la caché. */
export async function getAgendaConfigs({ signal } = {}) {
  try {
    const response = await fetchAgendaConfigsApi({ signal });
    const list = (Array.isArray(response) ? response : []).map(adaptAgendaConfig).filter(Boolean);
    writeCache(list);
    return list;
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    return readCache();
  }
}
