/**
 * Lo que se cuenta de un plan, listo para mostrar: «Te quedan 3 de 8 informes este mes». Los números los lleva el servidor
 * (`/v1/cuenta/permisos`); aquí solo se redactan. La app usa las mismas frases (`mobile/utils/cupos.ts`).
 */
const numero = (n) => n.toLocaleString('es-CL');

/** Cómo se llama cada cosa que se cuenta: una, varias. */
const MEDIDAS = {
  'productos.max': ['lugar para repuestos', 'lugares para repuestos'],
  'promocionados.max': ['repuesto promocionado', 'repuestos promocionados'],
  'promociones.max': ['promoción', 'promociones'],
  'citas.max_mes': ['cita', 'citas'],
  'servicios.max': ['servicio', 'servicios'],
  'fotos.max': ['foto', 'fotos'],
  'servicios.destacados': ['servicio destacado', 'servicios destacados'],
  'autos.max': ['publicación', 'publicaciones'],
  'flota.max': ['lugar en tu flota', 'lugares en tu flota'],
  'garage.consultas_mes': ['consulta a Garage', 'consultas a Garage'],
  'informes.mes': ['informe', 'informes'],
  'informes.autos_mes': ['auto nuevo por revisar', 'autos nuevos por revisar'],
  'vehiculos.max': ['lugar en tu Garage', 'lugares en tu Garage'],
  'venta.avisos': ['publicación', 'publicaciones'],
  'viajes.mes': ['viaje guiado', 'viajes guiados'],
  'viajes.km_mes': ['km guiado', 'km guiados'],
  'repuestin.mes': ['consulta a Repuestín', 'consultas a Repuestín'],
};

/**
 * `quedan` de `maximo`; `lleno`: no queda ninguno, ni del plan ni comprado aparte; `renueva` vacío si es «a la vez»; `corto`: «3 informes».
 * Nulo si no se cuenta, si no tiene tope o si el plan no lo trae: ahí va el candado.
 */
export function leerCupo(permiso) {
  const medida = permiso && MEDIDAS[permiso.clave];
  if (!medida || permiso.maximo == null || permiso.usados == null || permiso.maximo <= 0) return null;
  const { maximo, renuevaEl } = permiso;
  const [uno, varios] = medida;
  const usados = Math.min(permiso.usados, maximo);
  const quedan = maximo - usados;
  const comprado = permiso.comprado ?? null;
  const alMes = Boolean(renuevaEl);
  const lista = (n) => `${numero(n)} ${n === 1 ? uno : varios}`;
  const usaste = maximo === 1 ? `Ya usaste tu ${uno}` : `Ya usaste tus ${lista(maximo)}`;
  return {
    usados, maximo, quedan, comprado,
    // Lo comprado que ya viene sumado al máximo empieza con «Incluye».
    lleno: quedan === 0 && !comprado?.startsWith('Más'),
    texto: quedan === 0 ? `${usaste}${alMes ? ' de este mes' : ''}` : `${quedan === 1 ? 'Te queda' : 'Te quedan'} ${numero(quedan)} de ${lista(maximo)}${alMes ? ' este mes' : ''}`,
    corto: lista(quedan),
    renueva: renuevaEl ? `${maximo === 1 ? 'Se renueva' : 'Se renuevan'} el ${new Date(`${renuevaEl}T12:00:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' })}` : '',
  };
}

const fechaLarga = (iso) => {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return new Date(anio, mes - 1, dia).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' });
};

/** Lo que tiene sin haber contratado un plan, hasta cuándo, y qué pasa después; vacío si no es el caso. */
export function avisoPrestado(plan) {
  const despues = 'Después quedas en el plan Gratis.';
  if (plan?.igualHasta) return `Hasta el ${fechaLarga(plan.igualHasta)} sigues igual que siempre, con todo abierto. ${despues}`;
  if (plan?.diasHasta) return `Tienes lo del plan ${plan.planNombre} hasta el ${fechaLarga(plan.diasHasta)}, por los días que ya tenías. ${despues}`;
  return '';
}
