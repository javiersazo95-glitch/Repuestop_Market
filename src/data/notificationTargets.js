import { COMUNIDAD_ACTIVA } from '../config/comunidad';
import {
  ROUTES, auctionDetailPath, buyerCaseChatPath, contestPath, diagnosisPath, faultDetailPath, garagePath, informePath, postPath, productPath, profilePurchasePath, sellerCaseChatPath, vehicleSalePath, workshopJobPath,
} from '../routes/paths';

/**
 * Traduce el destino de una notificación a una ruta de la WEB.
 *
 * El backend guarda `targetRoute` con las rutas de la APP MÓVIL (`/order-detail`,
 * `/quote-chat`...) porque las notificaciones nacieron para el push. La web no tiene
 * esas rutas, así que al hacer clic no pasaba nada: la campana marcaba como leída y
 * ahí quedaba.
 *
 * No se cambia el backend a propósito: `targetRoute` lo consumen las dos plataformas y
 * la app depende de esos valores. La traducción vive acá, que es la punta que sabe cómo
 * se llaman sus propias rutas.
 *
 * Cada entrada recibe los `targetParams` que emite el backend. Las claves son las que
 * se verificaron en el código Java, no inventadas:
 *
 * - `/order-detail`               -> `{ orderId, viewMode? }`
 * - `/product-detail`             -> `{ productId, questionId? }`
 * - `/quote-chat`                 -> `{ quoteId, viewMode? }`
 * - `/mediation-chat`             -> `{ orderId, viewMode?, proveedorId?, tab? }` (la tienda del chat en multi-tienda; `tab: 'mediator'` abre la pestaña del mediador)
 * - `/workshop-detail` -> `{ id }`; `/my-workshop` (aprobación del taller) manda `{ seccion: 'agenda' }`
 * - `/automotive-service-accreditation` -> `{}` (corrección o rechazo de la acreditación)
 * - `/support-ticket-detail`      -> `{ ticketId }`
 * - `/provider-verification-status` -> `{ sellerId }`
 */
const PROFILE = (tab) => `${ROUTES.profile}/${tab}`;

// U1 (5-oct): una tienda que compra recibe avisos con `viewMode: 'buyer'`. Sin mirarlo, su compra se
// abria en "Pedidos" (sus ventas) y su cotizacion en la bandeja de la tienda.
const isSellerBuying = (params, context) => Boolean(context?.isSeller) && params?.viewMode === 'buyer';

