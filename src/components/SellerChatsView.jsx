import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, CheckCircle2, Loader2, Lock, MailOpen, MessageCircle, MessageSquare, MessagesSquare, Package, PenLine,
  Shield, ShieldCheck, ShoppingCart, Users,
} from 'lucide-react';
import { getBuyerOrdersApi, getMySellerChatsApi, getSellerOrdersApi, resolveMediaUrl, startSellerChatApi } from '../services/api';
import { orderAllowsChat } from '../data/orderStatusFlow';
import { mediatorWindowForOrder } from '../data/mediationStatus';
import { orderDisplayCode } from '../data/orderIdentity';
import { consejoChats } from '../utils/consejosPerfil';
import MediationCaseView from './MediationCaseView';
import { FotoVista, Aviso, BarraBuscar, Cargando, Contadores, ErrorVista, Estado, Ficha, HojaVista, Palabra, SinResultados, Vacio, VistaPerfil, usePerfil } from './vista';
import { SinLeer, fechaCorta, fechaHora } from './conversacion/Conversacion';

/**
 * «Chats con tiendas» (comprador) y «Chats con clientes» (tienda): conversaciones de una compra ya pagada. Elegir una
 * compra crea el chat con `POST chat-vendedor` ANTES de abrirlo (el GET responde 404 si la conversación no existe). La
 * conversación con su mediador es `MediationCaseView`.
 */

const RECEIVED_ORDER_STATES = new Set(['ENTREGADO', 'RECIBIDO', 'RECEIVED', 'FINALIZADO', 'FINISHED', 'EN_MEDIACION', 'MEDIATION']);

function pedidoYaRecibido(estadoPedido) {
  return RECEIVED_ORDER_STATES.has(String(estadoPedido || '').trim().toUpperCase());
}

function toList(res) {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.content)) return res.content;
  return [];
}

const MEDIACION = {
  EN_MEDIACION: { texto: 'En mediación', tono: 'morado', icono: Users },
  RESUELTA: { texto: 'Reclamo resuelto', tono: 'verde', icono: CheckCircle2 },
  CERRADA: { texto: 'Reclamo cerrado', tono: 'gris', icono: Lock },
};

const PEDIDO = {
  PENDIENTE: 'Pendiente', PAGADO: 'Pendiente', EN_PREPARACION: 'En preparación', ENVIADO: 'Enviado', ENTREGADO: 'Recibido', RECIBIDO: 'Recibido',
  FINALIZADO: 'Finalizado', EN_MEDIACION: 'En mediación', CANCELADO: 'Cancelado',
};

/** Qué pasa con el mediador en esta conversación, contado a quien la mira. */
function ayudaMediador(chat, comprador) {
  if (chat.estadoMediacion === 'EN_MEDIACION') return { tono: 'morado', Icono: Users, titulo: 'Un mediador está revisando el caso', texto: 'Una persona de RepuesTop revisa lo que mandaron ambas partes. Te avisaremos cuando haya una resolución.' };
  if (chat.estadoMediacion === 'RESUELTA') return { tono: 'verde', Icono: CheckCircle2, titulo: 'La mediación terminó', texto: 'El mediador cerró el caso con una resolución. La encuentras dentro de la conversación.' };
  if (chat.estadoMediacion === 'CERRADA') return { tono: 'gris', Icono: Lock, titulo: 'La mediación se cerró', texto: 'La conversación queda disponible solo para leerla.' };
  if (chat.mediadorDisponible) {
    const hasta = chat.fechaLimiteMediador ? ` hasta el ${fechaCorta(chat.fechaLimiteMediador)}` : '';
    return { tono: 'verde', Icono: ShieldCheck, titulo: `Se puede pedir un mediador${hasta}`, texto: comprador ? 'Si no llegan a un acuerdo con la tienda, pídelo desde la conversación. Tienes 10 días corridos desde que recibiste el pedido.' : 'Si no llegan a un acuerdo, tú o el cliente pueden pedirlo desde la conversación. Son 10 días corridos desde que el cliente recibió el pedido.' };
  }
  if (!pedidoYaRecibido(chat.estadoPedido)) return { tono: 'azul', Icono: Shield, titulo: 'El mediador se puede pedir después de la entrega', texto: comprador ? 'Cuando recibas el repuesto tendrás 10 días corridos para pedirlo desde la conversación.' : 'Cuando el cliente reciba el repuesto, tú o él tendrán 10 días corridos para pedirlo desde la conversación.' };
  return { tono: 'gris', Icono: Lock, titulo: 'Ya pasó el plazo para pedir un mediador', texto: comprador ? 'Eran 10 días corridos desde que recibiste el pedido. Puedes seguir conversando con la tienda y marcar el caso como resuelto cuando lleguen a un acuerdo.' : 'Eran 10 días corridos desde que el cliente recibió el pedido. Puedes seguir conversando; cuando lleguen a un acuerdo, el cliente marca el caso como resuelto.' };
}

