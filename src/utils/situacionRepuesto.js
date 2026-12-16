import { POCAS_UNIDADES } from './consejosPerfil';

/** 'paused', 'out', 'low' o 'active': los mismos valores del filtro de «Mis repuestos». */
export function situacionRepuesto(producto) {
  const unidades = Number(producto.stock ?? producto.stockDisponible ?? 0);
  if (producto.pausado || producto.isPaused || producto.activo === false) return 'paused';
  if (unidades <= 0) return 'out';
  return unidades <= POCAS_UNIDADES ? 'low' : 'active';
}
