import React, { useMemo } from 'react';
import { CheckCircle2, CreditCard, PackageCheck, ShieldAlert, ShoppingBag, Truck, XCircle } from 'lucide-react';
import OrderCard from './OrderCard';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '../routes/paths';
import { consejoCompras } from '../utils/consejosPerfil';
import { BarraBuscar, Cargando, Contadores, Elegir, ErrorVista, FiltroOpciones, SinResultados, Vacio, VistaPerfil } from './vista';
import usePagedList, { recentOrdersNote } from '../hooks/usePagedList';
import { useRestoredState } from '../routes/useRestoredState';
import { useScrollMemory } from '../routes/useScrollMemory';
import ListPager from './ListPager';
import { orderDisplayCode } from '../data/orderIdentity';
import { buyerClaimState, normalizeOrderStatus } from '../data/orderStatusFlow';

/**
 * Lista de compras del comprador con busqueda, filtros y orden. La app los tiene en
 * `app/(buyer)/orders.tsx`; en la web era solo una grilla y encontrar un pedido entre muchos
 * obligaba a recorrerlos todos.
 */
const STATUS_FILTERS = [
  { key: 'all', label: 'Todas', icono: ShoppingBag, tono: 'azul' },
  { key: 'pending', label: 'Por pagar', icono: CreditCard, tono: 'ambar' },
  { key: 'active', label: 'En curso', icono: Truck, tono: 'azul' },
  { key: 'delivered', label: 'Recibidas', icono: PackageCheck, tono: 'verde' },
  { key: 'finished', label: 'Terminadas', icono: CheckCircle2, tono: 'verde' },
  { key: 'claim', label: 'Con reclamo', icono: ShieldAlert, tono: 'rojo' },
  { key: 'cancelled', label: 'Canceladas', icono: XCircle, tono: 'gris' },
];

const DATE_FILTERS = [
  { id: 'all', texto: 'Cualquier fecha' },
  { id: '7', texto: 'Últimos 7 días' },
  { id: '30', texto: 'Últimos 30 días' },
  { id: '90', texto: 'Últimos 3 meses' },
];

const SORTS = [
  { id: 'recent', texto: 'Más nuevas' },
  { id: 'oldest', texto: 'Más antiguas' },
  { id: 'amount', texto: 'Mayor monto' },
];

// Sin tildes ni mayusculas: "preparacion" encuentra "preparación".
function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

function searchableText(order) {
  const items = Array.isArray(order?.items) ? order.items : [];
  const subs = Array.isArray(order?.subordenes) ? order.subordenes : [];
  return normalize([
    orderDisplayCode(order),
    order?.numeroPedido,
    order?.id,
    order?.vendedorNombre,
    order?.nombreTienda,
    ...subs.map((sub) => sub?.nombreTienda),
    ...items.flatMap((item) => [
      item?.titulo, item?.nombreProducto, item?.productName, item?.repuestoNombre, item?.nombre,
      item?.proveedorNombre, item?.nombreTienda, item?.sku, item?.skuProveedor,
    ]),
  ].filter(Boolean).join(' '));
}

function matchesStatus(order, filter) {
  if (filter === 'all') return true;
  const status = normalizeOrderStatus(order);
  if (filter === 'pending') return status === 'PENDIENTE';
  if (filter === 'active') return ['PAGADO', 'EN_PREPARACION', 'ENVIADO'].includes(status);
  if (filter === 'delivered') return status === 'ENTREGADO';
  if (filter === 'finished') return status === 'FINALIZADO';
  if (filter === 'cancelled') return status === 'CANCELADO';
  if (filter === 'claim') return Boolean(buyerClaimState(order)) || status === 'EN_MEDIACION';
  return true;
}

function orderTime(order) {
  const time = new Date(order?.createdAt || order?.fecha || 0).getTime();
  return Number.isFinite(time) ? time : 0;
}

