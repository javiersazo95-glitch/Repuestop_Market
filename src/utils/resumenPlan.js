import { diasHasta, fechaLarga, montoCLP } from './activacionTienda';
import { nombrePlanGarage, ultimoDia } from './planGarage';
import { PLAN_TIENDA_GRATIS } from './planesTienda';

/**
 * Lo primero que dice «Mi plan» y el chip del perfil, igual en los cuatro perfiles: qué plan es, cómo está, hasta cuándo, cuánto
 * vale y el último pago. Las fechas y los montos los calcula el servidor. La app usa las mismas reglas.
 *
 * `titulo` · `marca`: { texto, tono } · `precio`: { monto, cada }, nulo si no paga mensualidad o sin definir si no se sabe · `fecha`: { etiqueta, valor,
 * detalle } · `dias`: los que faltan, nulo si no hay una fecha que contar · `textoDias` · `ultimo`: { monto, fecha }, nulo si no
 * ha pagado · `nota` y `aviso`: una frase más, o vacío · `corto`: lo que va en el chip después del nombre.
 */
const armar = ({ dia, esPlazo, ...datos }, hoy) => {
  const dias = dia ? diasHasta(dia, hoy) : null;
  const textoDias = dias == null ? '' : dias > 0 ? `${dias} ${dias === 1 ? 'día' : 'días'}` : esPlazo ? 'Último día' : 'Es hoy';
  return { ...datos, dias, textoDias, corto: datos.corto ?? (dias === 0 ? (esPlazo ? 'último día' : 'hoy') : textoDias) };
};

const al = (etiqueta, dia, detalle = '') => ({ fecha: { etiqueta, valor: fechaLarga(dia), detalle }, dia });
const cobra = (monto) => (monto == null ? '' : Number(monto) > 0 ? `Se cobran ${montoCLP(monto)}` : 'Ese día no pagas nada');

const ACTIVO = { texto: 'Activo', tono: 'verde' };
const POR_PAGAR = { texto: 'Por pagar', tono: 'rojo' };
const CANCELADO = { texto: 'Cancelado', tono: 'ambar' };
const EN_PAUSA = { texto: 'En pausa', tono: 'gris' };
const EN_BAJA = { texto: 'Baja en curso', tono: 'ambar' };
const SIN_COBRO = { fecha: { etiqueta: 'Próximo cobro', valor: 'No hay', detalle: '' } };
const PROCESANDO = { fecha: { etiqueta: 'Próximo cobro', valor: 'Estamos procesando tu renovación', detalle: '' }, corto: '' };
const NO_VENCE = { fecha: { etiqueta: 'Vencimiento', valor: 'No vence', detalle: '' } };

/** El pago más reciente que sí se hizo. */
function ultimoPago(cobros = []) {
  const cuando = (c) => c.pagadoAt || c.periodoDesde || c.desde || '';
  const pagados = cobros.filter((c) => c.estado === 'PAGADO' && Number(c.monto) > 0);
  const ultimo = pagados.sort((a, b) => Date.parse(cuando(b)) - Date.parse(cuando(a)))[0];
  return ultimo ? { monto: montoCLP(ultimo.monto), fecha: fechaLarga(cuando(ultimo)) } : null;
}

const conPlazo = (plazo) => (plazo ? { ...al('Paga hasta el', plazo), esPlazo: true } : { fecha: { etiqueta: 'Plazo para pagar', valor: 'Terminó', detalle: '' } });

/**
 * Con el plan andando. `primero`: el día de la primera mensualidad, solo durante el primer mes. Un cobro anterior a la fecha que se
 * muestra (la diferencia por un plan mayor) va en la nota. `cambio`: { nombre, desde } y, si paga por otro periodo, `etiqueta` y `por`.
 */
function andando({ proximo, monto, normal, primero, cambio, cobro = 'Se renueva el' }) {
  if (!proximo) return PROCESANDO;
  const enPrimerMes = primero && primero >= proximo;
  const base = cambio ? al(cambio.etiqueta || `Pasas al plan ${cambio.nombre} el`, cambio.desde) : enPrimerMes ? al('Primera mensualidad el', primero) : al(cobro, proximo);
  const antes = proximo < base.dia;
  base.fecha.detalle = cobra(antes ? normal : monto) + (cambio?.por && Number(monto) > 0 ? ` por ${cambio.por}` : '');
  return { ...base, nota: antes ? `Antes, el ${fechaLarga(proximo)}, se cobran ${montoCLP(monto)} por la diferencia de plan.` : '' };
}

