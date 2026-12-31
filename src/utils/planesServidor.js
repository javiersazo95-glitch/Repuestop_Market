/**
 * Los planes de los cuatro perfiles se arman con lo que entrega el servidor: precio y valores (`/v1/config/planes`) y el nombre y
 * la explicación de cada permiso (`/v1/config/planes/permisos`). Se editan en «Permisos planes» del mantenedor. La copia para
 * cuando no hay conexión está en `planesRespaldo`. La app arma los suyos igual (`mobile/utils/planes-servidor.ts`).
 */
import { remoteConfig } from '../remoteConfig/remoteConfig';
import { datosInforme } from './datosInforme';
import { PERMISO_COMISION, PERMISO_REPUESTOS, PERMISOS_RESPALDO, PLANES_RESPALDO, SIN_LIMITE } from './planesRespaldo';

export { PERMISO_COMISION, PERMISO_REPUESTOS, PERMISOS_RESPALDO, PLANES_RESPALDO };
export const PLAN_TIENDA_GRATIS = 'GRATIS';

/** De cada perfil: cómo lo llama el servidor, el permiso que va en grande, su plan sin pago, el recomendado y su interruptor. */
const PERFILES = {
  tiendas: { perfil: 'TIENDA', tope: PERMISO_REPUESTOS, gratis: PLAN_TIENDA_GRATIS, recomendado: 'MEDIO' },
  talleres: { perfil: 'TALLER', tope: 'citas.max_mes', gratis: 'TALLER_GRATIS', recomendado: 'TALLER_MEDIO', activo: 'taller.plan.activo' },
  automotora: { perfil: 'AUTOMOTORA', tope: 'autos.max', gratis: 'AUTOMOTORA_GRATIS', recomendado: 'AUTOMOTORA_MEDIO', activo: 'automotora.plan.activo' },
  garage: { perfil: 'GARAGE', tope: 'vehiculos.max', gratis: 'GARAGE_BASICO', recomendado: 'GARAGE_MEDIO', activo: 'garage.plan.activo' },
};
/** El perfil que dice el servidor → la clave de sus planes. */
export const claveDePerfil = (perfil) => Object.keys(PERFILES).find((clave) => PERFILES[clave].perfil === perfil);
export const esPlanGratis = (codigo) => Object.values(PERFILES).some((p) => p.gratis === codigo);
/** El permiso que cada tarjeta muestra en grande. */
export const permisoTope = (clave) => PERFILES[clave].tope;
/** Planes que ya no existen: si un servidor antiguo los manda, no se muestran. */
const RETIRADOS = ['TALLER_SUPER'];
/** Un orden entre planes: solo «el primero» le dice algo a quien elige. */
const PRIORIDADES = ['repuestin.prioridad', 'sugerido.prioridad'];

const numero = (n) => n.toLocaleString('es-CL');
const pesos = (n) => `$${numero(Math.round(n))}`;
const plural = (n, uno, varios) => `${numero(n)} ${n === 1 ? uno : varios}`;

/** Un valor del servidor como se usa en la tabla: nulo si el plan no lo trae. */
const leer = (texto, clave) => {
  if (clave === PERMISO_COMISION && texto === '0') return 0;
  if (texto == null || texto === 'NO' || texto === '0') return null;
  if (texto === 'SI') return true;
  return texto === SIN_LIMITE || !Number.isFinite(Number(texto)) ? texto : Number(texto);
};

