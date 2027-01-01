import { buyerClaimState, isStorePickupOrder, normalizeOrderStatus, orderPaymentWindow, sellerClaimState } from '../data/orderStatusFlow';

/**
 * Lo que Repuestín dice en cada vista de la cuenta y la lista «Lo que tienes para hoy» del Resumen. Funciones puras: miran los
 * datos ya cargados y eligen lo más urgente. `boton` y `destino` ({ tab, filtro } o { ruta }) los conecta cada vista.
 */

/** Pocas unidades: el mismo número en el Resumen, en «Mis repuestos» y en el filtro. */
export const POCAS_UNIDADES = 3;

export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const DIA = 86_400_000;

/** «hoy», «desde ayer», «hace 3 días»: cuánto lleva esperando algo. */
export function haceCuanto(fecha, ahora = Date.now()) {
  const t = new Date(fecha || 0).getTime();
  if (!Number.isFinite(t) || t <= 0) return '';
  const dias = Math.floor((ahora - t) / DIA);
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  return dias < 60 ? `hace ${dias} días` : `hace ${Math.floor(dias / 30)} meses`;
}

const nombreItem = (pedido) => {
  const items = pedido?.items || [];
  const primero = items[0]?.nombre || items[0]?.productName || items[0]?.name || 'Repuesto';
  return items.length > 1 ? `${primero} y ${items.length - 1} más` : primero;
};
const masAntiguo = (pedidos) => [...pedidos].sort((a, b) => new Date(a.createdAt || a.fecha || 0) - new Date(b.createdAt || b.fecha || 0))[0];
const conEstado = (pedidos, ...estados) => (pedidos || []).filter((p) => estados.includes(normalizeOrderStatus(p)));
const dinero = (valor) => `$${Math.round(Number(valor) || 0).toLocaleString('es-CL')}`;

/* ---------- Lo que tienes para hoy ---------- */

export function pendientesTienda({ pedidos = [], cotizaciones = 0, preguntas = 0, pocasUnidades = 0, disponible = 0 }, ahora = Date.now()) {
  const confirmar = conEstado(pedidos, 'PAGADO');
  const enviar = conEstado(pedidos, 'EN_PREPARACION');
  const reclamos = pedidos.filter((p) => ['open', 'mediation'].includes(sellerClaimState(p)?.kind));
  const lista = [];
  if (reclamos.length) lista.push({ id: 'reclamos', tono: 'rojo', titulo: `${plural(reclamos.length, 'cliente tiene', 'clientes tienen')} un reclamo`, detalle: `${nombreItem(reclamos[0])}. Responde pronto para resolverlo entre ustedes.`, boton: 'Responder', destino: { tab: 'chats_compradores' } });
  if (confirmar.length) lista.push({ id: 'confirmar', tono: 'ambar', titulo: `${plural(confirmar.length, 'venta nueva', 'ventas nuevas')} por confirmar`, detalle: `${nombreItem(masAntiguo(confirmar))} · te lo compraron ${haceCuanto(masAntiguo(confirmar).createdAt, ahora) || 'hace poco'}`, boton: 'Confirmar', destino: { tab: 'pedidos', filtro: ['pending'] } });
  if (enviar.length) lista.push({ id: 'enviar', tono: 'ambar', titulo: `${plural(enviar.length, 'pedido', 'pedidos')} por entregar`, detalle: nombreItem(masAntiguo(enviar)), boton: 'Entregar', destino: { tab: 'pedidos', filtro: ['preparing'] } });
  if (cotizaciones) lista.push({ id: 'cotizaciones', tono: 'azul', titulo: `${plural(cotizaciones, 'cliente espera', 'clientes esperan')} un precio`, detalle: 'Quien responde primero suele quedarse con la venta.', boton: 'Responder', destino: { tab: 'cotizaciones', filtro: 'pending' } });
  if (preguntas) lista.push({ id: 'preguntas', tono: 'azul', titulo: `${plural(preguntas, 'pregunta', 'preguntas')} sin responder`, detalle: 'Son dudas de personas que están por comprar.', boton: 'Responder', destino: { tab: 'preguntas_productos' } });
  if (pocasUnidades) lista.push({ id: 'unidades', tono: 'ambar', titulo: `${plural(pocasUnidades, 'repuesto se está acabando', 'repuestos se están acabando')}`, detalle: `Te quedan ${POCAS_UNIDADES} unidades o menos.`, boton: 'Revisar', destino: { tab: 'productos', filtro: 'low' } });
  if (disponible > 0) lista.push({ id: 'retirar', tono: 'verde', titulo: `Puedes retirar ${dinero(disponible)}`, detalle: 'Se deposita en tu banco el jueves.', boton: 'Retirar', destino: { tab: 'retiros' } });
  return lista;
}

