// Mapa único de rutas del marketplace. Toda navegación (Header, Footer, tarjetas,
// modales) debe construir sus URLs desde aquí para que no existan strings sueltos
// que se desincronicen del router.
import { catalogPageUrl, findCatalogPage } from '../data/catalogPages.js';

export const ROUTES = {
  home: '/',
  catalog: '/repuestos',
  // Pagina de entrada desde Google para "repuestos por patente" (16-nov): el mismo buscador del
  // inicio mas una guia. Es indexable: ver seoPages.js, vercel.json y robots.txt.
  plateSearch: '/repuestos-por-patente',
  // Una categoria o una pieza con direccion fija, abiertas a Google: ver data/catalogPages.js.
  catalogCategory: '/repuestos/categoria/*',
  product: '/repuestos/:productId',
  // Cotizacion compartida (5-oct): el enlace de "Compartir cotizacion" para ver o descargar el PDF.
  sharedQuote: '/cotizacion/:token',
  /** Acceso asistido: pagina del enlace del correo, donde el vendedor autoriza (o no) que soporte cargue repuestos. */
  accesoSoporte: '/acceso-soporte/:token',
  /** Página del enlace de soporte para crear una contraseña nueva; el token va en el fragmento (`#t=`). */
  restablecerClave: '/restablecer-clave',
  stores: '/tiendas',
  store: '/tiendas/:storeId',
  cart: '/carrito',
  checkout: '/checkout',
  profile: '/perfil',
  profileTab: '/perfil/:tab',
  // El detalle de un pedido es una PAGINA, no un popup: asi el "atras" del navegador funciona,
  // el pedido se puede enlazar y compartir, y los dialogos que abre (cancelar con motivo,
  // registrar despacho, calificar) dejan de ser un modal sobre otro modal.
  profileOrder: '/perfil/pedidos/:orderId',
  // "Mis compras" del vendedor: los pedidos donde el vendedor es el COMPRADOR. Se ven con la
  // misma UI que el comprador; el detalle tiene su propia ruta para no mezclarse con el de
  // "Pedidos recibidos" (donde es el vendedor).
  profilePurchase: '/perfil/compras/:orderId',
  support: '/ayuda',
  helpContact: '/ayuda/contacto',
  helpAllFaqs: '/ayuda/preguntas-frecuentes',
  helpCategory: '/ayuda/:categoria',
  terms: '/terminos',
  privacy: '/privacidad',
  about: '/nosotros',
  talleres: '/talleres',
  // Enlaces viejos del Mural de Anuncios: caen en el buscador de talleres.
  legacyAdsWall: '/mural-anuncios',
  legacyAdDetail: '/mural-anuncios/:adId',
  auctions: '/subastas',
  auctionDetail: '/subastas/:id',
  // Pago de las ofertas aceptadas de una subasta: un pedido de varias tiendas.
  auctionCheckout: '/subastas/:id/pago',
  // Fallas automotrices: el comprador registra la falla de su vehiculo y los talleres la diagnostican.
  faults: '/fallas',
  faultDetail: '/fallas/:id',
  // Registro del taller como cuenta propia y su perfil publico.
  workshopRegister: '/taller/registro',
  // La mesa de trabajo del taller sobre el auto de una cita.
  workshopJob: '/taller/citas/:id',
  dealerRegister: '/automotora/registro',
  workshop: '/talleres/:workshopId',
  sellerRegister: '/vender',
  // Beneficios por perfil: las paginas que se enlazan desde la publicidad de cada publico.
  benefits: '/beneficios',
  benefitsStores: '/beneficios/tiendas',
  benefitsWorkshops: '/beneficios/talleres',
  benefitsDealers: '/beneficios/automotoras',
  benefitsGarage: '/beneficios/garage',
  developers: '/desarrolladores',
  // Activacion de la tienda con pago: aqui vuelve Flow (`?resultado=`) y a aqui lleva el correo de aprobacion.
  activateStore: '/activar-tienda',
  // Confirmacion de la baja del plan (publica: la sesion ya se cerro).
  planCancelled: '/baja-registrada',
  // Página a la que lleva el QR de un taller: bienvenida con su código y la vía para crear la cuenta (web o app).
  referral: '/r/:code',
  purchaseSuccess: '/compra-exitosa',
  // Comunidad: publicaciones, concursos, venta de vehículos y personas. Sin sesión muestran la portada.
  community: '/comunidad',
  communityPost: '/comunidad/publicacion/:id',
  contests: '/comunidad/concursos',
  contest: '/comunidad/concursos/:id',
  vehicles: '/comunidad/vehiculos',
  vehicleSale: '/comunidad/vehiculos/:id',
  // El Garage del auto en venta (o del que alguien ofreció en parte de pago), de visita.
  vehicleGarage: '/comunidad/vehiculos/:id/garage',
  offerGarage: '/comunidad/ofertas/:id/garage',
  people: '/comunidad/personas',
  person: '/comunidad/personas/:id',
  // Garage: la lista es `/perfil/garage`; aquí, la ficha del auto y cada una de sus funciones.
  garageConsult: '/garage/consultar',
  garageTips: '/garage/consejos',
  garageReceive: '/garage/recibir',
  garageShared: '/garage/compartido/:token',
  // Los informes de autos ajenos que pedí; con `?informe=ID`, uno de ellos.
  garageReports: '/garage/informes',
  // Lo que dejó el taller tras una visita: el id es el del diagnóstico, no el del auto.
  garageDiagnosis: '/garage/diagnostico/:id',
  garageVehicle: '/garage/:id/:funcion?',
  // El plan de la persona: elegirlo, pagarlo y ver lo que lleva usado. Flow y los correos vuelven aquí.
  garagePlan: '/mi-garage/plan',
  notFound: '/404',
};

