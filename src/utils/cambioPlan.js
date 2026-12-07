import { fechaLarga, montoCLP } from './activacionTienda';

/**
 * Lo que se le dice a la tienda antes de cambiar de plan: qué pasa y cuánto paga en cada momento. Repite lo que
 * hace el servidor: subir rige hoy; bajar, desde el próximo cobro; y mientras no hay mensualidad se cobra cada
 * mes solo lo que el plan cuesta sobre el Básico.
 */
export function explicarCambio({ datos, destino, base, sube, cargo }) {
  const precio = `${montoCLP(destino.mensualidad)} al mes`;
  const conPeriodo = datos.estadoSuscripcion === 'PRUEBA' && Boolean(datos.primerCobro) && base != null;
  const fin = conPeriodo ? fechaLarga(datos.primerCobro) : null;
  const rebajado = conPeriodo ? destino.mensualidad - base : 0;
  const filas = [['Hoy pagas', cargo ? montoCLP(cargo) : 'Nada']];

  if (sube) {
    if (conPeriodo && cargo) filas.push([`Cada mes hasta el ${fin}`, montoCLP(rebajado)], [`Desde el ${fin}`, precio]);
    else filas.push(['Desde tu próximo cobro', precio]);
    return { intro: `Pasas al plan ${destino.nombre} hoy mismo.`, filas };
  }

  // Al bajar, el plan actual dura hasta el próximo cobro: la próxima diferencia o la primera mensualidad.
  const corte = conPeriodo ? datos.diferencia?.proximoCobro || datos.primerCobro : null;
  const hasta = corte ? `el ${fechaLarga(corte)}` : 'tu próximo cobro';
  if (corte && corte < datos.primerCobro) {
    filas.push(rebajado > 0 ? [`Cada mes desde ${hasta}`, montoCLP(rebajado)] : [`Desde ${hasta}`, 'Sin mensualidad'], [`Desde el ${fin}`, precio]);
  } else {
    filas.push([`Desde ${hasta}`, precio]);
  }
  return { intro: `Sigues con ${datos.plan.nombre} hasta ${hasta}. Después pasas a ${destino.nombre}.`, filas };
}
