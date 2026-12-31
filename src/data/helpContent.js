/**
 * Contenido único del centro de ayuda. Las FAQ vivían repartidas en constantes
 * dentro de `SupportHelpPanel`; aquí quedan agrupadas por categoría para que
 * cada una tenga su propia URL (`/ayuda/pedidos`).
 *
 * Cada FAQ declara:
 * - `roles`: quién la ve (`COMPRADOR`, `VENDEDOR`, `INVITADO`).
 * - `topicId`: el tema con el que se abre el formulario de contacto. DEBE existir
 *   en `CONTACT_TOPICS` para el rol que ve la FAQ; un id que no exista deja el
 *   selector de asunto vacío (el formulario lo sanea al primer tema).
 */

import { AUCTION_HELP_FAQS, AUCTION_HELP_INTRO } from './auctionHelpFaqs';

export const HELP_ROLES = { BUYER: 'COMPRADOR', SELLER: 'VENDEDOR', GUEST: 'INVITADO' };

const ALL_ROLES = [HELP_ROLES.BUYER, HELP_ROLES.SELLER, HELP_ROLES.GUEST];

/**
 * Temas del formulario de contacto por rol.
 *
 * - `id`: viaja en `contexto` del ticket (`topic=...`) y es el valor de `?tema=`.
 *   No es un enum del backend, pero cambiarlo rompe los enlaces ya publicados.
 * - `categoria`: valor real del enum `CategoriaTicket` del backend. De él depende
 *   la prioridad y el SLA que asigna el backoffice: FALLA_TECNICA → ALTA,
 *   SOLICITUD_AYUDA → MEDIA, CONSULTA → BAJA. No inventar valores.
 * - `target`: el tema denuncia algo externo (una publicación, una tienda, otro
 *   usuario), así que el formulario pide identificarlo.
 *
 * `plataforma` siempre se envía como SITIO_WEB: identifica el canal de origen,
 * no el área que atiende.
 */
export const TICKET_CATEGORIES = { TECNICA: 'FALLA_TECNICA', AYUDA: 'SOLICITUD_AYUDA', CONSULTA: 'CONSULTA' };

export const CONTACT_TOPICS = {
  COMPRADOR: [
    { id: 'buyer-orders', label: 'Pedido o despacho', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'buyer-auction', label: 'Búsqueda de repuestos y ofertas', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'buyer-payment', label: 'Pago, cobro o reembolso', categoria: TICKET_CATEGORIES.TECNICA },
    { id: 'buyer-quote', label: 'Cotizaciones o mensajes', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'buyer-report', label: 'Denunciar una publicación o una tienda', categoria: TICKET_CATEGORIES.AYUDA, target: 'Publicación, tienda o enlace' },
    { id: 'account-security', label: 'Seguridad de mi cuenta', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'general', label: 'Cuenta o perfil', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'workshop', label: 'Talleres y reservas de hora', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'blocked-account', label: 'Cuenta bloqueada o apelación', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'info', label: 'Consulta general sobre RepuesTop', categoria: TICKET_CATEGORIES.CONSULTA },
  ],
  VENDEDOR: [
    { id: 'seller-orders', label: 'Pedidos o envío', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'seller-auction', label: 'Búsqueda de repuestos y ofertas', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'seller-products', label: 'Productos y publicaciones', categoria: TICKET_CATEGORIES.TECNICA },
    { id: 'seller-quote', label: 'Mensajes o cotización', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'seller-payouts', label: 'Retiros, pagos y comisiones', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'seller-store', label: 'Mi tienda y verificación', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'general', label: 'Cuenta o perfil', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'seller-report', label: 'Denunciar una publicación o un usuario', categoria: TICKET_CATEGORIES.AYUDA, target: 'Publicación, tienda o usuario' },
    { id: 'account-security', label: 'Seguridad de mi cuenta', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'workshop', label: 'Mi taller y reservas de hora', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'blocked-account', label: 'Cuenta bloqueada o apelación', categoria: TICKET_CATEGORIES.AYUDA },
    { id: 'info', label: 'Consulta general sobre RepuesTop', categoria: TICKET_CATEGORIES.CONSULTA },
  ],
};