const TARGETS = {
  '/order-detail': (params, context) => {
    if (isSellerBuying(params, context)) {
      return params?.orderId ? profilePurchasePath(params.orderId) : PROFILE('compras');
    }
    return params?.orderId
      ? `${PROFILE('pedidos')}?pedido=${encodeURIComponent(params.orderId)}`
      : PROFILE('pedidos');
  },
  // `tab: 'mediacion'` es el aviso del caso a la tienda: se abre su chat, no la lista de ventas.
  '/(seller)/pedidos': (params) => {
    if (params?.tab === 'mediacion' && params?.orderId) return sellerCaseChatPath(params.orderId);
    return params?.orderId
      ? `${PROFILE('pedidos')}?pedido=${encodeURIComponent(params.orderId)}`
      : PROFILE('pedidos');
  },
  '/seller/pedidos': (params) => (params?.orderId
    ? `${PROFILE('pedidos')}?pedido=${encodeURIComponent(params.orderId)}`
    : PROFILE('pedidos')),

  '/product-detail': (params) => (params?.productId
    ? productPath({ id: params.productId })
    : ROUTES.catalog),
  '/(seller)/productos': () => PROFILE('productos'),
  '/seller/productos': () => PROFILE('productos'),

  '/quote-chat': (params, context) => {
    const tab = isSellerBuying(params, context) ? 'mis_cotizaciones' : 'cotizaciones';
    return params?.quoteId
      ? `${PROFILE(tab)}?cotizacion=${encodeURIComponent(params.quoteId)}`
      : PROFILE(tab);
  },
  '/(seller)/mensajes': (params) => (params?.quoteId
    ? `${PROFILE('cotizaciones')}?cotizacion=${encodeURIComponent(params.quoteId)}`
    : PROFILE('cotizaciones')),
  '/seller/mensajes': (params) => (params?.quoteId
    ? `${PROFILE('cotizaciones')}?cotizacion=${encodeURIComponent(params.quoteId)}`
    : PROFILE('cotizaciones')),
  '/mensajes': (params) => (params?.quoteId
    ? `${PROFILE('cotizaciones')}?cotizacion=${encodeURIComponent(params.quoteId)}`
    : PROFILE('cotizaciones')),

  // El caso (reclamo o mediacion) vive en la conversacion del pedido: "Chats con vendedor" para
  // el comprador y "Chats con compradores" para la tienda (O62/O71). Antes apuntaba a
  // `consultas?pedido=`, que ese panel no lee: la notificacion no abria el caso. El backend manda
  // la MISMA ruta a las dos partes, asi que el lado lo decide quien la abre.
  // U1: `viewMode` (desde el 5-oct) dice de que lado es el aviso; una tienda que compra abre su
  // caso como compradora.
  '/mediation-chat': (params, context) => {
    const asSeller = params?.viewMode ? params.viewMode === 'seller' : Boolean(context?.isSeller);
    if (!params?.orderId) return asSeller ? PROFILE('chats_compradores') : PROFILE('chats_vendedor');
    // `tab: 'mediator'` (8-oct): un mensaje del mediador abre su pestaña, no el chat directo pausado.
    return asSeller
      ? sellerCaseChatPath(params.orderId, params.proveedorId, params.tab)
      : buyerCaseChatPath(params.orderId, params.proveedorId, params.tab);
  },

  '/support-ticket-detail': (params) => (params?.ticketId
    ? `${PROFILE('consultas')}?ticket=${encodeURIComponent(params.ticketId)}`
    : PROFILE('consultas')),
  '/tickets': () => PROFILE('consultas'),

  // Perfil publico de un taller. Los avisos de anuncio viejos (`/ad-detail`) caen en el buscador.
  '/workshop-detail': (params) => (params?.id ? `${ROUTES.talleres}/${encodeURIComponent(params.id)}` : ROUTES.talleres),
  '/ad-detail': () => ROUTES.talleres,
  // `seccion: 'agenda'` (aprobación del taller): Mi taller abre «Horario y citas»
  // (lo atiende `MiTallerEstudio`).
  '/my-workshop': (params) => (params?.seccion === 'agenda'
    ? `${PROFILE('mi_taller')}?seccion=agenda`
    : PROFILE('mi_taller')),
  '/ads-management': (params) => (params?.seccion === 'agenda'
    ? `${PROFILE('mi_taller')}?seccion=agenda`
    : PROFILE('mi_taller')),
  // Sin aprobar, el perfil del taller muestra solo su acreditación.
  '/automotive-service-accreditation': () => `${PROFILE('mi_taller')}?seccion=acreditacion`,
  // Notificaciones de cita (las crea el backend): abren la página de citas del perfil (`Mis citas` del comprador,
  // `Citas del taller`) en la bandeja que corresponde, con la cita resaltada. Al taller le abren el auto de esa cita en su mesa de trabajo.
  '/appointments-history': (params) => {
    if (params?.segmento === 'received' && /^\d+$/.test(String(params.id ?? ''))) return workshopJobPath(params.id);
    // El avance del trabajo por fases se sigue en el Garage del dueño.
    if (params?.avance === '1') return PROFILE('garage');
    const query = new URLSearchParams({ citas: params?.segmento === 'received' ? 'recibidas' : 'pedidas' });
    if (params?.id) query.set('cita', params.id);
    // Con la pestaña explícita: `/perfil` a secas redirige a `/perfil/resumen` y pierde la consulta.
    return `${PROFILE('mi_taller')}?${query.toString()}`;
  },

  '/provider-verification-status': () => PROFILE('tienda_documentos'),

  '/withdrawals': () => PROFILE('retiros'),
  '/withdrawal-payments': () => PROFILE('retiros'),
  '/(seller)/retiros': () => PROFILE('retiros'),
  // «Tu plan está activo» de una tienda: en la web, su plan vive en la página de activación.
  '/(seller)/mi-plan': () => ROUTES.activateStore,
  // Acceso asistido: el backend manda la ruta de la app; en el Market es la pestaña "ayuda_carga".
  '/(seller)/ayuda-carga': () => PROFILE('ayuda_carga'),
  '/seller/retiros': () => PROFILE('retiros'),

  // El monedero de Monedas. En la app es una pantalla propia (`app/wallet.tsx`); en la web se
  // cargan donde se usan (destacar un repuesto, servicio del taller), asi que el aviso aterriza en el resumen del perfil.
  '/wallet': () => PROFILE('resumen'),

  // Avisos de una oferta a la tienda (rechazada, revisada, superada): abren el encargo, como la app. Sin id, "Mis ofertas".
  '/perfil/gestion_subastas': (params) => (/^\d+$/.test(String(params?.id ?? ''))
    ? auctionDetailPath(params.id)
    : PROFILE('gestion_subastas')),

  '/perfil': () => ROUTES.profile,
  '/(seller)': () => ROUTES.profile,
  '/seller': () => ROUTES.profile,
};