/** `/garage/7/historial`: la ficha de un auto del Garage o una de sus funciones. */
export const garagePath = (id, funcion = '') => `/garage/${encodeURIComponent(String(id ?? ''))}${funcion ? `/${funcion}` : ''}`;
/** `/comunidad/vehiculos/9`: el aviso de un vehículo. `parametros`: { chat, seccion }. */
export const vehicleSalePath = (id, parametros) => {
  const consulta = new URLSearchParams(Object.entries(parametros || {}).filter(([, v]) => v != null && v !== '')).toString();
  return `${ROUTES.vehicles}/${encodeURIComponent(String(id ?? ''))}${consulta ? `?${consulta}` : ''}`;
};
/** «Mi plan» de la tienda con un plan ya marcado, para revisar qué paga antes de confirmar. */
export const elegirPlanTiendaPath = (codigo) => `${ROUTES.activateStore}?plan=${encodeURIComponent(codigo)}`;
/** «Mi plan» del Garage con uno elegido en «Planes y precios». */
export const pagarPlanGaragePath = (codigo, anual) => `${ROUTES.garagePlan}?plan=${encodeURIComponent(codigo)}${anual ? '&periodo=ANUAL' : ''}`;
/** El catálogo completo para quien ya tiene plan: sin esto, «Planes y precios» lo lleva a «Mi plan». */
export const compararPlanesPath = () => `${profilePath('planes')}?comparar=1`;
export const vehicleGaragePath = (id) => `${vehicleSalePath(id)}/garage`;
export const offerGaragePath = (id) => `/comunidad/ofertas/${encodeURIComponent(String(id ?? ''))}/garage`;
/** `/garage/informes?informe=5`: un informe de otro auto. */
export const informePath = (id) => `${ROUTES.garageReports}?informe=${encodeURIComponent(String(id ?? ''))}`;
export const diagnosisPath = (id) => `/garage/diagnostico/${encodeURIComponent(String(id ?? ''))}`;
export const postPath = (id) => `/comunidad/publicacion/${encodeURIComponent(String(id ?? ''))}`;
export const contestPath = (id) => `${ROUTES.contests}/${encodeURIComponent(String(id ?? ''))}`;
export const personPath = (id) => `${ROUTES.people}/${encodeURIComponent(String(id ?? ''))}`;

// Pestañas válidas del panel de perfil; cada una es una URL (`/perfil/pedidos`).
/**
 * `/perfil/pedidos/{numero}`, el detalle de un pedido dentro del panel. O72 (pruebas de
 * lanzamiento, 25-sep): la referencia es el NUMERO PUBLICO del pedido ("4827193605"), no el id de
 * la tabla; ver `orderNumberRef` en `data/orderIdentity.js`. Los enlaces antiguos con id siguen
 * resolviendo contra la lista del propio usuario y se redirigen al numero.
 */
