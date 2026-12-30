import { remoteConfig } from '../remoteConfig/remoteConfig';

/**
 * Qué datos externos del vehículo están encendidos hoy, igual que en la app. Lo calcula el servidor (`garage.informe.encendidos`)
 * según el proveedor de cada uno: los planes, el informe y los avisos nombran solo estos. Sin respuesta no se nombra ninguno.
 */
export type DatosInforme = {
  /** Claves encendidas, en el orden del servidor. */
  hay: string[];
  /** Se puede pedir el informe de otro auto: está a la venta y responden las multas y el robo. */
  informe: boolean;
};

const NOMBRES: Record<string, string> = {
  multas: 'multas',
  'encargo-robo': 'encargo por robo',
  revisiones: 'revisiones técnicas',
  soap: 'SOAP',
  'pasadas-sin-tag': 'pasadas sin TAG',
  remates: 'remates',
  duenos: 'dueños anteriores',
};

export function datosInforme(): DatosInforme {
  const hay = String(remoteConfig.parametro('garage.informe.encendidos', '')).split(',').map((c) => c.trim()).filter(Boolean);
  const aLaVenta = remoteConfig.parametro('venta.informe-legal.estado', 'PROXIMAMENTE') === 'DISPONIBLE';
  return { hay, informe: aLaVenta && hay.includes('multas') && hay.includes('encargo-robo') };
}

/** «multas, encargo por robo y SOAP»; vacío si no hay ninguno. `solo`: de esas claves, las encendidas. */
export function enLista(hay: string[], solo?: string[]): string {
  const textos = hay.filter((c) => NOMBRES[c] && (!solo || solo.includes(c))).map((c) => NOMBRES[c]);
  return textos.length > 1 ? `${textos.slice(0, -1).join(', ')} y ${textos.at(-1)}` : textos[0] ?? '';
}

/** Lo mismo, para empezar una frase: «Multas, encargo por robo y SOAP». */
export function frase(hay: string[], solo?: string[]): string {
  const texto = enLista(hay, solo);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
