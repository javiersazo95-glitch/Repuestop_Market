import { avisarLimitePlan } from '../utils/limitePlan';
import { proximoMes } from '../utils/planGarage';
import { apiRequest } from './appApi';

/** Un turno ya dicho: lo que se le manda a la IA para que siga la conversación. */
export type TurnoRepuestin = { rol: 'user' | 'assistant'; texto: string };

export type RespuestaIA = {
  estado: 'OK' | 'LIMITE' | 'NO_DISPONIBLE';
  texto: string | null;
  /** Una de las acciones que la app sabe ejecutar (`AccionRepuestin`), o null si solo conversa. */
  accion: string | null;
  repuesto: string | null;
  /** Respuesta de ejemplo del servidor (sin IA real): la app prefiere sus propias reglas. */
  simulado: boolean;
};

const SIN_IA: RespuestaIA = { estado: 'NO_DISPONIBLE', texto: null, accion: null, repuesto: null, simulado: false };

/**
 * Habla con Repuestín (IA). Con `vehiculoId` conoce el auto de la persona (marca, modelo, año, versión y estado).
 * Nunca lanza: si no hay IA, falla la red o se pasó el límite, devuelve un estado y la pantalla sigue con sus reglas.
 */
export async function conversarConRepuestin(params: {
  mensaje: string;
  vehiculoId?: number;
  historial?: TurnoRepuestin[];
  uso?: 'BUSQUEDA' | 'GARAGE';
}): Promise<RespuestaIA> {
  try {
    const response = await apiRequest(
      'v1/repuestin/mensajes',
      {
        method: 'POST',
        body: JSON.stringify({
          uso: params.uso ?? 'GARAGE',
          mensaje: params.mensaje,
          vehiculoId: params.vehiculoId ?? null,
          historial: params.historial ?? [],
        }),
      },
      { suppressFriendlyError: true },
    );
    if (!response.ok) return SIN_IA;
    const respuesta = (await response.json()) as RespuestaIA;
    if (respuesta.estado === 'LIMITE' && params.uso !== 'BUSQUEDA') avisarLimitePlan('repuestin.mes', `Usaste tus consultas de este mes. Se renuevan el 1 de ${proximoMes()}.`);
    return respuesta;
  } catch {
    return SIN_IA;
  }
}

// ---- Conversaciones guardadas del Garage ----

export type MensajeGuardado = {
  id: number;
  rol: 'user' | 'assistant';
  texto: string;
  accion: string | null;
  repuesto: string | null;
  createdAt: string;
};

export type ConversacionAbierta = { id: number | null; mensajes: MensajeGuardado[] };

export type ConversacionResumen = { id: number; titulo: string | null; activa: boolean; mensajes: number; updatedAt: string };

export type MensajeParaGuardar = { rol: 'user' | 'assistant'; texto: string; accion?: string | null; repuesto?: string | null };

async function pedir<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await apiRequest(path, init, { suppressFriendlyError: true });
  if (!response.ok) throw new Error('No pudimos cargar tus conversaciones con Repuestín.');
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** La conversación abierta del auto, para seguir donde quedó. */
export function obtenerConversacionActual(vehiculoId: number): Promise<ConversacionAbierta> {
  return pedir(`v1/repuestin/conversaciones/actual?vehiculoId=${vehiculoId}`);
}

export function listarConversaciones(vehiculoId: number): Promise<ConversacionResumen[]> {
  return pedir(`v1/repuestin/conversaciones?vehiculoId=${vehiculoId}`);
}

/** Guarda la pregunta y la respuesta. Nunca lanza: si falla, la conversación sigue en pantalla igual. */
export async function guardarMensajes(vehiculoId: number, mensajes: MensajeParaGuardar[]): Promise<void> {
  try {
    await pedir('v1/repuestin/conversaciones/mensajes', { method: 'POST', body: JSON.stringify({ vehiculoId, mensajes }) });
  } catch {
    // Sin red o sin servidor: lo conversado no se guarda, pero no se interrumpe el chat.
  }
}

export function nuevaConversacion(vehiculoId: number): Promise<void> {
  return pedir('v1/repuestin/conversaciones/nueva', { method: 'POST', body: JSON.stringify({ vehiculoId }) });
}

export function reabrirConversacion(id: number): Promise<ConversacionAbierta> {
  return pedir(`v1/repuestin/conversaciones/${id}/reabrir`, { method: 'POST' });
}

export function borrarConversacion(id: number): Promise<void> {
  return pedir(`v1/repuestin/conversaciones/${id}`, { method: 'DELETE' });
}