export function pendientesComprador({ pedidos = [], cotizaciones = 0, encargos = [], citas = [] }, ahora = Date.now()) {
  const porPagar = conEstado(pedidos, 'PENDIENTE').filter((p) => !orderPaymentWindow(p, ahora)?.expired);
  const enviados = conEstado(pedidos, 'ENVIADO');
  const porRetirar = enviados.filter(isStorePickupOrder);
  const enCamino = enviados.filter((p) => !isStorePickupOrder(p));
  const reclamos = pedidos.filter((p) => ['open', 'mediation'].includes(buyerClaimState(p)?.kind));
  const conOfertas = encargos.filter((e) => e.estado === 'ACTIVA' && Number(e.totalCotizaciones) > 0);
  const lista = [];
  if (porPagar.length) lista.push({ id: 'pagar', tono: 'rojo', titulo: `${plural(porPagar.length, 'compra quedó', 'compras quedaron')} sin pagar`, detalle: `${nombreItem(porPagar[0])} · ${orderPaymentWindow(porPagar[0], ahora)?.label || 'Págala antes de que se cancele'}`, boton: 'Pagar', destino: { tab: 'pedidos' } });
  if (porRetirar.length) lista.push({ id: 'retirar', tono: 'verde', titulo: `${plural(porRetirar.length, 'compra lista', 'compras listas')} para retirar`, detalle: `${nombreItem(porRetirar[0])} · lleva tu código de retiro`, boton: 'Ver código', destino: { tab: 'pedidos' } });
  if (enCamino.length) lista.push({ id: 'camino', tono: 'azul', titulo: `${plural(enCamino.length, 'compra viene', 'compras vienen')} en camino`, detalle: `${nombreItem(enCamino[0])} · cuando llegue, marca que lo recibiste`, boton: 'Ver', destino: { tab: 'pedidos' } });
  if (reclamos.length) lista.push({ id: 'reclamos', tono: 'morado', titulo: `${plural(reclamos.length, 'reclamo abierto', 'reclamos abiertos')}`, detalle: nombreItem(reclamos[0]), boton: 'Ver', destino: { tab: 'chats_vendedor' } });
  if (conOfertas.length) lista.push({ id: 'ofertas', tono: 'ambar', titulo: `Tu encargo tiene ${plural(Number(conOfertas[0].totalCotizaciones), 'oferta', 'ofertas')}`, detalle: conOfertas[0].repuestoSolicitado || 'Compara y elige la que te convenga', boton: 'Comparar', destino: { encargo: conOfertas[0].id } });
  if (cotizaciones) lista.push({ id: 'cotizaciones', tono: 'azul', titulo: `${plural(cotizaciones, 'mensaje nuevo', 'mensajes nuevos')} en tus cotizaciones`, detalle: 'Una tienda te respondió.', boton: 'Leer', destino: { tab: 'cotizaciones' } });
  if (citas.length) lista.push({ id: 'cita', tono: 'azul', titulo: `Tienes hora en ${citas[0].tallerName || citas[0].workshopName || 'un taller'}`, detalle: citas[0].cuando || `${citas[0].date || ''} ${citas[0].time || ''}`.trim(), boton: 'Ver cita', destino: { tab: 'mi_taller' } });
  return lista;
}

export function pendientesTaller({ citasPorConfirmar = 0, citasHoy = 0, respuestas = [], ...compras }, ahora = Date.now()) {
  const lista = [];
  if (citasPorConfirmar) lista.push({ id: 'citas', tono: 'ambar', titulo: `${plural(citasPorConfirmar, 'persona te pidió', 'personas te pidieron')} hora`, detalle: 'Confirma pronto para que no busquen otro taller.', boton: 'Confirmar', destino: { tab: 'citas_taller' } });
  if (citasHoy) lista.push({ id: 'hoy', tono: 'azul', titulo: `${plural(citasHoy, 'cita', 'citas')} para hoy`, detalle: 'Mira a qué hora llega cada cliente.', boton: 'Ver agenda', destino: { tab: 'citas_taller' } });
  if (respuestas.length) lista.push({ id: 'respuestas', tono: 'azul', titulo: `${plural(respuestas.length, 'cliente respondió', 'clientes respondieron')} tu diagnóstico`, detalle: respuestas[0].mensaje || 'Sigue la conversación para que te pida hora.', boton: 'Leer', destino: { aviso: respuestas[0] } });
  return [...lista, ...pendientesComprador({ ...compras, citas: [] }, ahora)];
}