export function profileOrderPath(orderId) {
  return `/perfil/pedidos/${encodeURIComponent(String(orderId ?? ''))}`;
}

/** `/perfil/compras/{numero}`, el detalle de una compra del vendedor (lo ve como comprador). */
export function profilePurchasePath(orderId) {
  return `/perfil/compras/${encodeURIComponent(String(orderId ?? ''))}`;
}

/**
 * `/perfil/chats_vendedor?caso={id}`: la conversacion del reclamo / mediacion de un pedido,
 * vista como COMPRADOR. O62 (pruebas de lanzamiento, 25-sep).
 */
export function buyerCaseChatPath(orderId, proveedorId, tab) {
  const params = new URLSearchParams({ caso: String(orderId ?? '') });
  // 8-oct: `tab='mediator'` abre la pestaña del mediador (aviso de un mensaje suyo).
  if (tab === 'mediator') params.set('pestana', 'mediador');
  // O71b (pruebas de lanzamiento, 27-sep): el caso es por tienda; en un pedido de varias se abre el
  // de la tienda reclamada, igual que hace la tienda con `sellerCaseChatPath`.
  if (proveedorId != null && proveedorId !== '') params.set('tienda', String(proveedorId));
  return `/perfil/chats_vendedor?${params.toString()}`;
}

/**
 * `/perfil/chats_compradores?caso={id}&tienda={proveedorId}`: la misma conversacion vista por la
 * TIENDA ("Chats con compradores"). `tienda` elige su chat en un pedido de varias; es el mismo
 * formato que ya arma "Chatear con comprador". O71 (pruebas de lanzamiento, 25-sep).
 */
export function sellerCaseChatPath(orderId, proveedorId, tab) {
  const params = new URLSearchParams({ caso: String(orderId ?? '') });
  if (tab === 'mediator') params.set('pestana', 'mediador');
  if (proveedorId != null && proveedorId !== '') params.set('tienda', String(proveedorId));
  return `/perfil/chats_compradores?${params.toString()}`;
}

export const PROFILE_TABS = [
  'resumen', 'pedidos', 'compras', 'favoritos', 'datos', 'consultas',
  'cotizaciones', 'mis_cotizaciones', 'productos', 'preguntas_productos', 'retiros', 'ayuda_carga', 'tienda', 'tienda_datos',
  'mi_taller', 'feedback',
  // Configuración de la tienda: el tablero y cada una de sus funciones, con su dirección propia.
  'configuracion',
  'tienda_redes', 'tienda_documentos', 'tienda_envios', 'tienda_bancarios', 'tienda_marcas', 'cambiar_clave',
  // «Que Repuestín te recomiende» (`app/(seller)/tienda-asistente.tsx`): lo que la tienda trabaja para el asistente.
  'tienda_asistente',
  // Antes tenía su propia vista: `ProfilePage` lleva a «Mi tienda: datos y diseño» (`tienda_datos`).
  'tienda_personalizar',
  // Subpantallas de «Mis datos y perfil» del comprador y del taller (como `app/addresses.tsx` y `notification-settings.tsx`).
  'mis_direcciones', 'notificaciones',
  // "Chats con vendedor" (sección Mis compras) y "Chats con compradores" (sección Ventas):
  // cada uno su vista propia (SellerChatsView), antes eran una pestaña dentro de consultas.
  'chats_vendedor', 'chats_compradores',
  // Bandeja del COMPRADOR con las preguntas que hizo. Es distinta de
  // `preguntas_productos`, que es la del vendedor sobre sus propios repuestos. Estaba
  // en el sidebar y con su panel implementado, pero faltaba aca: la ruta no se
  // reconocia y `/perfil/mis_preguntas` caia en el 404.
  'mis_preguntas',
  // Compra por subasta: publicar una búsqueda, su historial y el seguimiento hasta la compra.
  'subastas',
  // Seguimiento de las ofertas que envió una tienda a pedidos de subasta.
  'gestion_subastas',
  // Perfil Taller: sus servicios (hoy una sección de `mi_taller`), el servicio Diagnostico y sus fallas comentadas. `mis_fallas` es del comprador.
  'mis_fallas', 'fallas_taller', 'servicios_taller', 'diagnostico',
  // «Citas del taller» (las vigentes y su historial) y «Mis clientes» (quienes le agendaron).
  'citas_taller', 'clientes_taller',
  // «Espacio de trabajo» del taller: los autos que tiene entre manos y el registro de lo que se les hizo.
  'espacio_trabajo',
  // «Invitar compradores»: QR y código del taller; cada 25 compradores registrados gana agendamiento gratis.
  'invitar_compradores',
  // Antes tenía su propia vista: `ProfilePage` lleva a «Mi taller: datos y diseño» (`mi_taller`).
  'taller_personalizar',
  // Celular: el catálogo y el mural de búsquedas dentro de la cuenta, para que la barra inferior no desaparezca.
  'repuestos', 'buscan',
  // Garage del comprador, la tienda y el taller, y lo que tienen en venta (avisos, ofertas y chats).
  'garage', 'mis_ventas',
  // Cuenta de automotora.
  'flota', 'bandeja', 'mi_automotora', 'planes',
];

