/**
 * Los planes de tienda se arman con lo que entrega el servidor: precio y valores (`/v1/config/planes`) y el nombre y la
 * explicación de cada permiso (`/v1/config/planes/permisos`). Se editan en «Permisos planes» del mantenedor. Lo escrito aquí
 * es la copia del 31-dic-2026, para cuando no hay conexión. La app arma los suyos igual (`mobile/utils/planes-tienda.ts`).
 */

export const PERMISO_COMISION = 'comision.porcentaje';
export const PERMISO_REPUESTOS = 'productos.max';
export const PLAN_TIENDA_GRATIS = 'GRATIS';
const RECOMENDADO = 'MEDIO';
const SIN_LIMITE = 'SIN_LIMITE';

const numero = (n) => n.toLocaleString('es-CL');
const pesos = (n) => `$${numero(Math.round(n))}`;

/** Un valor del servidor como se usa en la tabla: nulo si el plan no lo trae. */
const leer = (texto, clave) => {
  if (clave === PERMISO_COMISION && texto === '0') return 0;
  if (texto == null || texto === 'NO' || texto === '0') return null;
  if (texto === 'SI') return true;
  return texto === SIN_LIMITE || !Number.isFinite(Number(texto)) ? texto : Number(texto);
};

/** Cómo se lee en la tarjeta un permiso que no es un simple sí o no. */
const FRASES = {
  [PERMISO_COMISION]: (n) => `Comisión de ${numero(n ?? 0)} % + IVA por venta`,
  'retiros.dias_minimos': (n) => `Retira tu dinero cada ${n} días`,
  'promocionados.max': (n) => (n == null ? 'Promociona repuestos sin límite' : `Promociona hasta ${numero(n)} ${n === 1 ? 'repuesto' : 'repuestos'} a la vez`),
  'promociones.max': (n) => (n == null ? 'Promociones sin límite' : `${numero(n)} ${n === 1 ? 'promoción' : 'promociones'} a la vez en tu página`),
  'promociones.productos_max': (n) => (n == null ? 'Repuestos sin límite en cada promoción' : `Hasta ${numero(n)} repuestos por promoción`),
};

/** Un permiso con su valor: «Retira tu dinero cada 14 días», «Panel del vendedor», «Promociones sin límite». */
export function leerPermiso(clave, nombre, valor) {
  if (valor === true || valor === 'SI') return nombre;
  const n = valor === SIN_LIMITE || valor == null ? null : Number(valor);
  return FRASES[clave]?.(n) ?? (n == null ? `${nombre}: sin límite` : `${nombre}: ${numero(n)}`);
}

const enCelda = (clave) => (valor) => {
  if (valor === SIN_LIMITE) return 'Sin límite';
  if (typeof valor !== 'number') return String(valor);
  if (clave === PERMISO_COMISION) return `${numero(valor)} %`;
  return clave === 'retiros.dias_minimos' ? `Cada ${valor} días` : numero(valor);
};

/** La comisión de un plan; sin un número del servidor, nula: no se muestra. */
const porcentaje = (texto) => (texto == null || texto === '' || !Number.isFinite(Number(texto)) ? null : Number(texto));

function filaDe(permiso, planes) {
  const { clave, nombre } = permiso;
  let valores = planes.map((p) => leer(p.beneficios?.[clave], clave));
  // La prioridad es un orden entre planes: solo «el primero» le dice algo a la tienda.
  if (clave === 'repuestin.prioridad') {
    const mayor = Math.max(0, ...valores.map(Number));
    valores = valores.map((v) => (mayor > 0 && Number(v) === mayor ? true : null));
  }
  return { nombre, valores, permiso: clave, en: (valor) => leerPermiso(clave, nombre, valor), celda: enCelda(clave), detalle: permiso.descripcion };
}