/** Repuestín en el Resumen: lo primero de la lista; si no hay nada, lo que falta completar; si no, todo al día. */
export function consejoResumen(pendientes, falta, perfil) {
  if (pendientes.length) {
    const { titulo, boton, destino, tono } = pendientes[0];
    return { texto: pendientes.length > 1 ? `${titulo}. Parte por ahí: después te ${pendientes.length === 2 ? 'queda 1 cosa' : `quedan ${pendientes.length - 1} cosas`} más.` : `${titulo}.`, boton, destino, tono };
  }
  if (falta) return { texto: `Estás al día. Cuando puedas, te falta: ${falta.label.charAt(0).toLowerCase()}${falta.label.slice(1)}.`, boton: 'Hacerlo ahora', paso: falta };
  return {
    seller: { texto: 'Estás al día. Es un buen momento para publicar un repuesto más.', boton: 'Publicar', destino: { accion: 'publicar' } },
    workshop: { texto: 'Estás al día. Responde una falla: así te encuentran clientes nuevos.', boton: 'Ver fallas', destino: { accion: 'fallas' } },
    buyer: { texto: 'Estás al día. ¿Qué repuesto necesitas hoy?', boton: 'Buscar repuestos', destino: { accion: 'catalogo' } },
  }[perfil];
}

/* ---------- Compras y ventas ---------- */

export function consejoCompras(pedidos = [], ahora = Date.now()) {
  if (!pedidos.length) return { texto: 'Aquí verás cada compra y por dónde va. Busca tu repuesto con la patente de tu auto: solo salen los que le sirven.', boton: 'Buscar repuestos', destino: 'catalogo' };
  const [primero] = pendientesComprador({ pedidos }, ahora);
  if (primero?.id === 'pagar') return { texto: `${primero.titulo}. Si no pagas a tiempo se cancela sola y el repuesto vuelve a la venta.`, boton: 'Ver cuál', filtro: 'pending' };
  if (primero?.id === 'retirar') return { texto: `${primero.titulo}. Dicta tu código en la tienda; no lo mandes por chat.`, boton: 'Ver cuál', filtro: 'active' };
  if (primero?.id === 'camino') return { texto: `${primero.titulo}. Revisa el repuesto al recibirlo y recién ahí marca que lo recibiste.`, boton: 'Ver cuál', filtro: 'active' };
  if (primero?.id === 'reclamos') return { texto: 'Tienes un reclamo en curso. Responde en el chat: ahí queda todo registrado.', boton: 'Ver cuál', filtro: 'claim' };
  const recibidas = conEstado(pedidos, 'ENTREGADO').length;
  if (recibidas) return { texto: `¿Todo bien con tu repuesto? Si ya lo probaste, termina la compra. Si no, abre un reclamo.`, boton: 'Ver cuál', filtro: 'delivered' };
  if (conEstado(pedidos, 'PAGADO', 'EN_PREPARACION').length) return { texto: 'La tienda está preparando tu compra. Te avisaremos cuando salga.' };
  return { texto: 'Todas tus compras están terminadas. Desde cada una puedes volver a ver la boleta o hablar con la tienda.' };
}

