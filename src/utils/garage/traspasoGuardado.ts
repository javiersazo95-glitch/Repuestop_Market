import type { TraspasoCreado } from '../../services/garageApi';
import { AsyncStorage } from './base';

/**
 * El servidor solo guarda el hash del código de entrega, así que no puede mostrarlo de nuevo. Para que el vendedor lo vea
 * igual al volver a la pantalla, el código se guarda en este navegador mientras siga vigente.
 */
const clave = (vehiculoId: number) => `garage.traspaso.${vehiculoId}`;

export async function guardarTraspaso(vehiculoId: number, creado: TraspasoCreado): Promise<void> {
  try {
    await AsyncStorage.setItem(clave(vehiculoId), JSON.stringify(creado));
  } catch {
    // Sin almacenamiento: el código se ve ahora, pero habrá que generar otro al volver.
  }
}

/** El código guardado si es el que sigue vigente en el servidor (`expiraAt` igual) y no venció; si no, null. */
export async function leerTraspaso(vehiculoId: number, expiraAtServidor: string | null): Promise<TraspasoCreado | null> {
  try {
    const crudo = await AsyncStorage.getItem(clave(vehiculoId));
    if (!crudo) return null;
    const guardado = JSON.parse(crudo) as TraspasoCreado;
    const vence = Date.parse(guardado.expiraAt);
    const vigente = expiraAtServidor !== null && Math.abs(vence - Date.parse(expiraAtServidor)) < 1000;
    if (!guardado.codigo || !Number.isFinite(vence) || vence <= Date.now() || !vigente) {
      await borrarTraspaso(vehiculoId);
      return null;
    }
    return guardado;
  } catch {
    return null;
  }
}

export async function borrarTraspaso(vehiculoId: number): Promise<void> {
  try {
    await AsyncStorage.removeItem(clave(vehiculoId));
  } catch {
    // nada que borrar
  }
}
