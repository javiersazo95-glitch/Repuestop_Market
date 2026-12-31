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

/** Textos de la tarjeta que ve quien ya tiene cuenta, en su Garage o su panel. `conInforme`: mientras se venda el informe. */
export const TARJETA = {
  tiendas: { titulo: '¡Vende más con un plan!', texto: 'Publica más repuestos, haz promociones y paga menos comisión por venta.' },
  talleres: { titulo: '¡Llenemos tu agenda!', texto: 'Con un plan te piden hora en línea y organizas el trabajo de cada auto.' },
  automotora: { titulo: '¡Mostremos tu flota!', texto: 'Mira los planes para automotoras: más autos publicados y más consultas a Garage.', conInforme: 'Mira los planes para automotoras: más autos publicados, informes y consultas a Garage.' },
  garage: { titulo: '¡Conoce el plan Garage!', texto: 'Guarda tu auto con sus mantenciones, viajes y documentos, y véndelo con su historial.' },
};
