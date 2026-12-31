/** Reglas de los planes aprobados (`data/planes.js`): qué conviene según el tamaño y qué falta activar en el servidor. */
export interface Plan { codigo: string; nombre: string; precio: number; tope: number | null; pronto?: boolean; comision?: number }
export interface Extra { por: number; precio: number; hasta?: number; solo?: string }
export interface PlanServidor { codigo: string; mensualidad: number | string; disponible?: boolean; beneficios?: Record<string, string> }
interface Punto { clave?: string; acepta?: string[]; pronto?: boolean | boolean[] }
interface Fila { permiso?: string; valores: unknown[]; pronto?: unknown; en?: (valor: unknown) => string }
interface Perfil { planes: Plan[]; filas: Fila[]; medida: { varios: string } }

/** Lo que cuesta al mes ese plan para esa cantidad, con adicionales; null si no alcanza. */
export function costoPara(plan: Plan, cantidad: number, extra?: Extra): { total: number; adicional: number } | null {
  if (plan.tope == null || cantidad <= plan.tope) return { total: plan.precio, adicional: 0 };
  if (!extra || (extra.solo && extra.solo !== plan.codigo) || (extra.hasta && cantidad > extra.hasta)) return null;
  const adicional = Math.ceil((cantidad - plan.tope) / extra.por) * extra.precio;
  return { total: plan.precio + adicional, adicional };
}

/** El plan más barato para esa cantidad; si dos cuestan casi lo mismo (1 %), el mayor, que trae más. */
export function planConveniente<T extends Plan>(planes: T[], cantidad: number, extra?: Extra): { plan: T; total: number; adicional: number } | null {
  return planes.reduce<{ plan: T; total: number; adicional: number } | null>((mejor, plan) => {
    const costo = costoPara(plan, cantidad, extra);
    return costo && (!mejor || costo.total <= mejor.total * 1.01) ? { plan, ...costo } : mejor;
  }, null);
}

const entrega = (valorServidor: string | undefined, valor: unknown, acepta?: string[]): boolean => {
  if (acepta) return acepta.includes(valorServidor || '');
  if (valor === true) return valorServidor === 'SI';
  return valorServidor === 'SIN_LIMITE' || Number(valorServidor) >= Number(valor);
};

/** Lo que se nombra en la tarjeta de un plan. Con `soloCambios`, desde el segundo, solo lo que mejora frente al anterior. */
export function puntosDe<T extends Fila>(perfil: { filas: T[]; soloCambios?: boolean }, indice: number): { fila: T; valor: unknown }[] {
  return perfil.filas.map((fila) => ({ fila, valor: fila.valores[indice] }))
    // La comisión de una tienda va aparte y en grande.
    .filter(({ fila, valor }) => valor != null && fila.permiso !== 'comision.porcentaje'
      && !(perfil.soloCambios && indice > 0 && valor === fila.valores[indice - 1]));
}

/** Lo que trae un plan de tienda, en frases cortas para «Mi plan». La comisión se muestra aparte y en grande. */
export function loQueIncluye({ planes, filas, medida }: Perfil, codigo?: string | null): string[] {
  const indice = planes.findIndex((p) => p.codigo === codigo);
  if (indice < 0) return [];
  const { tope } = planes[indice];
  return [
    tope == null ? `${medida.varios[0].toUpperCase()}${medida.varios.slice(1)} sin límite` : `${tope.toLocaleString('es-CL')} ${medida.varios}`,
    ...puntosDe({ filas }, indice).filter(({ fila }) => !fila.pronto && fila.en).map(({ fila, valor }) => fila.en!(valor)),
  ];
}

/** Para qué sirve un beneficio, como se lee en la tarjeta del plan. */
export function detalleFila(fila: { detalle?: string | ((valor: unknown) => string) }, valor: unknown): string {
  return typeof fila.detalle === 'function' ? fila.detalle(valor) : fila.detalle ?? '';
}

/** '' si ya funciona, 'pronto' si falta. */
export function estadoPunto(punto: Punto, valor: unknown, servidor: PlanServidor | undefined, i = 0): '' | 'pronto' {
  if (Array.isArray(punto.pronto) ? punto.pronto[i] : punto.pronto) return 'pronto';
  return punto.clave && !entrega(servidor?.beneficios?.[punto.clave], valor, punto.acepta) ? 'pronto' : '';
}

/** El servidor ya vende estos planes, con este precio y al menos este tope. */
export const planesAlDia = (planes: Plan[], servidor: PlanServidor[], claveTope?: string): boolean => planes.every((p) => {
  const s = servidor.find((x) => x.codigo === p.codigo);
  return Boolean(s) && !p.pronto && Number(s!.mensualidad) === p.precio
    && (!claveTope || s!.beneficios?.[claveTope] === (p.tope == null ? 'SIN_LIMITE' : String(p.tope)));
});