function ChatFicha({ chat, isSellerMode, onOpen, onAyuda }) {
  const caso = MEDIACION[chat.estadoMediacion];
  // La otra parte es una tienda cuando el usuario es el comprador de ese pedido.
  const comprador = chat.viewerEsComprador == null ? !isSellerMode : chat.viewerEsComprador;
  const ayuda = ayudaMediador(chat, comprador);
  const pedido = PEDIDO[String(chat.estadoPedido || '').trim().toUpperCase()];
  const abrir = () => onOpen(chat.orderId, chat.proveedorId);
  return (
    <Ficha
      className="vc-ficha" icono={Package} foto={resolveMediaUrl(chat.productoFotoUrl) || undefined} tono={chat.estadoMediacion === 'EN_MEDIACION' ? 'morado' : undefined} onAbrir={abrir}
      arriba={[chat.productoNombre && chat.codigoPedido && `Pedido ${chat.codigoPedido}`, fechaHora(chat.ultimoMensajeAt)].filter(Boolean).join(' · ')}
      titulo={chat.contraparteNombre || (comprador ? 'Tienda' : 'Cliente')}
      datos={[chat.productoNombre ?? `Pedido ${chat.codigoPedido || ''}`, pedido && pedido !== caso?.texto && `El pedido está: ${pedido.toLowerCase()}`]}
      estado={<>{chat.noLeidos > 0 && <SinLeer cuantos={chat.noLeidos} />}{caso && <Estado tono={caso.tono} icono={caso.icono}>{caso.texto}</Estado>}</>}
      acciones={(
        <>
          <button type="button" className={`vp-boton ${chat.noLeidos > 0 ? '' : 'is-suave'}`} onClick={abrir}>{chat.noLeidos > 0 ? 'Leer' : 'Abrir conversación'} <ArrowRight size={17} aria-hidden="true" /></button>
          <button type="button" className="vp-enlace" onClick={() => onAyuda(ayuda)}><ayuda.Icono size={17} aria-hidden="true" /> {caso ? 'Sobre la mediación' : '¿Puedo pedir un mediador?'}</button>
        </>
      )}
    >
      <p className="vc-ultimo"><MessageSquare size={16} aria-hidden="true" /><span>{chat.ultimoMensaje?.trim() || 'Aún no hay mensajes'}</span></p>
    </Ficha>
  );
}

/** Una compra o venta sobre la que se puede empezar a conversar. */
function OpcionCompra({ entry, abriendo, onPick }) {
  const mediador = mediatorWindowForOrder(entry.order);
  const foto = resolveMediaUrl(entry.photo);
  return (
    <li>
      <button type="button" className="vc-opcion" disabled={abriendo} aria-busy={abriendo} aria-label={`Escribir a ${entry.counterpartName} por ${entry.productName}`} onClick={() => onPick(entry)}>
        <span className="vp-ficha-foto"><FotoVista src={foto} icono={Package} /></span>
        <span>
          <strong>{entry.productName}</strong>
          <small>{entry.counterpartName}</small>
          <small>Pedido {entry.orderCode}{entry.orderDate && ` · ${fechaCorta(entry.orderDate)}`}</small>
          {mediador.available && <small>Se puede pedir un mediador hasta el {fechaCorta(mediador.limit)}</small>}
        </span>
        {abriendo ? <Loader2 size={20} className="spin-icon" aria-hidden="true" /> : <MessageCircle size={20} aria-hidden="true" />}
      </button>
    </li>
  );
}

