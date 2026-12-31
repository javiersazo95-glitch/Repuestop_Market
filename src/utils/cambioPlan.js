import { fechaLarga, montoCLP } from './activacionTienda';

/** Flow entrega «AmericanExpress» sin espacio. */
export const nombreTarjeta = (tipo) => (tipo === 'AmericanExpress' ? 'Amex' : tipo || 'tarjeta');

/** El último día que alcanza a usar su plan: el servidor entrega el día en que ya no lo tiene. */
export function diaAntes(iso) {
  const [anio, mes, dia] = String(iso).split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia - 1)).toISOString().slice(0, 10);
}

/** El próximo cobro solo se sabe durante el mes sin mensualidad; después `primerCobro` ya pasó. */
const corteDe = (datos) => (datos.estadoSuscripcion === 'PRUEBA' && datos.primerCobro ? fechaLarga(datos.primerCobro) : null);

/**
 * Qué pasa y cuánto se paga al cambiar de plan. Repite lo que hace el servidor: subir rige hoy y cobra la diferencia con lo ya
 * pagado; bajar, desde el próximo cobro. `destino`: { nombre, precio }.
 */
export function explicarCambio({ datos, destino, sube, cargo }) {
  const corte = corteDe(datos);
  const cuando = corte ? `Desde el ${corte}` : 'Desde tu próximo cobro';
  const hasta = corte ? `el ${corte}` : 'tu próximo cobro';
  return {
    intro: sube ? `Pasas al plan ${destino.nombre} hoy mismo.` : `Sigues con ${datos.plan.nombre} hasta ${hasta}. Después pasas a ${destino.nombre}.`,
    filas: [['Hoy pagas', cargo ? montoCLP(cargo) : 'Nada'], [cuando, `${montoCLP(destino.precio)} al mes`]],
    nota: cargo ? 'Es la diferencia con lo que ya pagaste este mes.' : '',
  };
}

/** Qué pasa con la tienda al cancelar: nada se borra. */
export function explicarCancelacion(datos, gratis) {
  const corte = corteDe(datos);
  return {
    intro: datos.estadoSuscripcion === 'IMPAGA' ? 'Tu tienda pasa hoy al plan Gratis y no se cobra lo pendiente.'
      : `Usas ${datos.plan.nombre} hasta ${corte ? `el ${corte}` : 'terminar lo que ya pagaste'}. Después tu tienda sigue en el plan Gratis.`,
    puntos: [
      gratis?.tope && `Quedan a la vista hasta ${gratis.tope.toLocaleString('es-CL')} repuestos. El resto se pausa, no se borra.`,
      'Si vuelves a contratar, pagas la mensualidad ese mismo día y tus repuestos vuelven solos.',
    ].filter(Boolean),
  };
}
