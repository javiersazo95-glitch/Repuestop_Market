import { fechaLarga } from './activacionTienda';

/**
 * La corona de Tienda Fundadora, que no vence y no cambia la comisión. `founder` es otra cosa: el 0 % que conservan hasta su fecha
 * las tiendas que ya lo tenían, y lo usan las calculadoras. Un servidor anterior no manda `founderBadge`.
 */
export const esFundadora = (tienda) => Boolean(tienda?.founderBadge ?? tienda?.founder);

/** El último día en que la tienda no paga comisión, en palabras; vacío si ya no lo tiene. */
export const sinComisionHasta = (tienda, ahora = new Date()) =>
  (tienda?.founder && tienda.founderUntil && new Date(tienda.founderUntil) > ahora ? fechaLarga(tienda.founderUntil) : '');
