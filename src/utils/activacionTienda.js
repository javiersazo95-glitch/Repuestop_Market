export function montoCLP(valor) {
  return `$${Math.round(Number(valor || 0)).toLocaleString('es-CL')}`;
}

/** "30 de mayo de 2027" a partir de "2027-05-30", sin correrse de dia por la zona horaria. */
export function fechaLarga(iso) {
  if (!iso) return '';
  const [anio, mes, dia] = String(iso).split('-').map(Number);
  return new Date(anio, mes - 1, dia).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Dias que faltan desde hoy hasta una fecha "2027-05-30"; 0 si ya llego. */
export function diasHasta(iso, hoy = new Date()) {
  if (!iso) return 0;
  const [anio, mes, dia] = String(iso).split('-').map(Number);
  const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return Math.max(0, Math.round((new Date(anio, mes - 1, dia) - inicio) / 86400000));
}

const ESTADOS_COBRO = { PAGADO: 'Pagado', PENDIENTE: 'En proceso', RECHAZADO: 'Sin pagar', ANULADO: 'Anulado' };

/** Cobros para la lista de «Mi plan». Un intento de implementacion rechazado no es una deuda: no se muestra. */
export function historialCobros(cobros = []) {
  return cobros
    .filter((c) => !(c.concepto === 'IMPLEMENTACION' && c.estado === 'RECHAZADO'))
    .map((c, i) => ({
      clave: `${c.concepto}-${c.periodoDesde || c.pagadoAt || i}`,
      concepto: c.concepto === 'IMPLEMENTACION' ? 'Implementación' : 'Mensualidad',
      fecha: c.periodoDesde ? fechaLarga(c.periodoDesde) : c.pagadoAt ? fechaLarga(String(c.pagadoAt).slice(0, 10)) : '',
      monto: montoCLP(c.monto),
      estado: ESTADOS_COBRO[c.estado] || c.estado,
    }));
}
