/** Puestos del inicio que pueden ser pagados: el último queda siempre para una oferta normal. */
export const MAX_PAGADOS = 3;

/** Las ofertas del inicio: primero los repuestos que pagaron («Promocionado»), sin repetirlos, y el resto con las mejores ofertas. */
export function ofertasInicio(pagados, ofertas, total) {
  const arriba = (pagados || []).slice(0, Math.min(MAX_PAGADOS, total - 1)).map((p) => ({ ...p, pagado: true }));
  const ids = new Set(arriba.map((p) => String(p.id)));
  return [...arriba, ...(ofertas || []).filter((p) => !ids.has(String(p.id)))].slice(0, total);
}