/** Metadatos del tema para el rol dado (categoría del ticket, campo objetivo). */
export function contactTopic(reportType, topicId) {
  const topics = CONTACT_TOPICS[reportType] || CONTACT_TOPICS.COMPRADOR;
  return topics.find((topic) => topic.id === topicId) || topics[0];
}

export const HELP_CATEGORIES = [
  {
    slug: 'pedidos',
    titulo: 'Pedidos y envíos',
    descripcion: 'Estados, entregas, devoluciones y reclamos.',
    icono: 'package',
    topicId: { [HELP_ROLES.SELLER]: 'seller-orders', [HELP_ROLES.BUYER]: 'buyer-orders' },
    faqs: [
      {
        q: '¿Cómo sigo mi pedido?',
        a: 'Ingresa a Pedidos y abre el detalle. Allí verás el estado, el envío y el historial de la compra.',
        roles: [HELP_ROLES.BUYER],
        topicId: 'buyer-orders',
      },
      {
        q: '¿Cómo abro un reclamo?',
        a: 'Desde el detalle del pedido puedes iniciar un reclamo si hubo un problema con el producto, el envío o la entrega.',
        roles: [HELP_ROLES.BUYER],
        topicId: 'buyer-orders',
      },
      {
        q: '¿Qué pasa con la comisión y el envío?',
        a: 'En el carrito y en el detalle del pedido se muestran los cargos adicionales antes de confirmar la compra.',
        roles: [HELP_ROLES.BUYER],
        topicId: 'buyer-payment',
      },
      {
        q: '¿Cómo registro un envío?',
        a: 'En Pedidos abre la orden correspondiente y completa los datos de despacho según el método de envío que configuraste.',
        roles: [HELP_ROLES.SELLER],
        topicId: 'seller-orders',
      },
    ],
  },
  {
    slug: 'productos',
    titulo: 'Productos',
    descripcion: 'Publicación, compatibilidad y stock.',
    icono: 'tag',
    faqs: [
      {
        q: '¿Qué hago si no encuentro mi repuesto?',
        a: 'Revisa el vehículo, usa filtros y prueba pedir una cotización desde la ficha del producto o el chat de cotización.',
        roles: [HELP_ROLES.BUYER, HELP_ROLES.GUEST],
        topicId: 'buyer-quote',
      },
      {
        q: '¿Cómo publico un producto?',
        a: 'Usa Crear producto y completa compatibilidad, fotos, stock, precio y método de despacho antes de guardar.',
        roles: [HELP_ROLES.SELLER],
        topicId: 'seller-products',
      },
    ],
  },
  {
    slug: 'cotizaciones',
    titulo: 'Cotizaciones',
    descripcion: 'Cómo solicitar, revisar y gestionar cotizaciones.',
    icono: 'quote',
    faqs: [
      {
        q: '¿Cómo respondo una cotización?',
        a: 'En Mensajes puedes revisar cada conversación, completar el precio, stock y condiciones, y luego enviar la respuesta.',
        roles: [HELP_ROLES.SELLER],
        topicId: 'seller-quote',
      },
      {
        q: '¿Cómo pido una cotización?',
        a: 'Desde la ficha de un repuesto usa "Pedir cotización" y describe lo que necesitas, indicando tu vehículo. La solicitud abre un chat con la tienda, donde te responden con precio, stock y condiciones de entrega.',
        roles: [HELP_ROLES.BUYER, HELP_ROLES.GUEST],
        topicId: 'buyer-quote',
      },
      {
        q: '¿Qué pasa cuando acepto una cotización?',
        a: 'Al aceptarla, el repuesto queda disponible para que completes la compra con las condiciones acordadas en el chat. Mientras no la aceptes no hay ningún cobro.',
        roles: [HELP_ROLES.BUYER],
        topicId: 'buyer-quote',
      },
      {
        q: '¿Qué hago si la tienda no responde mi cotización?',
        a: 'Puedes pedir cotización a otras tiendas por el mismo repuesto: no hay límite ni exclusividad. Si una tienda deja conversaciones sin responder de forma reiterada, repórtala desde el menú de opciones del chat.',
        roles: [HELP_ROLES.BUYER],
        topicId: 'buyer-quote',
      },
    ],
  },
  {
    slug: 'tienda',
    titulo: 'Mi tienda',
    descripcion: 'Datos de la tienda, cobros, comisiones y verificación.',
    icono: 'store',
    topicId: { [HELP_ROLES.SELLER]: 'seller-store' },
    faqs: [
      {
        q: '¿Cómo edito los datos de mi tienda?',
        a: 'En tu perfil entra a "Mi tienda: datos y diseño": ahí cambias el nombre, el logo, la dirección, el horario, la portada, tu historia, tus destacados y tus promociones. Los métodos de envío están en "Configuración". El RUT no se edita solo, porque es el dato con que se verificó tu cuenta: para corregirlo escríbenos desde Contactar soporte.',
        roles: [HELP_ROLES.SELLER],
        topicId: 'seller-products',
      },
      {
        q: '¿Cómo recibo el dinero de mis ventas?',
        a: 'Desde "Retirar dinero" en tu perfil solicitas el retiro de tu saldo disponible. Los datos bancarios se cargan y validan en ese mismo apartado, no en los datos de la tienda, y deben coincidir con el RUT registrado.',
        roles: [HELP_ROLES.SELLER],
        topicId: 'seller-orders',
      },
      {
        q: '¿Cuánto me cobra RepuesTop por vender?',
        a: 'No hay un cargo fijo mensual: se descuenta una tarifa de servicio pareja de {tarifa} + IVA por cada venta concretada (sin tramos ni tope), más el costo de procesamiento de la pasarela Flow ({flow} + IVA). En el detalle de cada pedido puedes abrir "Ver cálculo de comisión" y revisar el desglose exacto de esa venta y el monto que te queda.',
        // Con los planes encendidos, la comisión depende del plan.
        aPlan: 'Se descuenta una comisión por cada venta concretada, {comisiones}, más el costo de la pasarela Flow ({flow} + IVA): si no vendes, no la pagas. El plan Gratis no tiene mensualidad. Los planes pagados parten en {mensualidad} al mes (IVA incluido): el primero que contratas tiene un ingreso de {implementacion}, una sola vez, y {meses} sin mensualidad. Si cancelas, o si un cobro no se paga en {plazo} días, tu tienda sigue en el plan Gratis: el resto de tus repuestos se pausa, no se borra. Ves cada cobro y su factura en «Mi plan».',
        roles: [HELP_ROLES.SELLER],
        topicId: 'seller-orders',
      },
      {
        q: '¿Qué es la marcha blanca de Tienda Fundadora?',
        a: 'Es el beneficio de las primeras {fundadorCupo} tiendas aprobadas en RepuesTop: tarifa de servicio 0% (gratis) durante {fundadorMeses} desde la aprobación (las tiendas que postularon hasta el 10 de noviembre de 2026 conservan 2 meses). En ese período solo pagas la pasarela Flow ({flow} + IVA). Después rige la tarifa estándar de {tarifa} + IVA por venta; el costo de Flow se mantiene. Si tu cuenta lo tiene activo, verás la insignia con los días que te quedan en la cabecera de tu perfil y tus pedidos de ese período se liquidan sin tarifa RepuesTop.',
        roles: [HELP_ROLES.SELLER],
        topicId: 'seller-orders',
      },
      {
        q: '¿Qué significa el sello de Tienda Verificada?',
        a: 'Indica que validamos la identidad de la tienda y sus datos tributarios al momento de registrarse. Aparece en tu perfil público y en el directorio de tiendas, y es una de las señales que más miran los compradores al elegir a quién comprarle.',
        roles: [HELP_ROLES.SELLER],
        topicId: 'seller-products',
      },
      {
        q: '¿Cómo muestro mi taller en RepuesTop?',
        a: 'Acredita tu servicio automotriz y en "Mi taller: datos y diseño" completa tus servicios y precio desde, fotos, contacto y horario. Tu taller aparece en el buscador de talleres sin costo. Con un plan, los clientes reservan desde tu perfil y tú confirmas; en el Gratis te escriben por correo.',
        aTaller: 'Acredita tu servicio automotriz y en "Mi taller: datos y diseño" completa tus servicios y precio desde, fotos, contacto y horario. Tu taller aparece en el buscador sin pagar mensualidad. Para recibir citas en línea contratas un plan: {planTaller} RepuesTop no te cobra comisión.',
        roles: [HELP_ROLES.SELLER],
        topicId: 'seller-products',
      },
    ],
  },
  {
    slug: 'cuenta',
    titulo: 'Cuenta y perfil',
    descripcion: 'Registro, sesión, datos personales y bloqueos.',
    icono: 'user',
    topicId: { [HELP_ROLES.BUYER]: 'general', [HELP_ROLES.SELLER]: 'general' },
    faqs: [
      {
        q: '¿Qué hago si mi cuenta fue bloqueada?',
        a: 'Revisa la pantalla de bloqueo y solicita revisión. También puedes abrir un ticket para que soporte evalúe tu caso.',
        roles: [HELP_ROLES.BUYER, HELP_ROLES.SELLER],
        topicId: 'blocked-account',
      },
      {
        q: '¿Cómo actualizo mis datos o mi dirección de envío?',
        a: 'En tu perfil, en "Mis datos y perfil", puedes editar tu nombre, teléfono, foto y las direcciones de despacho que usas al comprar. Los cambios se aplican a los pedidos que hagas después de guardarlos, no a los que ya están en curso.',
        roles: [HELP_ROLES.BUYER],
        topicId: 'general',
      },
      {
        q: 'No puedo iniciar sesión, ¿qué reviso?',
        a: 'Confirma que estés usando el mismo correo con el que te registraste, incluido el acceso con Google si fue así como creaste la cuenta. Si el problema persiste, escríbenos desde Contactar soporte indicando el correo y el mensaje de error que ves.',
        roles: [HELP_ROLES.BUYER, HELP_ROLES.SELLER],
        topicId: 'general',
      },
      {
        q: '¿Cómo elimino mi cuenta?',
        a: 'La opción está al final del menú lateral de tu perfil, en "Eliminar cuenta". Antes de eliminarla resuelve los pedidos, reclamos o retiros que tengas en curso, porque el cierre de la cuenta no los cancela ni los devuelve.',
        roles: [HELP_ROLES.BUYER, HELP_ROLES.SELLER],
        topicId: 'general',
      },
      {
        q: '¿Qué puedo hacer como invitado?',
        a: 'Puedes explorar repuestos, revisar compatibilidades y conocer cómo funciona RepuesTop antes de crear una cuenta.',
        roles: [HELP_ROLES.GUEST],
        topicId: 'general',
      },
      {
        q: '¿Por qué conviene registrarme?',
        a: 'Al registrarte puedes cotizar, comprar, guardar tus datos, hacer seguimiento de pedidos y recibir notificaciones importantes.',
        roles: [HELP_ROLES.GUEST],
        topicId: 'general',
      },
      {
        q: '¿Puedo comprar sin cuenta?',
        a: 'No. Para proteger tus compras y coordinar el despacho necesitas crear una cuenta o iniciar sesión.',
        roles: [HELP_ROLES.GUEST],
        topicId: 'general',
      },
    ],
  },
  {
    slug: 'politicas',
    titulo: 'Políticas de la plataforma',
    descripcion: 'Cómo funciona RepuesTop, reglas de uso y datos personales.',
    icono: 'policy',
    topicId: { [HELP_ROLES.BUYER]: 'info', [HELP_ROLES.SELLER]: 'info' },
    faqs: [
      {
        q: 'Política de cookies',
        a: 'RepuesTop solo guarda en tu navegador lo necesario para que el sitio funcione: tu sesión y la protección de tu cuenta, el carrito y el pedido en curso, tus favoritos, direcciones guardadas, saldo de Monedas y preferencias de avisos, y el vehículo y las patentes que consultaste. No usamos cookies de publicidad, marketing ni analítica, ni rastreadores de terceros, y no vendemos datos personales. Por eso no te pedimos aceptar cookies: el aviso solo te informa qué se guarda. Algunas páginas cargan recursos de Google (las fuentes, el botón de inicio de sesión y el mapa de un anuncio), que reciben tu dirección IP y datos del navegador; el mapa puede usar cookies propias de Google. Puedes borrar lo guardado desde la configuración de tu navegador; se cerrará tu sesión y se vaciará el carrito. El detalle está en la sección 15 de la Política de Privacidad.',
        roles: ALL_ROLES,
        topicId: 'general',
      },
      {
        q: '¿RepuesTop vende directamente los repuestos?',
        a: 'RepuesTop conecta compradores con vendedores de repuestos. La plataforma te ayuda a encontrar, cotizar y comprar.',
        roles: ALL_ROLES,
        topicId: 'general',
      },
      {
        q: '¿Quién responde por el repuesto que compro?',
        a: 'El vendedor es responsable del repuesto que publica: su descripción, su compatibilidad, su estado y el despacho. RepuesTop provee la plataforma, el medio de pago y la mediación cuando algo no sale como se acordó.',
        roles: [HELP_ROLES.BUYER, HELP_ROLES.GUEST],
        topicId: 'general',
      },
      {
        q: '¿Puedo devolver un repuesto?',
        a: 'Sí. La vía es abrir un reclamo desde el detalle del pedido eligiendo el motivo que corresponda (pieza incompatible, dañada, incorrecta o arrepentimiento). Desde ahí se coordina la devolución con el vendedor y, si no hay acuerdo, el caso pasa a mediación. No coordines devoluciones por fuera de la plataforma: sin el reclamo registrado no queda respaldo.',
        roles: [HELP_ROLES.BUYER],
        topicId: 'buyer-orders',
      },
      {
        q: '¿Qué puedo publicar y qué no?',
        a: 'Puedes publicar repuestos automotrices que tengas disponibles, con fotos propias, compatibilidad correcta y stock real. No se permiten publicaciones de piezas de origen dudoso, avisos que deriven la venta fuera de la plataforma, ni datos de contacto directo en el título o la descripción.',
        roles: [HELP_ROLES.SELLER],
        topicId: 'seller-products',
      },
      {
        q: '¿Por qué se puede bloquear una cuenta?',
        a: 'Por incumplir las reglas de uso: publicaciones engañosas, no responder los pedidos, insistir en coordinar pagos fuera de la plataforma o reportes reiterados de otros usuarios. El bloqueo se puede apelar: desde la pantalla de bloqueo solicitas la revisión y el caso queda registrado.',
        roles: [HELP_ROLES.BUYER, HELP_ROLES.SELLER],
        topicId: 'blocked-account',
      },
      {
        q: '¿Qué se hace con mis datos personales?',
        a: 'Se usan para operar tu cuenta, procesar tus pedidos y coordinar los despachos. Con la otra parte de una compra solo se comparte lo necesario para concretar la entrega. Puedes revisar y actualizar tus datos desde tu perfil, y solicitar la eliminación de tu cuenta desde esa misma sección.',
        roles: ALL_ROLES,
        topicId: 'general',
      },
    ],
  },
  {
    slug: 'seguridad',
    titulo: 'Centro de seguridad',
    descripcion: 'Compra protegida, mediación y cuidado de tu cuenta.',
    icono: 'shield',
    topicId: { [HELP_ROLES.BUYER]: 'buyer-report', [HELP_ROLES.SELLER]: 'seller-report' },
    faqs: [
      {
        q: '¿Cómo sé que una tienda es confiable?',
        a: 'Fíjate en el sello de Tienda Verificada, que indica que validamos su identidad y sus datos tributarios al registrarse, y revisa su perfil público: catálogo, métodos de envío y datos de contacto. Toda la conversación y la compra deben ocurrir dentro de la plataforma.',
        roles: [HELP_ROLES.BUYER, HELP_ROLES.GUEST],
        topicId: 'buyer-quote',
      },
      {
        q: '¿Cómo protege RepuesTop mi compra?',
        a: 'El pago se procesa por la pasarela dentro de la plataforma y queda asociado a tu pedido, con su estado y su historial. Si algo sale mal puedes abrir un reclamo desde el detalle del pedido y el caso pasa a nuestro equipo de mediación.',
        roles: [HELP_ROLES.BUYER, HELP_ROLES.GUEST],
        topicId: 'buyer-orders',
      },
      {
        q: '¿Por qué no debo pagar ni coordinar fuera de la plataforma?',
        a: 'Un pago hecho por transferencia directa, fuera del flujo de compra, no queda registrado en RepuesTop: no genera pedido, no tiene seguimiento y no podemos mediar si el repuesto no llega o no es el correcto. Si un vendedor te insiste en pagar por fuera, repórtalo.',
        roles: [HELP_ROLES.BUYER, HELP_ROLES.GUEST],
        topicId: 'buyer-quote',
      },
      {
        q: '¿Cómo funciona la mediación?',
        a: 'Cuando se abre un reclamo, ambas partes pueden exponer su versión y adjuntar fotos en el chat del caso. Si no se llega a un acuerdo, el caso se escala a un mediador de RepuesTop que revisa la evidencia y define cómo se resuelve. Puedes seguir el estado en «Hablar con soporte» de tu cuenta.',
        roles: [HELP_ROLES.BUYER, HELP_ROLES.SELLER],
      },
      {
        q: '¿Cómo reporto a un usuario o una conversación?',
        a: 'Dentro del chat de la cotización, abre el menú de opciones y elige "Reportar". El reporte llega a nuestro equipo con el historial de esa conversación y queda registrado en «Hablar con soporte». Si no tienes un chat con esa persona, usa Contactar soporte con el tema de denuncia.',
        roles: [HELP_ROLES.BUYER, HELP_ROLES.SELLER],
      },
      {
        q: '¿RepuesTop me va a pedir mi contraseña o los datos de mi tarjeta?',
        a: 'Nunca. Nuestro equipo no pide contraseñas, códigos de verificación ni números de tarjeta por chat, correo o teléfono. Los datos de pago se ingresan solo en la pasarela durante la compra. Si recibes un mensaje que te los pide, no respondas y avísanos.',
        roles: ALL_ROLES,
        topicId: 'general',
      },
      {
        q: '¿Qué hago si creo que entraron a mi cuenta?',
        a: 'Cambia tu contraseña de inmediato desde tus datos de perfil y revisa tus pedidos y cotizaciones recientes. Si ves movimientos que no reconoces, escríbenos desde Contactar soporte con el detalle para que bloqueemos la cuenta mientras se revisa.',
        roles: [HELP_ROLES.BUYER, HELP_ROLES.SELLER],
        topicId: 'general',
      },
    ],
  },
  {
    slug: 'necesidades',
    titulo: AUCTION_HELP_INTRO.titulo,
    descripcion: AUCTION_HELP_INTRO.descripcion,
    icono: 'gavel',
    topicId: { [HELP_ROLES.SELLER]: 'seller-auction', [HELP_ROLES.BUYER]: 'buyer-auction' },
    faqs: AUCTION_HELP_FAQS,
  },
];

