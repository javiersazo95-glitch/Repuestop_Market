import { AsyncStorage } from './base';

import type { Consulta } from '../../services/garageApi';

const CLAVE = 'garage.consultas-recientes.v1';
const MAXIMO = 20;

/** Cómo estaba el Garage cuando se consultó. */
export type EstadoGaraje = 'ABIERTO' | 'CON_ACCESO' | 'CERRADO';

/** Cómo se llegó a él: de nuevo por la misma vía basta para repetir la consulta. */
export type Reciente = {
  clave: string;
  patente: string | null;
  /** El vehículo en el Garage: une lo consultado por patente con lo hallado por usuario. */
  vehiculoId?: number;
  /** Solo si se halló por usuario: lo necesario para volver a pedirle su flota al servidor. */
  usuario?: { usuarioId: number; texto: string; nombre: string; vehiculoId: number };
  marca: string | null;
  modelo: string | null;
  anio: number | null;
  carroceria: string | null;
  color: string | null;
  imagenUrl: string | null;
  estado: EstadoGaraje;
  fecha: string;
};

/** Abierto por su dueño, abierto con permiso/PIN/QR, o cerrado. */
export function estadoDeConsulta(consulta: Consulta): EstadoGaraje {
  if (!consulta.acceso) return 'CERRADO';
  return consulta.ficha?.via === 'ABIERTO' ? 'ABIERTO' : 'CON_ACCESO';
}

export const ESTADO_GARAJE_LABEL: Record<EstadoGaraje, string> = {
  ABIERTO: 'Abierto',
  CON_ACCESO: 'Con acceso',
  CERRADO: 'Cerrado',
};

/** Es el mismo vehículo si coincide la clave, el vehículo (también el que guardó una búsqueda por usuario) o la patente. */
function mismoVehiculo(a: Reciente, b: Reciente): boolean {
  const ids = (r: Reciente) => [r.vehiculoId, r.usuario?.vehiculoId].filter((v): v is number => v !== undefined);
  return (
    a.clave === b.clave ||
    ids(a).some((id) => ids(b).includes(id)) ||
    (!!a.patente && a.patente === b.patente)
  );
}

/** Junta dos líneas del mismo vehículo en una: lo más nuevo manda y no se pierde la patente ni el usuario. */
function unir(nuevo: Reciente, previo: Reciente): Reciente {
  return {
    ...previo,
    ...nuevo,
    clave: previo.clave,
    patente: nuevo.patente ?? previo.patente ?? null,
    vehiculoId: nuevo.vehiculoId ?? previo.vehiculoId ?? nuevo.usuario?.vehiculoId ?? previo.usuario?.vehiculoId,
    usuario: nuevo.usuario ?? previo.usuario,
  };
}

/** De la más nueva a la más vieja, sin repetir vehículos (también limpia lo que se guardó antes de unirlos). */
export function sinRepetidos(lista: Reciente[]): Reciente[] {
  const orden = [...lista].sort((a, b) => (Date.parse(b.fecha) || 0) - (Date.parse(a.fecha) || 0));
  const salida: Reciente[] = [];
  for (const r of orden) {
    const i = salida.findIndex((x) => mismoVehiculo(x, r));
    if (i === -1) salida.push(r);
    else salida[i] = unir(salida[i], r);
  }
  return salida;
}

export async function cargarRecientes(): Promise<Reciente[]> {
  try {
    const crudo = await AsyncStorage.getItem(CLAVE);
    const lista = crudo ? JSON.parse(crudo) : [];
    return Array.isArray(lista) ? sinRepetidos(lista as Reciente[]) : [];
  } catch {
    return [];
  }
}

/** La consulta va al principio (la última manda); el mismo vehículo no se agrega otra vez, se actualiza esa línea. */
export async function guardarReciente(nuevo: Omit<Reciente, 'fecha'>): Promise<Reciente[]> {
  const todas = await cargarRecientes();
  const entrante: Reciente = { ...nuevo, fecha: new Date().toISOString() };
  const previo = todas.find((r) => mismoVehiculo(r, entrante));
  const unido = previo ? unir(entrante, previo) : entrante;
  const siguiente = [unido, ...todas.filter((r) => !mismoVehiculo(r, entrante))].slice(0, MAXIMO);
  try {
    await AsyncStorage.setItem(CLAVE, JSON.stringify(siguiente));
  } catch {
    // Sin espacio o sin almacenamiento: la consulta igual se ve, solo no queda en el historial.
  }
  return siguiente;
}

export async function borrarRecientes(): Promise<void> {
  try {
    await AsyncStorage.removeItem(CLAVE);
  } catch {
    // nada que borrar
  }
}
