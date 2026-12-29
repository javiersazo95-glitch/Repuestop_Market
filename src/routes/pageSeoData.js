// SEO de las fichas de repuesto y de tienda, sin nada del navegador (16-nov). Lo usan
// `pageSeo.js` (en la SPA) y la funcion de Vercel `api/ficha.js`, que escribe lo mismo en el HTML
// antes de responder para que Google no dependa del JavaScript. Node ejecuta este archivo sin
// Vite: los imports llevan extension y apuntan solo a modulos sin dependencias.
import { SITE_URL } from './site.js';
import { productPath, storePath } from './paths.js';
import { catalogPageUrl, findCatalogPage } from '../data/catalogPages.js';
import { compatibilidadLinea } from '../data/compatibilityLine.js';
import { isGenericProductImage } from '../utils/genericImage.js';

const SCHEMA_CONDITION = { USADO: 'UsedCondition', REACONDICIONADO: 'RefurbishedCondition' };

const DESCRIPCION_MAX = 155;

const absoluta = (url) => (typeof url === 'string' && /^https?:\/\//i.test(url) ? url : null);

function recortar(texto, max = DESCRIPCION_MAX) {
  const limpio = String(texto || '').replace(/\s+/g, ' ').trim();
  if (limpio.length <= max) return limpio;
  const corte = limpio.slice(0, max - 1);
  return `${corte.slice(0, corte.lastIndexOf(' ') > 80 ? corte.lastIndexOf(' ') : corte.length)}…`;
}

const formatoCLP = (valor) => `$${Math.round(Number(valor) || 0).toLocaleString('es-CL')}`;

const palabras = (texto) => ` ${String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;

// Marcas de auto que una tienda puede haber escrito en el nombre, con sus formas cortas. Si ya hay
// una no se agrega otra: "Filtro Peugeot Partner Berlingo" declarado para Citroen quedaria mal.
const MARCAS_AUTO = [
  'audi', 'baic', 'bmw', 'brilliance', 'byd', 'changan', 'chery', 'chevrolet', 'chev', 'chrysler', 'citroen', 'cupra', 'daewoo', 'daihatsu',
  'datsun', 'dfm', 'dfsk', 'dodge', 'dongfeng', 'exeed', 'faw', 'fiat', 'ford', 'foton', 'gac', 'gonow', 'geely', 'gmc', 'great wall', 'gwm', 'haval',
  'honda', 'hyundai', 'infiniti', 'isuzu', 'iveco', 'jac', 'jaguar', 'jeep', 'jetour', 'jmc', 'karry', 'kia', 'kyc', 'land rover', 'lexus', 'lifan',
  'mahindra', 'maxus', 'mazda', 'mercedes', 'mg', 'mini', 'mitsubishi', 'mitsub', 'nissan', 'omoda', 'opel', 'peugeot', 'porsche', 'ram', 'renault',
  'samsung', 'seat', 'skoda', 'ssangyong', 'subaru', 'suzuki', 'tata', 'tesla', 'toyota', 'volkswagen', 'volvo', 'vw', 'zna', 'zotye', 'zx',
].map((marca) => ` ${marca} `);

/**
 * Titulo de la ficha para Google: el nombre que puso la tienda, con la marca del auto cuando falta.
 * Se busca "amortiguador Chevrolet Corsa" y muchos nombres dicen solo "Amortiguador trasero Corsa".
 * No cambia el nombre que se ve en la pagina. Solo se agrega si la tienda declaro una unica marca y
 * el nombre no menciona ninguna.
 */
export function productTitle(product) {
  const titulo = String(product?.titulo || '').trim();
  const autos = (product?.compatibilidad || []).filter((auto) => auto.marca);
  const marcas = [...new Set(autos.map((auto) => auto.marca.trim()))];
  if (!titulo || marcas.length !== 1) return titulo;
  const nombre = palabras(titulo);
  if (nombre.includes(palabras(marcas[0])) || MARCAS_AUTO.some((marca) => nombre.includes(marca))) return titulo;
  // "MG3" ya dice la marca; "MG MG3" la repetiria.
  const inicio = palabras(marcas[0]).trimEnd();
  if (autos.some((auto) => palabras(auto.modelo).startsWith(inicio) && nombre.includes(palabras(auto.modelo)))) return titulo;

  // Junto al modelo si el nombre lo trae ("... Chevrolet Corsa ..."); si no, al final.
  const marca = titulo === titulo.toUpperCase() ? marcas[0].toUpperCase() : marcas[0];
  const modelos = [...new Set(autos.map((auto) => String(auto.modelo || '').trim()).filter((m) => m.length > 1))];
  const posiciones = modelos.map((modelo) => {
    const patron = modelo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[\s-]+/g, '[\\s-]*');
    return titulo.search(new RegExp(`(?<![\\p{L}\\p{N}])${patron}(?![\\p{L}\\p{N}])`, 'iu'));
  }).filter((posicion) => posicion > 0);
  if (posiciones.length) {
    const corte = Math.min(...posiciones);
    return `${titulo.slice(0, corte)}${marca} ${titulo.slice(corte)}`;
  }
  // Un aceite o un accesorio sirve a muchos autos aunque la tienda haya declarado uno solo.
  if (/aceite|accesorio/i.test(product.categoriaNombre || '')) return titulo;
  return `${titulo} ${titulo === titulo.toUpperCase() ? 'PARA' : 'para'} ${marca}`;
}

/** Pagina fija de categoria o pieza (catalogPages.js) -> descripcion, canonical y JSON-LD. */
export function catalogPageSeo(page, numero = 1) {
  const path = catalogPageUrl(page, numero);
  const url = `${SITE_URL}${path}`;
  const migas = [
    ['Inicio', '/'], ['Repuestos', '/repuestos'],
    ...(page.pieza ? [[page.categoriaNombre, findCatalogPage(page.categoria).path]] : []),
    [page.nombre, page.path],
  ];
  return {
    description: numero > 1 ? recortar(`Página ${numero}. ${page.description}`) : page.description,
    path,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CollectionPage', '@id': `${url}#pagina`, url, name: page.title, description: page.description, isPartOf: { '@type': 'WebSite', name: 'RepuesTop', url: `${SITE_URL}/` } },
        { '@type': 'BreadcrumbList', itemListElement: migas.map(([name, ruta], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE_URL}${ruta}` })) },
      ],
    },
  };
}

/** Ficha de repuesto -> descripcion, canonical, imagen y JSON-LD (Product + BreadcrumbList). */
export function productSeo(product) {
  if (!product?.id || !product.titulo) return null;
  const path = productPath(product);
  const url = `${SITE_URL}${path}`;
  const vehiculo = compatibilidadLinea(product.compatibilidad);
  const conPrecio = !product.soloCotizacion && Number(product.precio) > 0;
  const tienda = product.vendedor;
  const ubicacion = product.ciudadVendedor ? `, ${product.ciudadVendedor}` : '';

  const encabezado = [
    product.titulo,
    product.marca ? `marca ${product.marca}` : '',
    vehiculo ? `compatible con ${vehiculo}` : '',
  ].filter(Boolean).join(', ');
  const oferta = conPrecio ? `${formatoCLP(product.precio)} en ${tienda}${ubicacion}` : `Cotiza con ${tienda}${ubicacion}`;
  const description = recortar(`${encabezado}. ${oferta}. Pago seguro en RepuesTop.`.replace(/\.\./g, '.'));

  // Solo fotos propias: la SPA ya quita la lamina "SIN FOTO" y la funcion de Vercel la recibe.
  const imagenes = (product.imagenes || []).filter((u) => !isGenericProductImage(u)).map(absoluta).filter(Boolean);
  const productoLd = {
    '@type': 'Product',
    '@id': `${url}#producto`,
    name: product.titulo,
    url,
    description: recortar(product.descripcion || description, 500),
    image: imagenes,
    ...(product.skuProveedor ? { sku: product.skuProveedor } : {}),
    ...(product.referenciaOem ? { mpn: product.referenciaOem } : {}),
    ...(product.marca ? { brand: { '@type': 'Brand', name: product.marca } } : {}),
    ...(product.categoriaNombre ? { category: product.categoriaNombre } : {}),
  };
  if (conPrecio) {
    productoLd.offers = {
      '@type': 'Offer',
      url,
      priceCurrency: 'CLP',
      price: Math.round(Number(product.precio)),
      availability: Number(product.stock) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      // Original o alternativo es el origen de la pieza: ambas son nuevas.
      itemCondition: `https://schema.org/${SCHEMA_CONDITION[String(product.condicion || '').toUpperCase()] || 'NewCondition'}`,
      seller: { '@type': 'Organization', name: tienda },
    };
  }
  // Solo las opiniones del PRODUCTO: el adaptador cae a la nota de la tienda cuando no hay, y
  // presentarla como nota del repuesto contradice las reglas de Google.
  if (Number(product.reviewCount) > 0 && Number(product.rating) > 0) {
    productoLd.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(product.rating),
      reviewCount: Number(product.reviewCount),
    };
  }

  // Google exige "offers", "review" o "aggregateRating" en todo Product (error critico en Search
  // Console, 24-nov: los repuestos "solo cotizacion" de una tienda) e "image" cuando tiene
  // "offers" (26-nov: repuestos sin foto propia). Si falta algo, la ficha se indexa igual, pero
  // sin declararse como Product.
  const productoValido = Boolean(imagenes.length && (productoLd.offers || productoLd.aggregateRating));

  return {
    description,
    path,
    image: imagenes[0] || null,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        ...(productoValido ? [productoLd] : []),
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Repuestos', item: `${SITE_URL}/repuestos` },
            { '@type': 'ListItem', position: 3, name: product.titulo },
          ],
        },
      ],
    },
  };
}

