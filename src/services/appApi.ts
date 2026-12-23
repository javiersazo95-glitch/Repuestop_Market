import { ApiError, fetchApi } from './api';

/**
 * Puente para los clientes portados de la app (`garageApi`, `comunidadApi`, `ventasApi`, `automotoraApi`): mismo contrato
 * que su `apiRequest`, sobre el `fetchApi` de la web (sesión, renovación del token y errores en palabras).
 */
const LENTA = /informe-externo|garage\/informes|\/tasacion|garage\/vehiculos$|\/fotos$|repuestin\/mensajes|\/archivos\//;

export async function apiRequest(path: string, init?: RequestInit, _opciones?: unknown): Promise<Response> {
  const ruta = `/${path.replace(/^v1\//, '')}`;
  // Estas consultan a un proveedor o suben archivos: pueden pasar los 15 segundos.
  const signal = init?.signal ?? (LENTA.test(path) && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(60_000) : undefined);
  try {
    const datos: unknown = await fetchApi(ruta, { ...init, ...(signal ? { signal } : {}) });
    const vacio = datos === null || datos === undefined || datos === '';
    return new Response(vacio ? 'null' : JSON.stringify(datos), { status: 200 });
  } catch (error) {
    if (!(error instanceof ApiError) || !error.status) {
      if (error instanceof Error && /Abort|Timeout/.test(error.name)) {
        throw new Error('La respuesta está tardando más de lo normal. Inténtalo otra vez en un momento.', { cause: error });
      }
      throw error;
    }
    const cuerpo = error.data && typeof error.data === 'object' && error.status < 500 ? error.data : { message: error.message };
    return new Response(JSON.stringify(cuerpo), { status: error.status });
  }
}