/** `SELLER|PROVIDER|PROVEEDOR` -> VENDEDOR; sin usuario -> INVITADO. */
export function resolveReportType(role, user) {
  if (!user) return HELP_ROLES.GUEST;
  const raw = String(role || user?.role || '').toUpperCase();
  return ['SELLER', 'PROVIDER', 'PROVEEDOR'].includes(raw) ? HELP_ROLES.SELLER : HELP_ROLES.BUYER;
}

/** FAQ de una categoría visibles para el rol. */
export function faqsForRole(category, reportType) {
  return (category?.faqs || []).filter((faq) => faq.roles.includes(reportType));
}

/**
 * Categorías con al menos una FAQ para el rol. Las que todavía no tienen
 * contenido redactado (`tienda`, `seguridad`) no se muestran en vez de
 * ofrecer una pantalla vacía.
 */
export function getCategoriesForRole(reportType) {
  return HELP_CATEGORIES.filter((category) => faqsForRole(category, reportType).length > 0);
}

export function getCategory(slug) {
  return HELP_CATEGORIES.find((category) => category.slug === slug) || null;
}

/** Tema por defecto del formulario al contactar desde una categoría. */
export function categoryTopicId(category, reportType) {
  if (!category) return null;
  if (category.topicId?.[reportType]) return category.topicId[reportType];
  return faqsForRole(category, reportType)[0]?.topicId || null;
}

/** Las N primeras FAQ del rol, para el bloque destacado de la portada. */
export function highlightedFaqs(reportType, limit = 5) {
  return getCategoriesForRole(reportType)
    .flatMap((category) => faqsForRole(category, reportType).map((faq) => ({ ...faq, categoria: category.slug })))
    .slice(0, limit);
}






