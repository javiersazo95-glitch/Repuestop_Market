// Paginas del catalogo abiertas a Google (29-dic): una por categoria y una por pieza, con direccion
// fija. Los filtros (`/repuestos?...`) siguen cerrados en robots.txt. Solo entran las que tienen 10
// repuestos publicados o mas; el equipo aprueba los textos.
//
// Al agregar o quitar una: vercel.json (el build se corta si falta su rewrite). robots.txt y el
// sitemap no hay que tocarlos. Los textos se revisan contra la ficha de oferta (skill seo-repuestop).
//
// `slug` de la categoria es su id en HEADER_CATEGORIES y `nombre` de la pieza es el nombre de la
// subcategoria: con ellos el catalogo resuelve los ids del backend. Si no calzan, el filtro no se
// aplica y la pagina muestra todo el inventario.
// Archivo sin imports: lo ejecuta Node al compilar y en api/ficha.js.

const CATEGORIAS = [
  {
    slug: 'suspension', nombre: 'Suspensión', h1: ['Repuestos de', 'suspensión'], title: 'Repuestos de suspensión para autos',
    description: 'Repuestos de suspensión para autos y camionetas: amortiguadores, bandejas, bieletas, rótulas y bujes de casas de repuestos en Chile. Busca con tu patente.',
    intro: 'Amortiguadores, bandejas, bieletas, rótulas, bujes y cazoletas para autos y camionetas. Fíjate si la pieza es delantera o trasera, y si es del lado izquierdo o derecho.',
    piezas: [
      {
        slug: 'amortiguadores', nombre: 'Amortiguadores', h1: ['Amortiguadores', 'para autos y camionetas'], title: 'Amortiguadores para autos y camionetas',
        description: 'Amortiguadores delanteros y traseros para autos y camionetas, de casas de repuestos en Chile. Busca con tu patente y revisa precio, lado y años de tu modelo.',
        intro: 'Amortiguadores delanteros y traseros, por unidad o en juego. Antes de pedir, revisa la posición, el lado y los años de tu modelo.',
      },
      {
        slug: 'bandejas', nombre: 'Bandejas', h1: ['Bandejas', 'de suspensión'], title: 'Bandejas de suspensión para autos',
        description: 'Bandejas de suspensión para autos y camionetas, de casas de repuestos en Chile. Busca por marca y modelo o con tu patente, y pregunta a la tienda por el chat.',
        intro: 'Bandejas de suspensión para distintas marcas y modelos. Revisa si es superior o inferior, el lado, y si incluye rótula y bujes.',
      },
      {
        slug: 'bieletas', nombre: 'Bieletas', h1: ['Bieletas', 'de barra estabilizadora'], title: 'Bieletas para autos y camionetas',
        description: 'Bieletas de barra estabilizadora para autos y camionetas, de casas de repuestos en Chile. Busca con tu patente y cotiza por chat con la tienda.',
        intro: 'Bieletas para unir la barra estabilizadora con la suspensión. Revisa si va adelante o atrás y si se vende por unidad o por par.',
      },
      {
        slug: 'rotulas', nombre: 'Rótulas', h1: ['Rótulas', 'de suspensión'], title: 'Rótulas de suspensión para autos',
        description: 'Rótulas de suspensión para autos y camionetas, de casas de repuestos en Chile. Busca por marca y modelo o con tu patente, y consulta a la tienda por el chat.',
        intro: 'Rótulas de suspensión para autos y camionetas. Revisa si es superior o inferior, y si tu bandeja permite cambiar la rótula por separado.',
      },
      {
        slug: 'bujes', nombre: 'Bujes', h1: ['Bujes', 'de suspensión'], title: 'Bujes de suspensión para autos',
        description: 'Bujes de suspensión para autos y camionetas, de casas de repuestos en Chile. Busca por marca y modelo o con tu patente, y cotiza por chat con la tienda.',
        intro: 'Bujes de goma para distintas partes de la suspensión. Compara la medida y la ubicación con la pieza que vas a cambiar.',
      },
    ],
  },
  {
    slug: 'filtros', nombre: 'Filtros', h1: ['Filtros', 'para autos y camionetas'], title: 'Filtros para autos y camionetas',
    description: 'Filtros de aceite, aire, combustible y polen para autos y camionetas, de casas de repuestos en Chile. Busca con tu patente y revisa el código del filtro.',
    intro: 'Filtros de aceite, aire, combustible y polen, también conocido como filtro de cabina. Compara el código o las medidas con el filtro que tiene tu auto.',
    piezas: [
      {
        slug: 'filtro-de-aire', nombre: 'Filtro de Aire', h1: ['Filtros de aire', 'para autos'], title: 'Filtro de aire para autos y camionetas',
        description: 'Filtros de aire de motor para autos y camionetas, de casas de repuestos en Chile. Busca por marca y modelo o con tu patente, y compara medidas y código.',
        intro: 'Filtros de aire de motor para distintas marcas y modelos. Compara la forma y las medidas con el que tienes puesto.',
      },
      {
        slug: 'filtro-de-aceite', nombre: 'Filtro de Aceite', h1: ['Filtros de aceite', 'para autos'], title: 'Filtro de aceite para autos y camionetas',
        description: 'Filtros de aceite para autos y camionetas, bencineros y diésel, de casas de repuestos en Chile. Busca con tu patente y cotiza por chat con la tienda.',
        intro: 'Filtros de aceite para motores bencineros y diésel. Revisa el motor de tu auto: un mismo modelo puede usar filtros distintos.',
      },
      {
        slug: 'filtro-de-combustible', nombre: 'Filtro de Combustible', h1: ['Filtros de combustible', 'bencina y diésel'], title: 'Filtro de combustible para autos',
        description: 'Filtros de combustible para autos y camionetas, de casas de repuestos en Chile. Busca por marca y modelo o con tu patente, y consulta a la tienda por el chat.',
        intro: 'Filtros de bencina y de petróleo para autos y camionetas. Revisa el tipo de motor y las conexiones antes de pedir.',
      },
    ],
  },
  {
    slug: 'carroceria', nombre: 'Carrocería', h1: ['Repuestos de', 'carrocería'], title: 'Repuestos de carrocería para autos',
    description: 'Repuestos de carrocería para autos y camionetas: focos, parachoques, espejos, manillas y tapabarros de casas de repuestos en Chile. Busca con tu patente.',
    intro: 'Focos, parachoques, espejos, manillas, neblineros y tapabarros. Revisa el lado y la versión de tu auto: la forma puede cambiar entre años.',
    piezas: [
      {
        slug: 'focos-delanteros', nombre: 'Focos Delanteros', h1: ['Focos delanteros', 'para autos'], title: 'Focos delanteros y ópticos para autos',
        description: 'Focos delanteros y ópticos para autos y camionetas, de casas de repuestos en Chile. Busca por marca y modelo o con tu patente, y revisa el lado y los años.',
        intro: 'Focos delanteros, también llamados ópticos o faroles. Revisa el lado, los años y si tu auto usa regulación manual o eléctrica.',
      },
      {
        slug: 'focos-traseros', nombre: 'Focos Traseros', h1: ['Focos traseros', 'para autos'], title: 'Focos traseros para autos y camionetas',
        description: 'Focos traseros para autos y camionetas, de casas de repuestos en Chile. Busca por marca y modelo o con tu patente, y revisa el lado antes de comprar.',
        intro: 'Focos y faroles traseros, izquierdos y derechos. En algunos autos hay uno en la carrocería y otro en el portalón: revisa cuál necesitas.',
      },
      {
        slug: 'parachoques', nombre: 'Parachoques', h1: ['Parachoques', 'para autos y camionetas'], title: 'Parachoques para autos y camionetas',
        description: 'Parachoques y sus piezas para autos y camionetas, de casas de repuestos en Chile. Busca por marca y modelo o con tu patente, y consulta por chat a la tienda.',
        intro: 'Parachoques y piezas relacionadas para autos y camionetas. Pregunta a la tienda si viene pintado y si trae los espacios para neblineros o sensores.',
      },
    ],
  },
  {
    slug: 'empaquetaduras-retenes', nombre: 'Empaquetaduras y Retenes', h1: ['Empaquetaduras', 'y retenes'], title: 'Empaquetaduras y retenes para motor',
    description: 'Empaquetaduras de culata y de tapa de válvulas, juegos de motor, retenes y sellos para autos y camionetas, de casas de repuestos en Chile. Cotiza por chat.',
    intro: 'Empaquetaduras de culata y de tapa de válvulas, juegos de motor, retenes y sellos. Ten a mano el código y la cilindrada de tu motor.',
    piezas: [
      {
        slug: 'empaquetadura-de-culata', nombre: 'Empaquetadura de Culata', h1: ['Empaquetaduras', 'de culata'], title: 'Empaquetadura de culata para autos',
        description: 'Empaquetaduras de culata para autos y camionetas, de casas de repuestos en Chile. Busca por marca y modelo o con tu patente, y cotiza por chat con la tienda.',
        intro: 'Empaquetaduras de culata para distintos motores. Confirma con la tienda el código del motor, la cilindrada y el espesor.',
      },
      {
        slug: 'empaquetadura-de-tapa-de-valvulas', nombre: 'Empaquetadura de Tapa de Válvulas', h1: ['Empaquetaduras', 'de tapa de válvulas'], title: 'Empaquetadura de tapa de válvulas',
        description: 'Empaquetaduras de tapa de válvulas para autos y camionetas, de casas de repuestos en Chile. Busca con tu patente y cotiza por chat con la tienda.',
        intro: 'Empaquetaduras de tapa de válvulas para distintos motores. Compara la forma con la que vas a cambiar y confirma la cilindrada.',
      },
    ],
  },
  {
    slug: 'frenos', nombre: 'Frenos', h1: ['Repuestos de', 'frenos'], title: 'Repuestos de frenos para autos',
    description: 'Repuestos de frenos para autos y camionetas: pastillas, discos, patines, tambores y cilindros de casas de repuestos en Chile. Busca con tu patente y cotiza.',
    intro: 'Pastillas, discos, patines, tambores y cilindros de freno. Revisa si la pieza va adelante o atrás y compara la medida con la que tienes puesta.',
    piezas: [
      {
        slug: 'pastillas-de-freno', nombre: 'Pastillas de Freno', h1: ['Pastillas de freno', 'para autos'], title: 'Pastillas de freno para autos y camionetas',
        description: 'Pastillas de freno para autos y camionetas, de casas de repuestos en Chile. Busca por marca y modelo o con tu patente, y cotiza por chat con la tienda.',
        intro: 'Pastillas de freno para distintas marcas y modelos. Compara la forma con las que tienes puestas y revisa si son delanteras o traseras.',
      },
    ],
  },
  {
    slug: 'refrigeracion', nombre: 'Refrigeración', h1: ['Repuestos de', 'refrigeración'], title: 'Repuestos de refrigeración de motor',
    description: 'Termostatos, bombas de agua, radiadores, mangueras y electroventiladores para autos y camionetas, de casas de repuestos en Chile. Busca con tu patente.',
    intro: 'Termostatos, bombas de agua, radiadores, depósitos, mangueras y electroventiladores para el sistema de enfriamiento del motor.',
  },
  {
    slug: 'accesorios', nombre: 'Accesorios', h1: ['Accesorios', 'para autos'], title: 'Accesorios para autos',
    description: 'Accesorios para autos: productos de limpieza y cuidado, iluminación y más, de casas de repuestos en Chile. Compra en RepuesTop con pago seguro con Flow.',
    intro: 'Productos de limpieza y cuidado, iluminación y otros accesorios. Revisa en cada ficha el contenido y para qué autos sirve.',
  },
  {
    slug: 'correas', nombre: 'Correas', h1: ['Correas', 'para autos y camionetas'], title: 'Correas de alternador y distribución',
    description: 'Correas de alternador, de distribución y de aire acondicionado para autos y camionetas, de casas de repuestos en Chile. Busca por código o con tu patente.',
    intro: 'Correas de alternador, de distribución y de aire acondicionado. El código impreso en la correa ayuda a encontrar la medida correcta.',
  },
  {
    slug: 'ejes-delantero-trasero', nombre: 'Ejes Delantero y Trasero', h1: ['Repuestos de ejes', 'delantero y trasero'], title: 'Repuestos de ejes y mazas para autos',
    description: 'Mazas y otras piezas de los ejes delantero y trasero para autos y camionetas, de casas de repuestos en Chile. Busca con tu patente y cotiza por chat.',
    intro: 'Mazas de rueda y otras piezas de los ejes. Revisa si va adelante o atrás, la cantidad de pernos y si tu auto tiene frenos ABS.',
  },
  {
    slug: 'sensores', nombre: 'Sensores', h1: ['Sensores', 'para autos y camionetas'], title: 'Sensores para autos y camionetas',
    description: 'Sensores de oxígeno, MAP, TPS, ABS, temperatura y golpe para autos y camionetas, de casas de repuestos en Chile. Busca con tu patente y cotiza por chat.',
    intro: 'Sensores de oxígeno, MAP, TPS, temperatura, golpe y eje de levas, entre otros. Compara el conector y el código con el sensor que vas a cambiar.',
  },
  {
    slug: 'direccion', nombre: 'Dirección', h1: ['Repuestos de', 'dirección'], title: 'Repuestos de dirección para autos',
    description: 'Terminales de dirección y terminales axiales para autos y camionetas, de casas de repuestos en Chile. Busca por marca y modelo o con tu patente.',
    intro: 'Terminales de dirección y terminales axiales para autos y camionetas. Revisa el lado y si tu auto tiene dirección mecánica o asistida.',
    piezas: [
      {
        slug: 'terminal-de-direccion', nombre: 'Terminal de Dirección', h1: ['Terminales', 'de dirección'], title: 'Terminal de dirección para autos',
        description: 'Terminales de dirección para autos y camionetas, de casas de repuestos en Chile. Busca por marca y modelo o con tu patente, y consulta a la tienda por chat.',
        intro: 'Terminales de dirección izquierdos y derechos. Compara el largo y el hilo con el que vas a cambiar.',
      },
    ],
  },
  {
    slug: 'encendido', nombre: 'Encendido', h1: ['Repuestos de', 'encendido'], title: 'Bujías, bobinas y repuestos de encendido',
    description: 'Bujías, cables de bujía, bobinas y otros repuestos de encendido para autos y camionetas, de casas de repuestos en Chile. Busca con tu patente y cotiza.',
    intro: 'Bujías, cables de bujía, bobinas y otras piezas del encendido. Revisa el motor de tu auto y el código de la pieza que tienes.',
  },
  {
    slug: 'embrague', nombre: 'Embrague', h1: ['Repuestos de', 'embrague'], title: 'Kit de embrague y repuestos',
    description: 'Kits de embrague, bombas y cilindros para autos y camionetas, de casas de repuestos en Chile. Busca por marca y modelo o con tu patente, y cotiza por chat.',
    intro: 'Kits de embrague, bombas y cilindros. Revisa qué piezas trae cada kit y confirma la cilindrada de tu motor.',
  },
  {
    slug: 'electrico', nombre: 'Eléctrico', h1: ['Repuestos', 'eléctricos'], title: 'Repuestos eléctricos para autos',
    description: 'Repuestos eléctricos para autos: limpiaparabrisas, comandos de luces, fusibles y relés de casas de repuestos en Chile. Busca con tu patente y cotiza por chat.',
    intro: 'Limpiaparabrisas, comandos de luces, fusibles y relés. Compara el conector y la cantidad de contactos con la pieza que vas a cambiar.',
  },
  {
    slug: 'motor', nombre: 'Motor', h1: ['Repuestos', 'de motor'], title: 'Repuestos de motor para autos',
    description: 'Repuestos de motor para autos y camionetas: válvulas, ejes de levas, metales, pistones y culatas de casas de repuestos en Chile. Cotiza por chat con la tienda.',
    intro: 'Válvulas, ejes de levas, metales, pistones, culatas y otras piezas internas. Ten a mano el código y la cilindrada de tu motor.',
  },
];