export default function BuyerOrdersBrowser({ orders, loading = false, error, onReintentar, emptyLabel, titulo, bajada, antes, onSelectOrder, onUpdateStatus, onRetryPayment, onCancelOrder }) {
  // Filtros y pagina se recuperan al volver del detalle de un pedido (la lista se desmonta al abrirlo).
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const viewId = `pedidos-comprador:${pathname}`;
  const [query, setQuery] = useRestoredState(viewId, 'query', '');
  const [status, setStatus] = useRestoredState(viewId, 'status', 'all');
  const [date, setDate] = useRestoredState(viewId, 'date', 'all');
  const [sort, setSort] = useRestoredState(viewId, 'sort', 'recent');
  // Categoría y vendedor (selección múltiple), igual que el filtro de la app.
  const [categories, setCategories] = useRestoredState(viewId, 'categories', []);
  const [sellers, setSellers] = useRestoredState(viewId, 'sellers', []);

  const list = useMemo(() => (Array.isArray(orders) ? orders : []), [orders]);
  const counts = useMemo(() => Object.fromEntries(
    STATUS_FILTERS.map((filter) => [filter.key, list.filter((order) => matchesStatus(order, filter.key)).length]),
  ), [list]);

  const orderSeller = (order) => (order?.vendedorNombre || order?.nombreTienda || order?.sellerName || (order?.items || []).find((item) => item?.nombreTienda || item?.sellerName)?.nombreTienda
    || (order?.items || []).find((item) => item?.sellerName)?.sellerName || '').trim();
  const orderCategories = (order) => (order?.items || []).map((item) => String(item?.categoria || item?.categoriaNombre || item?.productCategory || item?.category || '').trim()).filter(Boolean);
  const categoryOptions = useMemo(() => [...new Set(list.flatMap(orderCategories))].sort((a, b) => a.localeCompare(b, 'es')), [list]);
  const sellerOptions = useMemo(() => [...new Set(list.map(orderSeller).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')), [list]);
  const toggleIn = (setter) => (value) => setter((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]));

  const visible = useMemo(() => {
    const term = normalize(query);
    const since = date === 'all' ? 0 : Date.now() - Number(date) * 86_400_000;
    const filtered = list.filter((order) => matchesStatus(order, status)
      && (!since || orderTime(order) >= since)
      && (categories.length === 0 || orderCategories(order).some((category) => categories.some((chosen) => normalize(chosen) === normalize(category))))
      && (sellers.length === 0 || sellers.some((chosen) => normalize(chosen) === normalize(orderSeller(order))))
      && (!term || searchableText(order).includes(term)));
    return [...filtered].sort((a, b) => {
      if (sort === 'oldest') return orderTime(a) - orderTime(b);
      if (sort === 'amount') return Number(b?.total || 0) - Number(a?.total || 0);
      return orderTime(b) - orderTime(a);
    });
  }, [list, query, status, date, sort, categories, sellers]);
  const { pageItems, pagerProps } = usePagedList(visible, JSON.stringify([query, status, date, sort, categories, sellers]), undefined, viewId);
  useScrollMemory(list.length > 0);

  const limpiar = () => { setQuery(''); setStatus('all'); setDate('all'); setCategories([]); setSellers([]); };
  const consejo = loading && !list.length ? null : consejoCompras(list);
  const tocarConsejo = () => {
    if (consejo.destino) navigate(ROUTES.catalog);
    else { limpiar(); setStatus(consejo.filtro); }
  };

  return (
    <VistaPerfil vista="pedidos" icono={ShoppingBag} titulo={titulo} bajada={bajada} consejo={consejo && { ...consejo, alTocar: tocarConsejo }}>
      {antes}
      {loading && !list.length ? <Cargando texto="Cargando tus compras…" /> : error && !list.length ? <ErrorVista onReintentar={onReintentar} /> : !list.length ? (
        <Vacio icono={ShoppingBag} titulo={emptyLabel} accion={<button type="button" className="vp-boton" onClick={() => navigate(ROUTES.catalog)}>Buscar repuestos</button>}>
          Cuando compres un repuesto, aquí verás por dónde va.
        </Vacio>
      ) : (
        <>
          <Contadores activo={status} onElegir={setStatus} items={STATUS_FILTERS.filter((filter) => filter.key === 'all' || filter.key === status || counts[filter.key] > 0).map((filter) => ({ id: filter.key, valor: counts[filter.key], texto: filter.label, icono: filter.icono, tono: filter.tono }))} />
          <BarraBuscar valor={query} onCambio={setQuery} placeholder="Busca por repuesto, tienda o número" activos={categories.length + sellers.length + (date === 'all' ? 0 : 1)} onLimpiar={() => { setDate('all'); setCategories([]); setSellers([]); }}
            filtros={(
              <>
                <FiltroOpciones titulo="Cuándo compraste" opciones={DATE_FILTERS} elegidas={date} onElegir={setDate} />
                <FiltroOpciones titulo="Tienda" opciones={sellerOptions.map((x) => ({ id: x, texto: x }))} elegidas={sellers} onElegir={toggleIn(setSellers)} />
                <FiltroOpciones titulo="Tipo de repuesto" opciones={categoryOptions.map((x) => ({ id: x, texto: x }))} elegidas={categories} onElegir={toggleIn(setCategories)} />
              </>
            )}>
            <Elegir etiqueta="Orden" valor={sort} opciones={SORTS} onCambio={setSort} />
          </BarraBuscar>
          {visible.length === 0 ? <SinResultados que="compras" onLimpiar={limpiar} /> : (
            <>
              <div className="vp-lista is-doble">
                {pageItems.map((order) => <OrderCard key={order.id} order={order} mode="buyer" onSelectOrder={onSelectOrder} onUpdateStatus={onUpdateStatus} onRetryPayment={onRetryPayment} onCancelOrder={onCancelOrder} />)}
              </div>
              <ListPager pagerProps={pagerProps} itemLabel="compras" note={recentOrdersNote(list.length)} />
            </>
          )}
        </>
      )}
    </VistaPerfil>
  );
}