export function armarPlanesTienda(planes, permisos, modeloActivo) {
  const enOrden = [...planes].sort((a, b) => Number(a.mensualidad) - Number(b.mensualidad));
  const lista = enOrden.map((p) => {
    const tope = p.beneficios?.[PERMISO_REPUESTOS];
    return {
      codigo: p.codigo,
      nombre: p.nombre,
      lema: p.descripcion ?? '',
      precio: Number(p.mensualidad),
      tope: tope == null || tope === SIN_LIMITE ? null : Number(tope),
      comision: porcentaje(p.beneficios?.[PERMISO_COMISION]),
      ...(p.codigo === RECOMENDADO ? { recomendado: true } : {}),
      // Con los planes apagados se leen «Pronto»; encendidos, un plan que no se ofrece se quita (`soloEnVenta`).
      ...(modeloActivo ? (p.disponible === false ? { fueraDeVenta: true } : {}) : { pronto: true }),
    };
  });
  const gratis = lista.find((p) => p.precio === 0);
  const pagado = enOrden.find((p) => Number(p.mensualidad) > 0);
  const ingreso = Number(pagado?.implementacion ?? 0);
  const meses = Number(pagado?.mesesGratis ?? 0);
  const conMes = meses > 0 ? { gratis: true, etiqueta: 'Tu primer plan pagado', titulo: meses === 1 ? '1 mes gratis' : `${meses} meses gratis`, texto: 'en la mensualidad del plan que elijas' } : null;
  const pronto = modeloActivo ? [] : [true];
  return {
    planes: lista,
    filas: permisos.filter((p) => p.perfil === 'TIENDA' && p.clave !== PERMISO_REPUESTOS)
      .sort((a, b) => a.orden - b.orden).map((p) => filaDe(p, enOrden)).filter((f) => f.valores.some((v) => v != null)),
    lanzamiento: conMes ? { ...conMes, quienes: ingreso ? `Pagas ${pesos(ingreso)} de ingreso, una sola vez` : 'Una sola vez por tienda', ...(modeloActivo ? {} : { pronto: true }) } : undefined,
    // Lo que solo rige con los planes encendidos se lee «Pronto» hasta entonces.
    notas: [
      ...(ingreso ? [[`Ingreso de ${pesos(ingreso)}, una sola vez.`, 'Se paga con tu primer plan pagado. Te ayudamos a cargar hasta 500 repuestos con foto y compatibilidad.', ...pronto]] : []),
      ['Solo pagas comisión cuando vendes.', 'Se suman el IVA y lo que cobra Flow por procesar el pago.'],
      ...(gratis ? [['Si cancelas o no pagas, vuelves al Gratis.', `Quedan a la vista hasta ${numero(gratis.tope ?? 0)} repuestos. El resto se pausa, no se borra.`, ...pronto]] : []),
      ['Los agotados y pausados no ocupan cupo.', 'Solo cuenta lo publicado y con stock.'],
    ],
  };
}

/** Un perfil sin los planes que hoy no se ofrecen. `conservar`: el que la tienda ya tiene se sigue viendo. */
export function soloEnVenta(perfil, conservar) {
  const queda = perfil.planes.map((p) => !p.fueraDeVenta || p.codigo === conservar);
  if (queda.every(Boolean)) return perfil;
  return {
    ...perfil,
    planes: perfil.planes.filter((_, i) => queda[i]),
    filas: perfil.filas.map((f) => ({ ...f, valores: f.valores.filter((_, i) => queda[i]) })),
  };
}

const p = (orden, clave, nombre, descripcion, animacion) =>
  ({ perfil: 'TIENDA', clave, nombre, descripcion, animacion, orden });

export const PERMISOS_RESPALDO = [
  p(10, PERMISO_COMISION, 'Comisión por venta', 'Lo que cobra RepuesTop solo cuando vendes, más IVA. El cargo de la pasarela de pago va aparte.', 'comision'),
  p(20, PERMISO_REPUESTOS, 'Repuestos publicados', 'Cuántos repuestos con stock puedes tener a la vista. Los agotados y pausados no cuentan.', 'repuestos'),
  p(30, 'panel.acceso', 'Panel del vendedor', 'Entra desde el computador a cargar y ordenar tu inventario completo.', 'panel'),
  p(40, 'perfil.editar', 'Editar el perfil de tu tienda', 'Cambia tu portada, tus fotos, tu descripción y lo que destacas en tu página.', 'perfil'),
  p(50, 'encargos.ofertar', 'Ofertar en encargos', 'Envía tu oferta cuando un comprador encarga un repuesto que no encontró.', 'encargos'),
  p(60, 'retiros.dias_minimos', 'Retiro de tu dinero', 'Cada cuántos días puedes pedir el pago de tus ventas. Los depósitos salen los jueves.', 'retiros'),
  p(70, 'promocionados.max', 'Repuestos destacados', 'Cuántos repuestos puedes promocionar a la vez para que salgan primero en las búsquedas.', 'destacados'),
  p(80, 'cotizaciones.usar', 'Modo cotizar', 'Publica repuestos sin precio y envía cotizaciones a quienes te preguntan.', 'cotizar'),
  p(90, 'repuestin.configurar', 'Configurar Repuestín', 'Dile a Repuestín en qué marcas y repuestos te especializas.', 'configurar'),
  p(100, 'repuestin.recomendado', 'Repuestín te recomienda', 'Repuestín sugiere tu tienda a los compradores que buscan lo que vendes.', 'recomendado'),
  p(110, 'repuestin.prioridad', 'Primero en Repuestín', 'Entre las tiendas que sirven, Repuestín muestra primero la tuya.', 'recomendado'),
  p(120, 'carga.asistida', 'Ayuda con la carga', 'Pide a soporte que te ayude a subir tus repuestos.', 'carga'),
  p(130, 'garage.clientes', 'Garage de tus clientes', 'Con permiso del dueño, revisa los datos de su auto para vender la pieza correcta.', 'garage'),
  p(140, 'promociones.max', 'Promociones a la vez', 'Cuántas promociones con precio rebajado puedes tener activas en tu perfil.', 'promociones'),
  p(150, 'promociones.productos_max', 'Repuestos por promoción', 'Cuántos repuestos puedes sumar a cada promoción.', 'promociones'),
  p(160, 'atencion.prioritaria', 'Soporte prioritario', 'Tus consultas a soporte se atienden primero.', 'soporte'),
];

