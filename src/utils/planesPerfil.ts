/** Reglas de los planes (`data/planes.js`): qué conviene según el tamaño, qué trae cada uno y en qué se diferencian. */
export interface Plan { codigo: string; nombre: string; precio: number; tope: number | null; pronto?: boolean; comision?: number }
export interface Extra { por: number; precio: number; hasta?: number; solo?: string }
export interface PlanServidor { codigo: string; mensualidad: number | string; disponible?: boolean; beneficios?: Record<string, string> }
interface Fila { permiso?: string; valores: unknown[]; en?: (valor: unknown) => string }
interface Medida { clave: string; uno: string; varios: string }
interface Perfil { planes: Plan[]; filas: Fila[]; medida: Medida }

/** Lo que cuesta al mes ese plan para esa cantidad, con adicionales; null si no alcanza. */
export function costoPara(plan: Plan, cantidad: number, extra?: Extra): { total: number; adicional: number } | null {
  if (plan.tope == null || cantidad <= plan.tope) return { total: plan.precio, adicional: 0 };
  // Lo suelto se suma a un plan pagado.
  if (!extra || !plan.precio || (extra.solo && extra.solo !== plan.codigo) || (extra.hasta && cantidad > extra.hasta)) return null;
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

/** Lo que se nombra en la tarjeta de un plan. Con `soloCambios`, desde el segundo, solo lo que mejora frente al anterior. */
export function puntosDe<T extends Fila>(perfil: { filas: T[]; soloCambios?: boolean }, indice: number): { fila: T; valor: unknown }[] {
  return perfil.filas.map((fila) => ({ fila, valor: fila.valores[indice] }))
    // La comisión de una tienda va aparte y en grande.
    .filter(({ fila, valor }) => valor != null && fila.permiso !== 'comision.porcentaje'
      && !(perfil.soloCambios && indice > 0 && valor === fila.valores[indice - 1]));
}

/** Lo que va en grande, en corto: «20 citas», «Autos sin límite». */
const enGrande = (tope: number | null, { uno, varios }: Medida) =>
  (tope == null ? `${varios[0].toUpperCase()}${varios.slice(1)} sin límite` : `${tope.toLocaleString('es-CL')} ${tope === 1 ? uno : varios}`);

/** Lo que trae un plan, en frases cortas para «Mi plan». La comisión se muestra aparte y en grande. `claves`: solo esos permisos. */
export function loQueIncluye({ planes, filas, medida }: Perfil, codigo?: string | null, claves?: string[]): string[] {
  const indice = planes.findIndex((p) => p.codigo === codigo);
  if (indice < 0) return [];
  const { tope } = planes[indice];
  const entra = (clave?: string) => !claves || claves.includes(clave ?? '');
  return [
    ...(tope !== 0 && entra(medida.clave) ? [enGrande(tope, medida)] : []),
    ...puntosDe({ filas }, indice).filter(({ fila }) => fila.en && entra(fila.permiso)).map(({ fila, valor }) => fila.en!(valor)),
  ];
}

/** De un plan, solo lo que mejora frente al anterior: para una lista donde ya se leyó el de antes. */
export function loQueSuma(perfil: Perfil, codigo: string): string[] {
  const antes = new Set(loQueIncluye(perfil, perfil.planes[perfil.planes.findIndex((p) => p.codigo === codigo) - 1]?.codigo));
  return loQueIncluye(perfil, codigo).filter((texto) => !antes.has(texto));
}

/** Lo que el plan mayor tiene y el menor no: `solo` (lo propio) y `cantidades`, lo que ambos traen con un número distinto. */
export function diferenciasEntre({ planes, filas, medida }: Perfil, mayor: string, menor: string): { solo: string[]; cantidades: { mayor: string; menor: string }[] } {
  const [a, b] = [mayor, menor].map((codigo) => planes.findIndex((p) => p.codigo === codigo));
  if (a < 0 || b < 0) return { solo: [], cantidades: [] };
  const grande = { valores: planes.map((p) => (p.tope === 0 ? null : p.tope ?? 'SIN_LIMITE')), en: (v: unknown) => enGrande(typeof v === 'number' ? v : null, medida) };
  const cambian = [grande, ...filas].filter((f) => f.en && f.valores[a] != null && f.valores[a] !== f.valores[b]);
  return {
    solo: cambian.filter((f) => f.valores[b] == null).map((f) => f.en!(f.valores[a])),
    cantidades: cambian.filter((f) => f.valores[b] != null).map((f) => ({ mayor: f.en!(f.valores[a]), menor: f.en!(f.valores[b]) })),
  };
}

/** Para qué sirve un beneficio, como se lee en la tarjeta del plan. */
export function detalleFila(fila: { detalle?: string | ((valor: unknown) => string) }, valor: unknown): string {
  return typeof fila.detalle === 'function' ? fila.detalle(valor) : fila.detalle ?? '';
}

/** El servidor ya vende estos planes, con este precio y al menos este tope. */
export const planesAlDia = (planes: Plan[], servidor: PlanServidor[], claveTope?: string): boolean => planes.every((p) => {
  const s = servidor.find((x) => x.codigo === p.codigo);
  return Boolean(s) && !p.pronto && Number(s!.mensualidad) === p.precio
    && (!claveTope || s!.beneficios?.[claveTope] === (p.tope == null ? 'SIN_LIMITE' : String(p.tope)));
});