/** Avisos de la Comunidad, el Garage y la automotora: traen el id dentro de la ruta de la app. */
function destinoComunidad(route, params = {}) {
  const [, venta] = /^\/comunidad\/venta\/(\d+)$/.exec(route) || [];
  if (venta) return vehicleSalePath(venta, { chat: params.chat, seccion: params.seccion });
  const [, publicacion] = /^\/comunidad\/publicacion\/(\d+)$/.exec(route) || [];
  if (publicacion) return postPath(publicacion);
  const [, concurso] = /^\/comunidad\/concurso\/(\d+)$/.exec(route) || [];
  if (concurso) return contestPath(concurso);
  if (route === '/automotora') return PROFILE('mi_automotora');
  const [, diagnostico] = /^\/garage\/diagnostico\/(\d+)$/.exec(route) || [];
  if (diagnostico) return diagnosisPath(diagnostico);
  if (route === '/garage/documentos' && /^\d+$/.test(String(params.vehiculoId ?? ''))) return garagePath(params.vehiculoId, 'documentos');
  if (route === '/garage/mi-plan') return ROUTES.garagePlan;
  if (route === '/garage/informes') return /^\d+$/.test(String(params.informeId ?? '')) ? informePath(params.informeId) : ROUTES.garageReports;
  if (route === '/garage/solicitudes') return `${PROFILE('garage')}?ver=solicitudes`;
  if (route === '/garage/ver') return params.patente ? `${ROUTES.garageConsult}?patente=${encodeURIComponent(params.patente)}` : ROUTES.garageConsult;
  const [, auto] = /^\/garage\/(\d+)$/.exec(route) || [];
  if (auto) return garagePath(auto);
  return route === '/garage' || route.startsWith('/garage/') ? PROFILE('garage') : null;
}

/**
 * Devuelve la ruta web a la que debe llevar la notificación, o `null` si no hay ninguna
 * razonable. Con `null` la campana solo marca como leída, que es mejor que mandar al
 * usuario a una pantalla que no tiene que ver.
 */
export function notificationTargetPath(notification, context = {}) {
  const route = notification?.targetRoute;
  if (!route) return null;
  // Búsqueda de repuestos: el aviso trae `/subastas/{id}` con el id ya incluido en la ruta.
  const auctionMatch = /^\/subastas\/(\d+)$/.exec(route);
  if (auctionMatch) {
    // Aviso de una oferta nueva: `oferta` abre directo el detalle de esa oferta (como en la app).
    const offerId = notification?.targetParams?.oferta;
    const base = auctionDetailPath(auctionMatch[1]);
    // Una pregunta de una tienda o la respuesta del comprador: el encargo abre el popup de comentarios.
    if (notification?.tipo === 'SUBASTA_COMENTARIO' || notification?.tipo === 'SUBASTA_RESPUESTA') return `${base}?comentarios=1`;
    return /^\d+$/.test(String(offerId ?? '')) ? `${base}?oferta=${offerId}` : base;
  }
  // Fallas automotrices: el aviso trae `/fallas/{id}` (nueva falla, diagnostico de un taller o respuesta del cliente).
  const faultMatch = /^\/fallas\/(\d+)$/.exec(route);
  if (faultMatch) {
    const base = faultDetailPath(faultMatch[1]);
    // El aviso de un diagnóstico trae `diagnostico`: la falla abre directo ese diagnóstico.
    const diagnosisId = notification?.targetParams?.diagnostico;
    return /^\d+$/.test(String(diagnosisId ?? '')) ? `${base}?diagnostico=${diagnosisId}` : base;
  }
  // Premio del servicio Diagnostico (app: `/(workshop)/diagnostico`).
  if (route === '/(workshop)/diagnostico' || route === '/(workshop)/plan') return PROFILE('diagnostico');
  if (/^\/(comunidad|garage|automotora)(\/|$)/.test(route)) return COMUNIDAD_ACTIVA ? destinoComunidad(route, notification.targetParams || {}) : null;
  const resolver = TARGETS[route];
  if (!resolver) return null;
  try {
    return resolver(notification.targetParams || {}, context);
  } catch {
    return null;
  }
}

export default notificationTargetPath;