export default function SellerChatsView({ user, mode = 'buyer', orders: initialOrders }) {
  const userId = user?.userId || user?.id;
  const sellerId = user?.sellerId || user?.proveedorId || user?.tiendaId || user?.userId || user?.id;
  const isSellerMode = mode === 'seller';
  const rol = isSellerMode ? 'vendedor' : 'comprador';

  const [chats, setChats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [orders, setOrders] = useState(Array.isArray(initialOrders) ? initialOrders : []);
  const [filter, setFilter] = useState('all');
  const [buscar, setBuscar] = useState('');
  const [ayuda, setAyuda] = useState(null);
  const perfil = usePerfil();
  const [pickerOpen, setPickerOpen] = useState(false);
  // Fila del picker cuyo chat se está creando (spinner y sin doble clic).
  const [startingKey, setStartingKey] = useState(null);
  const [startChatError, setStartChatError] = useState('');

  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const openCaseId = searchParams.get('caso');
  const openCaseTienda = searchParams.get('tienda');
  const openCaseTab = searchParams.get('pestana') === 'mediador' ? 'mediator' : 'chat';
  // Viene del checklist del vendedor ("Avisar al comprador"): un mensaje ya armado para no
  // obligarlo a copiar y pegar. Por `state`, no por query param, para no dejarlo en la URL.
  const openCaseDraftMessage = location.state?.draftMessage || '';
  const openCase = (orderId, proveedorId) => {
    const next = new URLSearchParams(searchParams);
    next.set('caso', String(orderId));
    if (proveedorId) next.set('tienda', String(proveedorId)); else next.delete('tienda');
    setSearchParams(next);
  };
  const closeCase = () => {
    // Volver regresa exactamente a donde se abrio el chat: la bandeja (abrir un caso agrega una
    // entrada al historial) o la vista de origen (detalle del pedido, tarjeta). Asi tampoco se
    // acumulan entradas y el "atras" del navegador no reabre el chat.
    if (location.key && location.key !== 'default') { navigate(-1); return; }
    // Entrada directa por enlace: se vuelve al origen declarado o se cierra el caso en la bandeja.
    const from = location.state?.from;
    if (from && from !== `${location.pathname}${location.search}`) { navigate(from); return; }
    const next = new URLSearchParams(searchParams);
    next.delete('caso');
    next.delete('tienda');
    next.delete('pestana');
    setSearchParams(next, { replace: true });
  };

  const load = useCallback(async () => {
    if (!userId) { setLoading(false); return; }
    setLoading(true);
    setError('');
    try {
      const res = await getMySellerChatsApi(userId, rol);
      setChats(toList(res));
    } catch (requestError) {
      setError(requestError.message || 'No se pudieron cargar tus conversaciones.');
    } finally {
      setLoading(false);
    }
  }, [userId, rol]);

  useEffect(() => { load(); }, [load]);

  // Si llegan initialOrders desde props, sincronizar
  useEffect(() => {
    if (Array.isArray(initialOrders)) setOrders(initialOrders);
  }, [initialOrders]);

  // Si no se pasaron órdenes desde props, cargarlas según el rol
  useEffect(() => {
    if (Array.isArray(initialOrders)) return undefined;
    let active = true;
    const fetchOrders = isSellerMode
      ? (sellerId ? getSellerOrdersApi(sellerId) : Promise.resolve([]))
      : (userId ? getBuyerOrdersApi(userId) : Promise.resolve([]));
    fetchOrders
      .then((res) => { if (active) setOrders(toList(res)); })
      .catch(() => { if (active) setOrders([]); });
    return () => { active = false; };
  }, [initialOrders, isSellerMode, sellerId, userId]);

  // Chats ya iniciados, por (pedido, tienda). Para pedidos de una sola tienda el
  // proveedorId puede venir null; se indexa también por pedido a secas.
  const startedKeys = useMemo(() => {
    const set = new Set();
    for (const c of chats) {
      set.add(`o:${c.orderId}`);
      if (c.proveedorId) set.add(`o:${c.orderId}:s:${c.proveedorId}`);
    }
    return set;
  }, [chats]);

  // El picker muestra un producto por tienda de cada compra SIN chat iniciado con esa
  // tienda, de la más nueva a la más antigua. Solo pedidos con el pago aprobado y no
  // cancelados (`orderAllowsChat`): el chat postventa nace con la venta, igual que en la app
  // y en el backend.
  const pickableEntries = useMemo(() => {
    const rows = [];
    const sorted = [...orders].sort((a, b) => new Date(b.createdAt || b.fecha || 0) - new Date(a.createdAt || a.fecha || 0));
    for (const order of sorted) {
      if (!order) continue;
      const orderStatus = order.estado || order.status;
      if (!orderAllowsChat(orderStatus)) continue;
      const subOrders = Array.isArray(order.subordenes) ? order.subordenes : [];
      const subOrderByStore = new Map(subOrders.map((sub) => [String(sub.proveedorId), sub]));
      const items = Array.isArray(order.items) ? order.items : [];
      const bySeller = new Map();
      for (const item of items) {
        if (String(item.estado || '').toUpperCase() === 'CANCELADO') continue;
        const sid = item.proveedorId != null ? String(item.proveedorId) : '';
        if (bySeller.has(sid)) continue;
        bySeller.set(sid, {
          counterpartName: isSellerMode
            ? (order.compradorNombre || 'Cliente')
            : (item.proveedorNombre || subOrderByStore.get(sid)?.nombreTienda || order.proveedorNombre || 'Tienda'),
          productName: item.nombre || item.productName || 'Producto del pedido',
          photo: item.imagenUrl || item.fotoUrl || item.imageUrl || null,
        });
      }
      if (bySeller.size === 0) {
        // Respaldo para pedidos sin array explícito de items.
        bySeller.set('', {
          counterpartName: isSellerMode ? (order.compradorNombre || 'Cliente') : (order.proveedorNombre || 'Tienda'),
          productName: `Pedido ${orderDisplayCode(order, isSellerMode ? 'seller' : 'buyer')}`,
          photo: null,
        });
      }
      const multi = bySeller.size > 1;
      for (const [sid, info] of bySeller) {
        // Para el comprador, en un carrito de varias tiendas, la subórden cancelada o sin pagar
        // no ofrece chat (el vendedor ya recibe el pedido acotado a su tienda).
        if (!isSellerMode && multi && sid && !orderAllowsChat(subOrderByStore.get(sid)?.estado ?? orderStatus)) continue;
        const started = multi
          ? startedKeys.has(`o:${order.id}:s:${sid}`)
          : startedKeys.has(`o:${order.id}`);
        if (started) continue;
        rows.push({
          key: `${order.id}:${sid || '_'}`,
          order,
          orderId: order.id,
          orderCode: orderDisplayCode(order, isSellerMode ? 'seller' : 'buyer'),
          orderDate: order.createdAt || order.fecha,
          proveedorId: multi && sid ? Number(sid) : (isSellerMode ? Number(sellerId) : (sid ? Number(sid) : null)),
          counterpartName: info.counterpartName,
          productName: info.productName,
          photo: info.photo,
        });
      }
    }
    return rows;
  }, [orders, startedKeys, isSellerMode, sellerId]);

  // Hay pedidos, pero ninguno con el pago aprobado: el picker lo dice en vez de parecer vacío.
  const noneEligible = orders.length > 0 && !orders.some((o) => orderAllowsChat(o?.estado || o?.status));

  const pickEntry = async (entry) => {
    if (startingKey) return;
    setStartingKey(entry.key);
    setStartChatError('');
    try {
      // Crea (o retoma) la conversación ANTES de abrirla: así el chat se abre con la
      // contraparte y el compositor listos.
      await startSellerChatApi(entry.orderId, entry.proveedorId);
      await load();
      setPickerOpen(false);
      openCase(entry.orderId, entry.proveedorId);
    } catch (err) {
      setStartChatError(err.message || 'No se pudo abrir el chat.');
    } finally {
      setStartingKey(null);
    }
  };

  // Respaldo del filtro por rol del backend.
  const wantsBuyer = !isSellerMode;
  const visibleChats = useMemo(
    () => chats
      .filter((chat) => chat.viewerEsComprador == null || chat.viewerEsComprador === wantsBuyer)
      .sort((a, b) => new Date(b.ultimoMensajeAt || 0) - new Date(a.ultimoMensajeAt || 0)),
    [chats, wantsBuyer]
  );
  const cuentas = {
    all: visibleChats.length, unread: visibleChats.filter((c) => c.noLeidos > 0).length,
    EN_MEDIACION: visibleChats.filter((c) => c.estadoMediacion === 'EN_MEDIACION').length, chat: visibleChats.filter((c) => c.estadoMediacion == null).length,
  };
  const texto = buscar.trim().toLowerCase();
  const filteredChats = visibleChats.filter((c) => {
    if (filter === 'chat' && c.estadoMediacion != null) return false;
    if (filter === 'unread' && !(c.noLeidos > 0)) return false;
    if (filter === 'EN_MEDIACION' && c.estadoMediacion !== 'EN_MEDIACION') return false;
    return !texto || [c.contraparteNombre, c.productoNombre, c.codigoPedido, c.ultimoMensaje].some((valor) => String(valor || '').toLowerCase().includes(texto));
  });

  const otro = isSellerMode ? 'cliente' : 'tienda';
  const pickerEmptyText = orders.length === 0
    ? (isSellerMode ? 'Cuando alguien te compre, podrás escribirle desde aquí.' : 'Cuando compres un repuesto, podrás escribirle a la tienda desde aquí.')
    : noneEligible
      ? (isSellerMode ? 'Podrás escribirle al cliente cuando su pago esté aprobado.' : 'Podrás escribirle a la tienda cuando tu pago esté aprobado.')
      : (isSellerMode ? 'Ya tienes una conversación por cada venta. Búscala en la lista.' : 'Ya tienes una conversación por cada compra. Búscala en la lista.');
  const elegir = () => { setStartChatError(''); setPickerOpen(true); };
  const primeraVez = loading && chats.length === 0;
  const consejo = primeraVez || error ? null : consejoChats({ total: cuentas.all, sinLeer: cuentas.unread, conCaso: cuentas.EN_MEDIACION }, isSellerMode);

  return (
    <VistaPerfil
      vista={isSellerMode ? 'chats_compradores' : 'chats_vendedor'} perfil={!isSellerMode && perfil === 'seller' ? 'buyer' : undefined} icono={MessagesSquare}
      consejo={consejo && { ...consejo, alTocar: () => setFilter(consejo.filtro) }}
      accion={<button type="button" className="vp-boton" onClick={elegir}><PenLine size={18} aria-hidden="true" /> {isSellerMode ? 'Escribir a un cliente' : 'Escribir a una tienda'}</button>}
    >
      {primeraVez ? <Cargando texto="Cargando tus conversaciones…" /> : error && chats.length === 0 ? <ErrorVista onReintentar={load}>{error}</ErrorVista> : cuentas.all === 0 ? (
        <Vacio icono={MessagesSquare} titulo={isSellerMode ? 'Aún no conversas con clientes' : 'Aún no conversas con tiendas'} accion={pickableEntries.length > 0 && <button type="button" className="vp-boton" onClick={elegir}>{isSellerMode ? 'Elegir una venta' : 'Elegir una compra'}</button>}>
          {pickableEntries.length > 0 ? (isSellerMode ? 'Elige una venta y escríbele a quien te compró.' : 'Elige una compra y escríbele a la tienda.') : pickerEmptyText}
        </Vacio>
      ) : (
        <>
          <Contadores
            activo={filter} onElegir={setFilter} etiqueta="Filtrar conversaciones"
            items={[
              { id: 'unread', valor: cuentas.unread, texto: 'Sin leer', icono: MailOpen, tono: 'rojo' },
              { id: 'EN_MEDIACION', valor: cuentas.EN_MEDIACION, texto: 'En mediación', icono: Users, tono: 'morado' },
              { id: 'chat', valor: cuentas.chat, texto: 'Sin reclamo', icono: MessageSquare, tono: 'azul' },
              { id: 'all', valor: cuentas.all, texto: 'Todas', icono: MessagesSquare, tono: 'gris' },
            ]}
          />
          <BarraBuscar valor={buscar} onCambio={setBuscar} placeholder={`Busca por ${otro}, repuesto o pedido`} />
          {error && <Aviso tono="rojo" icono={AlertTriangle}>{error}</Aviso>}
          {filteredChats.length === 0 ? <SinResultados que="conversaciones" onLimpiar={() => { setFilter('all'); setBuscar(''); }} /> : (
            <div className="vp-lista is-doble">
              {filteredChats.map((chat) => <ChatFicha key={chat.conversationId || `${chat.orderId}-${chat.proveedorId || ''}`} chat={chat} isSellerMode={isSellerMode} onOpen={openCase} onAyuda={setAyuda} />)}
            </div>
          )}
        </>
      )}
      <p className="vc-privado"><ShieldCheck size={18} aria-hidden="true" /><span>El soporte, los reclamos y la <Palabra id="mediacion">mediación</Palabra> de RepuesTop solo cubren compras pagadas dentro de RepuesTop.</span></p>

      {pickerOpen && (
        <HojaVista titulo={isSellerMode ? '¿Por qué venta quieres escribir?' : '¿Por qué compra quieres escribir?'} bajada={isSellerMode ? 'Se abre la conversación con quien te compró.' : 'Se abre la conversación con la tienda que te vendió.'} fijo={Boolean(startingKey)} onCerrar={() => setPickerOpen(false)}>
          {startChatError && <Aviso tono="rojo" icono={AlertTriangle}>{startChatError}</Aviso>}
          {pickableEntries.length === 0 ? <Vacio icono={ShoppingCart} titulo="No hay nada que elegir">{pickerEmptyText}</Vacio> : (
            <ul className="vp-lista">{pickableEntries.map((entry) => <OpcionCompra key={entry.key} entry={entry} abriendo={startingKey === entry.key} onPick={(picked) => void pickEntry(picked)} />)}</ul>
          )}
        </HojaVista>
      )}
      {ayuda && (
        <HojaVista titulo="El mediador de RepuesTop" bajada="Una persona de RepuesTop que ayuda cuando no hay acuerdo." onCerrar={() => setAyuda(null)} pie={<button type="button" className="vp-boton" onClick={() => setAyuda(null)}>Entendido</button>}>
          <Aviso tono={ayuda.tono} icono={ayuda.Icono} titulo={ayuda.titulo}>{ayuda.texto}</Aviso>
        </HojaVista>
      )}
      {openCaseId && (
        <MediationCaseView
          key={`${openCaseId}-${openCaseTienda || ''}`}
          pedidoId={openCaseId}
          proveedorId={openCaseTienda || undefined}
          user={user}
          mode={mode}
          initialDraft={openCaseDraftMessage}
          initialTab={openCaseTab}
          onClose={closeCase}
          onChanged={load}
        />
      )}
    </VistaPerfil>
  );
}
