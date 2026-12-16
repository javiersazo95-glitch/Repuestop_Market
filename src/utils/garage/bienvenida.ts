import { AsyncStorage } from './base';

import type { GarageMantencion, GarageVehiculo } from '../../services/garageApi';
import { formatKm } from './garage';

/** Meses desde el último cambio de aceite (punto medio de cada rango); null = no se acuerda. */
export const OPCIONES_ACEITE: { label: string; meses: number | null }[] = [
  { label: 'Hace menos de 3 meses', meses: 1 },
  { label: 'Entre 3 y 6 meses', meses: 4 },
  { label: 'Entre 6 meses y un año', meses: 9 },
  { label: 'Hace más de un año', meses: 15 },
  { label: 'No me acuerdo', meses: null },
];

/** Respuesta de "no me acuerdo": no se inventa una fecha. */
export const SIN_RECUERDO = 'ns';

/**
 * Cuánto hace del último cambio, para cualquier componente. El valor son los meses del punto medio de cada rango;
 * las etiquetas son cortas porque van en un selector angosto.
 */
export const OPCIONES_TIEMPO: { label: string; value: string }[] = [
  { label: 'Menos de 3 meses', value: '1' },
  { label: '3 a 6 meses', value: '4' },
  { label: '6 a 12 meses', value: '9' },
  { label: '1 a 2 años', value: '18' },
  { label: '2 a 4 años', value: '36' },
  { label: 'Más de 4 años', value: '54' },
  { label: 'No me acuerdo', value: SIN_RECUERDO },
];

export type ItemHistorial = {
  clave: string;
  titulo: string;
  detalle: string;
  /** Nombre de MaterialCommunityIcons (la fila usa una llave inglesa si no existe). */
  icono: string;
  /** Mantenciones del plan que llena esta respuesta (hoy, una por pieza). */
  codigos: string[];
};

/** Detalle e ícono de las piezas conocidas; una pieza nueva del catálogo usa su descripción y un ícono genérico. */
const PIEZAS: Record<string, { detalle: string; icono: string }> = {
  ACEITE_MOTOR: { detalle: 'Último cambio de aceite del motor.', icono: 'oil' },
  FILTRO_ACEITE: { detalle: 'Normalmente se cambia junto con el aceite.', icono: 'filter-outline' },
  FILTRO_AIRE: { detalle: 'Filtro de aire del motor.', icono: 'air-filter' },
  FILTRO_POLEN: { detalle: 'Filtro de cabina o del aire acondicionado.', icono: 'fan' },
  PASTILLAS: { detalle: 'Último cambio de pastillas de freno.', icono: 'car-brake-alert' },
  DISCOS: { detalle: 'Último cambio o rectificado de discos de freno.', icono: 'disc' },
  LIQUIDO_FRENOS: { detalle: 'Último cambio del líquido de frenos.', icono: 'car-brake-fluid-level' },
  BUJIAS: { detalle: 'Último cambio de bujías.', icono: 'lightning-bolt-outline' },
  REFRIGERANTE: { detalle: 'Último cambio del refrigerante.', icono: 'coolant-temperature' },
  DISTRIBUCION: { detalle: 'Último cambio de la correa o cadena de distribución (o kit).', icono: 'engine-outline' },
  SUSPENSION: { detalle: 'Última revisión o recambio (amortiguadores, terminales, etc.).', icono: 'car-wrench' },
  BATERIA: { detalle: 'Último reemplazo de la batería.', icono: 'car-battery' },
  NEUMATICOS: { detalle: 'Último cambio de neumáticos.', icono: 'tire' },
};

/**
 * Lo que se pregunta al estacionar un auto: una fila por cada pieza de su plan de mantención, en el orden del plan.
 * Sale del plan del propio auto (no de una lista fija) para que ninguna pieza quede sin dato en el informe.
 */
export function historialDisponible(mantenciones: Pick<GarageMantencion, 'codigo' | 'nombre' | 'descripcion'>[]): ItemHistorial[] {
  const vistos = new Set<string>();
  return mantenciones
    .filter((m) => !vistos.has(m.codigo) && vistos.add(m.codigo))
    .map((m) => ({
      clave: m.codigo,
      titulo: m.nombre,
      detalle: PIEZAS[m.codigo]?.detalle ?? m.descripcion ?? 'Último cambio o revisión.',
      icono: PIEZAS[m.codigo]?.icono ?? 'wrench-outline',
      codigos: [m.codigo],
    }));
}

/** Traduce las respuestas (clave de la fila → valor elegido) a las mantenciones que hay que marcar. */
export function cambiosDelHistorial(respuestas: Record<string, string>, filas: ItemHistorial[]): { codigo: string; meses: number }[] {
  const cambios = new Map<string, number>();
  for (const fila of filas) {
    const meses = Number(respuestas[fila.clave]);
    if (!meses) continue;
    for (const codigo of fila.codigos) {
      if (!cambios.has(codigo)) cambios.set(codigo, meses);
    }
  }
  return Array.from(cambios, ([codigo, meses]) => ({ codigo, meses }));
}

export type DatoDetectado = { etiqueta: string; valor: string | null };

const capitalizar = (texto: string | null | undefined) =>
  texto ? texto.charAt(0).toUpperCase() + texto.slice(1).toLowerCase() : null;

/** Los datos que se completaron solos con la patente, en el orden en que se muestran. */
export function datosAutocompletados(v: GarageVehiculo): DatoDetectado[] {
  return [
    { etiqueta: 'Marca y modelo', valor: [v.marca, v.modelo].filter(Boolean).join(' ') || null },
    { etiqueta: 'Año', valor: v.anio ? String(v.anio) : null },
    { etiqueta: 'Versión', valor: v.version || null },
    { etiqueta: 'Color', valor: capitalizar(v.color) },
    { etiqueta: 'Carrocería', valor: v.carroceria || null },
    { etiqueta: 'Combustible', valor: capitalizar(v.combustible) },
    { etiqueta: 'Kilometraje', valor: v.kmActual != null ? `${formatKm(v.kmActual)} (revisión técnica)` : null },
    { etiqueta: 'Patente', valor: v.patente },
  ];
}

/**
 * Lo que falta contestar para entrar al Garage: cada fila del historial (vale "No me acuerdo") y el kilometraje, si la
 * patente no lo trajo.
 */
export function faltantesHistorial(filas: ItemHistorial[], respuestas: Record<string, string>, pideKm: boolean, km: string): string[] {
  const faltan = filas.filter((f) => !respuestas[f.clave]).map((f) => f.titulo);
  if (pideKm && !Number(km.replace(/\D/g, ''))) faltan.unshift('Kilometraje actual');
  return faltan;
}

const claveCompleto = (vehiculoId: number) => `garageHistorialCompleto:${vehiculoId}`;

/** Quedó registrado el historial de mantenciones del auto (se pide una vez, al estacionarlo). */
export async function marcarHistorialCompleto(vehiculoId: number) {
  await AsyncStorage.setItem(claveCompleto(vehiculoId), '1').catch(() => undefined);
}

export async function historialCompleto(vehiculoId: number): Promise<boolean> {
  return (await AsyncStorage.getItem(claveCompleto(vehiculoId)).catch(() => null)) === '1';
}
