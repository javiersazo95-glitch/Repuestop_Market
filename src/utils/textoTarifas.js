import { remoteConfig } from '../remoteConfig/remoteConfig';
import { flowRateLabel, founderMonthsLabel, founderOfferLabel, founderQuota, standardRateLabel } from './pricing';

/**
 * Completa las marcas `{tarifa}`, `{flow}`, `{fundadorMeses}` y `{fundadorCupo}` con los valores vigentes.
 *
 * Los archivos de contenido (ayuda, preguntas frecuentes) no pueden importar `pricing`:
 * `vite.config.js` los carga al compilar y ahi no existe la configuracion del navegador. Por eso
 * llevan la marca y quien los muestra la completa.
 */
export function conTarifas(texto) {
  return String(texto)
    .replaceAll('{tarifa}', standardRateLabel())
    .replaceAll('{flow}', flowRateLabel())
    .replaceAll('{fundadorMeses}', founderOfferLabel())
    .replaceAll('{fundadorCupo}', String(founderQuota()));
}

const pesos = (monto) => `$${Math.round(Number(monto || 0)).toLocaleString('es-CL')}`;

/**
 * Completa las marcas del plan comercial (I8) con los valores vigentes: `{implementacion}`, `{mensualidad}`,
 * `{meses}`, `{cupo}`, `{dias}`, `{garantia}` y `{plazo}`. Sin plan, el texto queda como esta.
 */
export function conPlan(texto, plan) {
  if (!plan) return String(texto);
  return String(texto)
    .replaceAll('{implementacion}', pesos(plan.implementacion))
    .replaceAll('{mensualidad}', pesos(plan.mensualidad))
    .replaceAll('{meses}', String(plan.mesesGratis))
    .replaceAll('{cupo}', String(plan.cupoMesesGratis))
    .replaceAll('{dias}', String(plan.diasGratisFueraCupo))
    .replaceAll('{garantia}', String(plan.garantiaMeses))
    .replaceAll('{plazo}', String(plan.plazoDias));
}

const numero = (clave) => Number(remoteConfig.parametro(clave, 0)) || 0;

/** Condiciones vigentes del plan del taller, armadas desde la configuración («Precios»). */
export function condicionesPlanTaller() {
  const inscripcion = numero('taller.plan.inscripcion');
  const meses = numero('taller.plan.meses-gratis');
  const cupo = numero('taller.plan.cupo');
  const costo = `hoy ${inscripcion > 0 ? `con una inscripción de ${pesos(inscripcion)}` : 'sin inscripción'} y con una mensualidad de ${pesos(numero('taller.plan.mensualidad'))} (IVA incluido).`;
  return meses > 0 && cupo > 0
    ? `${costo} Los primeros ${cupo} talleres no pagan la mensualidad durante ${founderMonthsLabel(meses)}.`
    : costo;
}

/**
 * Respuesta de una pregunta frecuente: con el modelo con plan encendido usa `aPlan` (si la pregunta la
 * tiene) y, con el apagado, el texto de siempre. Despues completa las tasas y los valores del plan.
 */
export function textoFaq(faq, plan) {
  const planTaller = faq.aTaller && remoteConfig.parametro('taller.plan.activo', false) === true
    && numero('taller.plan.mensualidad') > 0;
  const base = planTaller ? faq.aTaller : plan && faq.aPlan ? faq.aPlan : faq.a;
  return conPlan(conTarifas(base), plan).replaceAll('{planTaller}', planTaller ? condicionesPlanTaller() : '');
}
