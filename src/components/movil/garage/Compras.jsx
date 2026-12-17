import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext';
import { orderDisplayCode } from '../../../data/orderIdentity';
import { useBuyerBlocked } from '../../../hooks/useBuyerBlocked';
import { recentOrdersNote } from '../../../hooks/usePagedList';
import { catalogPath, garagePath, profilePath } from '../../../routes/paths';
import { confirmOrderPaymentApi, getBuyerOrdersApi, retryOrderPaymentApi, updateOrderStatusApi } from '../../../services/api';
import { qk } from '../../../services/queryKeys';
import { vehiculoTitulo } from '../../../utils/garage/garage';
import { normalizePlate } from '../../../utils/vehicleLookup';
import FotoAuto from '../../garage/FotoAuto';
import { useAuto } from '../../garage/comun';
import CalificarCompra from '../../pedido/CalificarCompra';
import { Boton, Buscador, Cargando, Chip, Contador, Fallo, Ico, PantallaApp, Tocable, Txt, Vacio } from '../ui';
import TarjetaPedido, { estadoDe, ESTADOS, mediacionAbierta, nombreItem, tiendasDe } from './TarjetaPedido';
import '../../../styles/movil-garage-funciones.css';

const FECHAS = [['all', 'Todas las fechas'], ['1', 'Hoy'], ['7', 'Últimos 7 días'], ['30', 'Últimos 30 días']];
const RESUMEN = [['En curso', ['pending', 'preparing', 'sent']], ['Completados', ['received', 'finished']], ['En mediación', ['mediation']]];
const SIN_FILTROS = { categorias: [], tiendas: [], estados: [], fecha: 'all', resumen: null };
const POR_PAGINA = 20;
const limpio = (v) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const categoriasDe = (o) => (o.items || []).map((i) => String(i.categoria || i.categoriaNombre || '').trim()).filter(Boolean);
const unicos = (lista) => [...new Set(lista)].sort((a, b) => a.localeCompare(b, 'es'));
const patenteVisual = (p) => (normalizePlate(p).match(/.{1,2}/g) || []).join('·');
const esDe = (o, patente) => [o.vehiculoPatente, ...(o.items || []).map((i) => i.vehiculoPatente)].some((p) => p && normalizePlate(p) === patente);
const hora = (o) => new Date(o.createdAt || o.fecha || 0).getTime();
const enFecha = (o, f) => f === 'all' || (f === '1' ? new Date(hora(o)).toDateString() === new Date().toDateString() : Date.now() - hora(o) <= Number(f) * 86400000);
const contiene = (o, texto) => !texto || limpio([orderDisplayCode(o), o.numeroPedido, ...tiendasDe(o), ...(o.items || []).flatMap((i) => [nombreItem(i), i.marca, i.sku || i.skuProveedor]), ...categoriasDe(o)].join(' ')).includes(texto);
const alternar = (lista, v) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);

const Grupo = ({ titulo, opciones, vacio, elegidas, onElegir }) => <div role="group" aria-label={titulo}><Txt v="strong" as="h3">{titulo}</Txt><div>{opciones.length ? opciones.map(([v, texto]) => <Chip key={v} activo={elegidas.includes(v)} onClick={() => onElegir(v)}>{texto}</Chip>) : <Txt v="caption" c="muted">{vacio}</Txt>}</div></div>;

