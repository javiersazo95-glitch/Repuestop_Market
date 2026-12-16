const HORA = 3_600_000;

export const dinero = (valor) => (valor == null ? '—' : `$${Math.round(Number(valor) || 0).toLocaleString('es-CL')}`);

/** «2 días 4 h», «5 h 20 min»: lo que falta para que cierre. */
export function cuantoQueda(ms) {
  const minutos = Math.max(0, Math.floor(ms / 60000));
  const dias = Math.floor(minutos / 1440);
  const horas = Math.floor((minutos % 1440) / 60);
  return dias > 0 ? `${dias} ${dias === 1 ? 'día' : 'días'} ${horas} h` : `${horas} h ${minutos % 60} min`;
}

/**
 * En qué va un encargo camino a la compra. `clave`: 'porPagar', 'abierto', 'comprado' o 'cerrado'. Puede seguir `abierto` para
 * los repuestos que falten aunque ya se haya aceptado una oferta.
 */
export function etapaEncargo(encargo, ahora) {
  const queda = new Date(encargo.fechaLimite).getTime() - ahora;
  const abierto = encargo.estado === 'ACTIVA' && queda > 0;
  const aceptadas = encargo.ofertasAceptadas || 0;
  const pagadas = encargo.ofertasPagadas || 0;
  const base = { abierto, queda, aceptadas, pagadas };
  if (aceptadas > pagadas) return { ...base, clave: 'porPagar', texto: 'Por pagar', tono: 'ambar' };
  if (abierto) return { ...base, clave: 'abierto', texto: queda < HORA ? 'Está por cerrar' : 'Recibiendo ofertas', tono: queda < HORA ? 'ambar' : 'azul' };
  if (aceptadas > 0) return { ...base, clave: 'comprado', texto: 'Comprado', tono: 'verde' };
  return { ...base, clave: 'cerrado', texto: encargo.estado === 'CANCELADA' ? 'Cancelado' : 'Cerró sin compra', tono: 'gris' };
}

/** Estados de la oferta de una tienda que todavía compiten. */
export const OFERTA_EN_CURSO = ['ENVIADA', 'REVISADA', 'PARCIALMENTE_SUPERADA'];

/** Los avisos del servidor dicen «la necesidad de compra»; aquí siempre es «el encargo». */
export const decirEncargo = (texto) => texto?.replace(/\b(l)a necesidad de compra/gi, (_, l) => (l === 'L' ? 'El encargo' : 'el encargo'));
