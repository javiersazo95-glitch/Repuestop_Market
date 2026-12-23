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
  listo(numero(b['top.incluidos_mes']) > 0, cuantos(numero(b['top.incluidos_mes']), 'repuesto promocionado al mes', 'repuestos promocionados al mes'));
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

/**
 * Lo que un plan de tienda suma sobre el anterior, en lenguaje de venta, para la fase de elegir plan del registro.
 * Sin `anterior` es el plan de entrada y lista todo lo suyo. `valorTop` es lo que vale un repuesto promocionado en pesos.
 */
export function beneficiosParaRegistro(beneficios, anterior, valorTop = 0) {
  if (!beneficios) return [];
  const b = beneficios;
  const a = anterior || {};
  const crece = (clave) => numero(b[clave]) > numero(a[clave]);
  const nuevo = (clave) => si(b[clave]) && !si(a[clave]);
  const lista = [];

  if (numero(b['repuestin.prioridad']) > 0 && !numero(a['repuestin.prioridad'])) lista.push('Repuestín te recomienda primero');
  if (crece('top.incluidos_mes')) {
    const n = numero(b['top.incluidos_mes']);
    const valor = valorTop > 0 ? ` (valor $${(n * valorTop).toLocaleString('es-CL')})` : '';
    lista.push(`${cuantos(n, 'repuesto promocionado', 'repuestos promocionados')} al mes${valor}`);
  }
  if (b['visitas.nivel'] && b['visitas.nivel'] !== a['visitas.nivel']) {
    lista.push(b['visitas.nivel'] === 'CONTEO' ? 'Cuántos visitan tu tienda'
      : b['visitas.nivel'] === 'BUSQUEDAS' ? 'Qué buscan en tu tienda' : 'Lo que te piden y no tienes');
  }
  if (nuevo('portada.destacada')) lista.push('Destacada en la portada');
  if (nuevo('publicidad.pagada')) lista.push('Publicidad pagada para tu tienda');
  if (b['productos.max'] === 'SIN_LIMITE' && a['productos.max'] !== 'SIN_LIMITE') lista.push('Productos sin límite');
  else if (crece('productos.max')) lista.push(`Hasta ${numero(b['productos.max']).toLocaleString('es-CL')} productos`);

  const pagina = [];
  if (nuevo('pagina.banner')) pagina.push('banner de ofertas');
  else if (nuevo('pagina.color_aviso')) pagina.push('aviso');
  if (crece('pagina.fotos_local')) pagina.push(cuantos(numero(b['pagina.fotos_local']), 'foto', 'fotos'));
  if (crece('pagina.destacados')) pagina.push(cuantos(numero(b['pagina.destacados']), 'destacado', 'destacados'));
  if (pagina.length) {
    const ultimo = pagina[pagina.length - 1];
    lista.push(`Tu página con ${pagina.length > 1 ? `${pagina.slice(0, -1).join(', ')} y ${ultimo}` : ultimo}`);
  }

  if (crece('marketing.publicaciones_mes') || crece('marketing.reels_mes')) {
    const pub = numero(b['marketing.publicaciones_mes']);
    const reels = numero(b['marketing.reels_mes']);
    const partes = [pub > 0 && cuantos(pub, 'publicación', 'publicaciones'), reels > 0 && cuantos(reels, 'reel', 'reels')]
      .filter(Boolean);
    lista.push(`${partes.join(' y ')} al mes en nuestras redes`);
  }
  if (nuevo('inventario.conectado')) lista.push('Conecta tu sistema: stock y precios al día solos');
  if (nuevo('atencion.prioritaria')) lista.push('Atención prioritaria');
  return lista;
}
