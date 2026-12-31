const numero = (valor) => Number(valor) || 0;
const si = (valor) => valor === 'SI';
const cuantos = (n, uno, varios) => (n === 1 ? `1 ${uno}` : `${n} ${varios}`);

/** Rebaja de lanzamiento de un plan, o null. Las tiendas no tienen: su primer mes gratis se dice en `planesTienda`. */
export function lanzamientoDe(plan) {
  if (plan?.perfil === 'TIENDA' || !(numero(plan?.lanzamiento?.monto) > 0)) return null;
  const { monto, meses, cupo } = plan.lanzamiento;
  return { descuento: Math.min(numero(monto), numero(plan.mensualidad)), meses: numero(meses), cupo: numero(cupo) };
}

/** Lo que incluye un plan de taller, a partir de los beneficios de `/config/planes`. Todo lo que lista ya está construido. */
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