/** Cómo se lee en la tarjeta un permiso que no es un simple sí o no; `n` nulo es sin límite. */
const FRASES = {
  [PERMISO_COMISION]: (n) => `Comisión de ${numero(n ?? 0)} % + IVA por venta`,
  [PERMISO_REPUESTOS]: (n) => (n == null ? 'Repuestos publicados sin límite' : `Hasta ${plural(n, 'repuesto publicado', 'repuestos publicados')}`),
  'retiros.dias_minimos': (n) => `Retira tu dinero cada ${n} días`,
  'promocionados.max': (n) => (n == null ? 'Promociona repuestos sin límite' : `Promociona hasta ${plural(n, 'repuesto', 'repuestos')} a la vez`),
  'promociones.max': (n) => (n == null ? 'Promociones sin límite' : `${plural(n, 'promoción', 'promociones')} a la vez en tu página`),
  'promociones.productos_max': (n) => (n == null ? 'Repuestos sin límite en cada promoción' : `Hasta ${numero(n)} repuestos por promoción`),
  'citas.max_mes': (n) => (n == null ? 'Citas sin límite' : n ? `Hasta ${plural(n, 'cita nueva', 'citas nuevas')} al mes` : 'Sin citas en línea'),
  'servicios.max': (n) => (n == null ? 'Servicios publicados sin límite' : `Hasta ${plural(n, 'servicio publicado', 'servicios publicados')}`),
  'fotos.max': (n) => (n == null ? 'Fotos de tu taller sin límite' : `Hasta ${plural(n, 'foto', 'fotos')} de tu taller`),
  'servicios.destacados': (n) => (n == null ? 'Servicios destacados sin límite' : plural(n, 'servicio destacado', 'servicios destacados')),
  'autos.max': (n) => (n == null ? 'Autos a la venta sin límite' : `${plural(n, 'auto', 'autos')} a la venta a la vez`),
  'flota.max': (n) => (n == null ? 'Flota sin límite' : `${plural(n, 'vehículo', 'vehículos')} en tu flota`),
  'informes.mes': (n, perfil) => (n == null ? 'Informes de vehículos sin límite'
    : perfil === 'GARAGE' ? `${plural(n, 'informe', 'informes')} de otros autos al mes` : `${plural(n, 'informe', 'informes')} de vehículos al mes`),
  'garage.consultas_mes': (n) => (n == null ? 'Consultas a Garage sin límite' : `${plural(n, 'consulta', 'consultas')} a Garage al mes`),
  'vehiculos.max': (n) => (n == null ? 'Autos en tu Garage sin límite' : `${plural(n, 'auto', 'autos')} en tu Garage`),
  'venta.avisos': (n) => (n == null ? 'Vende autos sin límite' : `Vende hasta ${plural(n, 'auto', 'autos')} a la vez`),
  'viajes.mes': (n) => (n == null ? 'Viajes guiados sin límite' : `${plural(n, 'viaje guiado', 'viajes guiados')} al mes`),
  'viajes.km_mes': (n) => (n == null ? 'Kilómetros guiados sin límite' : `Hasta ${numero(n)} km guiados al mes`),
  'repuestin.mes': (n) => (n == null ? 'Consultas a Repuestín sin límite' : `${plural(n, 'consulta', 'consultas')} a Repuestín al mes`),
  'informes.autos_mes': (n) => (n == null ? 'Autos nuevos revisados sin límite' : `${plural(n, 'auto nuevo revisado', 'autos nuevos revisados')} al mes`),
};

/** Un permiso con su valor: «Retira tu dinero cada 14 días», «Panel del vendedor», «Promociones sin límite». */
export function leerPermiso(clave, nombre, valor, perfil) {
  if (valor === true || valor === 'SI' || PRIORIDADES.includes(clave)) return nombre;
  const n = valor === SIN_LIMITE || valor == null ? null : Number(valor);
  return FRASES[clave]?.(n, perfil) ?? (n == null ? `${nombre}: sin límite` : `${nombre}: ${numero(n)}`);
}

const enCelda = (clave) => (valor) => {
  if (valor === SIN_LIMITE) return 'Sin límite';
  if (typeof valor !== 'number') return String(valor);
  if (clave === PERMISO_COMISION) return `${numero(valor)} %`;
  return clave === 'retiros.dias_minimos' ? `Cada ${valor} días` : numero(valor);
};

/** La comisión de un plan; sin un número del servidor, nula: no se muestra. */
const porcentaje = (texto) => (texto == null || texto === '' || !Number.isFinite(Number(texto)) ? null : Number(texto));

function filaDe({ clave, nombre, descripcion, perfil }, planes) {
  let valores = planes.map((p) => leer(p.beneficios?.[clave], clave));
  if (PRIORIDADES.includes(clave)) {
    const mayor = Math.max(0, ...valores.map(Number));
    valores = valores.map((v) => (mayor > 0 && Number(v) === mayor ? true : null));
  }
  return { nombre, valores, permiso: clave, en: (valor) => leerPermiso(clave, nombre, valor, perfil), celda: enCelda(clave), detalle: descripcion };
}

