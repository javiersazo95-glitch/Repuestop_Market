import { flowRateLabel, standardRateLabel } from './pricing';

/**
 * Completa las marcas `{tarifa}` y `{flow}` de un texto con las tasas vigentes.
 *
 * Los archivos de contenido (ayuda, preguntas frecuentes) no pueden importar `pricing`:
 * `vite.config.js` los carga al compilar y ahi no existe la configuracion del navegador. Por eso
 * llevan la marca y quien los muestra la completa.
 */
export function conTarifas(texto) {
  return String(texto)
    .replaceAll('{tarifa}', standardRateLabel())
    .replaceAll('{flow}', flowRateLabel());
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

/**
 * Respuesta de una pregunta frecuente: con el modelo con plan encendido usa `aPlan` (si la pregunta la
 * tiene) y, con el apagado, el texto de siempre. Despues completa las tasas y los valores del plan.
 */
export function textoFaq(faq, plan) {
  const base = plan && faq.aPlan ? faq.aPlan : faq.a;
  return conPlan(conTarifas(base), plan);
}