export function consejoVentas(pedidos = [], { soloLectura } = {}, ahora = Date.now()) {
  if (soloLectura) return { texto: 'Tu tienda está suspendida: puedes mirar tus pedidos, pero no moverlos. Responde los chats de lo que ya vendiste.' };
  if (!pedidos.length) return { texto: 'Aún no te compran. Los repuestos con buena foto y los autos a los que sirven se venden mucho antes.', boton: 'Revisar mis repuestos', destino: 'productos' };
  const confirmar = conEstado(pedidos, 'PAGADO');
  const enviar = conEstado(pedidos, 'EN_PREPARACION');
  if (confirmar.length) {
    const espera = haceCuanto(masAntiguo(confirmar).createdAt, ahora);
    const unas = confirmar.length === 1 ? '1 venta espera que la confirmes' : `${confirmar.length} ventas esperan que las confirmes`;
    return { texto: `${unas}${confirmar.length > 1 && espera ? `. La más antigua es de ${espera}` : ''}. Revisa que tienes el repuesto y sube la boleta.`, boton: confirmar.length === 1 ? 'Ver cuál' : 'Ver cuáles', filtro: 'pending' };
  }
  if (enviar.length) return { texto: `Tienes ${plural(enviar.length, 'pedido', 'pedidos')} por entregar. Al enviarlo, guarda el comprobante: te respalda si hay un problema.`, boton: enviar.length === 1 ? 'Ver cuál' : 'Ver cuáles', filtro: 'preparing' };
  if (conEstado(pedidos, 'ENVIADO').length) return { texto: 'Tus envíos van en camino. Cuando el cliente marque que lo recibió, empieza a correr el plazo para liberar tu dinero.' };
  return { texto: 'No tienes pedidos pendientes. Todo entregado.' };
}

/* ---------- Conversaciones ---------- */

export function consejoCotizaciones({ total = 0, sinResponder = 0, respondidas = 0, sinLeer = 0 }, esTienda) {
  if (esTienda) {
    if (!total) return { texto: 'Aquí llegan los clientes que preguntan un precio. Mientras más repuestos tengas publicados, más te preguntan.' };
    if (sinResponder) return { texto: `${plural(sinResponder, 'cliente espera', 'clientes esperan')} tu precio. Responde hoy: suelen comprarle al primero que contesta.`, boton: 'Responder', filtro: 'pending' };
    return { texto: 'Respondiste todo. Cuando un cliente acepte y pague, lo verás en «Pedidos recibidos».' };
  }
  if (!total) return { texto: 'Pide el precio de un repuesto desde su página. Es gratis y no te obliga a comprar.', boton: 'Buscar repuestos', destino: 'catalogo' };
  if (sinLeer) return { texto: `Tienes ${plural(sinLeer, 'mensaje nuevo', 'mensajes nuevos')}. Revisa el precio y la entrega antes de aceptar.` };
  if (respondidas) return { texto: 'Compara el precio total con el envío incluido. Si tienes una duda, pregúntale a la tienda antes de pagar.' };
  return { texto: 'Las tiendas están viendo tu consulta. Te avisaremos cuando respondan. Puedes preguntarle a más de una.' };
}

export function consejoPreguntas({ total = 0, pendientes = 0 }, esTienda) {
  if (esTienda) {
    if (!total) return { texto: 'Aquí llegan las dudas sobre tus repuestos. Una buena descripción responde la mayoría antes de que pregunten.' };
    if (pendientes) return { texto: `${plural(pendientes, 'persona espera', 'personas esperan')} tu respuesta para decidir si compra. Con una frase clara basta.`, filtro: 'pending', boton: 'Responder' };
    return { texto: 'Respondiste todo. Tus respuestas ayudan también a los que miran el repuesto después.' };
  }
  if (!total) return { texto: 'Cuando tengas una duda de un repuesto, pregúntale a la tienda desde su página.', boton: 'Buscar repuestos', destino: 'catalogo' };
  if (pendientes) return { texto: 'La tienda aún no responde. Te avisaremos apenas conteste.' };
  return { texto: 'Ya te respondieron todo. Toca una pregunta para volver al repuesto.' };
}

export function consejoChats({ total = 0, sinLeer = 0, conCaso = 0 }, esTienda) {
  if (conCaso) return { texto: `Un mediador está revisando ${plural(conCaso, 'caso', 'casos')}. Entra para ver en qué va.`, filtro: 'EN_MEDIACION', boton: 'Ver cuál' };
  if (sinLeer) return { texto: `Tienes ${plural(sinLeer, 'conversación', 'conversaciones')} sin leer.`, filtro: 'unread', boton: 'Leer' };
  if (!total) return { texto: esTienda ? 'Aquí conversas con quienes ya te compraron. Para preguntas antes de comprar está «Preguntas de clientes».' : 'Aquí conversas con la tienda después de comprar. Elige la compra y escríbele.' };
  return { texto: 'Conversa siempre por aquí: si algo sale mal, lo escrito te respalda.' };
}

