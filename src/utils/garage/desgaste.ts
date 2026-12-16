import type { CompraPieza, EstadoMantencion, GarageMantencion } from '../../services/garageApi';

const GRAVEDAD: Partial<Record<EstadoMantencion, number>> = { VENCIDO: 3, TOCA: 2, PRONTO: 1 };

/** Las piezas con desgaste (vencidas, por tocar o pronto), de la más crítica a la menos. */
export function piezasConDesgaste(mantenciones: GarageMantencion[]): GarageMantencion[] {
  return mantenciones
    .filter((m) => GRAVEDAD[m.estado])
    .sort((a, b) => (GRAVEDAD[b.estado] ?? 0) - (GRAVEDAD[a.estado] ?? 0) || b.porcentaje - a.porcentaje);
}

/** En qué va la compra, en palabras del comprador. */
export function estadoCompraLabel(compra: Pick<CompraPieza, 'estado' | 'tipoEnvio'>): string {
  const retiro = compra.tipoEnvio === 'store_pickup';
  switch (compra.estado) {
    case 'PAGADO':
      return 'Pagado, la tienda aún no lo prepara';
    case 'EN_PREPARACION':
      return 'En preparación';
    case 'ENVIADO':
      return retiro ? 'Listo para retirar' : 'En camino';
    case 'ENTREGADO':
    case 'FINALIZADO':
      return retiro ? 'Retirado' : 'Entregado';
    case 'EN_MEDIACION':
      return 'En mediación';
    default:
      return 'Comprado';
  }
}

/** "6 dic 2026". */
export function fechaCompraLabel(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '';
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return `${fecha.getDate()} ${meses[fecha.getMonth()]} ${fecha.getFullYear()}`;
}

/** El tope de repuestos que el servidor acepta en una cita. */
export const MAX_REPUESTOS_CITA = 10;

export const claveCompra = (c: Pick<CompraPieza, 'pedidoId' | 'proveedorProductoId'>) => `${c.pedidoId}-${c.proveedorProductoId}`;

/** Las compras agrupadas por pedido (un pack), sin repetir el repuesto que sirve a dos piezas. */
export function packsDeCompras(compras: CompraPieza[]): { pedidoId: number; fecha: string; compras: CompraPieza[] }[] {
  const packs = new Map<number, { pedidoId: number; fecha: string; compras: CompraPieza[] }>();
  for (const c of compras) {
    const pack = packs.get(c.pedidoId) ?? { pedidoId: c.pedidoId, fecha: c.fechaCompra, compras: [] };
    if (!pack.compras.some((otra) => claveCompra(otra) === claveCompra(c))) pack.compras.push(c);
    packs.set(c.pedidoId, pack);
  }
  return Array.from(packs.values());
}
