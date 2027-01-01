import { fechaLarga } from './activacionTienda';

/** La imagen de una plantilla de promoción: el backend manda el código y el archivo vive en public/promociones. */
export function bannerPromocion(codigo) {
  return `/promociones/${encodeURIComponent(codigo)}.webp`;
}

/** Porcentaje de rebaja entero, o 0 si la oferta no baja el precio. */
export function porcentajeRebaja(precio, oferta) {
  if (!(precio > 0) || !(oferta > 0) || oferta >= precio) return 0;
  return Math.max(1, Math.round((1 - oferta / precio) * 100));
}

/** Fecha local AAAA-MM-DD, a `dias` de hoy. */
export function fechaEnDias(dias = 0) {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + dias);
  return [fecha.getFullYear(), fecha.getMonth() + 1, fecha.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

/** Precio rebajado y redondeado a la decena, siempre menor al normal. */
export function precioConRebaja(precio, porcentaje) {
  const exacto = precio * (1 - porcentaje / 100);
  const decena = Math.round(exacto / 10) * 10;
  return decena > 0 && decena < precio ? decena : Math.max(1, Math.floor(exacto));
}

/** Atajos de descuento que se ofrecen al poner en oferta un repuesto. */
/** «Elegiste 4 de 10 repuestos»: cuántos caben en una promoción. */
export const elegisteDe = (n, maximo) => `Elegiste ${n} de ${maximo} ${maximo === 1 ? 'repuesto' : 'repuestos'}${n >= maximo ? ': es el máximo por promoción' : ''}`;

export const REBAJAS = [10, 15, 20, 30];

export const GRUPOS_PLANTILLA = [
  { id: 'ahora', titulo: 'Para estas fechas' },
  { id: 'fechas', titulo: 'Fechas especiales' },
  { id: 'cyber', titulo: 'Cyber y Black' },
  { id: 'temporada', titulo: 'Temporadas' },
  { id: 'siempre', titulo: 'Todo el año' },
];

/**
 * Cuándo conviene cada plantilla (MM-DD, calendario chileno) y cómo la nombra Repuestín. Solo ordena y recomienda:
 * se puede usar cualquiera en cualquier fecha.
 */
const CALENDARIO = {
  navidad: { grupo: 'fechas', desde: '11-25', hasta: '12-24', motivo: 'Se acerca la Navidad' },
  'cierre-ano': { grupo: 'fechas', desde: '12-10', hasta: '12-31', motivo: 'Se termina el año' },
  'auto-al-dia': { grupo: 'fechas', desde: '12-10', hasta: '12-31', motivo: 'Se termina el año' },
  verano: { grupo: 'temporada', desde: '12-15', hasta: '03-15', motivo: 'Estamos en temporada de verano' },
  vacaciones: { grupo: 'temporada', desde: '12-26', hasta: '02-28', motivo: 'Muchos salen de viaje en vacaciones' },
  'vuelta-clases': { grupo: 'fechas', desde: '02-10', hasta: '03-15', motivo: 'Se viene la vuelta a clases' },
  'dia-madre': { grupo: 'fechas', desde: '04-20', hasta: '05-14', motivo: 'Se acerca el Día de la Madre' },
  lluvias: { grupo: 'temporada', desde: '05-01', hasta: '08-31', motivo: 'Es temporada de lluvias' },
  invierno: { grupo: 'temporada', desde: '05-15', hasta: '08-31', motivo: 'El invierno exige al auto' },
  'dia-padre': { grupo: 'fechas', desde: '05-28', hasta: '06-21', motivo: 'Se acerca el Día del Padre' },
  'dia-nino': { grupo: 'fechas', desde: '07-20', hasta: '08-14', motivo: 'Se acerca el Día del Niño' },
  'fiestas-patrias': { grupo: 'fechas', desde: '08-25', hasta: '09-20', motivo: 'Se vienen las Fiestas Patrias' },
  'fiestas-ruedas': { grupo: 'fechas', desde: '08-25', hasta: '09-20', motivo: 'Se vienen las Fiestas Patrias' },
  primavera: { grupo: 'temporada', desde: '09-21', hasta: '11-20', motivo: 'Llegó la primavera' },
  cyber: { grupo: 'cyber', desde: '09-25', hasta: '10-10', motivo: 'Es época de Cyber' },
  'cyber-neon': { grupo: 'cyber', desde: '05-20', hasta: '06-07', motivo: 'Es época de Cyber' },
  'black-friday': { grupo: 'cyber', desde: '11-10', hasta: '11-30', motivo: 'Se acerca Black Friday' },
  'black-friday-top': { grupo: 'cyber', desde: '11-10', hasta: '11-30', motivo: 'Se acerca Black Friday' },
};

/** Una plantilla que no esté en el calendario sirve todo el año. */
export const grupoPlantilla = (codigo) => CALENDARIO[codigo]?.grupo || 'siempre';

/** Las plantillas que calzan con la fecha, primero la que se acaba antes: [{ codigo, motivo }]. */
export function plantillasDeLaFecha(hoy = fechaEnDias(0)) {
  const dia = hoy.slice(5);
  const faltan = ({ hasta }) => {
    const anio = Number(hoy.slice(0, 4)) + (hasta < dia ? 1 : 0);
    return new Date(`${anio}-${hasta}T00:00`) - new Date(`${hoy}T00:00`);
  };
  return Object.entries(CALENDARIO)
    .filter(([, { desde, hasta }]) => (desde <= hasta ? dia >= desde && dia <= hasta : dia >= desde || dia <= hasta))
    .sort(([, a], [, b]) => faltan(a) - faltan(b))
    .map(([codigo, { motivo }]) => ({ codigo, motivo }));
}

/** Días que quedan hasta el último día incluido (0 es hoy). */
export function diasRestantes(hasta) {
  return Math.round((new Date(`${hasta}T00:00`) - new Date(`${fechaEnDias(0)}T00:00`)) / 86400000);
}

/** El servidor manda el instante en que termina (las 00:00 del día siguiente): se muestra el último día incluido. */
export const ultimoDia = (hasta) => fechaLarga(new Date(new Date(hasta).getTime() - 1000).toISOString());

/** «Repuestos de temporada» si todas las promociones son de una temporada (verano, lluvias…); si no, «en promoción». */
export const tituloPromociones = (plantillas) => (plantillas.length > 0 && plantillas.every((codigo) => grupoPlantilla(codigo) === 'temporada')
  ? 'Repuestos de temporada' : 'Repuestos en promoción');

export function textoTermino(hasta) {
  const dias = diasRestantes(hasta);
  return dias <= 0 ? 'Termina hoy' : dias === 1 ? 'Termina mañana' : `Termina en ${dias} días`;
}
