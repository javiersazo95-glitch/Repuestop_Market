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
  const pronto = (cumple, texto) => { if (cumple) lista.push({ texto, pronto: true }); };

  // Las tiendas que ya existían conservan lo que tienen: el tope de productos del plan no se les aplica.
  listo(sinTope, 'Tus productos, sin tope nuevo');
  listo(!sinTope && b['productos.max'] === 'SIN_LIMITE', 'Productos sin límite');
  listo(!sinTope && numero(b['productos.max']) > 0, `Hasta ${numero(b['productos.max']).toLocaleString('es-CL')} productos`);
  listo(si(b['pagina.color_aviso']), 'Aviso en tu página');
  listo(numero(b['pagina.fotos_local']) > 0, cuantos(numero(b['pagina.fotos_local']), 'foto de tu local', 'fotos de tu local'));
  listo(numero(b['pagina.destacados']) > 0, cuantos(numero(b['pagina.destacados']), 'producto destacado', 'productos destacados'));

  pronto(numero(b['repuestin.prioridad']) > 0, 'Prioridad en Repuestín');
  pronto(Boolean(b['visitas.nivel']), b['visitas.nivel'] === 'CONTEO' ? 'Visitas a tu tienda'
    : b['visitas.nivel'] === 'BUSQUEDAS' ? 'Visitas y qué buscan' : 'Lo que piden y no tienes');
  pronto(numero(b['top.incluidos_mes']) > 0, cuantos(numero(b['top.incluidos_mes']), 'producto Top al mes', 'productos Top al mes'));
  pronto(si(b['portada.destacada']), 'Destacado en la portada');
  pronto(si(b['pagina.banner']), 'Banner de ofertas');
  pronto(numero(b['marketing.publicaciones_mes']) > 0,
    cuantos(numero(b['marketing.publicaciones_mes']), 'publicación en redes al mes', 'publicaciones en redes al mes'));
  pronto(numero(b['marketing.reels_mes']) > 0, cuantos(numero(b['marketing.reels_mes']), 'reel al mes', 'reels al mes'));
  pronto(si(b['publicidad.pagada']), 'Publicidad pagada');
  pronto(si(b['atencion.prioritaria']), 'Atención prioritaria');
  pronto(si(b['inventario.conectado']), 'Inventario conectado');
  return lista;
}
