/** Un producto del catálogo, como lo deja el adaptador: solo lo que sirve para promediar. */
export type ProductoConPrecio = { id: string | number; precio?: number | null; soloCotizacion?: boolean };

/** El valor promedio de una pieza en RepuesTop: cada producto una vez, sin los que solo se cotizan. null si nada tiene precio. */
export function promedioPrecios(listas: ProductoConPrecio[][]): { promedio: number; avisos: number } | null {
  const unicos = [...new Map(listas.flat().map((x) => [x.id, x])).values()];
  const precios = unicos.filter((x) => !x.soloCotizacion && (x.precio ?? 0) > 0).map((x) => x.precio as number);
  return precios.length ? { promedio: Math.round(precios.reduce((s, n) => s + n, 0) / precios.length), avisos: precios.length } : null;
}

type PiezaPedida = { id: number; cantidad: number; estado: string };

/** Lo que falta comprar de un diagnóstico abierto y su total estimado con los promedios que ya llegaron. */
export function estimadoDiagnostico(piezas: PiezaPedida[], precios: Record<number, { promedio: number } | null | undefined>, cerrado: boolean) {
  const cuentan = cerrado ? [] : piezas.filter((p) => p.estado === 'PENDIENTE' || p.estado === 'NO_ENCONTRADO');
  const conPrecio = cuentan.filter((p) => precios[p.id]);
  return {
    cuentan,
    calculando: cuentan.some((p) => precios[p.id] === undefined),
    sinPrecio: cuentan.length - conPrecio.length,
    total: conPrecio.length ? conPrecio.reduce((s, p) => s + (precios[p.id] as { promedio: number }).promedio * p.cantidad, 0) : null,
  };
}