/** `/fallas/12`: el detalle de una falla automotriz con los diagnosticos de los talleres. */
export function faultDetailPath(fault) {
  return `${ROUTES.faults}/${encodeURIComponent(String(fault?.id ?? fault ?? ''))}`;
}

/** `/talleres/5`: el perfil publico de un taller. */
export function workshopPath(workshopId) {
  return `/talleres/${encodeURIComponent(String(workshopId ?? ''))}`;
}

/** `/taller/citas/12`: la mesa de trabajo del taller sobre el auto de esa cita. */
export const workshopJobPath = (id) => `/taller/citas/${encodeURIComponent(String(id ?? ''))}`;

/** Slug legible para URLs de producto/tienda: "Pastillas de freno" -> "pastillas-de-freno" */
export function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/**
 * El id siempre va primero para poder recuperarlo del param aunque el slug cambie:
 * `/repuestos/128-pastillas-de-freno` -> id 128.
 */
export function toIdSlug(id, name) {
  const slug = slugify(name);
  return slug ? `${id}-${slug}` : String(id);
}

/** Extrae el id numérico (o el param completo si el backend usa ids no numéricos). */
export function parseIdSlug(param) {
  if (!param) return null;
  const match = String(param).match(/^(\d+)(?:-|$)/);
  return match ? match[1] : String(param);
}

export function productPath(product) {
  if (!product) return ROUTES.catalog;
  const id = product.id ?? product.productoId ?? product;
  return `${ROUTES.catalog}/${toIdSlug(id, product.titulo || product.nombre)}`;
}

/** `/talleres/45-frenos-del-sur` -> id 45. */
export function tallerPath(taller) {
  if (!taller) return ROUTES.talleres;
  const id = taller.id ?? taller;
  return `${ROUTES.talleres}/${toIdSlug(id, taller.name)}`;
}

export function storePath(store) {
  if (!store) return ROUTES.stores;
  const id = store.id ?? store.proveedorId ?? store;
  return `${ROUTES.stores}/${toIdSlug(id, store.nombre || store.storeName)}`;
}

/**
 * `/checkout` para el carrito, `/checkout?cotizacion=12` para pagar una cotización
 * cerrada en el chat. El paso activo viaja aparte en `?paso=` y lo maneja la vista.
 */
export function checkoutPath({ cotizacion } = {}) {
  return cotizacion ? `${ROUTES.checkout}?cotizacion=${encodeURIComponent(cotizacion)}` : ROUTES.checkout;
}

/**
 * La vista actual (ruta + query), para pasarla como `state.from` al abrir un chat desde otra
 * pantalla (detalle del pedido, tarjeta). El "volver" del chat regresa ahi y no a la bandeja,
 * que en movil obligaba a rehacer el camino. Sin `from`, el chat vuelve a su bandeja.
 */
export function currentPathForBack() {
  if (typeof window === 'undefined') return '';
  return `${window.location.pathname}${window.location.search}`;
}

export function profilePath(tab = 'resumen') {
  return `${ROUTES.profile}/${tab || 'resumen'}`;
}

