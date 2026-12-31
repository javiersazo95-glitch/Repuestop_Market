/**
 * Las animaciones de Repuestín, una por función de los planes, escritas como datos: piezas sobre un lienzo de 300 × 160 y
 * cómo se mueve cada una en una vuelta de 5 segundos (`mueve`: en cada momento de `en`, de 0 a 1, su opacidad, su
 * corrimiento, su tamaño y su ancho). Las dibuja `components/planes/AnimacionPermiso`. La app tiene la misma lista
 * (`mobile/utils/escenas-permisos.ts`). La clave es `animacion` en cada permiso del servidor.
 */
export const LIENZO = { ancho: 300, alto: 160 };
export const VUELTA_MS = 5000;
/** Con «reducir movimiento» se muestra este momento, con la historia ya contada. */
export const MOMENTO_QUIETO = 0.88;

const FIN = 0.93;
/** Entra en `cuando` desde un lado y se queda hasta el final de la vuelta. */
const entra = (cuando, dx = 0, dy = 10) => ({
  en: [0, cuando, cuando + 0.07, FIN, 1], o: [0, 0, 1, 1, 0], dx: [dx, dx, 0, 0, 0], dy: [dy, dy, 0, 0, 0],
});
/** Aparece de golpe, con un rebote. */
const salta = (cuando) => ({ en: [0, cuando, cuando + 0.05, cuando + 0.09, FIN, 1], o: [0, 0, 1, 1, 1, 0], s: [0.3, 0.3, 1.15, 1, 1, 1] });

/** Va de un punto a otro y desaparece al llegar. */
const viaja = (desde, hasta, dx, dy) => ({
  en: [0, desde, desde + 0.04, hasta, hasta + 0.05, 1], o: [0, 0, 1, 1, 0, 0], dx: [0, 0, 0, dx, dx, dx], dy: [0, 0, 0, dy, dy, dy],
});

const tarjeta = (x, y, w, h, mueve, borde = 'linea') =>
  ({ x, y, w, h, fondo: 'blanco', borde, radio: 8, ...(mueve ? { mueve } : {}) });
const raya = (x, y, w, mueve, fondo = 'linea') => ({ x, y, w, h: 6, fondo, radio: 3, ...(mueve ? { mueve } : {}) });
const letra = (x, y, w, texto, resto = {}) => ({ x, y, w, h: 16, texto, tam: 11, color: 'tinta', izquierda: true, ...resto });
const signo = (x, y, tam, icono, color, mueve, fondo) =>
  ({ x, y, w: tam, h: tam, icono, color, ...(fondo ? { fondo, radio: tam / 2 } : {}), ...(mueve ? { mueve } : {}) });
const pastilla = (x, y, w, texto, fondo, color, mueve) =>
  ({ x, y, w, h: 20, fondo, radio: 10, texto, tam: 10, color, ...(mueve ? { mueve } : {}) });

const VENTA = 100000;
const plata = (n) => `$${Math.round(n).toLocaleString('es-CL')}`;

/** Una venta de $100.000 con la comisión de cada plan, de la más alta a la más baja. */
function comision(porcentajes) {
  const distintas = [...new Set(porcentajes)].sort((a, b) => b - a).slice(0, 3);
  const mayor = distintas[0] || 1;
  const cobro = (p) => plata((VENTA * p * 1.19) / 100);
  return {
    cuenta: `En una venta de ${plata(VENTA)}: ${distintas.map((p) => `con ${p} % pagas ${cobro(p)}`).join(', ')}, IVA incluido.`,
    piezas: [
      tarjeta(78, 8, 214, 144),
      letra(88, 14, 196, `En una venta de ${plata(VENTA)} pagas`, { color: 'gris' }),
      ...distintas.flatMap((p, i) => {
        const y = 40 + i * 36;
        const cuando = 0.08 + i * 0.16;
        const ultima = i === distintas.length - 1;
        const largo = Math.max(16, (110 * p) / mayor);
        return [
          letra(88, y, 34, `${p} %`, { tam: 14, mueve: entra(cuando, -8, 0) }),
          { x: 124, y: y + 1, w: largo, h: 14, fondo: ultima ? 'verde' : 'azul', radio: 7, mueve: { en: [0, cuando + 0.03, cuando + 0.17, FIN, 1], o: [0, 1, 1, 1, 0], ancho: [0, 0, 1, 1, 1] } },
          letra(124 + largo + 6, y, 56, cobro(p), { color: ultima ? 'verde' : 'tinta', mueve: entra(cuando + 0.15, -6, 0) }),
        ];
      }),
    ],
  };
}