export function consejoSoporte({ abiertos = 0, porLeer = 0 }) {
  if (porLeer) return { texto: `Te respondimos en ${plural(porLeer, 'caso', 'casos')}. Revísalo y cuéntanos si quedó resuelto.` };
  if (abiertos) return { texto: `Estamos viendo ${abiertos === 1 ? 'tu caso' : 'tus casos'}. Te avisaremos cuando haya respuesta.` };
  return { texto: 'Cuéntanos qué pasó y te respondemos aquí mismo. Mientras más detalles, más rápido lo resolvemos.' };
}

/* ---------- Repuestos, encargos y fallas ---------- */

export function consejoRepuestos({ total = 0, agotados = 0, pocas = 0, pausados = 0 }) {
  if (!total) return { texto: 'Publica tu primer repuesto. Con una foto, el precio y cuántos tienes ya puedes vender.', boton: 'Publicar', accion: 'publicar' };
  if (agotados) return { texto: `${plural(agotados, 'repuesto se agotó', 'repuestos se agotaron')} y nadie puede comprarlo${agotados === 1 ? '' : 's'}. Actualiza cuántos tienes.`, boton: 'Ver cuáles', filtro: 'out' };
  if (pocas) return { texto: `${plural(pocas, 'repuesto se está acabando', 'repuestos se están acabando')}. Repón antes de perder una venta.`, boton: 'Ver cuáles', filtro: 'low' };
  if (pausados) return { texto: `Tienes ${plural(pausados, 'repuesto en pausa', 'repuestos en pausa')}: nadie lo${pausados === 1 ? '' : 's'} ve hasta que lo${pausados === 1 ? '' : 's'} actives.`, boton: 'Ver cuáles', filtro: 'paused' };
  return { texto: 'Tu catálogo está al día. Los repuestos que dicen para qué autos sirven aparecen en muchas más búsquedas.', boton: 'Publicar otro', accion: 'publicar' };
}

export function consejoEncargos(encargos = []) {
  if (!encargos.length) return { texto: '¿No encuentras un repuesto? Cuéntanos cuál es y las tiendas te mandan su oferta. Es gratis.', boton: 'Encargar repuesto', accion: 'nuevo' };
  const conOfertas = encargos.filter((e) => e.estado === 'ACTIVA' && Number(e.totalCotizaciones) > 0);
  const conPreguntas = encargos.filter((e) => e.estado === 'ACTIVA' && Number(e.preguntasPendientes) > 0);
  const porPagar = encargos.find((e) => Number(e.ofertasAceptadas) > Number(e.ofertasPagadas || 0));
  if (porPagar) return { texto: 'Aceptaste una oferta y falta pagarla. La tienda te guarda el repuesto solo por un tiempo.', encargo: porPagar.id, boton: 'Ver oferta' };
  if (conPreguntas.length) return { texto: 'Una tienda te hizo una pregunta. Respóndela: así la oferta que te llega es la correcta.', encargo: conPreguntas[0].id, boton: 'Responder' };
  if (conOfertas.length) return { texto: `Tienes ${plural(conOfertas.reduce((n, e) => n + Number(e.totalCotizaciones), 0), 'oferta', 'ofertas')} para comparar. Fíjate en la marca, la garantía y la fecha, no solo en el precio.`, encargo: conOfertas[0].id, boton: 'Comparar' };
  if (encargos.some((e) => e.estado === 'ACTIVA')) return { texto: 'Las tiendas ya ven tu encargo. Una foto del repuesto viejo o su código ayudan a que te respondan.' };
  return { texto: 'Ninguno de tus encargos está recibiendo ofertas. Puedes pedir otro cuando quieras.', boton: 'Encargar repuesto', accion: 'nuevo' };
}

export function consejoAtender({ abiertos = 0, sinOfertas = 0 }) {
  if (!abiertos) return { texto: 'Ahora nadie espera ofertas. Vuelve más tarde: cuando alguien pida un repuesto lo verás aquí.' };
  if (sinOfertas) return { texto: `${sinOfertas === 1 ? 'Hay 1 encargo' : `Hay ${sinOfertas} encargos`} donde nadie ha ofertado. Si ofertas primero, tienes más opciones de vender.`, boton: 'Ver cuáles', filtro: 'sinOfertas' };
  return { texto: 'Ofrece solo lo que puedes entregar y di claro el plazo y la garantía: el cliente compara todo, no solo el precio.' };
}

