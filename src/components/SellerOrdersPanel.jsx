import React, { useEffect, useMemo, useState } from 'react';
import { Banknote, CheckCircle2, ClipboardCheck, Lock, PackageCheck, PackageOpen, ShieldAlert, ShoppingBag, Truck, XCircle } from 'lucide-react';
import { Aviso, BarraBuscar, Cargando, Contadores, Elegir, ErrorVista, FiltroOpciones, SinResultados, Vacio, VistaPerfil } from './vista';
import { consejoVentas } from '../utils/consejosPerfil';
import OrderCard from './OrderCard';
import usePagedList, { recentOrdersNote } from '../hooks/usePagedList';
import { useRestoredState } from '../routes/useRestoredState';
import { useScrollMemory } from '../routes/useScrollMemory';
import ListPager from './ListPager';
import { getSellerBalanceApi, getSellerWithdrawalDetailApi, getSellerWithdrawalsApi } from '../services/api';

const STATUS_FILTERS = [
  { value: 'pending', label: 'Por confirmar', icono: ClipboardCheck, tono: 'ambar' },
  { value: 'preparing', label: 'Por entregar', icono: PackageOpen, tono: 'ambar' },
  { value: 'sent', label: 'En camino', icono: Truck, tono: 'azul' },
  { value: 'received', label: 'Recibidos', icono: PackageCheck, tono: 'verde' },
  { value: 'finished', label: 'Terminados', icono: CheckCircle2, tono: 'verde' },
  { value: 'mediation', label: 'En mediación', icono: ShieldAlert, tono: 'morado' },
  { value: 'cancelled', label: 'Cancelados', icono: XCircle, tono: 'gris' },
];

const SOURCE_FILTERS = [
  { id: 'cart', texto: 'Compra directa' },
  { id: 'quote', texto: 'Cotización' },
  { id: 'auction', texto: 'Encargo' },
];

const DATE_FILTERS = [
  { id: 'all', texto: 'Cualquier fecha' },
  { id: 'today', texto: 'Hoy' },
  { id: 'week', texto: 'Últimos 7 días' },
  { id: 'month', texto: 'Últimos 30 días' },
];