/** Titulo de la pagina de una tienda: nombre, rubro y comuna, que es como la buscan. */
export function storeTitle(store) {
  if (!store?.nombre) return '';
  return store.comuna ? `${store.nombre}, casa de repuestos en ${store.comuna}` : store.nombre;
}

/**
 * Ficha de tienda -> descripcion, canonical, imagen para compartir y JSON-LD (AutoPartsStore +
 * BreadcrumbList). `sobre` es lo que la tienda cuenta de si misma (año y fotos); puede faltar.
 */
export function storeSeo(store, sobre = null) {
  if (!store?.id || !store.nombre) return null;
  const path = storePath(store);
  const url = `${SITE_URL}${path}`;
  const lugar = [store.comuna, store.region].filter(Boolean).join(', ') || store.ciudad || 'Chile';
  const publicaciones = Number(store.totalPublicaciones) > 0
    ? `${store.totalPublicaciones} ${Number(store.totalPublicaciones) === 1 ? 'repuesto publicado' : 'repuestos publicados'}`
    : '';
  // Con historia propia cada tienda tiene una descripcion distinta, que es lo que mira Google.
  const historia = String(store.descripcion || '').replace(/\s+/g, ' ').trim().replace(/\.+$/, '');
  const description = recortar([
    `${store.nombre}, casa de repuestos en ${lugar}`,
    historia,
    publicaciones,
    'Compra con pago seguro en RepuesTop.',
  ].filter(Boolean).join('. '));
  const logo = absoluta(store.logoUrl);
  const portada = absoluta(store.coverUrl);
  const fotos = (sobre?.fotos || []).map(absoluta).filter(Boolean);
  const imagenes = [...new Set([portada, ...fotos, logo].filter(Boolean))];
  const redes = [store.instagramUrl, store.facebookUrl, store.tiktokUrl].map(absoluta).filter(Boolean);

  const tiendaLd = {
    '@type': 'AutoPartsStore',
    '@id': `${url}#tienda`,
    name: store.nombre,
    url,
    description: historia ? recortar(historia, 500) : description,
    ...(logo ? { logo } : {}),
    ...(imagenes.length ? { image: imagenes } : {}),
    ...(sobre?.anioInicio ? { foundingDate: String(sobre.anioInicio) } : {}),
    address: {
      '@type': 'PostalAddress',
      ...(store.comuna ? { addressLocality: store.comuna } : {}),
      ...(store.region ? { addressRegion: store.region } : {}),
      addressCountry: 'CL',
    },
    ...(redes.length ? { sameAs: redes } : {}),
  };
  if (Number(store.reviewCount) > 0 && Number(store.rating) > 0) {
    tiendaLd.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(store.rating),
      reviewCount: Number(store.reviewCount),
    };
  }

  return {
    description,
    path,
    // La que se ve al compartir el enlace.
    image: imagenes[0] || null,
    imageAlt: `${store.nombre}, casa de repuestos en ${lugar}`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        tiendaLd,
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: 'Casas de repuestos', item: `${SITE_URL}/tiendas` },
            { '@type': 'ListItem', position: 3, name: store.nombre },
          ],
        },
      ],
    },
  };
}