/** Lo que entrega un proveedor de datos se nombra solo si hoy está encendido (`datosInforme`). */
function seNombra(clave) {
  const { hay, informe } = datosInforme();
  if (clave === 'informes.mes') return informe;
  return !['avisos.multas_robo', 'informes.autos_mes'].includes(clave) || (hay.includes('multas') && hay.includes('encargo-robo'));
}

/** «viajes guiados, multas y su valor» → «viajes guiados y su valor» mientras no haya quien entregue las multas. */
const lemaDe = (texto) => texto.replace(/, (multas|revisa informes|más informes) y /, (todo, que) =>
  (seNombra(que === 'multas' ? 'avisos.multas_robo' : 'informes.mes') ? todo : ' y '));

/** El primer plan pagado de una tienda lleva un ingreso y su primer mes gratis; ambos los dice el servidor. */
function condicionesTienda(enOrden, lista, activo) {
  const pagado = enOrden.find((p) => Number(p.mensualidad) > 0);
  const gratis = lista.find((p) => p.precio === 0);
  const ingreso = Number(pagado?.implementacion ?? 0);
  const meses = Number(pagado?.mesesGratis ?? 0);
  // Lo que solo rige con los planes encendidos se lee «Pronto» hasta entonces.
  const pronto = activo ? [] : [true];
  return {
    lanzamiento: meses > 0 ? {
      gratis: true, etiqueta: 'Tu primer plan pagado', titulo: meses === 1 ? '1 mes gratis' : `${meses} meses gratis`, texto: 'en la mensualidad del plan que elijas',
      quienes: ingreso ? `Pagas ${pesos(ingreso)} de ingreso, una sola vez` : 'Una sola vez por tienda', ...(activo ? {} : { pronto: true }),
    } : undefined,
    notas: [
      ...(ingreso ? [[`Ingreso de ${pesos(ingreso)}, una sola vez.`, 'Se paga con tu primer plan pagado. Te ayudamos a cargar hasta 500 repuestos con foto y compatibilidad.', ...pronto]] : []),
      ['Solo pagas comisión cuando vendes.', 'Se suman el IVA y lo que cobra Flow por procesar el pago.'],
      ...(gratis ? [['Si cancelas o no pagas, vuelves al Gratis.', `Quedan a la vista hasta ${numero(gratis.tope ?? 0)} repuestos. El resto se pausa, no se borra.`, ...pronto]] : []),
      ['Los agotados y pausados no ocupan cupo.', 'Solo cuenta lo publicado y con stock.'],
    ],
  };
}

/** Los planes y las filas de un perfil. `activo`: su cobro ya está encendido; si no, se leen «Pronto». */
export function armarPlanes(clave, planes, permisos, activo) {
  const { perfil, tope, gratis, recomendado } = PERFILES[clave];
  const enOrden = planes.filter((p) => p.perfil === perfil && !RETIRADOS.includes(p.codigo)).sort((a, b) => Number(a.mensualidad) - Number(b.mensualidad));
  // El Garage sin plan ya se usa hoy: no es algo por venir.
  const yaRige = (p) => activo || (clave === 'garage' && p.codigo === gratis);
  const lista = enOrden.map((p) => {
    const valor = p.beneficios?.[tope];
    const precio = Number(p.mensualidad);
    return {
      codigo: p.codigo,
      nombre: p.nombre,
      lema: lemaDe(p.descripcion ?? ''),
      precio,
      tope: valor == null || valor === SIN_LIMITE ? null : Number(valor),
      ...(clave === 'tiendas' ? { comision: porcentaje(p.beneficios?.[PERMISO_COMISION]) } : {}),
      // El año del Garage se paga por once meses.
      ...(clave === 'garage' && precio ? { anual: precio * 11 } : {}),
      ...(p.codigo === recomendado ? { recomendado: true } : {}),
      // Apagados se leen «Pronto»; encendidos, un plan que no se ofrece se quita (`soloEnVenta`).
      ...(!yaRige(p) ? { pronto: true } : activo && p.disponible === false ? { fueraDeVenta: true } : {}),
    };
  });
  return {
    planes: lista,
    filas: permisos.filter((p) => p.perfil === perfil && p.clave !== tope && p.visible !== false && seNombra(p.clave))
      .sort((a, b) => a.orden - b.orden).map((p) => filaDe(p, enOrden)).filter((f) => f.valores.some((v) => v != null)),
    ...(clave === 'tiendas' ? condicionesTienda(enOrden, lista, activo) : {}),
  };
}

