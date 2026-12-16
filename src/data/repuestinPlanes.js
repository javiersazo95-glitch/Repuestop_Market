/**
 * Lo que dice Repuestín en la página de planes y en su popup del inicio. Solo invita: cada cifra y cada beneficio que
 * nombra sale de `/config/planes`, para no prometer algo que el plan no trae.
 */
import { beneficiosDelPlanTaller, beneficiosParaRegistro } from '../utils/planBeneficios';

/** Repuestín sin su círculo, para ponerlo dentro de una escena. Abajo termina redondo: algo tiene que taparlo. */
export const REPUESTIN_SALUDA = '/planes/repuestin-saluda.webp';

export const SALUDOS = {
  tiendas: '¡Hola! Soy Repuestín. Yo le recomiendo casas de repuestos a los compradores… ¡y quiero que la tuya sea una!',
  talleres: '¡Hola! Soy Repuestín. Hay gente buscando un taller cerca… ¡hagamos que encuentren el tuyo!',
};

export const PREGUNTAS = {
  tiendas: '¿Te ayudo a elegir? Cuéntame cuántos repuestos quieres publicar.',
  talleres: '¿Te ayudo a elegir? Cuéntame cuántos servicios quieres publicar.',
};

export const CIERRES = {
  tiendas: 'Crea tu tienda y partamos. ¡Yo te acompaño en cada paso!',
  talleres: 'Registra tu taller y partamos. ¡Yo te acompaño en cada paso!',
};

const enFrase = (texto) => (/^Repuestín/.test(texto) ? texto : texto[0].toLowerCase() + texto.slice(1));
const unir = (lista) => (lista.length > 1 ? `${lista.slice(0, -1).join(', ')} y ${lista[lista.length - 1]}` : lista[0]);

/** Lo que el plan suma sobre el anterior, en pocas palabras. */
function suma(plan, anterior, esTienda) {
  if (esTienda) return beneficiosParaRegistro(plan.beneficios, anterior?.beneficios);
  const antes = new Set(beneficiosDelPlanTaller(anterior?.beneficios));
  return beneficiosDelPlanTaller(plan.beneficios).filter((texto) => !antes.has(texto));
}

/** Comentario de un plan al pasar por su tarjeta. */
export function comentarPlan(plan, anterior, esTienda) {
  const lista = suma(plan, anterior, esTienda).slice(0, 3).map(enFrase);
  if (!lista.length) return `El ${plan.nombre} es una buena opción. Mira todo lo que trae.`;
  return anterior
    ? `Con el ${plan.nombre} sumas ${unir(lista)}.`
    : `El ${plan.nombre} es ideal para partir: ${unir(lista)}.`;
}

/** Respuesta a «¿cuántos repuestos quieres publicar?». `mayor`: hay otro plan a la venta más arriba. */
export function recomendarPlan(plan, catalogo, mayor) {
  return `¡Entonces el ${plan.nombre} te calza perfecto! ${catalogo}${mayor ? '. Si creces, puedes subir de plan cuando quieras.' : ' y todo lo que tenemos para que te vean más.'}`;
}

/** Textos del popup según quién entra. `cuenta`: ya tiene tienda o taller y puede mejorar su plan. */
export const POPUP = {
  visita: {
    tiendas: {
      titulo: '¿Vendes repuestos? ¡Te guardo un lugar!',
      texto: 'Los compradores escriben su patente y ven lo que le sirve a su auto. ¡Que te encuentren a ti!',
      puntos: ['Tu tienda online con enlace y QR', 'Te buscan por patente', 'Pagos con respaldo'],
    },
    talleres: {
      titulo: '¿Tienes un taller? ¡Llenemos tu agenda!',
      texto: 'Que te encuentren por tu comuna y por la marca del auto, y te pidan hora en línea.',
      puntos: ['Apareces cerca de tus clientes', 'Reservas de hora en línea', 'Sin comisión por tus trabajos'],
    },
  },
  cuenta: {
    tiendas: {
      titulo: '¡Llevemos tu tienda más lejos!',
      texto: 'Ya tienes tu lugar en RepuesTop. Mira lo que ganas si subes de plan.',
      puntos: ['Más visibilidad para tu tienda', 'Espacio para más productos', 'Subes de plan cuando quieras'],
    },
    talleres: {
      titulo: '¡Llevemos tu taller más lejos!',
      texto: 'Ya tienes tu lugar en RepuesTop. Mira lo que ganas si subes de plan.',
      puntos: ['Más visibilidad para tu taller', 'Espacio para más servicios', 'Subes de plan cuando quieras'],
    },
  },
};