/**
 * Destino de una operación hecha COMO COMPRADOR. Una tienda conserva ambas
 * experiencias en su perfil: `pedidos` y `cotizaciones` son sus bandejas de
 * vendedor, mientras que `compras` y `mis_cotizaciones` son las propias.
 */
export function buyerProfilePath(user, operation) {
  const isSeller = String(user?.role || user?.rol || '').toUpperCase() === 'SELLER';
  const tabs = {
    purchases: isSeller ? 'compras' : 'pedidos',
    quotes: isSeller ? 'mis_cotizaciones' : 'cotizaciones',
    questions: 'mis_preguntas',
    favorites: 'favoritos',
  };
  return profilePath(tabs[operation] || 'resumen');
}

/** `/ayuda/pedidos`. Sin slug devuelve la portada del centro de ayuda. */
export function helpCategoryPath(slug) {
  return slug ? `${ROUTES.support}/${slug}` : ROUTES.support;
}

/**
 * `/ayuda/contacto?tema=buyer-orders`. El tema viaja en la URL para que el
 * formulario llegue preseleccionado desde una categoría o desde otra pantalla.
 */
export function helpContactPath(topicId) {
  return topicId ? `${ROUTES.helpContact}?tema=${encodeURIComponent(topicId)}` : ROUTES.helpContact;
}

/**
 * Construye `/repuestos?categoria=...&subcategoria=...&q=...`, o la direccion fija
 * (`/repuestos/categoria/frenos`) cuando solo se elige una categoria o pieza que tiene pagina.
 * Acepta el mismo objeto de filtro que ya usaban Header/Hero (`onSelectCategory`).
 */
export function catalogPath(filter = null, extra = {}) {
  const params = new URLSearchParams();
  const normalized = typeof filter === 'string' ? { category: filter } : (filter || {});

  if (normalized.category) params.set('categoria', normalized.category);
  if (normalized.categoryId) params.set('categoriaId', String(normalized.categoryId));
  if (normalized.categoryName) params.set('categoriaNombre', normalized.categoryName);
  if (normalized.subcategory) params.set('subcategoria', normalized.subcategory);
  if (normalized.subcategoryId) params.set('subcategoriaId', String(normalized.subcategoryId));
  if (extra.q) params.set('q', extra.q);
  // Vehículo elegido en una sugerencia "para Toyota Yaris": el catálogo lo lee como filtro avanzado.
  if (extra.vehicleBrandName) params.set('marcaVehiculo', extra.vehicleBrandName);
  if (extra.vehicleModel) params.set('modelo', extra.vehicleModel);
  if (extra.vehicleYear) params.set('anio', String(extra.vehicleYear));
  // El auto que se buscó es otro que el elegido: ese deja de filtrar, sin perderse.
  if (extra.ignoreActiveVehicle) params.set('compatible', '0');
  if (extra.pagina && Number(extra.pagina) > 1) params.set('pagina', String(extra.pagina));
  // "Ver todos los repuestos": listado completo paginado en vez de la vitrina de entrada.
  if (extra.todos) params.set('todos', '1');

  return catalogUrlFromParams(params);
}

// Lo que ya dice la direccion fija. Los ids y el nombre vienen del menu y repiten lo mismo.
const PARAMS_DE_PAGINA = ['categoria', 'categoriaId', 'categoriaNombre', 'subcategoria', 'subcategoriaId', 'pagina'];

/**
 * Direccion del catalogo para estos parametros: la fija si existe, o `/repuestos?...` si hay
 * busqueda o algun filtro. Lo que no es del catalogo (`utm_source`, `ref`) se conserva.
 */
export function catalogUrlFromParams(params) {
  const conFiltros = ['q', 'todos', ...Object.values(CATALOG_ADVANCED_PARAMS)].some((clave) => params.has(clave));
  // Un id de subcategoria sin su nombre no se puede traducir: sigue como filtro.
  const piezaSinNombre = params.has('subcategoriaId') && !params.has('subcategoria');
  const page = !conFiltros && !piezaSinNombre
    ? findCatalogPage(params.get('categoria'), params.get('subcategoria'))
    : null;
  if (page) {
    const ajenos = new URLSearchParams(params);
    PARAMS_DE_PAGINA.forEach((clave) => ajenos.delete(clave));
    const ruta = catalogPageUrl(page, Number(params.get('pagina')) || 1);
    return ajenos.size ? `${ruta}?${ajenos}` : ruta;
  }
  const query = params.toString();
  return query ? `${ROUTES.catalog}?${query}` : ROUTES.catalog;
}

