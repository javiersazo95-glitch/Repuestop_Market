/**
 * Planes aprobados el 16-dic-2026 para los cuatro perfiles (mono-repo, `docs/planes/propuesta_planes_precios_aprobada_16dic.md`).
 * Precios al mes en pesos, IVA incluido. De ese documento solo se muestra lo público: costos, márgenes y comparaciones con
 * otras empresas quedan fuera.
 *
 * Lo que se cobra lo decide el servidor (`/config/planes`). Lo que lleva `clave` se contrasta con él y se lee «Pronto» mientras
 * no lo entregue; `pronto` marca lo que todavía no existe y `confirmar`, lo que depende de un permiso de terceros.
 *
 * `filas`: un valor por plan, en orden; null = no lo trae. `en(valor)` es cómo se lee en la tarjeta. `exacto`: el servidor debe
 * entregar ese mismo valor (la comisión: un número menor no es «más»). `medida.pronto`: el tope todavía no se aplica (las
 * citas de talleres). Una nota con `true` de tercer elemento se lee «Pronto».
 */
import { MARCA_PERFIL } from './planesPortadas';

const cuantos = (uno, varios) => (n) => (Number(n) === 1 ? `1 ${uno}` : `${typeof n === 'number' ? n.toLocaleString('es-CL') : n} ${varios}`);
const redes = (...pares) => [
  { nombre: 'Publicaciones en nuestras redes al mes', valores: pares.map(([p]) => p), clave: 'marketing.publicaciones_mes', en: cuantos('publicación al mes en nuestras redes', 'publicaciones al mes en nuestras redes') },
  { nombre: 'Reels en nuestras redes al mes', valores: pares.map(([, r]) => r || null), clave: 'marketing.reels_mes', en: cuantos('reel al mes', 'reels al mes') },
];
const REDES_PRONTO = (...pares) => redes(...pares).map(({ clave: _, ...f }) => ({ ...f, pronto: true }));