const ESCENAS = {
  repuestos: {
    cuenta: 'Los repuestos de la tienda se van sumando en su vitrina.',
    piezas: [
      tarjeta(78, 8, 214, 144),
      signo(88, 14, 16, 'tienda', 'azul'), letra(108, 14, 120, 'Tu tienda'),
      ...[0, 1, 2, 3, 4, 5].flatMap((n) => {
        const x = 88 + (n % 3) * 66;
        const y = 38 + Math.floor(n / 3) * 56;
        const cuando = 0.06 + n * 0.09;
        return [tarjeta(x, y, 60, 50, entra(cuando, 0, -18)), signo(x + 20, y + 6, 20, 'caja', 'azul', entra(cuando, 0, -18)), raya(x + 8, y + 32, 44, entra(cuando, 0, -18)), raya(x + 8, y + 41, 24, entra(cuando, 0, -18), 'verde')];
      }),
    ],
  },
  panel: {
    cuenta: 'Desde un computador la tienda carga y ordena todo su inventario en una tabla.',
    piezas: [
      { x: 84, y: 8, w: 202, h: 124, fondo: 'marino', radio: 10 }, { x: 91, y: 15, w: 188, h: 110, fondo: 'blanco', radio: 5 },
      { x: 72, y: 132, w: 226, h: 10, fondo: 'gris', radio: 5 },
      { x: 91, y: 15, w: 40, h: 110, fondo: 'azulSuave', radio: 5 }, raya(97, 26, 28, undefined, 'azul'), raya(97, 40, 22), raya(97, 54, 26), raya(97, 68, 20),
      ...[0, 1, 2, 3].flatMap((n) => {
        const y = 26 + n * 24;
        const m = entra(0.1 + n * 0.11, 30, 0);
        return [{ x: 138, y, w: 16, h: 16, fondo: 'azulSuave', radio: 4, mueve: m }, raya(160, y + 5, 60, m), raya(226, y + 5, 22, m, 'verde'), signo(254, y, 16, 'check', 'verde', salta(0.56 + n * 0.06))];
      }),
    ],
  },
  perfil: {
    cuenta: 'La tienda cambia su portada, su logo y su descripción.',
    piezas: [
      tarjeta(78, 8, 214, 144),
      { x: 79, y: 9, w: 212, h: 52, fondo: 'linea', radio: 7 },
      { x: 79, y: 9, w: 212, h: 52, fondo: 'azul', radio: 7, mueve: { en: [0, 0.14, 0.32, FIN, 1], o: [0, 1, 1, 1, 0], ancho: [0, 0, 1, 1, 1] } },
      signo(262, 16, 20, 'foto', 'azul', salta(0.1), 'blanco'),
      { x: 92, y: 42, w: 40, h: 40, fondo: 'blanco', borde: 'linea', radio: 20 },
      signo(92, 42, 40, 'tienda', 'marino', salta(0.38), 'amarillo'),
      letra(140, 68, 120, 'Tu tienda', { tam: 13 }),
      raya(92, 98, 184, { en: [0, 0.5, 0.64, FIN, 1], o: [0, 1, 1, 1, 0], ancho: [0, 0, 1, 1, 1] }), raya(92, 112, 140, { en: [0, 0.62, 0.74, FIN, 1], o: [0, 1, 1, 1, 0], ancho: [0, 0, 1, 1, 1] }),
      pastilla(92, 126, 76, 'Guardado', 'verdeSuave', 'verde', salta(0.78)),
    ],
  },
  encargos: {
    cuenta: 'Un comprador encarga un alternador, la tienda le envía su oferta y él la acepta.',
    piezas: [
      signo(262, 10, 26, 'persona', 'blanco', undefined, 'marino'),
      { ...tarjeta(120, 8, 134, 36, entra(0.05, 12, 0)), fondo: 'azulSuave' }, letra(130, 11, 118, 'Encargo', { color: 'gris', tam: 10, mueve: entra(0.05, 12, 0) }), letra(130, 24, 118, 'Busco un alternador', { mueve: entra(0.05, 12, 0) }),
      tarjeta(80, 62, 150, 48, entra(0.32, -24, 14), 'azul'), signo(88, 72, 26, 'caja', 'azul', entra(0.32, -24, 14), 'azulSuave'),
      letra(122, 66, 100, 'Tu oferta', { color: 'gris', tam: 10, mueve: entra(0.32, -24, 14) }), letra(122, 82, 100, '$89.990', { tam: 15, mueve: entra(0.32, -24, 14) }),
      pastilla(180, 122, 110, 'Oferta aceptada', 'verde', 'blanco', salta(0.66)),
    ],
  },
  retiros: {
    cuenta: 'El dinero de las ventas pasa de RepuesTop a la cuenta del banco de la tienda.',
    piezas: [
      tarjeta(78, 40, 84, 76), signo(108, 48, 24, 'tienda', 'azul'), letra(80, 76, 80, 'Tus ventas', { izquierda: false, color: 'gris', tam: 10 }), letra(80, 91, 80, '$320.000', { izquierda: false, tam: 13 }),
      tarjeta(208, 40, 84, 76), signo(238, 48, 24, 'banco', 'marino'), letra(210, 76, 80, 'Tu banco', { izquierda: false, color: 'gris', tam: 10 }),
      raya(208 - 40, 76, 34),
      ...[0, 1, 2].map((n) => signo(150, 66, 24, 'dinero', 'blanco', viaja(0.12 + n * 0.14, 0.3 + n * 0.14, 72, 0), 'verde')),
      letra(210, 91, 80, '$320.000', { izquierda: false, tam: 13, color: 'verde', mueve: salta(0.62) }),
      pastilla(203, 122, 94, 'Depositado', 'verdeSuave', 'verde', salta(0.7)),
    ],
  },
  destacados: {
    cuenta: 'Un repuesto promocionado sube al primer lugar de las búsquedas.',
    piezas: [
      tarjeta(78, 6, 214, 22), signo(84, 9, 16, 'buscar', 'gris'), letra(104, 9, 150, 'pastillas de freno', { color: 'gris' }),
      ...[0, 1].flatMap((n) => {
        const m = { en: [0, 0.3, 0.45, FIN, 1], dy: [0, 0, 40, 40, 0] };
        const y = 34 + n * 40;
        return [tarjeta(78, y, 214, 34, m), { x: 84, y: y + 5, w: 24, h: 24, fondo: 'linea', radio: 5, mueve: m }, raya(116, y + 9, 90, m), raya(116, y + 20, 50, m)];
      }),
      ...(() => {
        const m = { en: [0, 0.26, 0.45, FIN, 1], dy: [0, 0, -80, -80, 0] };
        return [{ ...tarjeta(78, 114, 214, 34, m, 'amarillo'), fondo: 'amarilloSuave' }, signo(84, 119, 24, 'caja', 'azul', m, 'blanco'), raya(116, 123, 90, m, 'azul'), letra(116, 131, 70, '$24.990', { mueve: m })];
      })(),
      { ...pastilla(214, 41, 72, 'Promocionado', 'amarillo', 'tinta', salta(0.5)), tam: 9 },
    ],
  },
  cotizar: {
    cuenta: 'Un comprador pregunta el precio, la tienda le envía una cotización y él la acepta.',
    piezas: [
      { ...tarjeta(150, 8, 142, 28, entra(0.05, 16, 0)), fondo: 'azul', borde: 'azul' }, letra(158, 14, 130, '¿Precio del radiador?', { color: 'blanco', mueve: entra(0.05, 16, 0) }),
      tarjeta(80, 48, 160, 66, entra(0.3, -20, 0)), letra(90, 53, 130, 'Cotización', { color: 'gris', tam: 10, mueve: entra(0.3, -20, 0) }),
      letra(90, 68, 100, '$64.990', { tam: 16, mueve: entra(0.4, -8, 0) }), raya(90, 94, 80, entra(0.46, -8, 0)), signo(206, 60, 26, 'caja', 'azul', entra(0.36, 0, 8), 'azulSuave'),
      pastilla(196, 124, 96, 'Aceptada', 'verde', 'blanco', salta(0.66)),
    ],
  },
  configurar: {
    cuenta: 'La tienda le marca a Repuestín en qué marcas y repuestos se especializa.',
    piezas: [
      tarjeta(78, 8, 214, 144), letra(90, 16, 190, '¿En qué te especializas?', { tam: 12 }),
      ...(['Frenos', 'Suspensión', 'Motor', 'Toyota', 'Hyundai', 'Eléctrico']).flatMap((texto, n) => {
        const x = 88 + (n % 2) * 100;
        const y = 42 + Math.floor(n / 2) * 32;
        const elegido = [0.18, 0, 0, 0.34, 0.5, 0][n];
        const chip = (fondo, color, mueve) => ({ x, y, w: 92, h: 24, fondo, radio: 12, texto, tam: 11, color, ...(mueve ? { mueve } : {}) });
        return elegido ? [chip('azulSuave', 'tinta'), chip('azul', 'blanco', salta(elegido)), signo(x + 78, y - 5, 18, 'check', 'blanco', salta(elegido + 0.04), 'verde')] : [chip('azulSuave', 'tinta')];
      }),
    ],
  },
  recomendado: {
    cuenta: 'Un comprador pregunta por un repuesto y Repuestín le recomienda la tienda.',
    piezas: [
      { ...tarjeta(150, 8, 142, 28, entra(0.05, 16, 0)), fondo: 'azul', borde: 'azul' }, letra(158, 14, 130, 'Necesito amortiguadores', { color: 'blanco', tam: 10, mueve: entra(0.05, 16, 0) }),
      tarjeta(78, 46, 170, 100, entra(0.28, -20, 0)), letra(88, 52, 150, 'Te recomiendo esta tienda', { tam: 11, mueve: entra(0.28, -20, 0) }),
      { ...tarjeta(86, 74, 154, 42, salta(0.42), 'amarillo'), fondo: 'amarilloSuave' }, signo(92, 82, 26, 'tienda', 'blanco', salta(0.42), 'azul'), letra(126, 80, 100, 'Tu tienda', { tam: 13, mueve: salta(0.42) }),
      ...[0, 1, 2, 3, 4].map((n) => signo(126 + n * 14, 97, 12, 'estrella', 'amarillo', salta(0.52 + n * 0.04))),
      letra(88, 124, 150, 'Le sirve a tu auto', { color: 'verde', mueve: entra(0.74) }),
    ],
  },
  carga: {
    cuenta: 'La tienda envía su lista a soporte y sus repuestos quedan publicados.',
    piezas: [
      tarjeta(80, 14, 60, 60), signo(94, 20, 32, 'excel', 'verde'), letra(82, 56, 56, 'Tu lista', { izquierda: false, tam: 10 }),
      signo(96, 24, 28, 'excel', 'verde', viaja(0.12, 0.32, 132, 0)),
      tarjeta(212, 14, 78, 60), signo(236, 20, 30, 'audifonos', 'azul'), letra(214, 56, 74, 'Soporte', { izquierda: false, tam: 10 }),
      ...[0, 1, 2, 3].flatMap((n) => { const m = entra(0.42 + n * 0.08, 0, -16); return [tarjeta(80 + n * 54, 86, 48, 46, m), signo(94 + n * 54, 91, 20, 'caja', 'azul', m), raya(88 + n * 54, 118, 32, m)]; }),
      pastilla(130, 137, 110, 'Publicados', 'verdeSuave', 'verde', salta(0.78)),
    ],
  },
  garage: {
    cuenta: 'Con permiso del dueño se abren los datos de su auto y la tienda vende la pieza correcta.',
    piezas: [
      tarjeta(78, 8, 214, 144), signo(88, 18, 44, 'auto', 'azul', undefined, 'azulSuave'), letra(142, 22, 140, 'Auto de tu cliente', { tam: 12 }),
      pastilla(142, 42, 90, 'Con permiso', 'verdeSuave', 'verde', salta(0.3)),
      signo(258, 20, 24, 'candado', 'gris', { en: [0, 0.24, 0.3, 0.95, 1], o: [1, 1, 0, 0, 1] }), signo(258, 20, 24, 'abierto', 'verde', salta(0.28)),
      ...([['Motor', '1.6'], ['Año', '2018'], ['Versión', 'GLS']]).flatMap(([dato, valor], n) => { const y = 74 + n * 25; const m = entra(0.4 + n * 0.1, -10, 0); return [letra(90, y, 90, dato, { color: 'gris', mueve: m }), letra(180, y, 60, valor, { tam: 13, mueve: m }), signo(256, y, 16, 'check', 'verde', salta(0.66 + n * 0.05))]; }),
    ],
  },
  promociones: {
    cuenta: 'La tienda rebaja repuestos por unos días y su página muestra el precio de oferta.',
    piezas: [
      { x: 78, y: 8, w: 214, h: 34, fondo: 'rojo', radio: 8, mueve: entra(0.06, 0, -14) }, letra(90, 17, 190, 'Semana de frenos', { color: 'blanco', tam: 13, mueve: entra(0.06, 0, -14) }),
      ...[0, 1].flatMap((n) => {
        const x = 78 + n * 110; const cuando = 0.34 + n * 0.14;
        return [tarjeta(x, 50, 104, 98), signo(x + 36, 56, 32, 'caja', 'azul'), letra(x + 4, 92, 96, n ? '$45.990' : '$32.990', { izquierda: false, color: 'gris', tam: 11, tachado: true }),
          letra(x + 4, 110, 96, n ? '$36.790' : '$26.390', { izquierda: false, color: 'rojo', tam: 16, mueve: salta(cuando) }), pastilla(x + 60, 46, 46, '-20 %', 'amarillo', 'tinta', salta(cuando + 0.05))];
      }),
    ],
  },
  soporte: {
    cuenta: 'La consulta de la tienda pasa al primer lugar de la fila de soporte.',
    piezas: [
      signo(262, 6, 28, 'audifonos', 'blanco', undefined, 'azul'), letra(80, 12, 170, 'Consultas a soporte', { color: 'gris' }),
      ...[0, 1].flatMap((n) => { const m = { en: [0, 0.24, 0.4, FIN, 1], dy: [0, 0, 36, 36, 0] }; const y = 36 + n * 36; return [tarjeta(78, y, 214, 30, m), signo(84, y + 7, 16, 'reloj', 'gris', m), raya(108, y + 12, 110, m)]; }),
      ...(() => { const m = { en: [0, 0.2, 0.4, FIN, 1], dy: [0, 0, -72, -72, 0] }; return [{ ...tarjeta(78, 108, 214, 30, m, 'azul'), fondo: 'azulSuave' }, signo(84, 115, 16, 'chat', 'azul', m), letra(108, 115, 110, 'Tu consulta', { mueve: m })]; })(),
      pastilla(212, 41, 74, 'Respondida', 'verde', 'blanco', salta(0.6)),
    ],
  },
};

/** La escena de una función. Una animación nueva en el servidor que esta versión no conoce no se dibuja. */
export function escenaDe(animacion, comisiones) {
  if (animacion === 'comision') return comisiones.length ? comision(comisiones) : null;
  return ESCENAS[animacion] ?? null;
}
export const ANIMACIONES = ['comision', ...Object.keys(ESCENAS)];