/** Un perfil sin los planes que hoy no se ofrecen. `conservar`: el que la cuenta ya tiene se sigue viendo. */
export function soloEnVenta(perfil, conservar) {
  const queda = perfil.planes.map((p) => !p.fueraDeVenta || p.codigo === conservar);
  if (queda.every(Boolean)) return perfil;
  return {
    ...perfil,
    planes: perfil.planes.filter((_, i) => queda[i]),
    filas: perfil.filas.map((f) => ({ ...f, valores: f.valores.filter((_, i) => queda[i]) })),
  };
}

const de = (lista, clave) => lista.filter((x) => x.perfil === PERFILES[clave].perfil);
/** De cada perfil, lo último que entregó el servidor o la copia. `leido`: ya respondió. */
const crudos = Object.fromEntries(Object.keys(PERFILES).map((clave) => [clave, { planes: de(PLANES_RESPALDO, clave), permisos: de(PERMISOS_RESPALDO, clave), leido: false }]));
const armados = new Map();
let rigenTiendas = false;
let alDia = false;
let version = 0;
const alCambiar = new Set();

/** El cobro de las tiendas lo dice `/config/plan-comercial`; el de los demás, su interruptor. */
const rige = (clave) => (clave === 'tiendas' ? rigenTiendas : remoteConfig.parametro(PERFILES[clave].activo, false) === true);

/**
 * Con el cobro apagado el servidor no manda el plan sin pago (las apps antiguas lo ofrecerían): se suma el de la copia. Encendido
 * no se suma: si no viene, es que no se ofrece.
 */
function conGratis(clave, planes, activo) {
  const { gratis } = PERFILES[clave];
  return activo || planes.some((x) => x.codigo === gratis) ? planes : [...planes, ...PLANES_RESPALDO.filter((x) => x.codigo === gratis)];
}

/** Los planes de un perfil con lo que hoy se sabe. Mientras no cambie, entrega el mismo objeto. */
export function planesVigentes(clave) {
  const activo = rige(clave);
  const { hay, informe } = datosInforme();
  const llave = [activo, informe, hay.join(), version].join('|');
  const listo = armados.get(clave);
  if (listo?.llave === llave) return listo.datos;
  const { planes, permisos, leido } = crudos[clave];
  const datos = armarPlanes(clave, conGratis(clave, planes, activo), permisos, activo);
  // Hasta que responda el servidor no se dice la comisión: esa cifra solo la dice él.
  if (clave === 'tiendas' && !leido) datos.planes = datos.planes.map((x) => ({ ...x, comision: null }));
  armados.set(clave, { llave, datos });
  return datos;
}

export const permisoPublico = (clave, perfil = 'tiendas') => crudos[perfil]?.permisos.find((x) => x.clave === clave);

/** Falso si no se pudo leer si los planes de tienda rigen: hay que volver a preguntar. */
export const planesTiendaAlDia = () => alDia;
export const versionPlanes = () => version;
export const oirPlanes = (oyente) => { alCambiar.add(oyente); return () => alCambiar.delete(oyente); };

/**
 * Deja puestos los planes que entregó el servidor. Un perfil sin permisos legibles conserva los textos de la copia, y con
 * `activoTiendas` nulo (no se pudo leer), lo último que se supo.
 */
export function fijarPlanes(planes, permisos, activoTiendas) {
  alDia = activoTiendas != null;
  if (alDia) rigenTiendas = activoTiendas;
  Object.keys(PERFILES).forEach((clave) => {
    const suyos = de(planes, clave);
    const textos = de(permisos ?? [], clave);
    if (textos.length) crudos[clave].permisos = textos;
    if (suyos.length) Object.assign(crudos[clave], { planes: suyos, leido: true });
  });
  version += 1;
  alCambiar.forEach((oyente) => oyente());
}