/** «Mis compras» desde el Garage: los pedidos del comprador, acotados a este auto y con la opción de ver todos. */
export default function Compras({ id }) {
  const { user } = useAuth();
  const usuarioId = user?.userId || user?.buyerId || user?.compradorId || user?.id;
  const cache = useQueryClient();
  const { isBlocked } = useBuyerBlocked();
  const { data: detalle } = useAuto(id);
  const auto = detalle?.vehiculo;
  const { data, error, isPending, refetch } = useQuery({
    queryKey: qk.buyerOrders(usuarioId), enabled: Boolean(usuarioId), staleTime: 60000,
    queryFn: async ({ signal }) => { const r = await getBuyerOrdersApi(usuarioId, { signal }); return r?.content || (Array.isArray(r) ? r : []); },
  });
  const [solo, setSolo] = useState(true);
  const [texto, setTexto] = useState('');
  const [f, setF] = useState(SIN_FILTROS);
  const [panel, setPanel] = useState(null);
  const [antiguos, setAntiguos] = useState(false);
  const [abierto, setAbierto] = useState(null);
  const [ver, setVer] = useState(POR_PAGINA);
  const [calificar, setCalificar] = useState(null);

  const acotado = Boolean(auto) && solo;
  const pedidos = useMemo(() => (data || []).filter((o) => !acotado || esDe(o, normalizePlate(auto.patente))), [data, acotado, auto]);
  const lista = useMemo(() => pedidos.filter((o) => contiene(o, limpio(texto)) && enFecha(o, f.fecha)
    && (!f.estados.length || f.estados.includes(estadoDe(o))) && (!f.categorias.length || categoriasDe(o).some((c) => f.categorias.includes(c))) && (!f.tiendas.length || tiendasDe(o).some((t) => f.tiendas.includes(t))))
    .sort((a, b) => (antiguos ? hora(a) - hora(b) : hora(b) - hora(a))), [pedidos, texto, f, antiguos]);
  const activos = f.categorias.length + f.tiendas.length + (f.resumen === null ? f.estados.length : 0) + (f.fecha !== 'all' ? 1 : 0);
  const poner = (cambio) => { setF({ ...f, ...cambio }); setVer(POR_PAGINA); };
  const limpiar = () => { setF(SIN_FILTROS); setTexto(''); };
  const cuantos = (i) => pedidos.filter(i === 2 ? mediacionAbierta : (o) => RESUMEN[i][1].includes(estadoDe(o))).length;

  const refrescar = () => cache.invalidateQueries({ queryKey: qk.buyerOrders(usuarioId) });
  const cambiar = async (o, estado) => {
    const nuevo = await updateOrderStatusApi(o.id, estado);
    refrescar();
    if (['ENTREGADO', 'RECEIVED'].includes(String(nuevo?.estado || nuevo?.status || estado).toUpperCase())) setCalificar({ ...o, ...nuevo });
  };
  const pagar = async (o) => {
    const r = await retryOrderPaymentApi(usuarioId, o.id);
    if (/mock_flow_token_/i.test(r?.urlPago || '')) { await confirmOrderPaymentApi(usuarioId, o.id); refrescar(); return; }
    if (!r?.urlPago) throw new Error('No se recibió la URL de pago desde la pasarela.');
    window.location.href = r.urlPago;
  };
  return (
    <PantallaApp titulo="Mis compras" volver={garagePath(id)} className="af-doce af-compras">
      {auto && <section className="af-solo-auto"><FotoAuto auto={auto} /><div><Txt v="strong" l={1}>{solo ? [vehiculoTitulo(auto), auto.anio].filter(Boolean).join(' ') : 'Todas tus compras'}</Txt><Txt v="caption" c="muted" l={1}>{solo ? 'Solo las compras de este auto' : 'Con tus otros autos'}</Txt></div><button type="button" onClick={() => { setSolo(!solo); setVer(POR_PAGINA); }}><Txt v="label">{solo ? 'Ver todas' : 'Solo este auto'}</Txt></button></section>}
      <div className="af-cabecera-compras">
        <header><div><Txt v="h1" as="h2">Pedidos</Txt><Txt v="caption" c="muted" as="p">{pedidos.length} {pedidos.length === 1 ? 'compra registrada' : 'compras registradas'} · Revisa el estado de tus pedidos y envíos.</Txt></div><Tocable to={profilePath('mis_direcciones')} aria-label="Editar dirección de entrega"><Ico n="location-outline" s={24} c="var(--p)" /><i><Ico n="pencil" s={9} /></i></Tocable></header>
        <div className="af-totales">{RESUMEN.map(([nombre, estados], i) => <button key={nombre} type="button" aria-pressed={f.resumen === i} onClick={() => poner(f.resumen === i ? { resumen: null, estados: [] } : { resumen: i, estados })}><Txt v="h3">{cuantos(i)}</Txt><Txt v="overline" c="muted">{nombre}</Txt></button>)}</div>
        <Buscador valor={texto} onCambio={setTexto} placeholder="Buscar pedidos">
          <button type="button" className="af-herramienta" aria-label="Filtrar pedidos" aria-expanded={panel === 'filtros'} onClick={() => setPanel(panel === 'filtros' ? null : 'filtros')}><Ico n="options-outline" s={24} /><Contador n={activos} /></button>
          <button type="button" className="af-herramienta" aria-label="Ordenar pedidos" aria-expanded={panel === 'orden'} onClick={() => setPanel(panel === 'orden' ? null : 'orden')}><Ico n="swap-vertical" s={24} /></button>
        </Buscador>
        {panel === 'orden' && <div className="af-ordenes" role="group" aria-label="Orden">{['Más nuevo a más antiguo', 'Más antiguo a más nuevo'].map((nombre, i) => <button key={nombre} type="button" aria-pressed={antiguos === Boolean(i)} onClick={() => { setAntiguos(Boolean(i)); setPanel(null); }}><Txt w={antiguos === Boolean(i) ? 600 : 400}>{nombre}</Txt>{antiguos === Boolean(i) && <Ico n="checkmark-circle" s={20} />}</button>)}</div>}
      </div>
      {panel === 'filtros' && (
        <section className="af-filtros-compras">
          <Grupo titulo="Categoría" vacio="Sin categorías registradas" opciones={unicos(pedidos.flatMap(categoriasDe)).map((x) => [x, x])} elegidas={f.categorias} onElegir={(v) => poner({ categorias: alternar(f.categorias, v) })} />
          <Grupo titulo="Fecha" opciones={FECHAS} elegidas={[f.fecha]} onElegir={(fecha) => poner({ fecha })} />
          <Grupo titulo="Vendedor" vacio="Sin vendedores registrados" opciones={unicos(pedidos.flatMap(tiendasDe)).map((x) => [x, x])} elegidas={f.tiendas} onElegir={(v) => poner({ tiendas: alternar(f.tiendas, v) })} />
          <Grupo titulo="Estado" opciones={Object.entries(ESTADOS).filter(([k]) => k !== 'mediation').map(([k, [nombre]]) => [k, nombre])} elegidas={f.estados} onElegir={(v) => poner({ resumen: null, estados: alternar(f.estados, v) })} />
          {activos > 0 && <Boton tipo="plano" alto="sm" icono="close-circle-outline" onClick={() => setF(SIN_FILTROS)}>Limpiar filtros</Boton>}
        </section>
      )}
      {!data ? (isPending ? <Cargando alto={180} /> : <Fallo titulo="No pudimos cargar tus compras" onReintentar={refetch}>{error?.message}</Fallo>)
        : !pedidos.length && acotado ? <Vacio icono="car-sport-outline" titulo="Sin compras para este auto" accion={<Boton onClick={() => setSolo(false)}>Ver todas mis compras</Boton>}>Todavía no hay pedidos asociados a la patente {patenteVisual(auto.patente)}.</Vacio>
          : !pedidos.length ? <Vacio icono="receipt-outline" titulo="Aún no tienes pedidos" accion={<Boton to={catalogPath(null, { todos: true })}>Ver repuestos</Boton>}>Compra desde el carrito o paga una cotización para iniciar tu primer seguimiento.</Vacio>
            : !lista.length ? <Vacio icono="search-outline" titulo="No encontramos pedidos" accion={<Boton onClick={limpiar}>Limpiar filtros</Boton>}>Ajusta la búsqueda o limpia los filtros para volver a ver todos tus pedidos.</Vacio> : (
              <div className="af-lista-pedidos">
                {lista.slice(0, ver).map((o) => <TarjetaPedido key={o.id} pedido={o} abierto={abierto === o.id} onAbrir={() => setAbierto(abierto === o.id ? null : o.id)} onPagar={isBlocked ? undefined : pagar} onEstado={cambiar} />)}
                {lista.length > ver ? <Boton tipo="tonal" ancho iconoFin="chevron-down" onClick={() => setVer(ver + POR_PAGINA)}>Ver más</Boton> : recentOrdersNote((data || []).length) && <Txt v="caption" c="muted" as="p" centro>{recentOrdersNote(data.length)}</Txt>}
              </div>
            )}
      {calificar && !isBlocked && <CalificarCompra order={calificar} usuarioId={usuarioId} tienda={{ name: tiendasDe(calificar)[0] }} items={calificar.items || []} onCalificado={refrescar} onCerrar={() => setCalificar(null)} />}
    </PantallaApp>
  );
}
