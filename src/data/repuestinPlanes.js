/**
 * Lo que dice Repuestín en la página de planes y en su popup del inicio. Solo invita: las cifras van en `planes.js`.
 */

/** Repuestín sin su círculo, para ponerlo dentro de una escena. Abajo termina redondo: algo tiene que taparlo. */
export const REPUESTIN_SALUDA = '/planes/repuestin-saluda.webp';

export const SALUDOS = {
  tiendas: '¡Hola! Soy Repuestín. Yo le recomiendo casas de repuestos a los compradores… ¡y quiero que la tuya sea una!',
  talleres: '¡Hola! Soy Repuestín. Hay gente buscando un taller cerca… ¡hagamos que encuentren el tuyo!',
};

export const CIERRES = {
  tiendas: 'Crea tu tienda y partamos. ¡Yo te acompaño en cada paso!',
  talleres: 'Registra tu taller y partamos. ¡Yo te acompaño en cada paso!',
};

/** Textos del popup del inicio, para quien todavía no tiene cuenta. */
export const POPUP = {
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
};

/** Textos de la tarjeta que ve quien ya tiene cuenta, en su Garage o su panel. */
export const TARJETA = {
  tiendas: { titulo: '¡Llevemos tu tienda más lejos!', texto: 'Ya tienes tu lugar en RepuesTop. Mira lo que ganas si subes de plan.' },
  talleres: { titulo: '¡Llevemos tu taller más lejos!', texto: 'Ya tienes tu lugar en RepuesTop. Mira lo que ganas si subes de plan.' },
  automotora: { titulo: '¡Mostremos tu flota!', texto: 'Mira los planes para automotoras: más autos publicados, informes y más visibilidad.' },
  garage: { titulo: '¡Lleva tu Garage más lejos!', texto: 'Tu Garage es gratis. Con un plan sumas más vehículos y te avisamos de tus multas.' },
};