export function consejoOfertas({ ganadas = 0, enCurso = 0, total = 0 }) {
  if (!total) return { texto: 'Aún no mandas ofertas. Hay personas buscando repuestos ahora mismo.', boton: 'Ver encargos', destino: 'buscan' };
  if (ganadas) return { texto: `Aceptaron ${plural(ganadas, 'oferta tuya', 'ofertas tuyas')}. Cuando el cliente pague, te llega el pedido.`, filtro: 'ganadas', boton: 'Ver cuáles' };
  if (enCurso) return { texto: `Tienes ${plural(enCurso, 'oferta esperando', 'ofertas esperando')} respuesta. Mientras tanto puedes bajar el precio o corregir un dato.` };
  return { texto: 'No tienes ofertas en pie. Revisa los encargos nuevos: cambian todos los días.', boton: 'Ver encargos', destino: 'buscan' };
}

export function consejoFallas({ total = 0, respuestas = 0 }, esTaller) {
  if (esTaller) return total
    ? { texto: 'Responde claro y con un precio aproximado: los clientes eligen a quien les explica mejor.' }
    : { texto: 'Aún no respondes fallas. Elige una que conozcas: así te encuentran clientes nuevos.', boton: 'Ver fallas', destino: 'fallas' };
  if (!total) return { texto: '¿Un ruido raro, una luz en el tablero? Cuéntalo aquí y los talleres te dicen qué puede ser.', boton: 'Contar mi falla', accion: 'nuevo' };
  if (respuestas) return { texto: `Los talleres te dieron ${plural(respuestas, 'respuesta', 'respuestas')}. Compara lo que dicen y pide hora con el que te dé más confianza.` };
  return { texto: 'Los talleres ya ven tu falla. Un video con el ruido o la foto del tablero ayudan mucho.' };
}

/* ---------- Taller ---------- */

export function consejoCitas({ porConfirmar = 0, hoy = 0, proximas = 0, sinResultado = 0, total = 0, conCitas = true }, esTaller) {
  if (!esTaller) {
    if (hoy) return { texto: 'Hoy tienes hora en el taller. Llega unos minutos antes; si te atrasas, avísale con un mensaje.' };
    if (proximas > porConfirmar) return { texto: 'Si no puedes ir, cancela o cambia la hora aquí. Se puede hasta 24 horas antes.' };
    if (porConfirmar) return { texto: 'El taller aún no confirma tu hora. Te avisaremos apenas responda.' };
    return { texto: 'No tienes horas por venir. Busca un taller cerca y elige el día que te acomode.', boton: 'Buscar talleres', destino: 'talleres' };
  }
  if (porConfirmar) return { texto: `${plural(porConfirmar, 'persona espera', 'personas esperan')} que confirmes su hora. Mientras antes respondas, menos se te van.`, boton: porConfirmar === 1 ? 'Ver quién' : 'Ver quiénes', filtro: 'pend' };
  if (sinResultado) return { texto: `${plural(sinResultado, 'cita terminó', 'citas terminaron')} sin resultado. Anota qué le hiciste al auto: queda en el historial y tu cliente podrá calificarte.` };
  if (hoy) return { texto: `Hoy recibes ${plural(hoy, 'cliente', 'clientes')}. Revisa qué auto traen para tener todo listo.` };
  if (proximas) return { texto: `Tienes ${plural(proximas, 'cita', 'citas')} por delante y nada pendiente de confirmar.` };
  if (!conCitas) return { texto: 'Con un plan que trae citas en línea, tus clientes reservan su hora desde tu perfil.', boton: 'Ver mi plan', destino: 'diagnostico' };
  return { texto: `${total ? 'No tienes citas por delante' : 'Aún no tienes citas'}. Comparte tu enlace con tus clientes para que te pidan hora en línea.`, boton: 'Invitar clientes', destino: 'invitar_compradores' };
}