const PLANES = {
  tiendas: {
    tituloPlanes: 'Todas las herramientas. Pagas según tu tamaño.',
    medida: { pregunta: '¿Cuántos repuestos tienes con stock?', uno: 'repuesto', varios: 'repuestos', detalle: 'publicados y con stock', clave: 'productos.max', pasos: [100, 250, 500, 1000, 1500, 2500, 5000, 10000, 20000], inicial: 3 },
    extra: { por: 500, precio: 5000, hasta: 1500, solo: 'BASICO' },
    planes: [
      { codigo: 'BASICO', nombre: 'Básico', lema: 'Empieza a vender en línea', precio: 10000, tope: 500 },
      { codigo: 'MEDIO', nombre: 'Medio', lema: 'Para un buen surtido', precio: 24990, tope: 5000, recomendado: true },
      { codigo: 'AVANZADO', nombre: 'Avanzado', lema: 'El mayor alcance', precio: 59990, tope: null },
    ],
    lanzamiento: { descuento: 10000, meses: 6, titulo: '$10.000 menos', texto: 'cada mes, durante 6 meses', quienes: 'Primeras 100 tiendas de cada plan' },
    filas: [
      { nombre: 'Comisión por venta', valores: [7, 6, 5], clave: 'comision.porcentaje', exacto: true, en: (v) => `Comisión de ${v} % + IVA por venta` },
      { nombre: 'Promociones a la vez', valores: [1, 3, 10], clave: 'promociones.max', en: cuantos('promoción a la vez', 'promociones a la vez') },
      { nombre: 'Fotos en su página', valores: [4, 8, 12], clave: 'pagina.fotos_local', en: cuantos('foto en tu página', 'fotos en tu página') },
      { nombre: 'Repuestos destacados en su página', valores: [6, 12, 24], clave: 'pagina.destacados', en: cuantos('repuesto destacado', 'repuestos destacados') },
      { nombre: 'Repuestos promocionados al mes', valores: [null, 1, 3], clave: 'top.incluidos_mes', en: cuantos('repuesto promocionado al mes', 'repuestos promocionados al mes') },
      ...redes([1, 0], [1, 1], [2, 2]),
      { nombre: 'Prioridad en Repuestín', valores: [null, 'Sí', 'Primero'], en: (v) => (v === 'Primero' ? 'Repuestín te recomienda primero' : 'Prioridad en Repuestín') },
      { nombre: 'Portada de RepuesTop', valores: [null, null, true], clave: 'portada.destacada', en: () => 'Tu tienda en la portada de RepuesTop' },
      { nombre: 'Publicidad pagada', valores: [null, null, true], clave: 'publicidad.pagada', en: () => 'Publicidad pagada' },
    ],
    enTodos: [
      { texto: 'Carga con Excel' }, { texto: 'Cartel QR' }, { texto: 'Visitas de tu tienda' }, { texto: 'Encargos de compradores' },
      { texto: 'Banner', clave: 'pagina.banner' }, { texto: 'Aviso en tu página', clave: 'pagina.color_aviso' },
      { texto: 'Qué buscan tus clientes', clave: 'visitas.nivel', acepta: ['BUSQUEDAS', 'PIDEN_Y_NO_TIENES'] },
      { texto: 'Qué piden y no tienes', clave: 'visitas.nivel', acepta: ['PIDEN_Y_NO_TIENES'] },
      { texto: 'Conexión con tu sistema (API)', clave: 'inventario.conectado' },
    ],
    adicionales: [
      { titulo: '500 repuestos más', precio: '$5.000 al mes', texto: 'En el Básico, hasta llegar a 1.500.', pronto: true },
      { titulo: 'Promociona en búsquedas', precio: '$7.990', texto: 'Tu repuesto primero por 30 días.' },
    ],
    notas: [
      ['Ingreso de $50.000, una sola vez.', 'Te ayudamos a cargar hasta 500 productos con foto y compatibilidad.'],
      ['La comisión baja al subir de plan:', '7 %, 6 % o 5 % + IVA por venta, más el procesamiento del pago.'],
      ['Los agotados y pausados no ocupan cupo.', 'Solo cuenta lo publicado y con stock.'],
    ],
    notaCuenta: 'Si tu tienda ya está en RepuesTop, conservas lo que tienes hoy.',
  },
  talleres: {
    tituloPlanes: 'Clientes que llegan a tu taller',
    medida: { pregunta: '¿Cuántas citas quieres recibir al mes?', uno: 'cita', varios: 'citas', detalle: 'al mes por RepuesTop', pasos: [5, 10, 15, 25, 40, 60, 80, 100, 150, 250], inicial: 4, pronto: true },
    extra: { por: 10, precio: 5000 },
    planes: [
      { codigo: 'TALLER_BASICO', nombre: 'Básico', lema: 'Hazte visible en tu comuna', precio: 14990, tope: 15 },
      { codigo: 'TALLER_MEDIO', nombre: 'Medio', lema: 'Más clientes, y que vuelvan', precio: 24990, tope: 40, recomendado: true },
      { codigo: 'TALLER_AVANZADO', nombre: 'Avanzado', lema: 'Para un taller en crecimiento', precio: 39990, tope: 100 },
      { codigo: 'TALLER_SUPER', nombre: 'Súper', lema: 'Citas sin límite', precio: 99990, tope: null },
    ],
    lanzamiento: { gratis: true, titulo: '1 mes gratis', texto: 'Sin inscripción y sin comisión', quienes: 'Si no recibes ninguna cita, te damos otro mes' },
    filas: [
      { nombre: 'Servicios publicados', valores: [10, 20, 30, 30], clave: 'servicios.max', en: cuantos('servicio publicado', 'servicios publicados') },
      { nombre: 'Fotos del taller', valores: [3, 6, 12, 12], clave: 'fotos.max', en: cuantos('foto de tu taller', 'fotos de tu taller') },
      ...redes([1, 0], [1, 1], [2, 2], [2, 2]),
      { nombre: 'Prioridad como taller sugerido', valores: [null, 'Sí', 'Primero', 'Primero'], en: (v) => (v === 'Primero' ? 'Primero entre los sugeridos' : 'Prioridad como taller sugerido') },
      { nombre: 'Portada de RepuesTop', valores: [null, null, true, true], clave: 'portada.destacada', en: () => 'Tu taller en la portada de RepuesTop' },
      { nombre: 'Publicidad pagada', valores: [null, null, null, true], clave: 'publicidad.pagada', en: () => 'Publicidad pagada' },
    ],
    enTodos: [
      { texto: 'Reservas en línea' }, { texto: 'Recordatorios de cita' }, { texto: 'Responder fallas de compradores' },
      { texto: 'Recordatorios de mantención', clave: 'recordatorios.mantencion' }, { texto: 'Banner', clave: 'pagina.banner' },
      { texto: 'Aviso en tu perfil', clave: 'pagina.color_aviso' }, { texto: 'Qué piden en tu comuna', clave: 'visitas.nivel', acepta: ['PIDEN_EN_TU_COMUNA'] },
    ],
    adicionales: [{ titulo: '10 citas más', precio: '$5.000', texto: 'Cuando un mes viene con más trabajo.', pronto: true }],
    notas: [
      ['Sin inscripción y sin comisión.', 'El cliente te paga directamente a ti.'],
      ['Solo cuenta la cita que confirmas.', 'Tiene que haber llegado por RepuesTop, y te avisamos al usar el 80 %.', true],
      ['Si llegas al tope, no se anula nada.', 'El cliente te puede seguir escribiendo.'],
    ],
  },
  automotora: {
    tituloPlanes: 'Vende más autos, a tu ritmo',
    medida: { pregunta: '¿Cuántos autos quieres publicar?', uno: 'auto', varios: 'autos', detalle: 'publicados a la vez', pasos: [5, 10, 15, 20, 30, 40, 60, 80, 100], inicial: 4 },
    extra: { por: 5, precio: 10000 },
    planes: [
      { codigo: 'AUTOMOTORA_BASICO', nombre: 'Básico', lema: 'Para una flota chica', precio: 49990, tope: 15, pronto: true },
      { codigo: 'AUTOMOTORA_MEDIO', nombre: 'Medio', lema: 'Más autos y más visibilidad', precio: 99990, tope: 40, pronto: true, recomendado: true },
      { codigo: 'AUTOMOTORA_AVANZADO', nombre: 'Avanzado', lema: 'Para una flota grande', precio: 249990, tope: 100, pronto: true },
    ],
    lanzamiento: { titulo: '15 días gratis', texto: 'y mitad de precio los 3 meses siguientes', quienes: 'Primeras 20 automotoras', pronto: true },
    filas: [
      { nombre: 'Informes de vehículos al mes', valores: [5, 30, 'Sin tope en tu flota + 100 de otros autos'], pronto: true, en: (v) => (typeof v === 'number' ? `${v} informes de vehículos al mes` : 'Informes de toda tu flota y 100 de otros autos al mes') },
      ...REDES_PRONTO([1, 0], [1, 1], [4, 4]),
      { nombre: 'Automotora destacada', valores: [null, 'Sí', 'Primero'], pronto: true, en: (v) => (v === 'Primero' ? 'Primero entre las destacadas' : 'Automotora destacada') },
      { nombre: 'Publicidad pagada', valores: [null, null, true], pronto: true, en: () => 'Publicidad pagada' },
    ],
    enTodos: ['Panel de flota', 'Estadísticas de cada aviso', 'Perfil público con seguidores', 'Chat con compradores', 'Ofertas en línea', 'Compra a otras automotoras'].map((texto) => ({ texto })),
    adicionales: [
      { titulo: '5 autos más', precio: '$10.000 al mes', texto: 'Agrega espacio sin cambiar de plan.', pronto: true },
      { titulo: 'Informe de un vehículo', precio: '$2.990', texto: 'Cuando necesitas uno más.', pronto: true },
    ],
    notas: [
      ['La prueba pide tu tarjeta desde el inicio.', 'Incluye hasta 10 autos y 1 informe, y te avisamos 3 días antes del primer cobro.'],
      ['En el Avanzado, durante la mitad de precio,', 'son 50 informes al mes en total.'],
    ],
  },
  garage: {
    tituloPlanes: 'Todo tu auto, en un solo lugar',
    primeroLoGratis: true,
    medida: { pregunta: '¿Cuántos vehículos tienes?', uno: 'vehículo', varios: 'vehículos', detalle: 'en tu Garage, incluidos los que vendas', clave: 'vehiculos.max', pasos: [1, 2, 3, 4, 5], inicial: 0 },
    extra: { por: 1, precio: 5000 },
    planes: [
      { codigo: 'GARAGE_BASICO', nombre: 'Gratis', lema: 'Para cuidar tu auto', precio: 0, tope: 1 },
      { codigo: 'GARAGE_MEDIO', nombre: 'Medio', lema: 'Para estar siempre al tanto', precio: 9990, anual: 109890, tope: 2, recomendado: true },
      { codigo: 'GARAGE_AVANZADO', nombre: 'Avanzado', lema: 'Para toda la familia', precio: 19990, anual: 219890, tope: 3 },
    ],
    filas: [
      { nombre: 'Informes de otros vehículos al mes', valores: [null, null, 1], pronto: true, en: cuantos('informe de otro vehículo al mes', 'informes de otros vehículos al mes') },
      { nombre: 'Avisos de multas, cada 15 días', valores: [null, true, true], pronto: true, en: () => 'Avisos de multas, cada 15 días' },
      { nombre: 'Avisos de TAG, cada 15 días', valores: [null, true, true], confirmar: true, en: () => 'Avisos de TAG, cada 15 días' },
      { nombre: 'Revisiones técnicas, SOAP y remates de tu auto', valores: [null, true, true], confirmar: true, en: () => 'Revisiones técnicas, SOAP y remates de tu auto' },
      { nombre: 'Valor estimado del auto', valores: [null, true, true], clave: 'valor.estimado', en: () => 'Valor estimado de tu auto' },
      { nombre: 'Consultas a Repuestín al mes', valores: [5, 100, 300], clave: 'repuestin.mes', en: cuantos('consulta a Repuestín al mes', 'consultas a Repuestín al mes') },
      { nombre: 'Viajes guiados con costo de combustible, en la app', valores: ['1 de prueba', '10 al mes, hasta 600 km', '15 al mes, hasta 900 km'], en: (v) => `Viajes guiados en la app: ${v}` },
      { nombre: 'Frases nuevas con la voz de Repuestín al mes', valores: [null, 'Unas 160', 'Unas 200'], en: (v) => `${v} frases nuevas con la voz de Repuestín` },
    ],
    enTodos: ['Mantenciones', 'Avisos de fábrica (recall)', 'Permiso de circulación', 'Revisión técnica', 'Buscar por patente', 'Comprar y cotizar', 'Encargar repuestos', 'Publicar fallas', 'Pedir hora', 'Comunidad'].map((texto) => ({ texto })),
    adicionales: [
      { titulo: 'Otro vehículo', precio: '$5.000 al mes', texto: 'Suma uno más a tu Garage.', pronto: true },
      { titulo: 'Informe de otro vehículo', precio: '$3.990 con plan', texto: '$4.990 si no tienes plan.', pronto: true },
    ],
    notas: [
      ['Los informes no se acumulan', 'de un mes a otro.'],
      ['Cuidamos los datos de las personas:', 'de los dueños anteriores se muestran cantidad y fechas, nunca nombres ni RUT.'],
    ],
  },
};

export const PLANES_PERFIL = Object.fromEntries(Object.entries(PLANES).map(([clave, p]) => [clave, { clave, ...MARCA_PERFIL[clave], ...p }]));
/** Perfil de la cuenta (`perfilDeCuenta`) → sus planes. */
export const PLANES_DE_CUENTA = { seller: 'tiendas', workshop: 'talleres', dealer: 'automotora', buyer: 'garage' };

/** Los planes de talleres sin las marcas «Pronto» de las citas, cuando su tope ya rige (`citas.tope.activo`). */
export function conTopeDeCitas(perfil, activo) {
  if (perfil.clave !== 'talleres' || !activo) return perfil;
  return {
    ...perfil,
    medida: { ...perfil.medida, pronto: false },
    adicionales: perfil.adicionales.map((a) => ({ ...a, pronto: false })),
    notas: perfil.notas.map(([titulo, texto]) => [titulo, texto]),
  };
}