/** Quien no paga un plan, en cualquier perfil. */
export const resumenGratis = (ultimo = null) => armar({ titulo: 'Plan Gratis', marca: ACTIVO, precio: null, ultimo, ...NO_VENCE });

/** `datos`: la activación de la tienda. `planDe(codigo)`: el plan de lista, para decir su precio cuando ya pidió bajar a otro. */
export function resumenTienda(datos, { planDe, hoy } = {}) {
  const ultimo = ultimoPago(datos.cobros);
  const { plan, estadoSuscripcion: estado, planPendiente: pendiente } = datos;
  if (datos.modelo === 'LEGADO') {
    return armar({
      titulo: datos.finGratis ? 'Sigues con tus condiciones de hoy' : 'Tu tienda no tiene mensualidad', marca: null, precio: null, ultimo,
      ...(datos.finGratis ? { ...al('Sigues igual hasta el', datos.finGratis), esPlazo: true } : NO_VENCE),
    }, hoy);
  }
  if (!datos.bajaEnCurso && !estado) return resumenGratis(ultimo);
  const cancelado = pendiente?.codigo === PLAN_TIENDA_GRATIS;
  // Con una bajada pedida, el monto del plan ya es el del que viene.
  const suyo = pendiente && !cancelado ? planDe?.(plan.codigo)?.precio ?? plan.mensualidadMonto : plan.mensualidadMonto;
  const comun = { titulo: `Plan ${plan.nombre}`, precio: Number(suyo) > 0 ? { monto: montoCLP(suyo), cada: 'al mes' } : null, ultimo };
  if (estado === 'IMPAGA') {
    return armar({
      ...comun, marca: POR_PAGAR, corto: 'pago pendiente', ...conPlazo(datos.plazoHasta),
      aviso: datos.plazoHasta ? 'Si no pagas en ese plazo, tu tienda pasa al plan Gratis.' : 'Terminó tu plazo para pagar: tu tienda pasa al plan Gratis.',
    }, hoy);
  }
  if (datos.bajaEnCurso) {
    return armar({
      ...comun, marca: EN_BAJA, corto: 'baja en curso',
      ...(datos.proximoCobro ? { fecha: al('Próximo cobro', datos.proximoCobro, cobra(datos.proximoMonto)).fecha, nota: 'Ese cobro no se hace si entregas todos tus pedidos antes de esa fecha.' } : SIN_COBRO),
    }, hoy);
  }
  if (estado === 'PAUSADA') return armar({ ...comun, marca: EN_PAUSA, corto: 'en pausa', ...SIN_COBRO, aviso: 'Mientras tu cuenta esté desactivada o suspendida no se te cobra la mensualidad.' }, hoy);
  if (cancelado) return armar({ ...comun, marca: CANCELADO, ...al('Lo usas hasta el', ultimoDia(pendiente.desde)), esPlazo: true }, hoy);
  return armar({
    ...comun, marca: ACTIVO,
    ...andando({ proximo: datos.proximoCobro, monto: datos.proximoMonto, normal: plan.mensualidadMonto, primero: estado === 'PRUEBA' && datos.primerCobro, cambio: pendiente }),
  }, hoy);
}

