import { planesDe } from '../data/planes';
import { datosInforme } from './datosInforme';
import type { Periodicidad, PlanGarage, UsoPlanGarage } from '../services/garagePlanApi';

export const PLAN_GRATIS = 'GARAGE_BASICO';

type Fila = { nombre: string; valores: unknown[]; pronto?: boolean; en: (valor: unknown) => string };
type PlanDelGarage = { codigo: string; nombre: string; precio: number; tope: number };
type Tabla = { planes: PlanDelGarage[]; filas: Fila[] };

export const esPlanAutomotora = (codigo: string | null | undefined) => Boolean(codigo?.startsWith('AUTOMOTORA_'));
const tabla = (automotora: boolean) => planesDe(automotora ? 'automotora' : 'garage') as unknown as Tabla;
const tablaDe = (codigo: string | null | undefined) => tabla(esPlanAutomotora(codigo));

export const nombrePlanGarage = (codigo: string | null | undefined) =>
  tablaDe(codigo).planes.find((p) => p.codigo === codigo)?.nombre ?? 'Gratis';

const cuantosAutos = (n: number, automotora: boolean) => (automotora ? `${n} autos publicados` : `${n} ${n === 1 ? 'vehículo' : 'vehículos'}`);

/** Lo que trae un plan, de la misma tabla de «Planes y precios». Lo que todavía no existe no se promete al pagar. */
export function beneficiosPlanGarage(codigo: string): string[] {
  const { planes, filas } = tablaDe(codigo);
  const indice = planes.findIndex((p) => p.codigo === codigo);
  if (indice < 0) return [];
  return [
    cuantosAutos(planes[indice].tope, esPlanAutomotora(codigo)),
    ...filas.filter((f) => !f.pronto && f.valores[indice] != null).map((f) => f.en(f.valores[indice])),
  ];
}

const NOMBRES_USO: Record<string, string> = {
  'vehiculos.max': 'Vehículos',
  'repuestin.mes': 'Consultas a Repuestín',
  'viajes.mes': 'Viajes guiados',
  'viajes.km_mes': 'Kilómetros de viajes',
  'autos.max': 'Autos publicados',
  'informes.mes': 'Informes de vehículos',
};

/** Una barra de «Mi plan»: nombre, «3 de 10» y cuánto se llenó (0 a 1). */
export function barraDeUso(uso: UsoPlanGarage) {
  const usado = uso.usado.toLocaleString('es-CL');
  return {
    clave: uso.clave,
    nombre: NOMBRES_USO[uso.clave] ?? uso.clave,
    texto: uso.total == null ? usado : `${usado} de ${uso.total.toLocaleString('es-CL')}`,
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

/** Mientras el servidor no responda no se sabe: ningún auto se muestra en pausa. */
export const estaEnPausa = (plan: Pick<PlanGarage, 'enPausa'> | null, vehiculoId: number) => plan?.enPausa.includes(vehiculoId) ?? false;

/** En pausa porque ya se vendió: lo que falta es traspasarlo, no cambiar de auto. */
export const estaVendido = (plan: Pick<PlanGarage, 'enPausa' | 'vendidos'> | null | undefined, vehiculoId: number) =>
  estaEnPausa(plan ?? null, vehiculoId) && (plan?.vendidos?.includes(vehiculoId) ?? false);

/** Qué decir cuando el servidor frena algo por el plan. La clave viene en el código del error. */
export function avisoDeLimite(clave: string): { detalle: string; filas: string[]; extra?: 'auto' | 'pausa' | 'viajes' | 'consultas' | 'autos' } {
  switch (clave) {
    case 'vehiculos.max':
      return { detalle: '¿Vendiste uno? Márcalo «Vendido» en su aviso y se libera su lugar.', filas: ['Vehículos', 'Valor estimado del auto'], extra: 'auto' };
    case 'autos.max':
      return { detalle: 'Los que pausas o vendes no ocupan espacio.', filas: ['Vehículos', 'Informes de vehículos al mes'], extra: 'autos' };
    case 'informes.mes':
      return { detalle: 'Se renuevan el 1 de cada mes.', filas: ['Informes de vehículos al mes'] };
    case 'vehiculos.pausa':
      return { detalle: 'Puedes ver su historial, comprarle repuestos, venderlo o traspasarlo.', filas: [], extra: 'pausa' };
    case 'viajes.mes':
    case 'viajes.km_mes':
      return { detalle: 'Así sigues viajando con Repuestín.', filas: ['Viajes guiados con costo de combustible, en la app'], extra: 'viajes' };
    case 'venta.avisos':
      return { detalle: 'Para publicar otro, termina un aviso o elige un plan.', filas: ['Vehículos'] };
    case 'valor.estimado':
      return { detalle: 'Mira cuánto vale hoy tu auto.', filas: ['Valor estimado del auto'] };
    case 'repuestin.mes':
      return { detalle: 'Repuestín te sigue respondiendo lo básico y tu Garage sigue gratis.', filas: ['Consultas a Repuestín al mes', 'Valor estimado del auto'], extra: 'consultas' };
    default:
      return { detalle: 'Elige un plan para seguir.', filas: [] };
  }
}

/** El plan que se ofrece al llegar a un límite: el recomendado, o el que sigue a quien ya paga uno. Con el mayor, ninguno. A una automotora sin plan, el primero. */
export function planQueSigue(actual: string | null | undefined, automotora = false): { codigo: string; nombre: string; precio: number; beneficios: (filas: string[]) => string[] } | null {
  const { planes, filas: todas } = tabla(automotora);
  const tiene = planes.findIndex((p) => p.codigo === actual && p.precio > 0);
  const i = tiene >= 0 ? tiene + 1 : automotora ? 0 : 1;
  const plan = planes[i];
  if (!plan) return null;
  // Lo que todavía no existe no se ofrece a cambio de un pago.
  const beneficios = (filas: string[]) => filas.flatMap((nombre) => {
    if (nombre === 'Vehículos') return [cuantosAutos(plan.tope, automotora)];
    const fila = todas.find((f) => f.nombre === nombre);
    return !fila || fila.pronto || fila.valores[i] == null ? [] : [fila.en(fila.valores[i])];
  });
  return { codigo: plan.codigo, nombre: plan.nombre, precio: plan.precio, beneficios };
}
