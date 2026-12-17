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
