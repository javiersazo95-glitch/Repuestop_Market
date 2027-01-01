import { planesDe } from '../data/planes';
import { datosInforme } from './datosInforme';
import { loQueIncluye } from './planesPerfil';
import type { Periodicidad, PlanGarage, UsoPlanGarage } from '../services/garagePlanApi';

export const PLAN_GRATIS = 'GARAGE_BASICO';

export const esPlanAutomotora = (codigo: string | null | undefined) => Boolean(codigo?.startsWith('AUTOMOTORA_'));
const tabla = (automotora: boolean) => planesDe(automotora ? 'automotora' : 'garage') as unknown as Parameters<typeof loQueIncluye>[0];
const tablaDe = (codigo: string | null | undefined) => tabla(esPlanAutomotora(codigo));

export const nombrePlanGarage = (codigo: string | null | undefined) =>
  tablaDe(codigo).planes.find((p) => p.codigo === codigo)?.nombre ?? 'Gratis';

/** Lo que trae un plan, de la misma tabla de «Planes y precios». `claves`: solo esos permisos. */
export const beneficiosPlanGarage = (codigo: string, claves?: string[]): string[] => loQueIncluye(tablaDe(codigo), codigo, claves);

/** El Gratis del comprador no trae nada del Garage: dice lo que igual puede hacer. */
export const queTraePlanGarage = (codigo: string): string[] => {
  const suyos = beneficiosPlanGarage(codigo);
  return suyos.length ? suyos : planesDe('garage').enTodos ?? [];
};

const NOMBRES_USO: Record<string, string> = {
  'vehiculos.max': 'Autos en tu Garage',
  'venta.avisos': 'Autos a la venta',
  'informes.autos_mes': 'Autos nuevos revisados',
  'repuestin.mes': 'Consultas a Repuestín',
  'viajes.mes': 'Viajes guiados',
  'viajes.km_mes': 'Kilómetros de viajes',
  'autos.max': 'Autos publicados',
  'informes.mes': 'Informes de vehículos',
  'flota.max': 'Vehículos en tu flota',
  'garage.consultas_mes': 'Consultas a Garage',
};

/** Una barra de «Mi plan»: nombre, «Te quedan 7 de 10», igual que los contadores, y cuánto se llenó (0 a 1). */
export function barraDeUso(uso: UsoPlanGarage) {
  const quedan = uso.total == null ? 0 : Math.max(0, uso.total - uso.usado);
  return {
    clave: uso.clave,
    nombre: NOMBRES_USO[uso.clave] ?? uso.clave,
    texto: uso.total == null ? uso.usado.toLocaleString('es-CL') : uso.total === 0 ? 'No incluido' : `${quedan === 1 ? 'Te queda' : 'Te quedan'} ${quedan.toLocaleString('es-CL')} de ${uso.total.toLocaleString('es-CL')}`,
    avance: !uso.total ? 0 : Math.min(1, uso.usado / uso.total),
    comprado: uso.comprado ?? null,
  };
}

