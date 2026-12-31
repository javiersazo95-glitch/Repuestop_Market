import { useSyncExternalStore } from 'react';

import type { AutoFlota, PendientesAutomotora } from '../services/automotoraApi';
import type { StatusTone } from './garage/base';
import { bodyKindFromCarroceria, type BodyKind } from './garage/garage';
import { estadoGeneral } from './garage/invitado';

/**
 * Modo automotora. La cuenta de automotora es una cuenta de comprador (rol BUYER) con expediente propio: no es un rol
 * nuevo. Está enfocada solo en vender y comprar vehículos: no compra repuestos, no encarga, no registra fallas ni
 * agenda talleres. El servidor lo exige igual; aquí la app le quita esos caminos.
 */

type SesionMinima = { isLoggedIn: boolean; role?: string | null; dealerId?: number | null; dealerStatus?: string | null };

/** Lo es desde que se registra, en cualquier estado del expediente. */
export function esCuentaAutomotora(session: SesionMinima | null | undefined): boolean {
  return !!session && session.isLoggedIn && session.role === 'BUYER' && !!session.dealerId;
}

/** Solo aprobada publica sus vehículos. */
export function automotoraAprobada(session: SesionMinima | null | undefined): boolean {
  return esCuentaAutomotora(session) && session?.dealerStatus === 'APROBADO';
}

/**
 * Lo que una automotora no usa en la web: carro, pago, repuestos, tiendas, talleres y ofertas, y las pestañas de la cuenta
 * que son del auto de una persona.
 */
const RUTAS_PROHIBIDAS = /^\/(carrito|checkout|compra-exitosa|repuestos|repuestos-por-patente|tiendas|talleres|subastas|fallas)(\/|$)/;
const GARAGE_PROHIBIDO = /^\/garage\/(?:\d+\/(?:repuestin|viaje|compras|mantencion)|consejos)(\/|$)/;

export function rutaProhibidaAutomotora(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return RUTAS_PROHIBIDAS.test(pathname) || GARAGE_PROHIBIDO.test(pathname);
}

/** Lo usado de un cupo: «2 de 8», o solo lo usado si el plan no tiene tope. */
export const cupoTexto = (usado: number, max?: number | null) => (max == null ? `${usado}` : `${usado} de ${max}`);
/** Lo que se dice al llegar al tope del plan. Sin autos en el plan no hay tope que contar. */
export const mensajeCupo = (max: number | null | undefined, donde: string) => (max ? `Tu plan incluye ${max === 1 ? '1 vehículo' : `${max} vehículos`} ${donde}.` : undefined);
export const cupoLleno = (usado: number, max?: number | null) => max != null && usado >= max;

/** Del detalle de un vehículo del Garage, lo que sirve a quien lo tiene para vender. */
export const FUNCIONES_GARAGE_AUTOMOTORA = ['inspeccion', 'documentos', 'historial', 'llave', 'vender'] as const;

// ------------------------------------------------------------------ pendientes (contador de la Bandeja)

const SIN_PENDIENTES: PendientesAutomotora = { preguntas: 0, ofertas: 0, mensajes: 0, comoInteresado: 0 };
let pendientes: PendientesAutomotora = SIN_PENDIENTES;
const oyentes = new Set<() => void>();

/** El layout raíz los deja aquí cada vez que consulta el estado; la pestaña Bandeja y el Panel los leen. */
export function setPendientesAutomotora(nuevos: PendientesAutomotora | null) {
  const n = nuevos ?? SIN_PENDIENTES;
  if (n.preguntas === pendientes.preguntas && n.ofertas === pendientes.ofertas && n.mensajes === pendientes.mensajes
    && n.comoInteresado === pendientes.comoInteresado) {
    return;
  }
  pendientes = n;
  oyentes.forEach((avisar) => avisar());
}

export function usePendientesAutomotora(): PendientesAutomotora {
  return useSyncExternalStore(
    (avisar) => {
      oyentes.add(avisar);
      return () => oyentes.delete(avisar);
    },
    () => pendientes,
    () => pendientes,
  );
}

export function totalPendientesAutomotora(p: PendientesAutomotora): number {
  return p.preguntas + p.ofertas + p.mensajes + p.comoInteresado;
}

/** "23 días", "1 día", "Hoy": el tiempo que lleva publicado un aviso. */
export function diasPublicadoTexto(dias: number): string {
  if (dias <= 0) return 'Hoy';
  return dias === 1 ? '1 día' : `${dias} días`;
}

// ------------------------------------------------------------------ ficha corta de la flota (Panel)

const CARROCERIA: Record<BodyKind, string> = {
  sedan: 'Sedán',
  hatchback: 'Hatchback',
  suv: 'SUV',
  pickup: 'Camioneta',
  van: 'Van',
  moto: 'Moto',
};

/** "2.0" del motor del aviso o, si no lo dice, de la versión ("2.0 GLS"). Nada si ninguno trae la cilindrada. */
export function cilindradaDe(motor: string | null | undefined, version: string | null | undefined): string | null {
  for (const texto of [motor, version]) {
    const hallazgo = /\b(\d\.\d)\b/.exec(texto ?? '');
    if (hallazgo) return hallazgo[1];
  }
  return null;
}

/** "2022 · 2.0 · Gasolina · SUV", saltando lo que falta. */
export function fichaCortaFlota(auto: Pick<AutoFlota, 'anio' | 'motor' | 'version' | 'combustible' | 'carroceria'>): string {
  return [
    auto.anio ? String(auto.anio) : null,
    cilindradaDe(auto.motor, auto.version),
    auto.combustible,
    auto.carroceria ? CARROCERIA[bodyKindFromCarroceria(auto.carroceria)] : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** "Hyundai Tucson 2022" → "Hyundai Tucson" cuando el año es el del vehículo (va aparte, en la ficha corta). */
export function tituloSinAnio(titulo: string, anio: number | null | undefined): string {
  if (!anio) return titulo;
  const sin = titulo.replace(new RegExp(`\\s+${anio}$`), '').trim();
  return sin || titulo;
}

/** "8.540" y, desde 100 mil, "123 mil": las cifras de la tarjeta del Panel caben en una columna. */
export function cifraCorta(n: number): string {
  if (n >= 100_000) return `${(n / 1000).toLocaleString('es-CL', { maximumFractionDigits: 0 })} mil`;
  return n.toLocaleString('es-CL');
}

/** La salud del Garage en el sello de la tarjeta: los mismos cortes del Garage, con el rojo dicho entero. */
export function selloSalud(puntaje: number | null): { label: string; tone: StatusTone } | null {
  if (puntaje == null) return null;
  const e = estadoGeneral(puntaje);
  return { label: e.tone === 'red' ? 'Requiere atención' : e.label, tone: e.tone };
}