const numero = (valor) => {
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
};

/**
 * Respuesta cruda de GET /inventario/productos/{id} -> los campos que usa productSeo. Replica lo
 * justo de adaptProduct (adapters.js); si alla cambia un nombre de campo, hay que cambiarlo aqui.
 */
export function productFromDto(dto) {
  if (!dto) return null;
  let grupos = [];
  try {
    grupos = dto.compatibilityGroupsJson ? JSON.parse(dto.compatibilityGroupsJson) : [];
  } catch {
    grupos = [];
  }
  const compatibilidad = (Array.isArray(grupos) && grupos.length ? grupos : [dto]).map((g) => ({
    marca: g.marca || dto.compatibilidadMarca || '',
    modelo: g.modelo || dto.compatibilidadModelo || '',
    anioInicio: numero(g.anioDesde ?? dto.anioDesde),
    anioFin: numero(g.anioHasta ?? dto.anioHasta),
    version: g.version || '',
    versionLabels: Array.isArray(g.versionLabels) ? g.versionLabels : [],
  })).filter((g) => g.marca || g.modelo);
  const precio = numero(dto.precio) ?? 0;
  return {
    id: dto.id,
    titulo: dto.nombrePublicado || dto.repuestoNombre || '',
    descripcion: dto.descripcion || '',
    marca: dto.marcaRepuesto || dto.marca || '',
    categoriaNombre: dto.categoria || '',
    compatibilidad,
    precio,
    soloCotizacion: dto.pricingMode === 'COTIZACION' || dto.pricingMode === 'QUOTE_ONLY' || precio <= 0,
    stock: numero(dto.stock) ?? 0,
    vendedor: dto.storeName || dto.tiendaNombre || 'Tienda RepuesTop',
    ciudadVendedor: dto.sellerCity || dto.city || '',
    imagenes: Array.isArray(dto.imageUrls) ? dto.imageUrls : [],
    skuProveedor: dto.skuProveedor || '',
    referenciaOem: dto.referenciaOem || '',
    rating: numero(dto.productRating) ?? 0,
    reviewCount: numero(dto.productReviewCount) ?? 0,
  };
}

/** Respuesta cruda de GET /tiendas/{id} -> los campos que usa storeSeo (ver adaptStore). */
export function storeFromDto(dto) {
  if (!dto) return null;
  return {
    id: dto.proveedorId || dto.sellerId || dto.storeId || dto.tiendaId,
    nombre: dto.storeName || dto.nombreTienda || '',
    comuna: dto.comuna || '',
    region: dto.region || '',
    ciudad: [dto.comuna, dto.region].filter(Boolean).join(', '),
    totalPublicaciones: numero(dto.productCount ?? dto.totalPublicaciones ?? dto.totalProductos) ?? 0,
    descripcion: dto.description || dto.descripcion || dto.giro || '',
    coverUrl: dto.coverUrl || null,
    logoUrl: dto.logoUrl || dto.userProfileUrl || null,
    instagramUrl: dto.instagramUrl || null,
    facebookUrl: dto.facebookUrl || null,
    tiktokUrl: dto.tiktokUrl || null,
    rating: numero(dto.rating) ?? 0,
    reviewCount: numero(dto.reviewCount) ?? 0,
  };
}
