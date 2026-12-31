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
/** Se ve desde el comienzo y se va en `cuando`; vuelve al cerrar la vuelta. */
const seVa = (cuando) => ({ en: [0, cuando, cuando + 0.06, 0.95, 1], o: [1, 1, 0, 0, 1] });
/** Entra en `cuando`, en `sube` cambia de lugar y ahí se queda. */
const seMuda = (cuando, sube, dy) => ({
  en: [0, cuando, cuando + 0.07, sube, sube + 0.15, FIN, 1], o: [0, 0, 1, 1, 1, 1, 0], dy: [0, 0, 0, 0, dy, dy, dy],
});
/** Crece de izquierda a derecha entre dos momentos. */
const crece = (desde, hasta) => ({ en: [0, desde, hasta, FIN, 1], o: [0, 1, 1, 1, 0], ancho: [0, 0, 1, 1, 1] });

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
      signo(258, 20, 24, 'candado', 'gris', seVa(0.24)), signo(258, 20, 24, 'abierto', 'verde', salta(0.28)),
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
    cuenta: 'Tu consulta pasa al primer lugar de la fila de soporte.',
    piezas: [
      signo(262, 6, 28, 'audifonos', 'blanco', undefined, 'azul'), letra(80, 12, 170, 'Consultas a soporte', { color: 'gris' }),
      ...[0, 1].flatMap((n) => { const m = { en: [0, 0.24, 0.4, FIN, 1], dy: [0, 0, 36, 36, 0] }; const y = 36 + n * 36; return [tarjeta(78, y, 214, 30, m), signo(84, y + 7, 16, 'reloj', 'gris', m), raya(108, y + 12, 110, m)]; }),
      ...(() => { const m = { en: [0, 0.2, 0.4, FIN, 1], dy: [0, 0, -72, -72, 0] }; return [{ ...tarjeta(78, 108, 214, 30, m, 'azul'), fondo: 'azulSuave' }, signo(84, 115, 16, 'chat', 'azul', m), letra(108, 115, 110, 'Tu consulta', { mueve: m })]; })(),
      pastilla(212, 41, 74, 'Respondida', 'verde', 'blanco', salta(0.6)),
    ],
  },

  // Talleres.
  citas: {
    cuenta: 'Llegan solicitudes de hora a la agenda del taller y el taller las confirma.',
    piezas: [
      tarjeta(78, 8, 214, 144), signo(88, 14, 16, 'calendario', 'azul'), letra(108, 14, 120, 'Tu agenda', { tam: 12 }),
      ...([['Lunes 10:00', 'Cambio de aceite'], ['Lunes 15:30', 'Frenos'], ['Martes 9:00', 'Mantención']]).flatMap(([hora, trabajo], n) => {
        const y = 36 + n * 38; const m = entra(0.06 + n * 0.12, 24, 0); const confirma = 0.46 + n * 0.12;
        return [tarjeta(86, y, 198, 33, m), letra(94, y + 2, 100, hora, { color: 'gris', tam: 10, mueve: m }), letra(94, y + 15, 106, trabajo, { mueve: m }),
          pastilla(204, y + 7, 74, 'Nueva', 'azulSuave', 'azul', viaja(0.1 + n * 0.12, confirma, 0, 0)), pastilla(204, y + 7, 74, 'Confirmada', 'verde', 'blanco', salta(confirma))];
      }),
    ],
  },
  espacio: {
    cuenta: 'Un auto avanza por Recepción, Diagnóstico, Reparación y Listo, y el cliente ve cada paso en su teléfono.',
    piezas: [
      tarjeta(78, 8, 126, 144), { x: 98, y: 28, w: 4, h: 102, fondo: 'linea', radio: 2 },
      ...(['Recepción', 'Diagnóstico', 'Reparación', 'Listo']).flatMap((etapa, n) => {
        const y = 16 + n * 34; const pasa = 0.2 + n * 0.17;
        return [{ x: 92, y: y + 3, w: 16, h: 16, fondo: 'blanco', borde: 'linea', radio: 8 }, letra(118, y + 3, 82, etapa, { tam: 12 }), ...(n < 3 ? [signo(90, y + 1, 20, 'check', 'verde', salta(pasa), 'blanco')] : [])];
      }),
      signo(87, 14, 26, 'auto', 'blanco', { en: [0, 0.14, 0.24, 0.31, 0.41, 0.48, 0.58, 0.95, 1], o: [1, 1, 1, 1, 1, 1, 1, 1, 0], dy: [0, 0, 34, 34, 68, 68, 102, 102, 102] }, 'azul'),
      { x: 214, y: 8, w: 78, h: 144, fondo: 'marino', radio: 12 }, { x: 219, y: 15, w: 68, h: 130, fondo: 'blanco', radio: 8 },
      letra(221, 21, 64, 'Tu cliente', { izquierda: false, color: 'gris', tam: 10 }), signo(235, 40, 36, 'auto', 'azul'),
      raya(225, 84, 56), raya(225, 84, 56, { en: [0, 0.14, 0.24, 0.31, 0.41, 0.48, 0.58, FIN, 1], o: [1, 1, 1, 1, 1, 1, 1, 1, 0], ancho: [0.1, 0.1, 0.4, 0.4, 0.7, 0.7, 1, 1, 1] }, 'verde'),
      signo(243, 97, 20, 'campana', 'azul', salta(0.62)), pastilla(223, 120, 60, 'Auto listo', 'verde', 'blanco', salta(0.66)),
    ],
  },
  contacto: {
    cuenta: 'En el perfil del taller se ve su correo, y se suman su teléfono y un botón de WhatsApp.',
    piezas: [
      tarjeta(78, 8, 214, 144), signo(90, 16, 32, 'llave', 'marino', undefined, 'amarillo'), letra(132, 16, 130, 'Tu taller', { tam: 13 }),
      ...[0, 1, 2, 3, 4].map((n) => signo(132 + n * 14, 34, 11, 'estrella', 'amarillo')),
      { x: 90, y: 58, w: 190, h: 26, fondo: 'azulSuave', radio: 8 }, signo(98, 63, 16, 'correo', 'azul'), letra(122, 63, 150, 'taller@correo.cl'),
      { x: 90, y: 88, w: 190, h: 26, fondo: 'azul', radio: 8, mueve: salta(0.26) }, signo(98, 93, 16, 'telefono', 'blanco', salta(0.26)), letra(122, 93, 150, 'Llamar', { color: 'blanco', tam: 12, mueve: salta(0.26) }),
      { x: 90, y: 118, w: 190, h: 26, fondo: 'verde', radio: 8, mueve: salta(0.52) }, signo(98, 123, 16, 'whatsapp', 'blanco', salta(0.52)), letra(122, 123, 150, 'Escribir por WhatsApp', { color: 'blanco', tam: 12, mueve: salta(0.52) }),
    ],
  },
  diagnostico: {
    cuenta: 'Un conductor publica la falla de su auto y el taller le responde con su diagnóstico.',
    piezas: [
      signo(262, 10, 26, 'persona', 'blanco', undefined, 'marino'),
      { ...tarjeta(112, 8, 142, 36, entra(0.05, 12, 0)), fondo: 'azulSuave' }, letra(122, 11, 126, 'Falla publicada', { color: 'gris', tam: 10, mueve: entra(0.05, 12, 0) }), letra(122, 24, 126, 'Suena al frenar', { mueve: entra(0.05, 12, 0) }),
      tarjeta(80, 54, 190, 66, entra(0.3, -24, 0), 'azul'), signo(88, 62, 28, 'llave', 'marino', entra(0.3, -24, 0), 'amarillo'),
      letra(124, 58, 140, 'Tu diagnóstico', { color: 'gris', tam: 10, mueve: entra(0.3, -24, 0) }), letra(124, 73, 140, 'Pastillas gastadas', { tam: 13, mueve: entra(0.42, -8, 0) }),
      letra(124, 96, 140, 'Hay que cambiarlas', { mueve: entra(0.54, -8, 0) }),
      pastilla(176, 128, 116, 'Falla respondida', 'verde', 'blanco', salta(0.7)),
    ],
  },
  sugerido: {
    cuenta: 'Alguien compra un repuesto y, entre los talleres que se lo instalan, el tuyo sube al primer lugar.',
    piezas: [
      tarjeta(78, 6, 214, 28), signo(86, 11, 18, 'caja', 'azul'), letra(110, 12, 108, 'Amortiguadores'), pastilla(224, 10, 62, 'Comprado', 'verdeSuave', 'verde', salta(0.08)),
      letra(80, 38, 150, 'Te lo instalan', { color: 'gris', mueve: entra(0.16) }),
      ...[0, 1].flatMap((n) => { const m = seMuda(0.2 + n * 0.05, 0.42, 33); const y = 56 + n * 33; return [tarjeta(78, y, 214, 29, m), signo(86, y + 6, 17, 'llave', 'gris', m), raya(112, y + 12, 96, m)]; }),
      ...(() => { const m = seMuda(0.3, 0.42, -66); return [{ ...tarjeta(78, 122, 214, 29, m, 'amarillo'), fondo: 'amarilloSuave' }, signo(86, 128, 17, 'llave', 'azul', m), letra(112, 129, 100, 'Tu taller', { tam: 12, mueve: m })]; })(),
      pastilla(224, 60, 62, 'Primero', 'amarillo', 'tinta', salta(0.62)),
    ],
  },
  servicios: {
    cuenta: 'El perfil del taller muestra sus servicios con precio, y el que elige como destacado va primero.',
    piezas: [
      tarjeta(78, 8, 214, 144), letra(90, 13, 150, 'Tus servicios', { tam: 12 }),
      ...([['Cambio de aceite', 'Incluye el filtro', '$45.000'], ['Alineación', 'Incluye balanceo', '$28.000'], ['Cambio de pastillas', 'Incluye revisión', '$38.000']]).flatMap(([nombre, incluye, precio], n) => {
        const y = 33 + n * 39; const elegido = n === 2; const m = seMuda(0.06 + n * 0.08, 0.5, elegido ? -78 : 39);
        return [elegido ? { ...tarjeta(86, y, 198, 34, m, 'amarillo'), fondo: 'amarilloSuave' } : tarjeta(86, y, 198, 34, m), letra(112, y + 3, 116, nombre, { mueve: m }), letra(112, y + 17, 110, incluye, { color: 'gris', tam: 10, mueve: m }),
          letra(230, y + 9, 50, precio, { color: 'azul', mueve: m }), signo(92, y + 10, 14, 'estrella', elegido ? 'amarillo' : 'linea', m)];
      }),
    ],
  },
  'perfil-taller': {
    cuenta: 'El taller pone su portada, elige un color, deja un aviso y suma fotos a su perfil.',
    piezas: [
      tarjeta(78, 8, 214, 144), { x: 79, y: 9, w: 212, h: 42, fondo: 'linea', radio: 7 },
      { x: 79, y: 9, w: 212, h: 42, fondo: 'azul', radio: 7, mueve: crece(0.08, 0.22) }, signo(176, 14, 32, 'auto', 'blanco', salta(0.2)),
      signo(90, 34, 34, 'llave', 'marino', undefined, 'amarillo'), letra(132, 54, 80, 'Tu taller', { tam: 13 }),
      ...(['azul', 'verde', 'rojo']).map((color, n) => ({ x: 220 + n * 22, y: 55, w: 16, h: 16, fondo: color, radio: 8 })), signo(243, 56, 14, 'check', 'blanco', salta(0.32)),
      { x: 90, y: 77, w: 190, h: 22, fondo: 'verde', radio: 6, mueve: salta(0.42) }, letra(92, 80, 186, 'Este sábado abrimos', { izquierda: false, color: 'blanco', mueve: salta(0.42) }),
      ...(['auto', 'caja', 'llave', 'foto']).flatMap((icono, n) => { const m = salta(0.54 + n * 0.07); return [{ x: 90 + n * 49, y: 105, w: 43, h: 40, fondo: 'azulSuave', radio: 6, mueve: m }, signo(101 + n * 49, 115, 20, icono, 'azul', m)]; }),
    ],
  },
  'garage-taller': {
    cuenta: 'Con permiso del dueño, el taller ve el historial del auto y deja registrado su trabajo.',
    piezas: [
      tarjeta(78, 8, 214, 144), signo(88, 14, 36, 'auto', 'azul', undefined, 'azulSuave'), letra(132, 14, 120, 'Auto de tu cliente', { tam: 12 }), pastilla(132, 32, 112, 'El dueño autorizó', 'verdeSuave', 'verde', salta(0.16)),
      signo(260, 18, 22, 'candado', 'gris', seVa(0.12)), signo(260, 18, 22, 'abierto', 'verde', salta(0.18)),
      letra(90, 57, 100, 'Historial', { color: 'gris', tam: 10, mueve: entra(0.28) }),
      ...([['Cambio de aceite', '45.000 km'], ['Batería nueva', '52.000 km']]).flatMap(([trabajo, km], n) => { const y = 73 + n * 19; const m = entra(0.32 + n * 0.1, -10, 0); return [letra(90, y, 116, trabajo, { mueve: m }), letra(212, y, 68, km, { color: 'gris', mueve: m })]; }),
      { ...tarjeta(86, 114, 198, 32, entra(0.56, 0, 14), 'azul'), fondo: 'azulSuave' }, signo(93, 122, 16, 'lapiz', 'azul', entra(0.56, 0, 14)), letra(115, 122, 86, 'Tu trabajo', { mueve: entra(0.56, 0, 14) }),
      pastilla(204, 120, 74, 'Registrado', 'verde', 'blanco', salta(0.72)),
    ],
  },

  // Automotoras.
  publicaciones: {
    cuenta: 'Los autos de la automotora salen a la venta y llega una oferta por uno de ellos.',
    piezas: [
      signo(80, 8, 16, 'tienda', 'azul'), letra(100, 8, 150, 'Tu automotora', { tam: 12 }),
      ...(['$6.990.000', '$8.490.000', '$9.790.000']).flatMap((precio, n) => {
        const x = 78 + n * 73; const m = entra(0.06 + n * 0.09, 0, 16);
        return [tarjeta(x, 30, 68, 78, m), signo(x + 18, 34, 32, 'auto', 'azul', m), letra(x + 2, 66, 64, precio, { izquierda: false, tam: 10, mueve: m }), pastilla(x + 7, 84, 54, 'En venta', 'verdeSuave', 'verde', salta(0.36 + n * 0.06))];
      }),
      { ...tarjeta(118, 116, 174, 36, entra(0.62, 20, 0), 'azul'), fondo: 'azulSuave' }, signo(126, 124, 20, 'chat', 'azul', entra(0.62, 20, 0)),
      letra(154, 118, 130, 'Te hicieron una oferta', { color: 'gris', tam: 10, mueve: entra(0.62, 20, 0) }), letra(154, 132, 130, '$8.200.000', { tam: 13, mueve: entra(0.62, 20, 0) }),
    ],
  },
  flota: {
    cuenta: 'La automotora guarda sus autos, en venta o no, con sus papeles y mantenciones al día.',
    piezas: [
      tarjeta(78, 8, 214, 144), letra(90, 13, 150, 'Tu flota', { tam: 12 }),
      ...([['Suzuki Swift', 'En venta'], ['Kia Morning', 'Guardado'], ['Nissan Versa', 'En venta']]).flatMap(([auto, estado], n) => {
        const y = 33 + n * 39; const m = entra(0.06 + n * 0.1, 26, 0); const listo = 0.42 + n * 0.1;
        return [tarjeta(86, y, 198, 34, m), signo(90, y + 5, 24, 'auto', 'azul', m, 'azulSuave'), letra(119, y + 3, 74, auto, { mueve: m }), letra(119, y + 17, 60, estado, { color: 'gris', tam: 10, mueve: m }),
          signo(195, y + 9, 15, 'documento', 'azul', salta(listo)), signo(213, y + 9, 15, 'llave', 'azul', salta(listo + 0.04)), pastilla(233, y + 7, 47, 'Al día', 'verdeSuave', 'verde', salta(listo + 0.08))];
      }),
    ],
  },
  informes: {
    cuenta: 'Con la patente de un auto se revisan sus multas, si tiene encargo por robo y su revisión técnica.',
    piezas: [
      tarjeta(78, 6, 214, 28), signo(85, 12, 16, 'buscar', 'azul'), letra(107, 12, 80, 'ABCD-12', { tam: 13, mueve: entra(0.06, -8, 0) }), signo(262, 9, 22, 'auto', 'azul', salta(0.14)),
      tarjeta(78, 40, 214, 112), letra(90, 45, 180, 'Informe del auto', { color: 'gris', tam: 10 }),
      ...([['Multas', 'Sin multas'], ['Robo', 'Sin encargo'], ['Rev. técnica', 'Vigente']]).flatMap(([dato, valor], n) => {
        const y = 66 + n * 28; const cuando = 0.26 + n * 0.16;
        return [letra(90, y, 80, dato, { tam: 12 }), raya(178, y + 5, 74, viaja(0.02, cuando, 0, 0)), letra(178, y, 78, valor, { color: 'verde', tam: 12, mueve: entra(cuando + 0.04, -6, 0) }), signo(260, y - 2, 20, 'check', 'verde', salta(cuando + 0.07)), ...(n < 2 ? [{ x: 90, y: y + 21, w: 190, h: 1, fondo: 'linea' }] : [])];
      }),
    ],
  },
  consultas: {
    cuenta: 'Se abre el Garage de un auto en venta y se ven su kilometraje y sus mantenciones.',
    piezas: [
      tarjeta(78, 8, 82, 74), signo(101, 11, 36, 'auto', 'azul'), letra(80, 44, 78, '$7.200.000', { izquierda: false }), pastilla(92, 60, 54, 'En venta', 'azulSuave', 'azul'),
      tarjeta(168, 8, 124, 144), letra(178, 14, 80, 'Su Garage', { tam: 12 }), signo(264, 13, 18, 'candado', 'gris', seVa(0.16)), signo(264, 13, 18, 'abierto', 'verde', salta(0.22)),
      letra(178, 34, 100, 'Kilometraje', { color: 'gris', tam: 10, mueve: entra(0.32, -8, 0) }), letra(178, 48, 104, '82.000 km', { tam: 15, mueve: entra(0.32, -8, 0) }),
      letra(178, 70, 100, 'Mantenciones', { color: 'gris', tam: 10, mueve: entra(0.44, -8, 0) }),
      ...(['Aceite', 'Frenos', 'Correa']).flatMap((trabajo, n) => { const y = 87 + n * 20; const cuando = 0.5 + n * 0.09; return [signo(178, y, 16, 'llave', 'azul', entra(cuando, -8, 0)), letra(200, y, 60, trabajo, { mueve: entra(cuando, -8, 0) }), signo(266, y, 16, 'check', 'verde', salta(cuando + 0.06))]; }),
    ],
  },

  // Compradores.
  'mi-garage': {
    cuenta: 'Tu auto queda guardado con sus mantenciones, documentos y compras, y recibes un aviso a tiempo.',
    piezas: [
      tarjeta(78, 8, 214, 102), signo(88, 14, 34, 'auto', 'blanco', salta(0.06), 'azul'), letra(130, 15, 150, 'Tu auto', { tam: 13 }), letra(130, 31, 150, 'Kia Rio 2018', { color: 'gris' }),
      ...([['llave', 'Mantenciones'], ['documento', 'Documentos'], ['caja', 'Compras']]).flatMap(([icono, dato], n) => { const y = 54 + n * 18; const m = entra(0.2 + n * 0.1, -10, 0); return [signo(97, y, 15, icono, 'azul', m), letra(120, y, 120, dato, { mueve: m }), signo(262, y, 15, 'check', 'verde', salta(0.27 + n * 0.1))]; }),
      { ...tarjeta(84, 117, 208, 35, entra(0.6, 0, 8), 'amarillo'), fondo: 'amarilloSuave' }, signo(91, 122, 24, 'campana', 'tinta', salta(0.64), 'amarillo'),
      letra(123, 119, 160, 'Aviso a tiempo', { color: 'gris', tam: 10, mueve: entra(0.6, 0, 8) }), letra(123, 133, 162, 'Te toca cambio de aceite', { mueve: entra(0.6, 0, 8) }),
    ],
  },
  autos: {
    cuenta: 'En tu Garage ya hay un auto guardado y se suma el segundo.',
    piezas: [
      letra(80, 10, 100, 'Tu Garage', { tam: 13 }), pastilla(230, 8, 62, '1 auto', 'azulSuave', 'azul', seVa(0.5)), pastilla(230, 8, 62, '2 autos', 'azul', 'blanco', salta(0.54)),
      tarjeta(78, 36, 104, 110), signo(102, 44, 56, 'auto', 'azul'), letra(80, 100, 100, 'Toyota Yaris', { izquierda: false }), signo(121, 121, 18, 'check', 'verde'),
      { x: 188, y: 36, w: 104, h: 110, fondo: 'azulSuave', borde: 'linea', radio: 8 }, letra(190, 82, 100, 'Otro auto', { izquierda: false, color: 'gris', mueve: seVa(0.24) }),
      tarjeta(188, 36, 104, 110, entra(0.32, 0, 0), 'azul'), signo(212, 44, 56, 'auto', 'marino', entra(0.32, 30, 0)), letra(190, 100, 100, 'Suzuki Swift', { izquierda: false, mueve: entra(0.44, 0, 6) }), signo(231, 121, 18, 'check', 'verde', salta(0.54)),
    ],
  },
  vender: {
    cuenta: 'Publicas tu auto con su historial a la vista y te escribe un interesado.',
    piezas: [
      tarjeta(78, 8, 180, 98), { x: 86, y: 16, w: 60, h: 48, fondo: 'azulSuave', radio: 6 }, signo(96, 20, 40, 'auto', 'azul'),
      letra(154, 14, 98, 'Tu auto', { color: 'gris', tam: 10 }), letra(154, 28, 98, '$7.450.000', { tam: 14 }), pastilla(154, 47, 66, 'Publicado', 'verde', 'blanco', salta(0.14)),
      ...(['Mantenciones', 'Kilometraje']).flatMap((dato, n) => { const y = 68 + n * 18; const m = entra(0.26 + n * 0.1, -10, 0); return [signo(88, y, 15, 'check', 'verde', m), letra(109, y, 130, dato, { mueve: m })]; }),
      signo(264, 119, 28, 'persona', 'blanco', salta(0.54), 'marino'),
      { ...tarjeta(104, 116, 154, 34, entra(0.58, 16, 0)), fondo: 'azul', borde: 'azul' }, letra(112, 125, 142, '¿Lo puedo ir a ver?', { color: 'blanco', tam: 12, mueve: entra(0.58, 16, 0) }),
    ],
  },
  multas: {
    cuenta: 'Se revisan las multas y el encargo por robo de tu auto, y te llega un aviso cuando hay una multa nueva.',
    piezas: [
      tarjeta(78, 8, 214, 88), signo(88, 15, 30, 'auto', 'azul', undefined, 'azulSuave'), letra(126, 22, 150, 'Tu auto', { tam: 13 }),
      letra(90, 51, 90, 'Robo', { tam: 12 }), letra(166, 51, 90, 'Sin encargo', { color: 'verde', mueve: entra(0.14, -8, 0) }), signo(262, 50, 18, 'check', 'verde', salta(0.2)),
      letra(90, 73, 70, 'Multas', { tam: 12 }), letra(166, 73, 90, 'Sin multas', { color: 'verde', mueve: viaja(0.22, 0.44, 0, 0) }), signo(262, 72, 18, 'check', 'verde', viaja(0.26, 0.44, 0, 0)),
      pastilla(166, 71, 64, '1 nueva', 'rojo', 'blanco', salta(0.5)),
      tarjeta(84, 106, 208, 42, entra(0.6, 0, -12), 'rojo'), signo(92, 113, 28, 'campana', 'blanco', salta(0.64), 'rojo'),
      letra(128, 110, 156, 'Multa nueva', { tam: 13, mueve: entra(0.6, 0, -12) }), letra(128, 127, 156, 'Revísala en tu Garage', { color: 'gris', mueve: entra(0.6, 0, -12) }),
    ],
  },
  valor: {
    cuenta: 'Con los precios de autos parecidos a la venta se estima cuánto vale el tuyo.',
    piezas: [
      letra(80, 6, 200, 'Autos parecidos a la venta', { color: 'gris' }),
      ...(['$7.900.000', '$8.300.000', '$8.100.000']).flatMap((precio, n) => { const x = 78 + n * 73; const m = entra(0.06 + n * 0.1, 0, -14); return [tarjeta(x, 26, 68, 56, m), signo(x + 19, 28, 30, 'auto', 'gris', m), letra(x + 2, 61, 64, precio, { izquierda: false, tam: 10, mueve: m })]; }),
      ...[0, 1, 2].map((n) => signo(104 + n * 73, 84, 16, 'dinero', 'verde', viaja(0.4, 0.54, (1 - n) * 73, 14))),
      { ...tarjeta(84, 94, 208, 56, entra(0.54, 0, 8), 'azul'), fondo: 'azulSuave' }, signo(93, 104, 36, 'auto', 'blanco', entra(0.54, 0, 8), 'azul'),
      letra(138, 99, 146, 'Tu auto vale cerca de', { color: 'gris', tam: 10, mueve: entra(0.54, 0, 8) }), letra(138, 119, 146, '$8.100.000', { tam: 18, color: 'azul', mueve: salta(0.64) }),
    ],
  },
  viajes: {
    cuenta: 'Un auto recorre la ruta de Santiago a Viña del Mar y el plan muestra el peaje, la bencina y los kilómetros.',
    piezas: [
      tarjeta(78, 8, 214, 90), letra(88, 13, 70, 'Santiago'), letra(204, 13, 80, 'Viña del Mar'),
      raya(98, 53, 174), raya(98, 53, 174, crece(0.1, 0.6), 'azul'), signo(262, 31, 20, 'lugar', 'rojo'),
      signo(143, 45, 22, 'dinero', 'blanco', salta(0.26), 'azul'), letra(129, 70, 50, 'Peaje', { izquierda: false, tam: 10, mueve: entra(0.26, 0, 4) }),
      signo(203, 45, 22, 'bencina', 'blanco', salta(0.42), 'marino'), letra(184, 70, 60, 'Bencina', { izquierda: false, tam: 10, mueve: entra(0.42, 0, 4) }),
      signo(86, 32, 24, 'auto', 'azul', { en: [0, 0.1, 0.6, 0.95, 1], o: [1, 1, 1, 1, 0], dx: [0, 0, 146, 146, 146] }),
      ...([['Peajes', '$5.600'], ['Bencina', '$12.000'], ['Ruta', '120 km']]).flatMap(([dato, valor], n) => { const x = 78 + n * 73; const m = entra(0.62 + n * 0.05, 0, 8); return [tarjeta(x, 106, 68, 44, m), letra(x + 2, 110, 64, dato, { izquierda: false, color: 'gris', tam: 10, mueve: m }), letra(x + 2, 127, 64, valor, { izquierda: false, tam: 13, mueve: m })]; }),
    ],
  },
  repuestin: {
    cuenta: 'Le preguntas a Repuestín cuándo cambiar el aceite y responde con el kilometraje y las mantenciones de tu auto.',
    piezas: [
      { ...tarjeta(120, 8, 172, 30, entra(0.05, 16, 0)), fondo: 'azul', borde: 'azul' }, letra(130, 15, 156, '¿Cuándo cambio el aceite?', { color: 'blanco', mueve: entra(0.05, 16, 0) }),
      tarjeta(80, 48, 200, 102, entra(0.28, -20, 0), 'azul'), letra(92, 54, 180, 'A los 60.000 km', { tam: 14, mueve: entra(0.28, -20, 0) }),
      signo(92, 76, 16, 'llave', 'azul', entra(0.42, -8, 0)), letra(114, 76, 160, 'Último: a los 50.000 km', { mueve: entra(0.42, -8, 0) }),
      signo(92, 96, 16, 'auto', 'azul', entra(0.52, -8, 0)), letra(114, 96, 160, 'Tu auto va en 56.400 km', { mueve: entra(0.52, -8, 0) }),
      raya(92, 118, 176, entra(0.6, 0, 0)), raya(92, 118, 113, crece(0.62, 0.74), 'azul'), letra(92, 129, 176, 'Te quedan 3.600 km', { color: 'verde', mueve: entra(0.74, 0, 4) }),
    ],
  },
};

/** La escena de una función. Una animación nueva en el servidor que esta versión no conoce no se dibuja. */
export function escenaDe(animacion, comisiones) {
  if (animacion === 'comision') return comisiones.length ? comision(comisiones) : null;
  return ESCENAS[animacion] ?? null;
}
export const ANIMACIONES = ['comision', ...Object.keys(ESCENAS)];