/** Los valores de cada plan, en el orden de los permisos de arriba. */
const plan = (codigo, nombre, descripcion, mensualidad, valores) => ({
  codigo, nombre, descripcion, perfil: 'TIENDA', mensualidad, disponible: true,
  implementacion: mensualidad ? 50000 : 0, mesesGratis: mensualidad ? 1 : 0,
  beneficios: Object.fromEntries(PERMISOS_RESPALDO.map((x, i) => [x.clave, valores[i]])),
});

export const PLANES_RESPALDO = [
  plan('GRATIS', 'Gratis', 'Para probar RepuesTop: publica y vende tus primeros repuestos sin pagar mensualidad.', 0,
    ['7', '50', 'NO', 'NO', 'NO', '30', '0', 'NO', 'NO', 'NO', '0', 'NO', 'NO', '0', '0', 'NO']),
  plan('BASICO', 'Básico', 'Hasta 500 repuestos, tu perfil propio y ofertas en los encargos.', 9990,
    ['7', '500', 'SI', 'SI', 'SI', '14', '2', 'NO', 'NO', 'NO', '0', 'NO', 'NO', '0', '0', 'NO']),
  plan('MEDIO', 'Medio', 'Cotizaciones, Repuestín te recomienda y ayuda con la carga. Hasta 20.000 repuestos.', 49990,
    ['5', '20000', 'SI', 'SI', 'SI', '7', '5', 'SI', 'SI', 'SI', '1', 'SI', 'SI', '1', '10', 'NO']),
  plan('AVANZADO', 'Avanzado', 'Sin límite de repuestos ni promociones, y primero en Repuestín.', 99990,
    ['3', SIN_LIMITE, 'SI', 'SI', 'SI', '7', '10', 'SI', 'SI', 'SI', '2', 'SI', 'SI', SIN_LIMITE, SIN_LIMITE, 'SI']),
];

// Hasta que responda el servidor los planes se leen «Pronto» y sin comisión: esa cifra solo la dice él.
const copia = armarPlanesTienda(PLANES_RESPALDO, PERMISOS_RESPALDO, false);
let vigentes = { ...copia, planes: copia.planes.map((x) => ({ ...x, comision: null })) };
let rigen = false;
let alDia = false;
const alCambiar = new Set();
let permisosVigentes = PERMISOS_RESPALDO;

/** Lo último que se leyó del servidor, o la copia escrita aquí. */
export const planesTiendaVigentes = () => vigentes;
export const permisoPublico = (clave) => permisosVigentes.find((x) => x.clave === clave);

/** Falso si no se pudo leer si los planes rigen: hay que volver a preguntar. */
export const planesTiendaAlDia = () => alDia;
export const oirPlanesTienda = (oyente) => { alCambiar.add(oyente); return () => alCambiar.delete(oyente); };

/**
 * Con los planes apagados el servidor no manda el Gratis (las apps antiguas lo ofrecerían). Aquí se suma el de la copia, y se
 * lee «Pronto» como los demás. Encendidos no se suma: si no viene, es que no se ofrece.
 */
const conGratis = (planes, modeloActivo) =>
  (modeloActivo || planes.some((x) => x.codigo === PLAN_TIENDA_GRATIS) ? planes : [...planes, ...PLANES_RESPALDO.filter((x) => x.codigo === PLAN_TIENDA_GRATIS)]);

/**
 * Deja puestos los planes que entregó el servidor. Sin permisos legibles se conservan los textos de la copia, y con
 * `modeloActivo` nulo (no se pudo leer), lo último que se supo.
 */
export function fijarPlanesTienda(planes, permisos, modeloActivo) {
  const deTienda = planes.filter((x) => x.perfil === 'TIENDA');
  if (permisos?.some((x) => x.perfil === 'TIENDA')) permisosVigentes = permisos.filter((x) => x.perfil === 'TIENDA');
  alDia = modeloActivo != null;
  if (alDia) rigen = modeloActivo;
  if (!deTienda.length) return;
  vigentes = armarPlanesTienda(conGratis(deTienda, rigen), permisosVigentes, rigen);
  alCambiar.forEach((oyente) => oyente());
}
