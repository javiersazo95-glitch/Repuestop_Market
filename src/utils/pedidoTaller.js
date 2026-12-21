/**
 * El pedido del taller dentro del catálogo (como `use-catalogo-diagnostico` de la app). Al buscar una pieza de un
 * diagnóstico queda guardado qué pieza se busca y qué había en el carro: lo que se agregue al carro mientras tanto es
 * lo elegido para esa pieza, y se une a ella (`VINCULAR`). Así el diagnóstico sabe qué se compró y el pago ofrece
 * mandarlo directo al taller.
 */
const CLAVE = 'repuestop_pedido_taller';
/** Pasado este tiempo, lo que se agregue al carro ya no se toma como elegido para la pieza. */
export const VIGENCIA_MS = 2 * 60 * 60 * 1000;

// Fuera del navegador (pruebas, render del servidor) queda en memoria.
const memoria = new Map();
const enMemoria = { getItem: (k) => memoria.get(k) ?? null, setItem: (k, v) => memoria.set(k, v), removeItem: (k) => memoria.delete(k) };
const almacen = () => (typeof window !== 'undefined' && window.sessionStorage ? window.sessionStorage : enMemoria);

export function leerPedido(ahora = Date.now()) {
  try {
    const pedido = JSON.parse(almacen().getItem(CLAVE) || 'null');
    if (!pedido?.diagnosticoId || !pedido?.itemId) return null;
    if (ahora - Number(pedido.desde || 0) > VIGENCIA_MS) { terminarPedido(); return null; }
    return pedido;
  } catch {
    return null;
  }
}

/** Empieza (o sigue) la búsqueda de una pieza. `enCarro`: los productos que ya estaban, que no cuentan. */
export function iniciarPedido({ diagnosticoId, itemId, taller = '', pieza = '' }, enCarro = [], ahora = Date.now()) {
  const actual = leerPedido(ahora);
  if (actual && String(actual.diagnosticoId) === String(diagnosticoId) && String(actual.itemId) === String(itemId)) return actual;
  const pedido = { diagnosticoId: Number(diagnosticoId), itemId: Number(itemId), taller, pieza, enCarro: enCarro.map(String), desde: ahora };
  almacen().setItem(CLAVE, JSON.stringify(pedido));
  return pedido;
}

export function terminarPedido() {
  almacen().removeItem(CLAVE);
}

/** Los productos que llegaron al carro después de empezar a buscar la pieza. */
export function nuevosEnCarro(pedido, idsEnCarro) {
  if (!pedido) return [];
  const antes = new Set((pedido.enCarro || []).map(String));
  return (idsEnCarro || []).map(String).filter((id) => id && !antes.has(id));
}

/** Lee del catálogo la pieza que viene en la dirección (`diagnostico` y `pieza`). */
export function piezaDeLaRuta(params) {
  const diagnosticoId = Number(params?.get?.('diagnostico'));
  const itemId = Number(params?.get?.('pieza'));
  return diagnosticoId > 0 && itemId > 0 ? { diagnosticoId, itemId } : null;
}
