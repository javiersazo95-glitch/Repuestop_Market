/**
 * Lo que se dice alrededor de los planes de cada perfil. Los planes, sus precios y lo que trae cada uno salen del servidor y se
 * editan en «Permisos planes» del mantenedor (`utils/planesServidor`): aquí no va ningún valor.
 *
 * Cada tarjeta nombra solo lo que mejora frente al plan anterior (`soloCambios`). `medida`: lo que va en grande y cómo se
 * pregunta; `ninguno`, cómo se lee un plan que no lo trae (sin él no se muestra). `extra`: lo que suma la Tiendita a un plan
 * pagado. `loGratis`: `enTodos` va dentro de la tarjeta del Gratis. `notasDe(datos)` agrega lo que depende de los datos externos
 * encendidos (`datosInforme`). Una nota con `true` de tercer elemento se lee «Pronto».
 */
import { datosInforme } from '../utils/datosInforme';
import { permisoTope, planesVigentes } from '../utils/planesServidor';
import { MARCA_PERFIL } from './planesPortadas';

const VUELTA = 'Si cancelas o no pagas, vuelves al Gratis.';

const PLANES = {
  tiendas: {
    tituloPlanes: 'Parte gratis y crece a tu ritmo.',
    medida: { pregunta: '¿Cuántos repuestos tienes con stock?', uno: 'repuesto', varios: 'repuestos', detalle: 'publicados y con stock', pasos: [25, 50, 100, 250, 500, 1000, 5000, 10000, 20000, 50000], inicial: 4 },
    enTodos: ['Compradores que buscan por patente', 'Pagos con respaldo', 'Chat con compradores', 'Despacho o retiro en tu local', 'Cartel QR', 'Avisos de cada venta'],
  },
  talleres: {
    tituloPlanes: 'Clientes que llegan a tu taller',
    medida: { pregunta: '¿Cuántas citas quieres recibir al mes?', uno: 'cita', varios: 'citas', detalle: 'al mes por RepuesTop', ninguno: 'Sin citas en línea', pasos: [5, 10, 15, 20, 25, 35, 50, 80, 120, 200], inicial: 3 },
    extra: { por: 10, precio: 5000 },
    lanzamiento: { gratis: true, titulo: '1 mes gratis', texto: 'Sin inscripción y sin comisión', quienes: 'Si no recibes ninguna cita, te damos otro mes' },
    enTodos: ['Perfil en el directorio', 'Opiniones de clientes', 'Comentar fallas', 'Qué piden en tu comuna'],
    notasDe: () => [
      ['Sin inscripción y sin comisión.', 'El cliente te paga directamente a ti.'],
      ['Solo cuenta la cita que confirmas.', 'Tiene que haber llegado por RepuesTop, y te avisamos al usar el 80 %.'],
      ['Si llegas al tope, no se anula nada.', 'El cliente te puede seguir escribiendo.'],
      [VUELTA, 'Sigues en el directorio y no se borra nada.'],
    ],
  },
  automotora: {
    tituloPlanes: 'Vende más autos, a tu ritmo',
    medida: { pregunta: '¿Cuántos autos quieres publicar?', uno: 'auto', varios: 'autos', detalle: 'publicados a la vez', pasos: [1, 5, 10, 15, 20, 30, 40, 60, 80, 100], inicial: 2 },
    extra: { por: 5, precio: 9990 },
    lanzamiento: { titulo: '15 días gratis', texto: 'y mitad de precio los 3 meses siguientes', quienes: 'Primeras 20 automotoras' },
    enTodos: ['Perfil público con seguidores', 'Chat con compradores', 'Ofertas en línea', 'Estadísticas de cada aviso'],
    notasDe: ({ informe }) => [
      ['La prueba pide tu tarjeta desde el inicio.', `Incluye hasta 10 autos${informe ? ' y 1 informe' : ''}, y te avisamos 3 días antes del primer cobro.`],
      [VUELTA, 'Los autos que no caben se pausan, no se borran.'],
    ],
  },
  garage: {
    tituloPlanes: 'Todo tu auto, en un solo lugar',
    loGratis: true,
    medida: { pregunta: '¿Cuántos autos tienes?', uno: 'auto', varios: 'autos', detalle: 'en tu Garage, incluidos los que vendas', pasos: [1, 2, 3, 4, 5], inicial: 0 },
    extra: { por: 1, precio: 5000 },
    enTodos: ['Buscar por patente', 'Comprar y cotizar', 'Encargar repuestos', 'Pedir hora en talleres', 'Publicar fallas', 'Comunidad'],
    notasDe: ({ hay, informe }) => [
      [VUELTA, 'Tus autos y su historial quedan guardados.'],
      ...(informe ? [['Los informes no se acumulan', 'de un mes a otro.']] : []),
      ...(informe && hay.includes('duenos') ? [['Cuidamos los datos de las personas:', 'de los dueños anteriores se muestran cantidad y fechas, nunca nombres ni RUT.']] : []),
    ],
  },
};

const listos = new Map();
/** Los planes de un perfil con lo que hoy está encendido. Mientras no cambie, entrega el mismo objeto. */
export function planesDe(clave) {
  const de = planesVigentes(clave);
  const listo = listos.get(clave);
  if (listo?.de === de) return listo.perfil;
  const { notasDe, medida, ...base } = PLANES[clave];
  const perfil = {
    clave, ...MARCA_PERFIL[clave], ...base, soloCambios: true, medida: { ...medida, clave: permisoTope(clave) },
    ...(notasDe ? { notas: notasDe(datosInforme()) } : {}), ...de,
  };
  listos.set(clave, { de, perfil });
  return perfil;
}
/** Perfil de la cuenta (`perfilDeCuenta`) → sus planes. */
export const PLANES_DE_CUENTA = { seller: 'tiendas', workshop: 'talleres', dealer: 'automotora', buyer: 'garage' };
