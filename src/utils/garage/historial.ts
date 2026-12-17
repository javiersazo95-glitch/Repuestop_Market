import type { ConsultaHistorial, SolicitudEnviada } from '../../services/garageApi';
import { viaConsultaLabel } from './garage';
import type { Reciente } from './recientes';

/** En qué quedó una consulta o una solicitud de acceso. */
export type EstadoHistorial = 'COMPLETADA' | 'ABIERTO' | 'CON_ACCESO' | 'CERRADO' | SolicitudEnviada['estado'];

/** Una línea de "Consultas recientes": algo que miré o algo que pedí ver. */
export type ItemHistorial = {
  clave: string;
  /** null en lo pedido desde una flota mientras no tenga acceso. */
  patente: string | null;
  imagenUrl?: string | null;
  carroceria: string | null;
  color: string | null;
  detalle: string;
  /** Forma de acceso de una consulta; `SOLICITUD` en lo pedido. Es lo que filtra el historial. */
  via: string;
  fecha: string;
  estado: EstadoHistorial;
  /** Si salió de las consultas guardadas en el teléfono: con eso se repite sin volver a buscar. */
  reciente?: Reciente;
};

/** El estado de una solicitud enviada, en palabras (para el filtro del historial). */
export function estadoHistorialLabel(estado: string): string {
  switch (estado) {
    case 'EN_REVISION':
      return 'En revisión';
    case 'ACEPTADA':
      return 'Aceptada';
    case 'RECHAZADA':
      return 'Rechazada';
    case 'VENCIDA':
      return 'Sin respuesta';
    case 'ACCESO_VENCIDO':
      return 'Acceso vencido';
    case 'ABIERTO':
      return 'Abierto';
    case 'CON_ACCESO':
      return 'Con acceso';
    case 'CERRADO':
      return 'Cerrados';
    default:
      return 'Consultas';
  }
}

export const viaHistorialLabel = (via: string) =>
  via === 'SOLICITUD'
    ? 'Solicitud de acceso'
    : via === 'PATENTE'
      ? 'Consulta por patente'
      : via === 'USUARIO'
        ? 'Consulta por usuario'
        : viaConsultaLabel(via);

const nombre = (marca: string | null, modelo: string | null, anio?: number | null) =>
  [marca, modelo, anio].filter(Boolean).join(' ');

/**
 * Junta las consultas hechas con las solicitudes enviadas, de la más nueva a la más vieja. Una solicitud aceptada que ya
 * se usó (hay una consulta posterior de esa patente) no se repite.
 */
export function unirHistorial(
  consultas: ConsultaHistorial[],
  solicitudes: SolicitudEnviada[],
  recientes: Reciente[] = [],
): ItemHistorial[] {
  // Lo guardado en el teléfono trae también los garages cerrados; si una patente está en ambos, vale lo del teléfono.
  const locales: ItemHistorial[] = recientes.map((r) => ({
    clave: `reciente-${r.clave}`,
    patente: r.patente,
    imagenUrl: r.imagenUrl,
    carroceria: r.carroceria,
    color: r.color,
    detalle: nombre(r.marca, r.modelo, r.anio) || (r.carroceria ?? 'Vehículo'),
    via: r.usuario && !r.patente ? 'USUARIO' : 'PATENTE',
    fecha: r.fecha,
    estado: r.estado,
    reciente: r,
  }));
  const yaGuardadas = new Set(recientes.map((r) => r.patente).filter(Boolean));
  consultas = consultas.filter((c) => !yaGuardadas.has(c.patente));
  const miradas: ItemHistorial[] = consultas.map((c) => ({
    clave: `consulta-${c.id}`,
    patente: c.patente,
    imagenUrl: c.imagenUrl,
    carroceria: c.carroceria,
    color: c.color,
    detalle: nombre(c.marca, c.modelo) || (c.carroceria ?? 'Vehículo'),
    via: c.via,
    fecha: c.fecha,
    estado: 'COMPLETADA',
  }));
  const pedidas: ItemHistorial[] = solicitudes
    .filter(
      (s) =>
        s.estado !== 'ACEPTADA' ||
        !consultas.some((c) => c.patente === s.patente && Date.parse(c.fecha) >= Date.parse(s.fecha)),
    )
    .map((s) => ({
      clave: `solicitud-${s.id}`,
      patente: s.patente,
      imagenUrl: s.imagenUrl,
      carroceria: s.carroceria,
      color: s.color,
      detalle: nombre(s.marca, s.modelo, s.anio) || (s.carroceria ?? 'Vehículo'),
      via: 'SOLICITUD',
      fecha: s.fecha,
      estado: s.estado,
    }));
  return [...locales, ...miradas, ...pedidas].sort((a, b) => (Date.parse(b.fecha) || 0) - (Date.parse(a.fecha) || 0));
}

/** Una línea por auto, la más nueva, con cuántas veces aparece: mirar dos veces el mismo no lo repite. */
export function agruparPorAuto(items: ItemHistorial[]): (ItemHistorial & { veces: number })[] {
  const autos = new Map<string, ItemHistorial & { veces: number }>();
  for (const i of items) {
    const clave = i.patente ?? i.clave;
    const previo = autos.get(clave);
    if (previo) previo.veces += 1;
    else autos.set(clave, { ...i, veces: 1 });
  }
  return [...autos.values()];
}

export type GrupoHistorial = 'abiertos' | 'espera' | 'cerrados' | null;

/** En qué grupo cae para filtrar. Lo que solo se miró no dice si hoy sigue abierto: queda fuera de los tres. */
export function grupoHistorial(estado: EstadoHistorial): GrupoHistorial {
  if (estado === 'ABIERTO' || estado === 'CON_ACCESO' || estado === 'ACEPTADA') return 'abiertos';
  if (estado === 'EN_REVISION') return 'espera';
  return estado === 'COMPLETADA' ? null : 'cerrados';
}
