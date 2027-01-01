/**
 * Capa de adaptación backend -> UI.
 *
 * Los componentes de este repo fueron construidos contra los mocks de `src/data/*`,
 * mientras que el backend Spring Boot devuelve DTOs con otros nombres de campo
 * (y, en varios casos, el mismo dato duplicado en inglés y español: storeName /
 * tiendaNombre, sellerCity / city). Estas funciones normalizan esa diferencia en un
 * solo lugar para que los componentes no tengan que conocer la forma del backend.
 */

import { findCategoryBySlugOrName, getCategories } from '../data/categories';
import { isNoReturnCategory } from '../utils/noReturnProducts';
import { APPOINTMENT_STATUSES } from '../data/talleresData';
import { resolveMediaUrl, toMediaPath } from './api';
import { compatibilidadLinea } from '../data/compatibilityLine.js';
import { esFundadora } from '../utils/fundadora';
import { isGenericProductImage } from '../utils/genericImage.js';

/**
 * El backend no guarda filas de imagen para los productos sin foto: al leerlos les pone una
 * URL generica fija (`InventarioImagenUrlResolver.urlGenerica()`), que es una lamina gris con
 * la leyenda "SIN FOTO". Como llega igual que una foto de verdad, las vistas la mostraban tal
 * cual y el catalogo quedaba lleno de laminas grises, tapando el respaldo que ya existia: la
 * foto referencial de la categoria (`CATEGORY_IMAGE_BY_ID`).
 *
 * Aca se descarta para que ese respaldo vuelva a entrar (la comparacion vive en
 * utils/genericImage.js, que tambien usa el SEO de las fichas).
 */

/**
 * Portada de una tienda que aun no elige una de sus portadas oficiales: la plantilla "Fachada profesional"
 * de `GET /users/perfil/portadas-plantilla` (misma url que guarda el backend al elegirla).
 */
export const DEFAULT_STORE_COVER = 'https://pub-650d4cc5c6be42bc9a81e878e6042ea6.r2.dev/Plantillas/Portadas_Tienda/fachada-profesional.png';

export { isGenericProductImage };

/** Fotos reales del producto: sin la generica y sin vacios. */
function realProductImages(urls) {
  return (Array.isArray(urls) ? urls : [])
    .filter((url) => Boolean(url) && !isGenericProductImage(url))
    .map(resolveMediaUrl);
}

const normalizeNameKey = (value) => String(value || '').normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Deja solo dígitos + dígito verificador (k/K) y aplica puntos de miles + guion.
 * Ejemplo: "12345678k" -> "12.345.678-K"
 */