/** Lee los filtros del catálogo desde los search params de la URL. */
export function catalogFilterFromParams(searchParams) {
  const filter = {
    category: searchParams.get('categoria') || null,
    categoryId: searchParams.get('categoriaId') || null,
    categoryName: searchParams.get('categoriaNombre') || null,
    subcategory: searchParams.get('subcategoria') || null,
    subcategoryId: searchParams.get('subcategoriaId') || null,
  };
  const hasFilter = Object.values(filter).some(Boolean);
  return {
    filter: hasFilter ? filter : null,
    query: searchParams.get('q') || '',
    page: Math.max(1, Number(searchParams.get('pagina') || 1) || 1),
    showAll: searchParams.get('todos') === '1',
    advanced: catalogAdvancedFiltersFromParams(searchParams),
  };
}

/**
 * Filtros avanzados del catalogo en la URL. Antes vivian solo en el estado de la vista: al abrir
 * la ficha de un repuesto y volver, el catalogo se montaba de nuevo sin ellos (solo quedaba la
 * patente, que vive en el contexto). En la URL sobreviven al "atras", a recargar y se comparten.
 * Cada clave se omite cuando el filtro esta en su valor por defecto.
 */
export const CATALOG_ADVANCED_PARAMS = {
  vehicleBrandId: 'marcaVehiculoId',
  vehicleBrandName: 'marcaVehiculo',
  vehicleModel: 'modelo',
  vehicleYear: 'anio',
  vehicleVersionIds: 'version',
  partBrandId: 'marca',
  condition: 'condicion',
  origin: 'origen',
  storeId: 'tienda',
  comunaId: 'comuna',
  myComunaId: 'miComuna',
  myComunaName: 'miComunaNombre',
  quoteOnly: 'cotizar',
  minPrice: 'precioMin',
  maxPrice: 'precioMax',
  sort: 'orden',
  perPage: 'porPagina',
  onlyCompatible: 'compatible',
};

const CATALOG_SORTS = ['relevancia', 'precio-asc', 'precio-desc', 'recientes'];
const CATALOG_PAGE_SIZES = [12, 24, 36];

export function catalogAdvancedFiltersFromParams(searchParams) {
  const get = (field) => searchParams.get(CATALOG_ADVANCED_PARAMS[field]) || '';
  const positive = (field) => {
    const value = Number(get(field));
    return Number.isFinite(value) && value > 0 ? value : null;
  };
  const sort = get('sort');
  const perPage = positive('perPage');
  return {
    vehicleBrandId: get('vehicleBrandId'),
    vehicleBrandName: get('vehicleBrandName'),
    vehicleModel: get('vehicleModel'),
    vehicleYear: get('vehicleYear'),
    vehicleVersionIds: get('vehicleVersionIds'),
    partBrandId: get('partBrandId'),
    condition: get('condition'),
    origin: get('origin'),
    storeId: get('storeId'),
    comunaId: get('comunaId'),
    myComunaId: get('myComunaId'),
    myComunaName: get('myComunaName'),
    quoteOnly: get('quoteOnly') === '1',
    minPrice: positive('minPrice'),
    maxPrice: positive('maxPrice'),
    sort: CATALOG_SORTS.includes(sort) ? sort : null,
    perPage: CATALOG_PAGE_SIZES.includes(perPage) ? perPage : null,
    // Solo se anota cuando el comprador quito el filtro del vehiculo activo.
    onlyCompatible: get('onlyCompatible') === '0' ? false : null,
  };
}


export function auctionDetailPath(id) {
  return `/subastas/${encodeURIComponent(String(id))}`;
}

export function auctionCheckoutPath(id) {
  return `/subastas/${encodeURIComponent(String(id))}/pago`;
}

/** El pago del plan del taller con ese plan ya elegido; con un plan activo, abre el cambio a ese. */
export const pagarPlanTallerPath = (codigo) => `${profilePath('diagnostico')}?plan=${encodeURIComponent(codigo)}`;