function normalizeText(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function canonicalStatus(order) {
  const status = String(order?.estado || order?.status || '').toUpperCase();
  if (status === 'PENDIENTE' || status === 'PAGADO' || status === 'PENDING') return 'pending';
  if (status === 'EN_PREPARACION' || status === 'PREPARING') return 'preparing';
  if (status === 'ENVIADO' || status === 'SENT') return 'sent';
  if (status === 'ENTREGADO' || status === 'RECEIVED') return 'received';
  if (status === 'FINALIZADO' || status === 'FINISHED') return 'finished';
  if (status === 'EN_MEDIACION' || status === 'MEDIATION') return 'mediation';
  if (status === 'CANCELADO' || status === 'CANCELLED') return 'cancelled';
  return status.toLowerCase();
}

function canonicalSource(order) {
  const source = String(order?.source || order?.origen || '').toLowerCase();
  if (source === 'auction' || source === 'subasta') return 'auction';
  return source === 'quote' || source.includes('cotiz') || order?.quoteChatId ? 'quote' : 'cart';
}

function matchesDate(createdAt, filter) {
  if (filter === 'all') return true;
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return false;
  const now = new Date();
  if (filter === 'today') return date.toDateString() === now.toDateString();
  const elapsed = now.getTime() - date.getTime();
  return elapsed >= 0 && elapsed <= (filter === 'week' ? 7 : 30) * 24 * 60 * 60 * 1000;
}

function toggleValue(values, value) {
  return values.includes(value) ? values.filter((current) => current !== value) : [...values, value];
}

function searchableOrderText(order) {
  const items = Array.isArray(order?.items) ? order.items : [];
  return [
    // O72: el numero publico, con y sin espacios, para que se encuentre como se escriba.
    order?.numeroPedido, order?.numeroPedidoFormato, String(order?.numeroPedido || '').replace(/-/g, ''),
    order?.compradorNombre, order?.buyerName, order?.deliveryTerms,
    order?.tipoEnvio, canonicalSource(order), canonicalStatus(order),
    ...items.flatMap((item) => [
      item?.nombre, item?.name, item?.productName, item?.marca, item?.brand,
      item?.productBrand, item?.sku, item?.categoria, item?.category,
    ]),
  ].filter(Boolean).join(' ');
}

function formatCLP(value) {
  return `$${Number(value || 0).toLocaleString('es-CL')}`;
}

// `readOnly` = tienda bloqueada. Los pedidos se siguen viendo (el vendedor necesita
// saber que dejo pendiente), pero no se puede avanzar ninguno: el backend rechaza el
// despacho en `PedidoEnvioSupport` y el boton solo produciria un error.
// `initialStatuses`: filtro con que se abre desde "Por despachar" del Resumen (U6).
export default function SellerOrdersPanel({ orders = [], loading, error, onReintentar, onIr, sellerId, onSelectOrder, onUpdateStatus, onRegisterSaleReceipt, readOnly = false, initialStatuses }) {
  // Filtros y pagina se recuperan al volver del detalle de un pedido (la lista se desmonta al abrirlo).
  const viewId = 'pedidos-vendedor';
  const [searchQuery, setSearchQuery] = useRestoredState(viewId, 'searchQuery', '');
  const [statuses, setStatuses] = useRestoredState(viewId, 'statuses', () => (Array.isArray(initialStatuses) ? initialStatuses : []));
  const [sources, setSources] = useRestoredState(viewId, 'sources', []);
  const [dateFilter, setDateFilter] = useRestoredState(viewId, 'dateFilter', 'all');
  const [sortBy, setSortBy] = useRestoredState(viewId, 'sortBy', 'newest');
  const [withdrawalDatesByOrder, setWithdrawalDatesByOrder] = useState({});

  useEffect(() => {
    if (!sellerId) return;
    let cancelled = false;
    getSellerWithdrawalsApi(sellerId)
      .then((withdrawals) => Promise.all((Array.isArray(withdrawals) ? withdrawals : [])
        .filter((withdrawal) => String(withdrawal.estado || '').toUpperCase() === 'SOLICITADO')
        .map((withdrawal) => getSellerWithdrawalDetailApi(sellerId, withdrawal.retiroId))))
      .then((details) => {
        if (cancelled) return;
        setWithdrawalDatesByOrder(Object.fromEntries(details.flatMap((withdrawal) =>
          (withdrawal?.pedidos || []).map((order) => [String(order.pedidoId), withdrawal.fechaEfectiva]))));
      })
      .catch(() => { if (!cancelled) setWithdrawalDatesByOrder({}); });
    return () => { cancelled = true; };
  }, [sellerId]);

  // U3: lo que se puede retirar hoy sale del backend; antes se sumaba aqui todo lo pagado.
  const [balance, setBalance] = useState(null);
  useEffect(() => {
    if (!sellerId) return;
    let cancelled = false;
    getSellerBalanceApi(sellerId)
      .then((data) => { if (!cancelled) setBalance(data || null); })
      .catch(() => { if (!cancelled) setBalance(null); });
    return () => { cancelled = true; };
  }, [sellerId]);

  const visibleOrders = useMemo(() => {
    const query = normalizeText(searchQuery);
    return orders.filter((order) => {
      if (query && !normalizeText(searchableOrderText(order)).includes(query)) return false;
      if (statuses.length && !statuses.includes(canonicalStatus(order))) return false;
      if (sources.length && !sources.includes(canonicalSource(order))) return false;
      return matchesDate(order.createdAt || order.fecha, dateFilter);
    }).sort((left, right) => {
      const leftTime = new Date(left.createdAt || left.fecha || 0).getTime();
      const rightTime = new Date(right.createdAt || right.fecha || 0).getTime();
      return sortBy === 'newest' ? rightTime - leftTime : leftTime - rightTime;
    });
  }, [dateFilter, orders, searchQuery, sortBy, sources, statuses]);
  const { pageItems, pagerProps } = usePagedList(visibleOrders, JSON.stringify([searchQuery, statuses, sources, dateFilter, sortBy]), undefined, viewId);
  useScrollMemory(orders.length > 0);

  const clearFilters = () => {
    setSearchQuery('');
    setStatuses([]);
    setSources([]);
    setDateFilter('all');
  };
  const cuantos = (estado) => orders.filter((order) => canonicalStatus(order) === estado).length;
  // El contador muestra un estado a la vez; con varios elegidos (aviso del Resumen) ninguno queda marcado.
  const elegido = statuses.length === 1 ? statuses[0] : statuses.length ? null : 'all';
  const consejo = loading && !orders.length ? null : consejoVentas(orders, { soloLectura: readOnly });
  const disponible = balance ? Math.max(0, Number(balance.disponible || 0)) : null;
  const porLiberar = balance ? Number(balance?.retenido || 0) : 0;

  return (
    <VistaPerfil vista="pedidos" icono={ShoppingBag} consejo={consejo && { ...consejo, alTocar: () => { if (consejo.destino) onIr?.(consejo.destino); else { clearFilters(); setStatuses([consejo.filtro]); } } }}>
      {readOnly && <Aviso tono="ambar" icono={Lock} titulo="Solo puedes mirar">Mientras tu tienda esté bloqueada puedes revisar tus pedidos, pero no despacharlos ni cambiarles el estado.</Aviso>}
      {loading && !orders.length ? <Cargando texto="Cargando tus pedidos…" /> : error && !orders.length ? <ErrorVista onReintentar={onReintentar} /> : !orders.length ? (
        <Vacio icono={ShoppingBag} titulo="Aún no te compran" accion={onIr && <button type="button" className="vp-boton" onClick={() => onIr('productos')}>Revisar mis repuestos</button>}>
          Cuando alguien pague un repuesto tuyo, aquí verás quién es y qué tienes que enviar.
        </Vacio>
      ) : (
        <>
          <Contadores activo={elegido} onElegir={(id) => setStatuses(id === 'all' ? [] : [id])} items={[
            { id: 'all', valor: orders.length, texto: 'Todos', icono: ShoppingBag },
            ...STATUS_FILTERS.filter(({ value }) => ['pending', 'preparing', 'sent'].includes(value) || value === elegido || cuantos(value) > 0)
              .map(({ value, label, icono, tono }) => ({ id: value, valor: cuantos(value), texto: label, icono, tono })),
          ]} />
          {balance && (
            <Aviso tono="verde" icono={Banknote} titulo={`Puedes retirar ${formatCLP(disponible)}`} accion={onIr && <button type="button" className="vp-boton is-suave" onClick={() => onIr('retiros')}>Retirar dinero</button>}>
              {[Number(balance.enCurso) > 0 && `En ventas sin terminar: ${formatCLP(Number(balance.enCurso))}`, porLiberar > 0 && `Se libera pronto: ${formatCLP(porLiberar)}`, `Ya retiraste: ${formatCLP(balance.retirado)}`, Number(balance.cargos || 0) < 0 && `Cargos: -${formatCLP(Math.abs(Number(balance.cargos)))}`].filter(Boolean).join(' · ')}
            </Aviso>
          )}
          <BarraBuscar valor={searchQuery} onCambio={setSearchQuery} placeholder="Busca por cliente, repuesto o número" activos={sources.length + (dateFilter === 'all' ? 0 : 1)} onLimpiar={() => { setSources([]); setDateFilter('all'); }}
            filtros={(
              <>
                <FiltroOpciones titulo="Cuándo te compraron" opciones={DATE_FILTERS} elegidas={dateFilter} onElegir={setDateFilter} />
                <FiltroOpciones titulo="Cómo llegó la venta" opciones={SOURCE_FILTERS} elegidas={sources} onElegir={(value) => setSources((current) => toggleValue(current, value))} />
              </>
            )}>
            <Elegir etiqueta="Orden" valor={sortBy} opciones={[{ id: 'newest', texto: 'Más nuevos' }, { id: 'oldest', texto: 'Más antiguos' }]} onCambio={setSortBy} />
          </BarraBuscar>
          {!visibleOrders.length ? <SinResultados que="pedidos" onLimpiar={clearFilters} /> : (
            <>
              <div className="vp-lista is-doble">
                {pageItems.map((order) => <OrderCard key={order.id} order={order} mode="seller" withdrawalDate={withdrawalDatesByOrder[String(order.id)]} onSelectOrder={onSelectOrder} onUpdateStatus={readOnly ? undefined : onUpdateStatus} onRegisterSaleReceipt={readOnly ? undefined : onRegisterSaleReceipt} />)}
              </div>
              <ListPager pagerProps={pagerProps} itemLabel="pedidos" note={recentOrdersNote(orders.length)} />
            </>
          )}
        </>
      )}
    </VistaPerfil>
  );
}
