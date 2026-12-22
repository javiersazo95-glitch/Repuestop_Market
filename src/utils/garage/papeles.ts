import type { EstadoDueno } from '../../services/garageApi';

export const PAPELES_TITULO = 'Papeles del auto';
export const PAPELES_BAJADA = 'Una sola vez por auto. No se muestran en el aviso.';
export const PAPELES_FALTA = 'Sube el padrón del auto y marca la casilla.';

/** Igual que el servidor. */
const MAX_BYTES = 10 * 1024 * 1024;
const FOTOS = ['image/jpeg', 'image/png', 'image/webp'];

/** A una automotora le falta el padrón y su declaración para vender o traspasar ese auto. */
export function faltanPapeles(estado: EstadoDueno | null | undefined): boolean {
  return Boolean(estado?.papeles && estado.papeles.obligatorios && !estado.papeles.listos);
}

/** Qué tiene de malo el archivo elegido, dicho para quien lo sube; vacío si sirve. */
export function revisarArchivo(archivo: { type: string; size: number }, soloPdf = false): string {
  if (archivo.type !== 'application/pdf' && (soloPdf || !FOTOS.includes(archivo.type))) return soloPdf ? 'El certificado tiene que ser el PDF original.' : 'Sube una foto (JPG o PNG) o un PDF.';
  if (archivo.size > MAX_BYTES) return 'El archivo pesa más de 10 MB. Prueba con uno más liviano.';
  return '';
}