export function formatRut(value) {
  if (!value) return '';
  const cleaned = String(value).replace(/[^0-9kK]/g, '').toUpperCase().slice(0, 9);
  if (cleaned.length <= 1) return cleaned;
  const body = cleaned.slice(0, -1);
  const verifier = cleaned.slice(-1);
  const formattedBody = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formattedBody}-${verifier}`;
}

/** Verifica el dígito verificador (módulo 11) de un RUT chileno, no solo el formato. */
export function isValidRut(value) {
  const clean = String(value || '').replace(/[^0-9kK]/g, '').toUpperCase();
  if (clean.length < 8) return false;
  const body = clean.slice(0, -1);
  const dv = clean.slice(-1);
  let sum = 0;
  let multiplier = 2;
  for (let index = body.length - 1; index >= 0; index -= 1) {
    sum += Number(body[index]) * multiplier;
    multiplier = multiplier === 7 ? 2 : multiplier + 1;
  }
  const expectedValue = 11 - (sum % 11);
  const expected = expectedValue === 11 ? '0' : expectedValue === 10 ? 'K' : String(expectedValue);
  return dv === expected;
}

/** Celular chileno: 9 dígitos empezando en 9, con o sin el prefijo de país 56. */
export function isValidClPhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  const local = digits.length === 11 && digits.startsWith('56') ? digits.slice(2) : digits;
  return /^9\d{8}$/.test(local);
}

/**
 * El backend devuelve el nombre de la categoría ("Accesorios", "Carrocería", "Sistema de Frenos", etc.)
 * y, desde el Mantenedor comun, tambien su `slug`. Se resuelve primero por slug, despues por
 * coincidencia exacta con las categorias vigentes (bootstrap o respaldo local) y recien al final
 * por palabras clave.
 *
 * `CATEGORY_KEYWORDS` es solo el ultimo respaldo: sirve para nombres viejos o libres que no calzan
 * con ninguna categoria ("Sistema de Frenos"). Con el slug del mantenedor no hace falta adivinar.
 */
const CATEGORY_KEYWORDS = {
  frenos: ['freno', 'brake', 'pastilla', 'disco'],
  motor: ['motor', 'engine', 'distribuc', 'correa', 'bujia', 'bujía'],
  suspension: ['suspens', 'direcc', 'amortigua', 'rotula', 'rótula'],
  iluminacion: ['ilumina', 'ampolleta', 'luz', 'luces', 'foco', 'far'],
  aceites: ['aceite', 'filtro', 'lubric', 'oil'],
  electrico: ['electric', 'eléctric', 'encendido', 'bateria', 'batería', 'alternador'],
  carroceria: ['carroc', 'espejo', 'paragolpe', 'parachoque', 'puerta', 'capot'],
  neumaticos: ['neumat', 'neumát', 'llanta', 'rueda', 'tire'],
};

export function normalizeCategoryId(rawCategoria, categoriaSlug = null) {
  const categories = getCategories();

  // 0. Slug del mantenedor (inmutable): no depende de como se escriba el nombre.
  if (categoriaSlug) {
    const bySlug = findCategoryBySlugOrName(categories, { slug: categoriaSlug });
    if (bySlug) return bySlug.id;
  }

  if (!rawCategoria) return 'motor';

  const texto = String(rawCategoria).trim();
  const norm = normalizeNameKey(texto);

  // 1. Coincidencia directa con alguna de las categorías técnicas vigentes
  const matchedCanonical = categories.HEADER_CATEGORIES.find((c) =>
    c.id === texto.toLowerCase() ||
    normalizeNameKey(c.nombre) === norm ||
    normalizeNameKey(c.id) === norm
  ) || findCategoryBySlugOrName(categories, { nombre: texto });
  if (matchedCanonical) return matchedCanonical.id;

  // 2. Coincidencia por id corto de las familias (SIDEBAR_CATEGORIES)
  if (categories.SIDEBAR_CATEGORIES.some((c) => c.id === texto.toLowerCase())) return texto.toLowerCase();

  // 3. Fallback por palabras clave
  for (const [id, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some((k) => texto.toLowerCase().includes(k))) return id;
  }

  return 'motor';
}

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/**
 * Descuento porcentual derivado de precio vs precioAnterior. El backend no lo entrega
 * calculado y la UI lo muestra como badge.
 */
function calcularDescuento(precio, precioOriginal) {
  const p = toNumber(precio);
  const po = toNumber(precioOriginal);
  if (!p || !po || po <= p) return 0;
  return Math.round(((po - p) / po) * 100);
}

/**
 * "Hace 4 minutos" a partir de createdAt, para el feed de últimos agregados.
 */
export function formatRelativeTime(isoDate) {
  if (!isoDate) return 'Recién agregado';

  const fecha = new Date(isoDate);
  if (Number.isNaN(fecha.getTime())) return 'Recién agregado';

  const segundos = Math.floor((Date.now() - fecha.getTime()) / 1000);
  if (segundos < 60) return 'Hace instantes';

  const minutos = Math.floor(segundos / 60);
  if (minutos < 60) return `Hace ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`;

  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `Hace ${horas} ${horas === 1 ? 'hora' : 'horas'}`;

  const dias = Math.floor(horas / 24);
  if (dias < 30) return `Hace ${dias} ${dias === 1 ? 'día' : 'días'}`;

  return fecha.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Arma la lista de compatibilidad. El backend entrega o bien un JSON de grupos
 * (compatibilityGroupsJson) o los campos sueltos marca/modelo/años/motor.
 */
export function mapCompatibilidad(dto) {
  if (dto.compatibilityGroupsJson) {
    try {
      const grupos = typeof dto.compatibilityGroupsJson === 'string'
        ? JSON.parse(dto.compatibilityGroupsJson)
        : dto.compatibilityGroupsJson;
      if (Array.isArray(grupos) && grupos.length > 0) {
        return grupos.map((g) => {
          const ids = g.vehiculoCatalogoIds || g.vehicleCatalogIds || [];
          const versionCount = Array.isArray(ids) ? ids.length : 0;
          const versionLabels = Array.isArray(g.versionLabels) ? g.versionLabels : [];
          const versionLabel = g.version
            || g.versionNombre
            || (versionLabels.length ? versionLabels.join(', ') : '')
            || (versionCount > 0 ? `${versionCount} ${versionCount === 1 ? 'versión' : 'versiones'}` : '')
            || g.trim
            || '';
          return {
            marca: g.marca || g.brand || g.compatBrand || g.vehicleBrand || dto.compatibilidadMarca || '',
            modelo: g.modelo || g.model || g.compatModelo || g.vehicleModel || dto.compatibilidadModelo || '',
            version: versionLabel,
            anioInicio: toNumber(g.anioDesde ?? g.anioInicio ?? g.yearFrom ?? g.vehicleYear ?? dto.anioDesde),
            anioFin: toNumber(g.anioHasta ?? g.anioFin ?? g.yearTo ?? g.vehicleYearTo ?? dto.anioHasta),
            motor: g.motor || g.engine || dto.motor || '',
            referenciaOem: g.referenciaOem || g.oem || g.oemReference || dto.referenciaOem || '',
            vehiculoCatalogoIds: Array.isArray(ids) ? ids : (dto.vehiculoCatalogoIds || []),
            versionLabels,
          };
        });
      }
    } catch {
      // JSON malformado en BD: se cae a los campos sueltos de abajo.
    }
  }

  if (!dto.compatibilidadMarca && !dto.compatibilidadModelo && (!dto.vehiculoCatalogoIds || !dto.vehiculoCatalogoIds.length)) return [];

  const flatVersionCount = Array.isArray(dto.vehiculoCatalogoIds) ? dto.vehiculoCatalogoIds.length : 0;
  const flatVersionLabel = dto.compatibilidadVersion || dto.version || (flatVersionCount > 0 ? `${flatVersionCount} versiones` : '');

  return [{
    marca: dto.compatibilidadMarca || '',
    modelo: dto.compatibilidadModelo || '',
    version: flatVersionLabel,
    anioInicio: toNumber(dto.anioDesde),
    anioFin: toNumber(dto.anioHasta),
    motor: dto.motor || '',
    referenciaOem: dto.referenciaOem || '',
    vehiculoCatalogoIds: dto.vehiculoCatalogoIds || [],
    versionLabels: [],
  }];
}

export function compatibilidadSummary(compatibilidad) {
  return compatibilidadLinea(compatibilidad) || 'Consultar compatibilidad';
}

// compatibilidadLinea vive en data/compatibilityLine.js (16-nov) para que la use tambien la
// funcion de Vercel api/ficha.js; se re-exporta aqui para no tocar a quienes la importan.
export { compatibilidadLinea };

/**
 * ProveedorProductoResponseDTO -> forma de PRODUCTS (src/data/products.js).
 */
export function adaptProduct(dto) {
  if (!dto) return null;

  const precio = toNumber(dto.precio) ?? 0;
  const precioOriginal = toNumber(dto.precioAnterior);
  const compatibilidad = mapCompatibilidad(dto);
  const imagenes = realProductImages(dto.imageUrls);

  return {
    id: dto.id,
    titulo: dto.nombrePublicado || dto.repuestoNombre || 'Repuesto sin nombre',
    // `categoria` es el identificador normalizado que usa la UI para color e
    // icono. Conservamos además el nombre literal del backend para no cambiar
    // etiquetas válidas como "Aceite" por una categoría visual genérica.
    categoria: normalizeCategoryId(dto.categoria, dto.categoriaSlug),
    categoriaNombre: dto.categoria || '',
    subcategoria: dto.subcategoria || '',
    // Electricos: sin derecho a devolucion (lo marca el backend; respaldo por nombre).
    sinDevolucion: dto.sinDevolucion === true || isNoReturnCategory(dto.categoria),
    // Ids reales del catálogo: los necesita la vitrina de productos relacionados
    // para pedir el inventario de la misma subcategoría (o categoría) al backend.
    // `categoriaId` no viene en todos los endpoints y se resuelve por nombre.
    categoriaId: toNumber(dto.categoriaId),
    subcategoriaId: toNumber(dto.subcategoriaId),
    oemCode: dto.referenciaOem || dto.skuProveedor || dto.codigoInterno || '',
    // Los dos por separado ADEMAS de `oemCode`, que los colapsa en uno: son datos distintos y
    // mostrarlos como si fueran el mismo hace que la ficha repita el valor en "SKU" y en
    // "Referencia OEM". `oemCode` se conserva porque lo usan las vistas que solo quieren "un
    // codigo, el que haya".
    skuProveedor: dto.skuProveedor || dto.codigoInterno || '',
    referenciaOem: dto.referenciaOem || '',
    descripcion: dto.descripcion || '',
    marca: dto.marcaRepuesto || dto.marca || dto.productBrand || dto.brand || dto.fabricante || dto.manufacturer || '',
    precio,
    precioOriginal,
    descuento: calcularDescuento(precio, precioOriginal),
    // Promoción vigente de la tienda («Black Friday»); vacío si la rebaja no viene de una.
    ofertaEtiqueta: dto.ofertaEtiqueta || '',
    vendidos: toNumber(dto.salesCount) ?? 0,
    // Unidades vendidas tal como las informa el backend (null si no llegan): la card las muestra
    // junto al stock para que se vea por que un repuesto va antes (5-oct).
    ventas: toNumber(dto.salesCount),
    // El backend duplica estos campos en inglés/español según el endpoint.
    vendedor: dto.storeName || dto.tiendaNombre || 'Tienda RepuesTop',
    proveedorId: dto.proveedorId,
    ciudadVendedor: dto.sellerCity || dto.city || '',
    vendedorVerificado: Boolean(dto.sellerFounder) || dto.sellerTrustLevel === 'VERIFICADO',
    vendedorFundador: Boolean(dto.sellerFounder),
    localFisico: Boolean(dto.sellerHours),
    metodosEnvio: dto.sellerShippingMethods || '',
    // Mínimo de compra en la tienda para despachar (22-nov); null = sin mínimo.
    minimoDespacho: toNumber(dto.sellerMinimoDespacho) || null,
    rating: toNumber(dto.productRating) ?? toNumber(dto.sellerRating),
    reviewCount: toNumber(dto.productReviewCount) ?? 0,
    // La reputación de la tienda va aparte: `rating` se queda en 0 cuando el
    // producto todavía no tiene evaluaciones propias, y la ficha necesita mostrar
    // la calificación real del vendedor en vez de un valor inventado.
    vendedorRating: toNumber(dto.sellerRating),
    vendedorReviewCount: toNumber(dto.sellerReviewCount) ?? 0,
    horarioVendedor: dto.sellerHours || '',
    stock: toNumber(dto.stock) ?? 0,
    // Sin stock pero la tienda lo encarga: «Consultar por stock» en vez de Comprar o Cotizar (28-nov).
    consultarStock: Boolean(dto.consultarStock),
    condicion: dto.condicion || '',
    garantia: typeof dto.garantia === 'string' ? dto.garantia.trim() : '',
    imagen: imagenes[0] || null,
    imagenes,
    logoTienda: resolveMediaUrl(dto.storeIconUrl),
    requiereChasis: Boolean(dto.requiereChasis),
    esUniversal: Boolean(dto.esUniversal),
    isTop: Boolean(dto.destacado),
    // «MAS_VENDIDO» o «MEJOR_VALORADO»: se gana por ventas u opiniones, no se compra.
    etiquetaGanada: dto.etiquetaGanada || null,
    topStartsAt: dto.topDesde || dto.topStartsAt || null,
    topExpiresAt: dto.topHasta || dto.topExpiresAt || null,
    topIsFree: Boolean(dto.topGratuito ?? dto.topIsFree),
    pricingMode: dto.pricingMode || (precio > 0 ? 'SHOW_PRICE' : 'QUOTE_ONLY'),
    soloCotizacion: dto.pricingMode === 'COTIZACION' || dto.pricingMode === 'QUOTE_ONLY' || precio <= 0,
    createdAt: dto.createdAt || null,
    vehiculoCatalogoIds: dto.vehiculoCatalogoIds || [],
    compatibilityGroupsJson: dto.compatibilityGroupsJson || null,
    compatibilidad,
    brandOrigin: dto.brandOrigin || '',
    brandQuality: dto.brandQuality || '',
    brandDescription: dto.brandDescription || '',
    brandLogoUrl: resolveMediaUrl(dto.brandLogoUrl) || null,
    brandSourceUrl: dto.brandSourceUrl || null,
  };
}

/**
 * ProveedorProductoResponseDTO -> forma de LATEST_ADDED_PARTS.
 */
export function adaptLatestPart(dto) {
  const producto = adaptProduct(dto);
  if (!producto) return null;

  return {
    ...producto,
    ciudad: producto.ciudadVendedor,
    verificado: producto.vendedorVerificado,
    agregadoHace: formatRelativeTime(dto.createdAt),
    stockAvailable: producto.stock,
    compatibilidadSummary: compatibilidadSummary(producto.compatibilidad),
  };
}

const STORE_FALLBACK_COLORS = ['#0066ff', '#059669', '#7c3aed', '#d97706', '#ff5757', '#0891b2'];

export function getStoreInitials(nombre) {
  if (!nombre) return 'RT';
  return String(nombre)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((palabra) => palabra.charAt(0).toUpperCase())
    .join('');
}

/**
 * TiendaResponseDTO -> forma de NEW_ONBOARDED_STORES.
 */
export function adaptStore(dto, index = 0) {
  if (!dto) return null;

  const nombre = dto.storeName || dto.nombreTienda || 'Tienda RepuesTop';
  const ciudad = [dto.comuna, dto.region].filter(Boolean).join(', ');
  // El backend entrega shippingMethods como CSV; la UI espera un arreglo.
  const metodosEnvio = typeof dto.shippingMethods === 'string'
    ? dto.shippingMethods.split(',').map((m) => m.trim()).filter(Boolean)
    : Array.isArray(dto.shippingMethods) ? dto.shippingMethods : [];

  return {
    id: dto.proveedorId || dto.sellerId || dto.storeId || dto.tiendaId,
    nombre,
    initials: getStoreInitials(nombre),
    bgColor: STORE_FALLBACK_COLORS[index % STORE_FALLBACK_COLORS.length],
    textColor: '#ffffff',
    rut: dto.taxId || '',
    tipo: dto.giro || 'Casa de Repuestos',
    ciudad: ciudad || 'Chile',
    // Campos separados ademas de `ciudad` (que ya viene unida "Comuna, Region"):
    // el filtro de comuna del directorio necesita el valor exacto que el backend
    // espera en `GET /tiendas/publicas?comuna=`, no el string combinado.
    comuna: dto.comuna || '',
    region: dto.region || '',
    direccion: dto.address || '',
    telefono: dto.phone || '',
    horario: dto.hours || '',
    abierta: Boolean(dto.isOpen ?? dto.open),
    estado: dto.status || null,
    verificadoFecha: dto.createdAt
      ? `Ingresada ${formatRelativeTime(dto.createdAt).toLowerCase()}`
      : 'Verificada recientemente',
    totalPublicaciones: toNumber(dto.productCount ?? dto.totalPublicaciones ?? dto.totalProductos) ?? 0,
    // Pedidos entregados o finalizados; solo viene en la ficha de la tienda, no en los listados.
    ventas: toNumber(dto.salesCount) ?? null,
    rating: toNumber(dto.rating) ?? 0,
    reviewCount: toNumber(dto.reviewCount) ?? 0,
    responseRate: toNumber(dto.responseRate) ?? null,
    especialidad: dto.giro || '',
    descripcion: dto.description || dto.descripcion || dto.giro || '',
    // Personalizacion de la pagina publica.
    avisoTienda: dto.avisoTienda || '',
    metodosEnvio,
    // Mínimo de compra para despachar (22-nov); null = sin mínimo.
    minimoDespacho: toNumber(dto.minimoDespacho) || null,
    marcasEspecialistas: Array.isArray(dto.marcasEspecialistas)
      ? dto.marcasEspecialistas.map((marca) => ({ id: marca.id, nombre: marca.nombre })).filter((marca) => marca.nombre)
      : [],
    // Marcas de vehiculo con repuestos publicados por esta tienda, calculadas por el
    // backend sobre TODO su inventario (no sobre la pagina cargada). Alimenta el selector
    // "Marca de Vehiculo" de la ficha, que antes ofrecia ocho marcas escritas a mano.
    marcasVehiculoDisponibles: Array.isArray(dto.marcasVehiculoDisponibles)
      ? dto.marcasVehiculoDisponibles.filter(Boolean)
      : [],
    fundador: esFundadora(dto),
    verificada: Boolean(dto.verified ?? dto.isVerified ?? true),
    // El logo NO cae a `/tiensoft_logo.jpg`: una tienda sin logo aparecia con la marca
    // de otra empresa. Sin logo se pinta `.store-avatar-fallback`, que son las iniciales.
    // La portada si conserva la imagen generica, que es decorativa y no identifica a nadie.
    logoUrl: resolveMediaUrl(dto.logoUrl || dto.userProfileUrl) || null,
    coverUrl: resolveMediaUrl(dto.coverUrl) || DEFAULT_STORE_COVER,
    // Redes sociales de la tienda; el perfil solo muestra las que traen enlace.
    instagramUrl: dto.instagramUrl || null,
    facebookUrl: dto.facebookUrl || null,
    tiktokUrl: dto.tiktokUrl || null,
    responseTimeLabel: dto.responseTimeLabel || '',
    // Dirección pública geocodificada (TiendaGeocodificacionJob): "cerca de mí" del directorio.
    latitude: toNumber(dto.latitude) ?? null,
    longitude: toNumber(dto.longitude) ?? null,
  };
}

/**
 * VehiculoIdentificadoDTO -> forma de SAMPLE_PATENTES.
 * `requiereIngresoManual` indica que ni la BD local ni la API externa identificaron
 * el vehículo; la UI debe ofrecer el ingreso manual en ese caso.
 */
/**
 * Ids de catalogo contra los que se compara un repuesto: la fila resuelta del vehiculo y sus
 * equivalentes. Como strings, porque los ids de un grupo guardado llegan a veces como texto.
 */
export function vehicleCatalogIds(vehicle) {
  if (!vehicle) return [];
  const ids = [vehicle.catalogoId, ...(Array.isArray(vehicle.catalogoIdsEquivalentes) ? vehicle.catalogoIdsEquivalentes : [])];
  return [...new Set(ids.filter((id) => id !== undefined && id !== null && id !== '').map(String))];
}

export function adaptVehicle(dto) {
  if (!dto) return null;

  // Extraer cilindrada limpia en formato amigable (ej: "1.4L" o "1.4")
  const cilindradaLimpia = dto.cilindradaLitros
    || (dto.cilindrada ? (/^\d+(\.\d+)?$/.test(dto.cilindrada) ? `${dto.cilindrada}L` : dto.cilindrada) : '');

  // Modelo limpio canónico (evitar cadenas concatenadas como "BALENO GLS HB 1.4 Estándar")
  const modeloLimpio = dto.catalogoModelo || dto.modelo || '';

  // Versión canónica limpia (evitar placeholder "Estándar" si no hay detalle)
  const rawVersion = dto.version && !/^est[aá]ndar$/i.test(dto.version.trim()) ? dto.version.trim() : '';
  const versionLimpia = dto.catalogoVersion || rawVersion || '';

  // Motor amigable para la vista (cilindrada)
  let motorDisplay = cilindradaLimpia;
  if (!motorDisplay && dto.modelo) {
    const matchCil = dto.modelo.match(/\b([0-9]{1,2}[.,][0-9]{1,3})\b/);
    if (matchCil) {
      motorDisplay = `${matchCil[1].replace(',', '.')}L`;
    }
  }
  if (!motorDisplay) {
    motorDisplay = dto.numeroMotor || '';
  }

  return {
    vehiculoConsultadoId: dto.vehiculoConsultadoId || null,
    catalogoId: dto.catalogoId || null,
    // Todas las filas del catalogo que son este mismo auto (familia del modelo y anio). Un
    // repuesto le sirve si esta registrado contra cualquiera: misma regla del listado.
    catalogoIdsEquivalentes: Array.isArray(dto.catalogoIdsEquivalentes) ? dto.catalogoIdsEquivalentes : [],
    patente: dto.patente || '',
    marca: dto.marca || '',
    modelo: modeloLimpio,
    version: versionLimpia,
    anio: toNumber(dto.anio),
    motor: motorDisplay,
    numeroMotor: dto.numeroMotor || '',
    motorCodigo: dto.motorCodigo || '',
    cilindrada: dto.cilindrada || '',
    cilindradaLitros: dto.cilindradaLitros || '',
    transmision: dto.transmision || '',
    vin: dto.vin || dto.chasis || '',
    combustible: dto.tipoCombustible || '',
    color: dto.color || '',
    imagen: null,
    totalRepuestos: null,
    fuente: dto.fuenteIdentificacion || null,
    requiereIngresoManual: Boolean(dto.requiereIngresoManual),
    mensaje: dto.mensaje || null,
  };
}

/**
 * Normaliza las dos formas de respuesta paginada que devuelve el backend:
 * `Page` de Spring (content/totalElements/totalPages/number) en /tiendas/publicas, y
 * ProductoPageResponseDTO (content/totalElements/totalPages/currentPage) en catálogo.
 */
export function adaptPage(response, itemAdapter) {
  if (!response) {
    return { items: [], total: 0, totalPages: 0, page: 0 };
  }

  const content = Array.isArray(response.content)
    ? response.content
    : Array.isArray(response) ? response : [];

  return {
    items: content.map((item, index) => itemAdapter(item, index)).filter(Boolean),
    total: toNumber(response.totalElements) ?? content.length,
    totalPages: toNumber(response.totalPages) ?? 1,
    page: toNumber(response.currentPage ?? response.number) ?? 0,
  };
}

/**
 * OfertaProveedorDTO + RepuestoOfertaDTO -> forma de adaptProduct.
 * Mapea las ofertas compatibles de vehiculo-catalogo al modelo estándar de producto.
 */
export function adaptCompatibleOffer(spare, offer) {
  if (!offer) return null;

  const precio = toNumber(offer.precio) ?? 0;
  const precioOriginal = toNumber(offer.precioAnterior);
  const imagenes = realProductImages(offer.imageUrls);

  const soloCotizacion = offer.modoPrecio === 'COTIZACION' || offer.modoPrecio === 'QUOTE_ONLY' || offer.modoPrecio === 'COTIZAR' || precio <= 0;

  return {
    id: offer.proveedorProductoId || offer.id,
    repuestoId: spare?.repuestoId,
    titulo: offer.nombrePublicado || spare?.nombre || 'Repuesto compatible',
    categoria: normalizeCategoryId(spare?.categoria, spare?.categoriaSlug),
    categoriaNombre: spare?.categoria || '',
    // Viene de `RepuestoOfertaDTO.subcategoria`. Antes quedaba vacia y el filtro de
    // subcategoria de la ficha de tienda dejaba la vitrina en cero apenas habia una
    // patente activa: comparaba el nombre elegido contra un string vacio.
    subcategoria: spare?.subcategoria || '',
    categoriaId: null,
    subcategoriaId: null,
    oemCode: offer.referenciaOem || offer.skuProveedor || spare?.codigoInterno || '',
    descripcion: '',
    marca: spare?.marcaRepuesto || '',
    precio,
    precioOriginal,
    descuento: calcularDescuento(precio, precioOriginal),
    ofertaEtiqueta: offer.ofertaEtiqueta || '',
    vendidos: toNumber(offer.salesCount) ?? 0,
    ventas: toNumber(offer.salesCount),
    vendedor: offer.proveedor || offer.storeName || 'Tienda RepuesTop',
    proveedorId: offer.proveedorId,
    ciudadVendedor: offer.comuna || '',
    vendedorVerificado: Boolean(offer.sellerFounder) || spare?.nivelConfianza === 'VERIFICADO',
    vendedorFundador: Boolean(offer.sellerFounder),
    localFisico: Boolean(offer.sellerHours),
    metodosEnvio: offer.sellerShippingMethods || '',
    rating: toNumber(offer.rating),
    reviewCount: toNumber(offer.ratingCount) ?? 0,
    vendedorRating: toNumber(offer.rating),
    vendedorReviewCount: toNumber(offer.ratingCount) ?? 0,
    horarioVendedor: offer.sellerHours || '',
    stock: toNumber(offer.stock) ?? 0,
    consultarStock: Boolean(offer.consultarStock),
    condicion: offer.condicion || '',
    imagen: imagenes[0] || null,
    imagenes,
    logoTienda: resolveMediaUrl(offer.storeIconUrl),
    requiereChasis: Boolean(offer.requiereChasis),
    // Insignia Top ventas vigente, ya calculada por el backend (destacado y top_hasta futuro).
    isTop: Boolean(offer.destacado),
    etiquetaGanada: offer.etiquetaGanada || null,
    topExpiresAt: offer.topHasta || null,
    // Registrado como compatible con el auto (no solo universal): define su grupo en el orden.
    compatibleRegistrado: Boolean(spare?.nivelConfianza) && spare.nivelConfianza !== 'UNIVERSAL',
    pricingMode: soloCotizacion ? 'QUOTE_ONLY' : 'SHOW_PRICE',
    soloCotizacion,
    createdAt: null,
    vehiculoCatalogoIds: [],
    compatibilityGroupsJson: offer.compatibilityGroupsJson || null,
    // El vehiculo declarado de la oferta (marca, modelo, anios y versiones). Antes se ponia la
    // marca del repuesto como si fuera la del vehiculo y la card decia "NGK".
    compatibilidad: mapCompatibilidad({
      compatibilityGroupsJson: offer.compatibilityGroupsJson,
      compatibilidadMarca: offer.compatibilidadMarca,
      compatibilidadModelo: offer.compatibilidadModelo,
      anioDesde: offer.anioDesde,
      anioHasta: offer.anioHasta,
    }),
    esUniversal: Boolean(offer.esUniversal || spare?.nivelConfianza === 'UNIVERSAL'),
  };
}

/**
 * Normaliza la respuesta paginada de `RepuestoOfertaPageDTO` proveniente de
 * `GET /api/v1/vehiculos-catalogo/{id}/repuestos`, aplanando las ofertas de cada repuesto.
 */
export function adaptCompatibleOffersPage(response) {
  if (!response) {
    return { items: [], total: 0, totalPages: 0, page: 0 };
  }

  const spares = Array.isArray(response.content)
    ? response.content
    : Array.isArray(response) ? response : [];

  const items = spares.flatMap((spare) => {
    const offers = Array.isArray(spare.ofertas) ? spare.ofertas : [];
    return offers.map((offer) => adaptCompatibleOffer(spare, offer));
  }).filter(Boolean);

  return {
    items,
    total: toNumber(response.totalElements) ?? items.length,
    totalPages: toNumber(response.totalPages) ?? 1,
    page: toNumber(response.currentPage ?? response.number) ?? 0,
  };
}

/**
 * `ServicioAutomotrizDTOs.Perfil` -> taller de la UI (card del buscador y perfil publico).
 *
 * Lo que hay que normalizar:
 *
 * - fotos y logo pueden venir como ruta relativa del servidor de archivos.
 * - `servicios` trae el catalogo con precio "desde"; un servicio sin monto es "A cotizar".
 * - `agenda` solo viene si el taller recibe citas en linea: es el horario con el que se
 *   calculan los bloques disponibles.
 * - `calificacion` y `opiniones` son el promedio y la cantidad de opiniones de clientes (0 sin opiniones).
 */
/** Portada de un taller que aun no elige una de sus portadas oficiales (plantilla "Taller moderno"). */
export const DEFAULT_TALLER_COVER = '/taller_cover.webp';
/** Id de esa plantilla en `GET /automotive-services/me/portadas-plantilla`: el selector la marca como la actual. */
export const DEFAULT_TALLER_COVER_TEMPLATE_ID = 'taller-moderno';

/**
 * Encuadre vertical de cada portada oficial de taller en la franja baja (7:1) de "Mi taller": deja dentro el logo y
 * el titulo de las portadas con texto, y el mecanico o los autos en las fotos. Va por el nombre del archivo en R2.
 */
const TALLER_COVER_FOCUS = {
  'Taller Automotriz Moderno y Profesional.png': 45,
  'Taller Mecánico Profesional y Moderno.png': 37,
  'Taller mecánico clásico en acción.png': 29,
  'Lubricentro clásico con auto en mantenimiento.png': 14,
  'Servicio de Aceite en Taller Moderno.png': 24,
  'LubriCentro_ Servicio Automotriz Integral.png': 22,
};

/** `object-position` para la portada del taller en una franja mas baja que la portada. */
export function tallerCoverPosition(coverUrl) {
  let fileName = String(coverUrl || '').split('?')[0].split('/').pop() || '';
  try { fileName = decodeURIComponent(fileName); } catch { /* nombre ya decodificado */ }
  const focus = TALLER_COVER_FOCUS[fileName.normalize('NFC')];
  return `center ${focus ?? 45}%`;
}

export function adaptTaller(dto) {
  if (!dto) return null;
  const services = (Array.isArray(dto.servicios) ? dto.servicios : [])
    .map((item) => {
      const price = toNumber(item?.precio);
      return {
        id: item?.id != null ? String(item.id) : null,
        name: String(item?.nombre || '').trim(),
        category: item?.categoria || '',
        description: item?.descripcion || '',
        priceFrom: price ?? null,
        priceText: item?.precioTexto || (price == null ? 'A cotizar' : ''),
        priceType: price == null ? 'quote' : 'fixed',
        durationMinutes: toNumber(item?.duracionMinutos) ?? null,
        brands: Array.isArray(item?.marcasEspecialistas) ? item.marcasEspecialistas.filter(Boolean) : [],
        includes: Array.isArray(item?.incluye) ? item.incluye.filter(Boolean) : [],
        featured: item?.destacado === true,
      };
    })
    .filter((item) => item.name);
  const agendaConfig = dto.agenda && Object.keys(dto.agenda).length > 0 ? dto.agenda : null;
  const info = dto.info
    ? {
      description: dto.info.descripcion || '',
      yearsExperience: toNumber(dto.info.aniosExperiencia) ?? null,
      equipment: Array.isArray(dto.info.equipamiento) ? dto.info.equipamiento.filter(Boolean) : [],
      warranty: dto.info.garantia || '',
    }
    : null;

  return {
    id: String(dto.id),
    ownerUserId: dto.usuarioId ? String(dto.usuarioId) : null,
    name: dto.nombre || '',
    logo: resolveMediaUrl(dto.logoUrl) || null,
    // Portada oficial elegida por el taller; sin ella, la de por defecto (la misma de la app).
    cover: resolveMediaUrl(dto.portadaUrl) || DEFAULT_TALLER_COVER,
    description: info?.description || '',
    info,
    // «Personalizar mi taller»: aviso en movimiento, color y lo que destaca.
    notice: dto.vitrina?.aviso || '',
    color: dto.vitrina?.color || '',
    banner: resolveMediaUrl(dto.vitrina?.banner) || '',
    highlights: Array.isArray(dto.vitrina?.destaca) ? dto.vitrina.destaca.filter(Boolean) : [],
    photos: (Array.isArray(dto.fotos) ? dto.fotos : []).map(resolveMediaUrl).filter(Boolean),
    region: dto.region || '',
    commune: dto.comuna || '',
    address: dto.direccion || '',
    // Coordenadas geocodificadas por el backend: distancia y orden "cerca de mí" del buscador.
    latitude: toNumber(dto.latitud) ?? null,
    longitude: toNumber(dto.longitud) ?? null,
    phone: dto.telefono || '',
    whatsapp: dto.whatsapp || null,
    // Solo en el detalle: es el contacto de un taller cuyo plan no muestra su teléfono.
    email: dto.email || '',
    hours: dto.horario || '',
    // Su semana, de lunes (0) a domingo; `open` vacío = cerrado. Sin horario registrado, lista vacía.
    week: (Array.isArray(dto.semana) ? dto.semana : []).map((item) => ({
      day: item.dia, open: item.abre || '', close: item.cierra || '', breakFrom: item.pausaDesde || '', breakTo: item.pausaHasta || '',
    })),
    is24Hours: dto.atiende24Horas === true,
    only24Hours: dto.solo24Horas === true,
    // Lo que atiende a toda hora (grúa, scanner…): el taller lo marca en Mi taller.
    services24h: Array.isArray(dto.servicios24Horas) ? dto.servicios24Horas.filter(Boolean) : [],
    homeService: dto.servicioADomicilio === true,
    hasOnlineBooking: dto.puedeAgendar === true && Boolean(agendaConfig),
    // Recibe reservas, pero ya completó las de este mes.
    bookingFull: dto.citasCompletas === true,
    // Solo en el perfil propio: lo que el taller dejó guardado en "Recibir citas en línea" (su interruptor).
    // `hasOnlineBooking` además exige el servicio vigente; con el servicio vencido el interruptor se apagaba solo.
    ...(typeof dto.permiteReservas === 'boolean' ? { bookingSwitchOn: dto.permiteReservas } : {}),
    categories: Array.isArray(dto.categorias) ? dto.categorias.filter(Boolean) : [],
    services,
    specialistBrands: Array.isArray(dto.marcasEspecialistas) ? dto.marcasEspecialistas.filter(Boolean) : [],
    features: [],
    priceFrom: toNumber(dto.precioDesde) ?? null,
    rating: toNumber(dto.calificacion) ?? 0,
    reviewsCount: toNumber(dto.opiniones) ?? 0,
    // Compró en la Tiendita salir primero al sugerir dónde instalar una compra.
    suggestedOnPurchase: dto.sugeridoAlComprar === true,
    // «Primero para instalar», según su plan (0 = sin prioridad).
    priorityLevel: toNumber(dto.nivelDestacado) ?? 0,
    metrics: dto.metricas
      ? {
        services: toNumber(dto.metricas.serviciosRegistrados) ?? 0,
        diagnostics: toNumber(dto.metricas.diagnosticosDados) ?? 0,
        appointments: toNumber(dto.metricas.citasConfirmadas) ?? 0,
        months: toNumber(dto.metricas.antiguedadMeses) ?? 0,
      }
      : null,
    memberSince: dto.miembroDesde || null,
    agendaConfig,
  };
}

export function adaptTalleres(list) {
  return (Array.isArray(list) ? list : []).map(adaptTaller).filter(Boolean);
}

/**
 * Perfil editado en la UI -> `ActualizarPerfil`. Los campos ausentes no viajan (el backend no los
 * toca); los topes replican `TallerPerfilService` para no recibir 400 por una lista larga.
 */
export function toTallerProfilePayload(profile) {
  const text = (value) => String(value ?? '').trim();
  const payload = {};
  if ('photos' in profile) payload.fotos = (Array.isArray(profile.photos) ? profile.photos : []).map(toMediaPath).filter(Boolean).slice(0, 12); // 12: el plan mayor; el tope de cada plan lo valida el backend.
  if ('whatsapp' in profile) payload.whatsapp = text(profile.whatsapp).replace(/\D/g, '');
  if ('hours' in profile) payload.horarioTexto = text(profile.hours);
  if ('homeService' in profile) payload.servicioDomicilio = profile.homeService === true;
  if ('hasOnlineBooking' in profile) payload.permiteReservas = profile.hasOnlineBooking === true;
  return payload;
}

/**
 * `AgendamientoResponseDTO` -> reserva de la UI.
 *
 * Casi todo llega con el nombre que usa la web porque el DTO fue modelado desde
 * el cliente. Lo que hay que tener presente:
 *
 * - `time` NO es lo que se mando: el backend guarda solo la hora de inicio y
 *   reconstruye la etiqueta como `inicio - inicio+duracion` con la duracion
 *   del bloque guardada al reservar. Si el socio cambia el largo del bloque, las
 *   reservas viejas se re-etiquetan solas.
 * - cuando quien pregunta no es ni el dueño ni el cliente, los datos personales
 *   vienen censurados (strings vacios y nulls). `isRedacted` lo marca para que la
 *   vista muestre "Horario reservado" en vez de una ficha vacia.
 * - `id` y `workshopId` ya vienen como String desde el backend.
 */
/** `progress` de una cita (`GET /agendamientos/...` o `PUT /agendamientos/{id}/avance`), con los nombres de la web. */
export function adaptAppointmentProgress(dto) {
  if (!dto || !Array.isArray(dto.phases)) return null;
  return {
    actualizadoEn: dto.updatedAt || null,
    fases: dto.phases.map((f) => ({
      id: String(f.id), nombre: f.name || '', omitida: f.skipped === true, completada: f.completed === true, completadaEn: f.completedAt || null, nota: f.note || '',
      pasos: (f.steps || []).map((p) => ({ texto: p.text || '', hecho: p.done === true, hechoEn: p.doneAt || null, propio: p.custom === true })),
    })),
  };
}

export function adaptAppointment(dto) {
  if (!dto) return null;
  const services = Array.isArray(dto.services) ? dto.services.filter(Boolean) : [];

  return {
    id: String(dto.id),
    tallerId: String(dto.workshopId),
    tallerName: dto.workshopName || '',
    service: dto.service || '',
    services,
    date: dto.date || '',
    time: dto.time || '',
    customerName: dto.customerName || '',
    customerPhone: dto.customerPhone || '',
    // Contacto del taller: solo llega en una cita vigente.
    workshopPhone: dto.workshopPhone || '',
    workshopWhatsapp: dto.workshopWhatsapp || '',
    // Dirección exacta del taller (calle, número y comuna): también llega solo con la cita; el perfil público no la trae.
    workshopAddress: dto.workshopAddress || '',
    customerEmail: dto.customerEmail || '',
    customerUserId: dto.customerUserId ? String(dto.customerUserId) : null,
    // Dueño del taller: decide qué citas son "recibidas" sin depender de la lista de anuncios.
    ownerUserId: dto.ownerUserId ? String(dto.ownerUserId) : null,
    cancelledBy: dto.cancelledBy || null,
    cancelReason: dto.cancelReason || '',
    rescheduledFromId: dto.rescheduledFromId ? String(dto.rescheduledFromId) : null,
    rescheduledToId: dto.rescheduledToId ? String(dto.rescheduledToId) : null,
    vehiclePatent: dto.vehiclePatent || '',
    vehicleModel: dto.vehicleModel || '',
    // La ficha del auto (sin patente), con los nombres del Garage para `FotoAuto` y `Auto3D`; null si no lo conocemos.
    vehicle: dto.vehicle ? {
      marca: dto.vehicle.brand || null, modelo: dto.vehicle.model || null, anio: dto.vehicle.year ?? null, version: dto.vehicle.version || null,
      combustible: dto.vehicle.fuel || null, carroceria: dto.vehicle.bodyType || null, color: dto.vehicle.color || null,
      kmActual: dto.vehicle.km ?? null, imagenUrl: dto.vehicle.imageUrl || null
    } : null,
    // 'DIAGNOSTICO' (puede terminar en repuestos por comprar) o 'ARREGLO' (trae los de un diagnóstico anterior, en `diagnosis`).
    stage: dto.stage || null,
    // Avance del trabajo por fases (la checklist del taller); null mientras el taller no anota nada.
    progress: adaptAppointmentProgress(dto.progress),
    diagnosisId: dto.diagnosisId ? String(dto.diagnosisId) : null,
    diagnosis: dto.diagnosis || null,
    canRate: dto.canRate !== false,
    notes: dto.notes || '',
    // Repuestos que el cliente compró y lleva a la cita, con la mantención del Garage que cubre cada uno.
    parts: Array.isArray(dto.parts) ? dto.parts : [],
    homeService: dto.homeService === true,
    homeAddress: dto.homeAddress || '',
    // Falla automotriz de la que nace la cita (se agendo desde el diagnostico de un taller).
    fallaId: dto.fallaId ? String(dto.fallaId) : null,
    fallaTitle: dto.fallaTitle || '',
    fallaDescription: dto.fallaDescription || '',
    // Comuna y región que el cliente indicó en la falla de la que nace la cita.
    customerLocation: dto.customerLocation || '',
    // Reputación del cliente como comprador (tiendas y talleres lo califican); null si nunca lo calificaron.
    customerRating: Number.isFinite(Number(dto.customerRating)) && Number(dto.customerRating) > 0 ? Number(dto.customerRating) : null,
    customerRatingCount: Number.isFinite(Number(dto.customerRatingCount)) ? Number(dto.customerRatingCount) : 0,
    // Foto de perfil del cliente: el taller la usa para reconocerlo en sus clientes y citas.
    customerPhotoUrl: dto.customerPhotoUrl || null,
    status: APPOINTMENT_STATUSES.includes(dto.status) ? dto.status : 'pending',
    createdAt: dto.createdAt || null,
    chatAvailable: dto.chatAvailable !== false,
    // Mensajes del chat de la cita que escribió la otra parte y aún no se leen.
    // Resultado de la cita (lo registra el taller): el cliente lo recibe en `result` solo después de evaluar al taller.
    // El taller puede finalizar la cita en curso antes de la hora y registrar el resultado.
    canFinish: dto.canFinish === true,
    resultPending: dto.resultPending === true,
    resultAvailable: dto.resultAvailable === true,
    result: dto.result ? { outcome: dto.result.outcome, detail: dto.result.detail || '', finalCost: dto.result.finalCost ?? null, registeredAt: dto.result.registeredAt || null } : null,
    unreadMessages: Number.isFinite(Number(dto.unreadMessages)) ? Math.max(0, Number(dto.unreadMessages)) : 0,
    // Nota (1 a 5) que el cliente le dio al taller por esta cita; null si aun no califica.
    tallerRating: Number.isFinite(Number(dto.tallerRating)) && Number(dto.tallerRating) > 0 ? Number(dto.tallerRating) : null,
    isRedacted: !dto.customerName && !dto.customerUserId
  };
}

export function adaptAppointments(list) {
  return (Array.isArray(list) ? list : []).map(adaptAppointment).filter(Boolean);
}

/**
 * Datos del formulario -> `AgendamientoRequestDTO`.
 *
 * `time` viaja como la etiqueta completa ('09:00 - 10:00'): el `@Pattern` del DTO
 * acepta las dos formas y el servicio se queda con lo anterior al guion. Se manda
 * entera igual porque es lo que el movil manda y lo que el usuario eligio.
 *
 * `services` tiene tope de 8 en el DTO y `service` es el texto plano que ve el
 * taller en el correo, no un campo derivado que el backend recalcule.
 */
export function toAppointmentRequestPayload(form) {
  const text = (value) => String(value ?? '').trim();
  const services = (Array.isArray(form?.services) ? form.services : [])
    .map(text)
    .filter(Boolean)
    .slice(0, 8);

  return {
    service: text(form?.service) || services.join(' · '),
    services,
    date: text(form?.date),
    time: text(form?.time),
    customerName: text(form?.customerName),
    customerPhone: text(form?.customerPhone),
    // El backend lo pisa con el correo de la sesion, pero el DTO lo exige
    // `@NotBlank @Email`: sin el, la reserva ni siquiera llega al servicio.
    customerEmail: text(form?.customerEmail),
    vehiclePatent: text(form?.vehiclePatent) || null,
    vehicleModel: text(form?.vehicleModel) || null,
    notes: text(form?.notes) || null,
    // Servicio a domicilio: el backend exige que el taller lo ofrezca y que venga la dirección.
    homeService: form?.homeService === true,
    homeAddress: form?.homeService === true ? (text(form?.homeAddress) || null) : null,
    // Cita agendada desde el diagnostico de un taller: queda ligada a la falla.
    fallaId: form?.fallaId ? Number(form.fallaId) : null,
    // «¿Para qué es esta cita?»: sin etapa es de diagnóstico; al cambiar la hora el backend conserva la que tenía.
    ...(form?.stage === 'ARREGLO' || form?.stage === 'DIAGNOSTICO' ? { stage: form.stage } : {}),
    ...(form?.diagnosisId ? { diagnosisId: Number(form.diagnosisId) } : {}),
    // Repuestos de compras propias que se llevan: solo el pedido y el producto, lo demás lo pone el servidor.
    ...(Array.isArray(form?.parts) && form.parts.length
      ? { parts: form.parts.slice(0, 10).map((p) => ({ orderId: Number(p.orderId), productId: Number(p.productId) })) }
      : {})
  };
}