const RAIZ = '/repuestos/categoria';

/**
 * Lista plana. Cada pagina: { path, title, description, h1, intro, categoria, pieza }, donde
 * `categoria` es el slug y `pieza` el nombre de la subcategoria (null en las de categoria).
 */
export const CATALOG_PAGES = CATEGORIAS.flatMap(({ piezas = [], ...categoria }) => {
  const path = `${RAIZ}/${categoria.slug}`;
  return [
    { ...categoria, path, categoria: categoria.slug, categoriaNombre: categoria.nombre, pieza: null },
    ...piezas.map((pieza) => ({
      ...pieza, path: `${path}/${pieza.slug}`, categoria: categoria.slug, categoriaNombre: categoria.nombre, pieza: pieza.nombre,
    })),
  ];
});

const clave = (texto) => String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Pagina de una categoria (por slug o nombre) y, si viene, de una pieza. Null si no tiene pagina. */
export function findCatalogPage(categoria, pieza = null) {
  if (!categoria) return null;
  const c = clave(categoria);
  const p = clave(pieza);
  return CATALOG_PAGES.find((page) => (clave(page.categoria) === c || clave(page.categoriaNombre) === c)
    && clave(page.pieza) === p) || null;
}

/**
 * Lee una direccion `/repuestos/categoria/...`. Devuelve null si no es de esta familia; si lo es,
 * `{ page, numero, categoria }`, con `page` null cuando esa categoria o pieza no tiene pagina.
 */
export function parseCatalogPagePath(pathname) {
  const limpio = String(pathname || '').replace(/\/+$/, '');
  if (!limpio.startsWith(`${RAIZ}/`)) return null;
  const [, base, pagina] = limpio.match(/^(.*?)(?:\/pagina\/(\d+))?$/);
  return {
    page: CATALOG_PAGES.find((page) => page.path === base) || null,
    numero: Math.max(1, Number(pagina) || 1),
    categoria: base.slice(RAIZ.length + 1),
  };
}

/** `/repuestos/categoria/frenos` o, desde la segunda, `/repuestos/categoria/frenos/pagina/2`. */
export const catalogPageUrl = (page, numero = 1) => (numero > 1 ? `${page.path}/pagina/${numero}` : page.path);
