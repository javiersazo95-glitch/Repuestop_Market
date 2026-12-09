/**
 * Presentación de los planes de casas de repuestos en /beneficios/tiendas. Precios, rebaja, topes y si el plan
 * se vende salen de `/config/planes`; aquí solo van los nombres de las filas y el lema de cada plan.
 */

export const LEMAS_TIENDA = {
  BASICO: { lema: 'Empieza a vender en línea' },
  MEDIO: { lema: 'Más visibilidad y herramientas', recomendado: true },
  AVANZADO: { lema: 'Máximo alcance' },
};

/** Las filas van en el mismo orden en los tres planes para compararlos de un vistazo. */
export const FILAS_PLAN = [
  'Página con logo, portada y horario',
  'Enlace y QR para tu local',
  'Carga del catálogo con Excel',
  'Visitas de tu tienda',
  'Prioridad en Repuestín',
  'Productos Top cada mes',
  'Aviso propio en tu tienda',
  'Repuestos destacados en tu página',
  'Fotos de tu local',
  'Banner de ofertas',
  'Publicidad pagada de tu tienda',
  'Tienda destacada en la portada',
  'API para conectar tu sistema',
  'Atención prioritaria',
];

const VISITAS = {
  CONTEO: 'Cuántas visitas tiene tu tienda',
  BUSQUEDAS: 'Visitas y qué buscan en tu tienda',
  PIDEN_Y_NO_TIENES: 'Visitas y lo que piden y no tienes',
};

const n = (valor) => Number(valor) || 0;
const si = (valor) => (valor === 'SI' ? true : null);

/** Una entrada por fila: null = no la trae; true = el nombre de la fila; texto = el detalle del plan. */
export function incluyeTienda(b) {
  const top = n(b['top.incluidos_mes']);
  return [
    true, true, true,
    VISITAS[b['visitas.nivel']] || null,
    n(b['repuestin.prioridad']) ? true : null,
    top ? `${top} ${top === 1 ? 'producto' : 'productos'} Top cada mes` : null,
    si(b['pagina.color_aviso']),
    n(b['pagina.destacados']) ? `${n(b['pagina.destacados'])} repuestos destacados` : null,
    n(b['pagina.fotos_local']) ? `${n(b['pagina.fotos_local'])} fotos de tu local` : null,
    si(b['pagina.banner']),
    si(b['publicidad.pagada']),
    si(b['portada.destacada']),
    si(b['inventario.conectado']),
    si(b['atencion.prioritaria']),
  ];
}

export const catalogoTienda = (b) => (b['productos.max'] === 'SIN_LIMITE'
  ? 'Sin límite de productos'
  : `Hasta ${n(b['productos.max']).toLocaleString('es-CL')} productos`);

export const INCLUIDO_EN_TODOS = [
  'Búsqueda por patente', 'Pago con Flow', 'Mediación si hay un reclamo', 'Cotizaciones',
  'Chat con el comprador', 'Encargos de compradores', 'Repuestín te recomienda',
];
