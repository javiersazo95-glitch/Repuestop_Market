/**
 * Lo que incluye un plan de tienda, a partir de los beneficios de `/config/planes`. Lo que todavía no está
 * construido se marca como «pronto» para no prometerlo como disponible; cada fase quita sus marcas.
 */
const numero = (valor) => Number(valor) || 0;
const si = (valor) => valor === 'SI';
const cuantos = (n, uno, varios) => (n === 1 ? `1 ${uno}` : `${n} ${varios}`);

export function beneficiosDelPlan(beneficios, { sinTope = false } = {}) {
  if (!beneficios) return [];
  const b = beneficios;
  const lista = [];
  const listo = (cumple, texto) => { if (cumple) lista.push({ texto, pronto: false }); };

  // Las tiendas que ya existían conservan lo que tienen: el tope de productos del plan no se les aplica.
  listo(sinTope, 'Tus productos, sin tope nuevo');
  listo(!sinTope && b['productos.max'] === 'SIN_LIMITE', 'Productos sin límite');
  listo(!sinTope && numero(b['productos.max']) > 0, `Hasta ${numero(b['productos.max']).toLocaleString('es-CL')} productos`);
  listo(si(b['pagina.color_aviso']), 'Aviso en tu página');
  listo(numero(b['pagina.fotos_local']) > 0, cuantos(numero(b['pagina.fotos_local']), 'foto de tu local', 'fotos de tu local'));
  listo(numero(b['pagina.destacados']) > 0, cuantos(numero(b['pagina.destacados']), 'producto destacado', 'productos destacados'));

  listo(numero(b['repuestin.prioridad']) > 0, 'Prioridad en Repuestín');
  listo(Boolean(b['visitas.nivel']), b['visitas.nivel'] === 'CONTEO' ? 'Visitas a tu tienda'
    : b['visitas.nivel'] === 'BUSQUEDAS' ? 'Visitas y qué buscan' : 'Lo que piden y no tienes');
  listo(numero(b['top.incluidos_mes']) > 0, cuantos(numero(b['top.incluidos_mes']), 'producto Top al mes', 'productos Top al mes'));
  listo(si(b['portada.destacada']), 'Destacado en la portada');
  listo(si(b['pagina.banner']), 'Banner de ofertas');
  listo(numero(b['marketing.publicaciones_mes']) > 0,
    cuantos(numero(b['marketing.publicaciones_mes']), 'publicación en redes al mes', 'publicaciones en redes al mes'));
  listo(numero(b['marketing.reels_mes']) > 0, cuantos(numero(b['marketing.reels_mes']), 'reel al mes', 'reels al mes'));
  listo(si(b['publicidad.pagada']), 'Publicidad pagada');
  listo(si(b['atencion.prioritaria']), 'Atención prioritaria');
  listo(si(b['inventario.conectado']), 'Inventario conectado por API');
  return lista;
}

/**
 * Rebaja de lanzamiento de un plan, o null. Puede venir como descuento o, en las tiendas, como meses sin
 * mensualidad: en esos meses solo se paga la diferencia con el plan más barato (el Básico).
 */
export function lanzamientoDe(plan, planes) {
  const mensualidad = numero(plan?.mensualidad);
  if (numero(plan?.lanzamiento?.monto) > 0) {
    const { monto, meses, cupo } = plan.lanzamiento;
    return { descuento: Math.min(numero(monto), mensualidad), meses: numero(meses), cupo: numero(cupo) };
  }
  if (plan?.perfil !== 'TIENDA' || !numero(plan.mesesGratis)) return null;
  const base = Math.min(...planes.filter((p) => p.perfil === 'TIENDA').map((p) => numero(p.mensualidad)));
  return { descuento: Math.min(base, mensualidad), meses: numero(plan.mesesGratis), cupo: numero(plan.cupoMesesGratis) };
}

/** Lo mismo para un plan de taller. Todo lo que lista ya está construido. */
export function beneficiosDelPlanTaller(beneficios) {
  if (!beneficios) return [];
  const b = beneficios;
  return [
    numero(b['servicios.max']) > 0 && cuantos(numero(b['servicios.max']), 'servicio', 'servicios'),
    numero(b['fotos.max']) > 0 && cuantos(numero(b['fotos.max']), 'foto de tu taller', 'fotos de tu taller'),
    si(b['pagina.color_aviso']) && 'Aviso en tu página',
    numero(b['servicios.destacados']) > 0 && cuantos(numero(b['servicios.destacados']), 'servicio destacado', 'servicios destacados'),
    Boolean(b['visitas.nivel']) && (b['visitas.nivel'] === 'CONTEO' ? 'Visitas a tu perfil'
      : b['visitas.nivel'] === 'CITAS_Y_BUSQUEDAS' ? 'Visitas y qué buscan' : 'Visitas, búsquedas y fallas de tu comuna'),
    si(b['recordatorios.mantencion']) && 'Recordatorios de mantención',
    numero(b['sugerido.prioridad']) > 0 && 'Prioridad como taller sugerido',
    si(b['portada.destacada']) && 'Destacado en la portada',
    si(b['pagina.banner']) && 'Banner de ofertas',
    numero(b['marketing.publicaciones_mes']) > 0
      && cuantos(numero(b['marketing.publicaciones_mes']), 'publicación en redes al mes', 'publicaciones en redes al mes'),
    numero(b['marketing.reels_mes']) > 0 && cuantos(numero(b['marketing.reels_mes']), 'reel al mes', 'reels al mes'),
    si(b['publicidad.pagada']) && 'Publicidad pagada',
    si(b['atencion.prioritaria']) && 'Atención prioritaria',
  ].filter(Boolean);
}