/** El próximo cobro de quien contrata hoy, igual que lo calcula el servidor (31 de enero + 1 mes = 28 de febrero). */
export function proximoCobroDesde(hoy: Date, periodicidad: Periodicidad): string {
  const meses = periodicidad === 'ANUAL' ? 12 : 1;
  const ultimo = new Date(hoy.getFullYear(), hoy.getMonth() + meses + 1, 0).getDate();
  const fecha = new Date(hoy.getFullYear(), hoy.getMonth() + meses, Math.min(hoy.getDate(), ultimo));
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

/** Los autos en pausa porque no caben en el plan o, en la prueba de una automotora, en sus días gratis; vacío si caben todos. */
export const avisoSinCupo = (n: number | undefined, enPrueba = false) => {
  const donde = enPrueba ? 'tus días gratis' : 'tu plan';
  return !n ? '' : n === 1 ? `1 auto quedó en pausa porque no cabe en ${donde}.` : `${n} autos quedaron en pausa porque no caben en ${donde}.`;
};

const isoDe = (fecha: Date) => `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
const sumarDias = (iso: string, dias: number) => {
  const [anio, mes, dia] = iso.slice(0, 10).split('-').map(Number);
  return isoDe(new Date(anio, mes - 1, dia + dias));
};

/** El último día que alcanza a usar el plan: el servidor entrega el día en que ya no lo tiene. */
export const ultimoDia = (terminaEl: string) => sumarDias(terminaEl, -1);

/** La automotora sigue en sus días gratis, aunque ya haya cancelado: manda el tope de la prueba y no el de su plan. */
export const enDiasGratis = (plan: Pick<PlanGarage, 'planCodigo' | 'automotora'> | null | undefined, hoy = new Date()) =>
  !!plan?.planCodigo && (plan.automotora?.pruebaHasta ?? '') >= isoDe(hoy);

/**
 * En los días gratis de una automotora el tope es el mismo con cualquier plan: subir de plan no suma autos todavía. Entrega
 * desde cuándo rige su plan completo; vacío fuera de los días gratis o si ya lo canceló.
 */
export function planCompletoDesde(plan: Pick<PlanGarage, 'planCodigo' | 'automotora' | 'terminaEl'> | null | undefined, hoy = new Date()): string {
  const hasta = plan?.automotora?.pruebaHasta;
  return !hasta || plan?.terminaEl || !enDiasGratis(plan, hoy) ? '' : sumarDias(hasta, 1);
}

/** «10 autos y 1 informe»: lo que se usa en los días gratis de una automotora. Los informes, solo si se pueden pedir. */
export const cupoDePrueba = ({ pruebaAutos, pruebaInformes }: { pruebaAutos: number; pruebaInformes: number }) =>
  `${pruebaAutos} autos${datosInforme().informe ? ` y ${pruebaInformes === 1 ? '1 informe' : `${pruebaInformes} informes`}` : ''}`;

/** Un día después de N días gratis: cuándo cobra por primera vez a quien contrata hoy. */
export function primerCobroTras(hoy: Date, dias: number): string {
  const fecha = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + dias);
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

export const AUTO_EN_PAUSA = 'Este auto está en pausa: no cabe en tu plan.';

/** Mientras el servidor no responda no se sabe: ningún auto se muestra en pausa. */
export const estaEnPausa = (plan: Pick<PlanGarage, 'enPausa'> | null, vehiculoId: number) => plan?.enPausa.includes(vehiculoId) ?? false;

/** En pausa porque ya se vendió: lo que falta es traspasarlo, no cambiar de auto. */
export const estaVendido = (plan: Pick<PlanGarage, 'enPausa' | 'vendidos'> | null | undefined, vehiculoId: number) =>
  estaEnPausa(plan ?? null, vehiculoId) && (plan?.vendidos?.includes(vehiculoId) ?? false);

/** El plan que sigue al que tiene, para «Cambiar de plan»: al que no paga, el recomendado, y a una automotora, el primero. Con el mayor, ninguno. */
export function planQueSigue(actual: string | null | undefined, automotora = false) {
  const pagados = tabla(automotora).planes.filter((p) => p.precio > 0);
  return pagados[pagados.findIndex((p) => p.codigo === actual) + 1] ?? null;
}

type ComoSeguir = { detalle?: string; extra?: string; permiso?: string };
/**
 * Qué decir y qué se puede sumar suelto cuando el servidor frena algo por el plan. `extra`: el botón de la Tiendita. `permiso`:
 * el que se ofrece cuando lo frenado no es uno (un auto en pausa).
 */
const COMO_SEGUIR: Record<string, ComoSeguir> = {
  'vehiculos.max': { detalle: '¿Vendiste uno? Márcalo «Vendido» en su aviso y se libera su lugar.', extra: 'Solo sumar un auto' },
  'vehiculos.pausa': { detalle: 'Puedes ver su historial, comprarle repuestos, venderlo o traspasarlo.', permiso: 'vehiculos.max' },
  'autos.max': { detalle: 'Los que pausas o vendes no ocupan espacio.', extra: 'Sumar 5 autos' },
  'informes.mes': { detalle: 'Se renuevan el 1 de cada mes.' },
  'viajes.mes': { detalle: 'Así sigues viajando con Repuestín.', extra: 'Sumar 5 viajes' },
  'viajes.km_mes': { detalle: 'Así sigues viajando con Repuestín.', extra: 'Sumar 5 viajes' },
  'venta.avisos': { detalle: 'Para publicar otro, termina un aviso o elige un plan.' },
  'repuestin.mes': { detalle: 'Repuestín te sigue respondiendo lo básico.', extra: 'Sumar 50 consultas' },
  'citas.max_mes': { extra: 'Sumar 10 citas' },
};
export const comoSeguir = (clave: string): ComoSeguir => COMO_SEGUIR[clave] ?? {};

const YA_AVISADO = 'rt-plan-consultas';
/** Quedarse sin consultas se avisa una vez al día: Repuestín sigue respondiendo lo básico. Lo demás, siempre. */
export function tocaAvisar(clave: string): boolean {
  if (clave !== 'repuestin.mes') return true;
  const hoy = new Date().toDateString();
  try {
    if (localStorage.getItem(YA_AVISADO) === hoy) return false;
    localStorage.setItem(YA_AVISADO, hoy);
  } catch { /* navegación privada: se avisa igual */ }
  return true;
}

/** El mes que viene, cuando se renuevan los cupos. */
export const proximoMes = (hoy = new Date()) => new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1).toLocaleDateString('es-CL', { month: 'long' });
