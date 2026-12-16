
import type { GarageMantencion, GarageRegistro } from '../../services/garageApi';
import type { StatusTone } from './base';
import { ordenarPorUrgencia } from './garage';

/** Lo que se calcula para la vista del Garage de otro usuario (lo que ve quien tiene acceso). */

export type EstadoGeneral = {
  label: string;
  tone: StatusTone;
  icon: string;
  detalle: string;
};

/** El estado del vehículo en una palabra, según el puntaje de salud de sus mantenciones. */
export function estadoGeneral(puntaje: number | null | undefined): EstadoGeneral {
  if (puntaje == null) {
    return { label: 'Sin datos', tone: 'neutral', icon: 'help-circle', detalle: 'El dueño aún no registra mantenciones.' };
  }
  const detalle = `Salud ${puntaje}/100, según cuánto le queda a cada mantención registrada.`;
  if (puntaje >= 70) return { label: 'Bueno', tone: 'green', icon: 'checkmark-circle', detalle };
  if (puntaje >= 40) return { label: 'Regular', tone: 'amber', icon: 'alert-circle', detalle };
  return { label: 'Atención', tone: 'red', icon: 'close-circle', detalle };
}

/** Cuánta vida útil le queda a una pieza, de 0 a 100; null si el dueño no registró el último cambio. */
export function vidaUtil(m: Pick<GarageMantencion, 'estado' | 'porcentaje'>): number | null {
  if (m.estado === 'SIN_DATO') return null;
  return Math.max(0, Math.min(100, Math.round(100 - m.porcentaje)));
}

/** Verde con buena vida, ámbar a la mitad, rojo cuando ya toca. */
export function tonoVida(vida: number | null): StatusTone {
  if (vida == null) return 'neutral';
  if (vida >= 70) return 'green';
  if (vida >= 50) return 'amber';
  return 'red';
}

/** Las que más interesan a quien mira un auto (frenos, neumáticos, batería, distribución, aceite). */
const DESTACADAS = ['PASTILLAS', 'NEUMATICOS', 'BATERIA', 'DISTRIBUCION', 'ACEITE_MOTOR'];

/** Las piezas para la fila del resumen: primero las que tienen dato, y entre ellas las destacadas. */
export function piezasDestacadas(mantenciones: GarageMantencion[], cantidad = 5): GarageMantencion[] {
  const peso = (m: GarageMantencion) => {
    const destacada = DESTACADAS.indexOf(m.codigo);
    return (m.estado === 'SIN_DATO' ? 100 : 0) + (destacada >= 0 ? destacada : 50);
  };
  return [...mantenciones].sort((a, b) => peso(a) - peso(b)).slice(0, cantidad);
}

export const esArreglo = (r: Pick<GarageRegistro, 'tipo'>) => r.tipo === 'MANTENCION' || r.tipo === 'REPARACION';

/** La fecha ("2026-11-15") del último cambio registrado, en mantenciones o en la bitácora. */
export function ultimaMantencion(mantenciones: GarageMantencion[], registros: GarageRegistro[]): string | null {
  const fechas = [
    ...mantenciones.map((m) => m.ultimaFecha),
    ...registros.filter(esArreglo).map((r) => r.fecha),
  ].filter((f): f is string => Boolean(f));
  return fechas.length ? fechas.sort().at(-1) ?? null : null;
}

/** La mantención que toca primero entre las que tienen dato. */
export function proximaRecomendacion(mantenciones: GarageMantencion[]): GarageMantencion | null {
  return ordenarPorUrgencia(mantenciones).find((m) => m.estado !== 'SIN_DATO') ?? null;
}

export type RepuestoUsado = { clave: string; nombre: string; codigo: string | null; veces: number; fecha: string };

/**
 * Lo que se le cambió, contado: las mantenciones que dejó al día cada arreglo y los repuestos comprados. Lo que más se
 * cambió primero; a igualdad, lo más reciente.
 */
export function repuestosUsados(registros: GarageRegistro[], mantenciones: GarageMantencion[]): RepuestoUsado[] {
  const nombres = new Map(mantenciones.map((m) => [m.codigo, m.nombre]));
  const porClave = new Map<string, RepuestoUsado>();
  const sumar = (clave: string, nombre: string, codigo: string | null, fecha: string) => {
    const actual = porClave.get(clave);
    if (actual) {
      actual.veces += 1;
      if (fecha > actual.fecha) actual.fecha = fecha;
    } else {
      porClave.set(clave, { clave, nombre, codigo, veces: 1, fecha });
    }
  };
  for (const r of registros) {
    for (const codigo of r.itemsMantencion ?? []) {
      const legible = codigo.charAt(0) + codigo.slice(1).toLowerCase().replace(/_/g, ' ');
      sumar(codigo, nombres.get(codigo) ?? legible, codigo, r.fecha);
    }
    if (r.tipo === 'COMPRA_REPUESTO') {
      sumar(`compra:${r.titulo.toLowerCase()}`, r.titulo, null, r.fecha);
    }
  }
  return [...porClave.values()].sort((a, b) => b.veces - a.veces || b.fecha.localeCompare(a.fecha));
}

export type TallerQueAtendio = { clave: string; tallerId: number | null; nombre: string; fecha: string; trabajos: number };

/** Los talleres que dejaron registro, con su última visita (la más reciente primero). */
export function talleresQueAtendieron(registros: GarageRegistro[]): TallerQueAtendio[] {
  const porTaller = new Map<string, TallerQueAtendio>();
  for (const r of registros) {
    if (!r.tallerNombre) continue;
    const clave = r.tallerId != null ? `id:${r.tallerId}` : `nombre:${r.tallerNombre}`;
    const actual = porTaller.get(clave);
    if (actual) {
      actual.trabajos += 1;
      if (r.fecha > actual.fecha) actual.fecha = r.fecha;
    } else {
      porTaller.set(clave, { clave, tallerId: r.tallerId, nombre: r.tallerNombre, fecha: r.fecha, trabajos: 1 });
    }
  }
  return [...porTaller.values()].sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/** Los trabajos que un taller registró y firmó: los informes del vehículo, del más reciente al más antiguo. */
export function informesDeTaller(registros: GarageRegistro[]): GarageRegistro[] {
  return registros.filter((r) => r.origen === 'TALLER' && r.verificado).sort((a, b) => b.fecha.localeCompare(a.fecha));
}
