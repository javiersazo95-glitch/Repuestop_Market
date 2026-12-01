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