/** `datos`: la suscripción del taller ya contratada. */
export function resumenTaller(datos, { hoy } = {}) {
  const planDe = (codigo) => (datos.planes || []).find((p) => p.codigo === codigo);
  const suyo = planDe(datos.planCodigo);
  const pendiente = datos.planPendiente && { nombre: planDe(datos.planPendiente)?.nombre ?? 'nuevo', desde: datos.planPendienteDesde };
  const mensualidad = (pendiente && suyo?.mensualidad) || datos.plan.mensualidadMonto;
  const comun = { titulo: suyo ? `Plan ${suyo.nombre}` : 'Plan de tu taller', precio: { monto: montoCLP(mensualidad), cada: 'al mes' }, ultimo: ultimoPago(datos.cobros) };
  const estado = datos.estadoSuscripcion;
  if (estado === 'IMPAGA') {
    return armar({
      ...comun, marca: POR_PAGAR, corto: 'pago pendiente', ...conPlazo(datos.plazoHasta),
      aviso: datos.plazoHasta ? 'Paga o cambia tu tarjeta en ese plazo para conservar tu plan. Si no, pasas al Gratis.'
        : 'Tu taller está en el Gratis. Paga tu mensualidad o cambia tu tarjeta para recuperar tu plan.',
    }, hoy);
  }
  if (estado === 'PAUSADA') return armar({ ...comun, marca: EN_PAUSA, corto: 'en pausa', ...SIN_COBRO, aviso: 'Tu cuenta está desactivada: no se cobra ni apareces en el buscador. Al reactivarla, el plan sigue solo.' }, hoy);
  if (datos.terminaEl) return armar({ ...comun, marca: CANCELADO, ...al('Lo usas hasta el', ultimoDia(datos.terminaEl)), esPlazo: true }, hoy);
  return armar({
    ...comun, marca: ACTIVO,
    ...andando({ proximo: datos.proximoCobro, monto: datos.proximoMonto, normal: datos.plan.mensualidadMonto, primero: estado === 'PRUEBA' && datos.primerCobro, cambio: pendiente }),
  }, hoy);
}

/** `datos`: el plan del Garage o de la automotora, contratado (`periodicidad`) o el Gratis. */
export function resumenGarage(datos, { hoy } = {}) {
  const titulo = `Plan ${nombrePlanGarage(datos.planCodigo)}`;
  const ultimo = ultimoPago(datos.cobros);
  if (datos.periodicidad == null) return armar({ titulo, marca: ACTIVO, precio: null, ultimo, ...NO_VENCE }, hoy);
  const anual = datos.periodicidad === 'ANUAL';
  const { pruebaHasta, mitadMeses, montoNormal } = datos.automotora || {};
  const lista = datos.planes?.find((p) => p.codigo === datos.planCodigo);
  // Con un cambio pedido, el próximo monto ya es el del plan que viene, y sigue así si después canceló: el suyo es el que aceptó o, si no viene, el de lista.
  const deLista = anual ? lista?.anual : lista?.mensual;
  const monto = datos.pendiente || datos.terminaEl ? datos.precioPropio ?? deLista : (mitadMeses > 0 && montoNormal) || datos.proximoMonto;
  const comun = { titulo, precio: monto == null ? undefined : { monto: montoCLP(monto), cada: anual ? 'al año' : 'al mes' }, ultimo };
  if (datos.estado === 'IMPAGA') {
    return armar({
      ...comun, marca: POR_PAGAR, corto: 'pago pendiente', ...conPlazo(datos.plazoHasta),
      aviso: 'No pudimos cobrar tu renovación. Paga en ese plazo para conservar tu plan.',
    }, hoy);
  }
  if (datos.terminaEl) return armar({ ...comun, marca: CANCELADO, ...al('Lo usas hasta el', ultimoDia(datos.terminaEl)), esPlazo: true }, hoy);
  const aAnual = datos.pendiente?.periodicidad === 'ANUAL';
  const pendiente = datos.pendiente && {
    nombre: nombrePlanGarage(datos.pendiente.planCodigo), desde: datos.pendiente.desde,
    ...(aAnual !== anual && { por: aAnual ? 'un año' : 'un mes' }),
    ...(datos.pendiente.planCodigo === datos.planCodigo && { etiqueta: `Pasas a pago ${aAnual ? 'anual' : 'mensual'} el` }),
  };
  const r = andando({
    proximo: datos.proximoCobro, monto: datos.proximoMonto, normal: datos.proximoMonto, cambio: pendiente,
    cobro: pruebaHasta && !ultimo ? 'Primera mensualidad el' : 'Se renueva el',
  });
  const mitad = datos.proximoCobro && !pendiente && mitadMeses > 0 && montoNormal
    ? `${mitadMeses === 1 ? 'Te queda 1 cobro' : `Te quedan ${mitadMeses} cobros`} a mitad de precio. Después pagas ${montoCLP(montoNormal)} al mes.` : '';
  return armar({ ...comun, marca: ACTIVO, ...r, nota: r.nota || mitad }, hoy);
}