/** Espacio de trabajo: `cuantos` por estado (`utils/espacioTrabajo`) y `solicitudes`, las horas por responder. */
export function consejoEspacioTrabajo({ revisar = 0, registrar = 0, llegar = 0, registrado = 0 }, solicitudes = 0) {
  if (registrar) return { texto: `${plural(registrar, 'auto espera', 'autos esperan')} que registres lo que le hiciste. Anótalo: tu cliente lo ve en su Garage y puede calificarte.`, boton: 'Ver cuáles', filtro: 'registrar' };
  if (revisar) return { texto: `Tienes ${plural(revisar, 'auto', 'autos')} en tu taller. Ábrelo y marca las piezas a medida que avanzas: se guarda solo.`, boton: revisar === 1 ? 'Ver el auto' : 'Ver los autos', filtro: 'revisar' };
  if (solicitudes) return { texto: `${plural(solicitudes, 'persona te pide', 'personas te piden')} hora. Cuando la confirmes, su auto aparecerá aquí.`, boton: 'Responder', destino: 'citas_taller' };
  if (llegar) return { texto: `Vienen ${plural(llegar, 'auto', 'autos')}. Revisa qué traen y busca los repuestos antes de que lleguen.`, filtro: 'llegar', boton: 'Ver cuáles' };
  return { texto: registrado ? 'No tienes autos pendientes. Aquí siguen los trabajos que ya registraste.' : 'Aquí trabajarás cada auto que te traigan. Comparte tu enlace para que te pidan hora.', boton: 'Invitar clientes', destino: 'invitar_compradores' };
}

export const consejoClientes = (total) => (total
  ? { texto: `Tienes ${plural(total, 'cliente', 'clientes')}. Si hace meses que uno no viene, escríbele para la próxima mantención.` }
  : { texto: 'Aquí quedará cada persona que te pida hora, con sus autos y sus visitas.', boton: 'Invitar clientes', destino: 'invitar_compradores' });

/** `resumen`: `GET /taller/referidos`. */
export function consejoInvitar({ registrados = 0, paraProximo = 0, diasPorPeriodo = 0 }) {
  if (!registrados) return { texto: 'Parte por los clientes que ya atiendes: muéstrales el código QR en tu taller o mándales el enlace.', boton: 'Compartir mi enlace' };
  return { texto: `${plural(registrados, 'persona creó', 'personas crearon')} su cuenta con tu código. Te ${paraProximo === 1 ? 'falta 1' : `faltan ${paraProximo}`} para ganar ${diasPorPeriodo} días gratis.`, boton: 'Compartir mi enlace' };
}

/** `datos`: `GET /taller/suscripcion`. Los montos y las fechas los dice la vista, no Repuestín. */
export function consejoPlanTaller({ estadoSuscripcion, aprobado }, sinServicios) {
  if (estadoSuscripcion === 'IMPAGA') return { texto: 'Tienes una mensualidad pendiente. Ponte al día para seguir recibiendo citas.' };
  if (estadoSuscripcion === 'PAUSADA') return { texto: 'Tu plan está en pausa porque tu cuenta está desactivada. No se te cobra mientras tanto.' };
  if (['PRUEBA', 'ACTIVA'].includes(estadoSuscripcion)) return sinServicios
    ? { texto: 'Tu plan está activo, pero falta que digas qué servicios haces. Sin eso no apareces en el buscador.' }
    : { texto: 'Tu plan está activo. Aquí ves cuándo es tu próximo cobro y qué has pagado.' };
  return aprobado
    ? { texto: 'Revisa cuánto pagas hoy y cuánto después. Cuando actives tu plan, recibes citas en línea.' }
    : { texto: 'Primero revisamos los documentos de tu taller. Cuando esté acreditado podrás activar tu plan.' };
}

export const consejoFavoritos = (total) => (total
  ? { texto: 'Lo que guardas puede cambiar de precio o agotarse. Si te sirve, no lo dejes para muy tarde.' }
  : { texto: 'Toca el corazón en un repuesto, una tienda o un taller y quedará guardado aquí.', boton: 'Buscar repuestos', destino: 'catalogo' });

/* ---------- Dinero ---------- */

export function consejoRetiros({ disponible = 0, porLiberar = 0, cuentaLista = true, solicitado = false, proximaFecha = '' }) {
  if (!cuentaLista) return { texto: 'Dinos en qué cuenta quieres recibir tu dinero. Sin eso no podemos depositarte.', boton: 'Agregar mi banco', accion: 'banco' };
  if (disponible > 0) return { texto: `Ya puedes retirar ${dinero(disponible)}. Pídelo ahora y te lo depositamos el jueves.` };
  if (solicitado) return { texto: 'Tu retiro ya está pedido. Los depósitos se hacen los jueves.' };
  if (porLiberar > 0) return { texto: `${dinero(porLiberar)} se liberan pronto${proximaFecha ? `: lo primero, el ${proximaFecha}` : ''}. No tienes que hacer nada.` };
  return { texto: 'Cuando termines una venta, tu dinero aparece aquí.' };
}
