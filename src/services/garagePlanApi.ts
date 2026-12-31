import { apiRequest } from './appApi';

/** Plan del Garage de la persona (backend `/v1/garage-plan`). La app usa las mismas rutas. */
export type Periodicidad = 'MENSUAL' | 'ANUAL';

/** `anual` null: solo se paga al mes. `lanzamiento`: lo que paga al mes mientras le dure el descuento. */
export type OpcionPlanGarage = { codigo: string; nombre: string; mensual: number; anual: number | null; lanzamiento?: number | null };

/** Lo propio de una automotora: sus días gratis, los cobros con descuento que le tocan o le quedan y su plazo para elegir. */
export type OfertaAutomotora = {
  pruebaDias: number; pruebaAutos: number; pruebaInformes: number; mitadMeses: number;
  pruebaHasta: string | null; montoNormal: number | null; plazoHasta: string | null; autosEnPausa?: number;
};

/** Un cupo: `total` null = sin tope; `unaVez` = no se renueva cada mes; `comprado`: lo que le queda de la Tiendita, ya redactado. */
export type UsoPlanGarage = { clave: string; usado: number; total: number | null; unaVez: boolean; comprado?: string | null };

export type CobroPlanGarage = {
  id: number;
  concepto: 'ACTIVACION' | 'RENOVACION' | 'DIFERENCIA';
  estado: 'PENDIENTE' | 'PAGADO' | 'RECHAZADO' | 'ANULADO';
  monto: number;
  pagadoAt: string | null;
  desde: string | null;
  hasta: string | null;
  documentoTipo: string | null;
  documentoFolio: string | null;
};

export type PlanGarage = {
  enVenta: boolean;
  conLimites: boolean;
  /** El plan que rige hoy, pagado o gratis. Una automotora sin plan no tiene ninguno. */
  planCodigo: string | null;
  estado: 'PENDIENTE' | 'ACTIVA' | 'IMPAGA' | null;
  /** Con valor, la persona tiene un plan contratado. */
  periodicidad: Periodicidad | null;
  proximoMonto: number | null;
  proximoCobro: string | null;
  terminaEl: string | null;
  pendiente: { planCodigo: string; periodicidad: Periodicidad; desde: string } | null;
  tarjetaTipo: string | null;
  tarjetaUltimos4: string | null;
  pagoUrl: string | null;
  plazoHasta: string | null;
  planes: OpcionPlanGarage[];
  usos: UsoPlanGarage[];
  /** Ids de los autos que no caben en el plan. */
  enPausa: number[];
  /** Ids de los autos marcados «Vendido» que aún no se traspasan: no ocupan cupo. */
  vendidos?: number[];
  cobros: CobroPlanGarage[];
  perfil?: 'GARAGE' | 'AUTOMOTORA';
  automotora?: OfertaAutomotora | null;
};

export type CambioPlanGarage = {
  planCodigo: string;
  periodicidad: Periodicidad;
  cargoHoy: number;
  alMomento: boolean;
  desde: string;
  proximoMonto: number;
  proximoCobro: string;
};

const BASE = 'v1/garage-plan';

async function pedir<T>(ruta: string, init: RequestInit | undefined, respaldo: string): Promise<T> {
  const respuesta = await apiRequest(ruta, init, { suppressFriendlyError: true });
  if (!respuesta.ok) {
    const cuerpo = await respuesta.json().catch(() => null);
    throw new Error(cuerpo?.message ? String(cuerpo.message) : respaldo);
  }
  return (await respuesta.json()) as T;
}

const enviar = (cuerpo: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(cuerpo) });

export const obtenerPlanGarage = () => pedir<PlanGarage>(BASE, undefined, 'No pudimos cargar tu plan.');

/** Devuelve la página de Flow donde inscribe su tarjeta; sin `url`, el pago anterior ya quedó resuelto. */
export const contratarPlanGarage = (body: { planCodigo: string; periodicidad: Periodicidad; monto: number; aceptaCondiciones: boolean }) =>
  pedir<{ url: string | null; resultado: string }>(`${BASE}/contratar`, enviar(body), 'No pudimos iniciar el pago.');

export const verCambioPlanGarage = (planCodigo: string, periodicidad: Periodicidad) =>
  pedir<CambioPlanGarage>(`${BASE}/cambio?planCodigo=${encodeURIComponent(planCodigo)}&periodicidad=${periodicidad}`, undefined, 'No pudimos calcular el cambio.');

export const cambiarPlanGarage = (body: { planCodigo: string; periodicidad: Periodicidad; cargoHoy: number }) =>
  pedir<CambioPlanGarage>(`${BASE}/cambio`, enviar(body), 'No pudimos cambiar tu plan.');

export const cambiarTarjetaPlanGarage = () =>
  pedir<{ url: string | null }>(`${BASE}/tarjeta`, enviar({}), 'No pudimos iniciar el cambio de tarjeta.');

/** Sigue con su plan hasta el fin de lo pagado; `motivo`: por qué lo deja. */
export const cancelarPlanGarage = (motivo: string) => pedir<{ terminaEl: string }>(`${BASE}/cancelar`, enviar({ motivo }), 'No pudimos cancelar tu plan.');

export const activarAutoEnPausa = (vehiculoId: number) =>
  pedir<PlanGarage>(`${BASE}/vehiculos/${vehiculoId}/activar`, enviar({}), 'No pudimos cambiar tu auto activo.');

/** Enlace de un solo uso a la boleta de un cobro propio. */
export const urlDocumentoPlanGarage = (cobroId: number) =>
  pedir<{ url: string }>(`${BASE}/cobros/${cobroId}/documento/url`, undefined, 'No pudimos abrir el documento.');
