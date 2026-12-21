import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Bot, CalendarPlus, CheckSquare, Megaphone, Package, PackageCheck, Search, ShoppingBag, Square, Undo2, Wrench } from 'lucide-react';
import { garagePath, productPath, profilePurchasePath } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import { obtenerComprasPiezas, obtenerRecomendaciones } from '../../services/garageApi';
import { formatCLP, TONO } from '../../utils/garage/base';
import { alternarCompras, claveCompra, estadoCompraLabel, fechaCompraLabel, MAX_REPUESTOS_CITA, notaInstalacion, packsDeCompras, piezasConDesgaste } from '../../utils/garage/desgaste';
import { estadoLabel, estadoTone, faltanteLabel, vehiculoTitulo } from '../../utils/garage/garage';
import { vidaUtil } from '../../utils/garage/piezas';
import { useCompradoFuera } from '../movil/garage/repuestosPieza';
import { BarraVida, Cargando, ErrorVista, Estado, FotoVista, Vacio } from '../vista';
import { K, MarcoAuto, mensajeDe, Pestanas, plural } from './comun';
import { iconoPieza } from './iconos';
import { TallerSugerido } from './Pieza';
import { useAcciones, usePermisos } from './useAcciones';
import { contextoCompraGarage } from '../../utils/motivoCita';

const LLEGO = ['ENTREGADO', 'FINALIZADO'];

/** Lo comprado para el auto: se eligen repuestos (o el pack completo) y se pide hora para instalarlos, como en el celular. */
function Instalar({ id, vehiculo, compras, nombres, permisos, ejecutar }) {
  const [elegidas, setElegidas] = useState(() => new Set());
  const packs = packsDeCompras(compras);
  const todas = packs.flatMap((p) => p.compras);
  const seleccion = todas.filter((c) => elegidas.has(claveCompra(c)));
  const codigo = seleccion.find((c) => c.codigo)?.codigo;
  const reco = useQuery({ queryKey: K.de(id, `recomendaciones-${codigo}`), queryFn: () => obtenerRecomendaciones(id, codigo), enabled: Boolean(codigo) && permisos.agendar, staleTime: 5 * 60_000 });
  const talleres = (codigo && reco.data?.talleres.filter((t) => t.puedeAgendar).slice(0, 5)) || [];
  const recibidas = todas.filter((c) => LLEGO.includes(c.estado)).length;
  const alternar = (claves) => setElegidas((antes) => alternarCompras(antes, claves));
  const agendar = (tallerId) => ejecutar(tallerId ? { tipo: 'agendar', tallerId, notas: notaInstalacion(vehiculo, seleccion), compra: contextoCompraGarage(seleccion) } : { tipo: 'talleres' });

  if (!packs.length) return <Vacio icono={ShoppingBag} titulo={`Aún no compras nada para tu ${vehiculoTitulo(vehiculo)}`} accion={permisos.buscar && <button type="button" className="vp-boton" onClick={() => ejecutar({ tipo: 'buscar' })}><Search size={18} aria-hidden="true" /> Buscar repuestos</button>}>Lo que compres en RepuesTop para este auto aparece aquí, con su pieza, y desde aquí pides hora para instalarlo.</Vacio>;
  return (
    <div className="ga-instalar">
      <p className="ga-apoyo">{plural(todas.length, 'repuesto', 'repuestos')} · {plural(recibidas, 'recibido', 'recibidos')}</p>
      {permisos.agendar && <ol className="ga-pasos-instalar" aria-label="Cómo instalarlos"><li aria-current={!seleccion.length ? 'step' : undefined}><b>1</b> Elige qué instalar</li><li aria-current={seleccion.length ? 'step' : undefined}><b>2</b> Elige el taller</li></ol>}
      {packs.map((p) => {
        const claves = p.compras.map(claveCompra);
        const completo = claves.every((c) => elegidas.has(c));
        return (
          <section key={p.pedidoId} className={`vp-caja ga-pack ${completo ? 'is-elegido' : ''}`}>
            <header><h3>Compra del {fechaCompraLabel(p.fecha)}</h3><div className="ga-botones">
              {permisos.agendar && claves.length > 1 && <button type="button" className="vp-chip" role="checkbox" aria-checked={completo} onClick={() => alternar(claves)}>{completo ? <CheckSquare size={17} aria-hidden="true" /> : <Square size={17} aria-hidden="true" />} {completo ? 'Pack elegido' : `Elegir el pack de ${claves.length}`}</button>}
              <Link className="vp-enlace" to={profilePurchasePath(p.pedidoId)}>Ver la compra</Link></div></header>
            <ul className="ga-compradas">{p.compras.map((c) => {
              const marcada = elegidas.has(claveCompra(c));
              return (
                <li key={claveCompra(c)} className={marcada ? 'is-elegida' : ''}>
                  {permisos.agendar && <button type="button" className="ga-elegir" role="checkbox" aria-checked={marcada} aria-label={`Elegir ${c.nombre} para instalarlo`} onClick={() => alternar([claveCompra(c)])}>{marcada ? <CheckSquare size={22} aria-hidden="true" /> : <Square size={22} aria-hidden="true" />}</button>}
                  <span className="ga-compradas-foto"><FotoVista src={resolveMediaUrl(c.imagenUrl)} icono={Package} />{c.cantidad > 1 && <b>×{c.cantidad}</b>}</span>
                  <div><Link to={productPath({ id: c.proveedorProductoId, titulo: c.nombre })}><strong>{c.nombre}</strong></Link><small>{[c.tienda, plural(c.cantidad, 'unidad', 'unidades'), nombres.get(c.codigo) && `para ${nombres.get(c.codigo).toLowerCase()}`].filter(Boolean).join(' · ')}</small></div>
                  <Estado tono={LLEGO.includes(c.estado) ? 'verde' : c.estado === 'EN_MEDIACION' ? 'ambar' : 'azul'}>{estadoCompraLabel(c)}</Estado>
                </li>
              );
            })}</ul>
          </section>
        );
      })}
      {elegidas.size >= MAX_REPUESTOS_CITA && <p className="ga-apoyo" role="status">Puedes llevar hasta {MAX_REPUESTOS_CITA} repuestos en una misma cita.</p>}
      {seleccion.length > 0 && (
        <section className="vp-caja ga-agendar-instalar" aria-live="polite">
          <header><h3><Wrench size={20} aria-hidden="true" /> {seleccion.length === 1 ? 'Instalar 1 repuesto' : `Instalar ${seleccion.length} repuestos`}</h3></header>
          {reco.isFetching && !talleres.length ? <Cargando filas={1} texto="Buscando talleres que lo instalan" /> : talleres.length > 0 && <ul className="ga-talleres">{talleres.map((t) => <TallerSugerido key={t.id} taller={t} onAgendar={() => agendar(t.id)} />)}</ul>}
          <button type="button" className="vp-boton" onClick={() => agendar(null)}><CalendarPlus size={18} aria-hidden="true" /> {talleres.length ? 'Ver todos los talleres' : 'Elegir taller'}</button>
        </section>
      )}
    </div>
  );
}

/** Lo ya comprado para una pieza: así no se compra dos veces. */
function YaComprado({ compras }) {
  if (!compras.length) return null;
  return <ul className="ga-ya-comprado">{compras.map((c) => <li key={claveCompra(c)}><PackageCheck size={18} aria-hidden="true" /><span><strong>Ya compraste {c.nombre}</strong><small>{[estadoCompraLabel(c), `el ${fechaCompraLabel(c.fechaCompra)}`, c.tienda].filter(Boolean).join(' · ')}</small></span><Link className="vp-enlace" to={profilePurchasePath(c.pedidoId)}>Ver la compra</Link></li>)}</ul>;
}

/** Todas las piezas gastadas, de la más crítica a la menos, cada una con sus repuestos a la vista (como en el celular). */
function Desgaste({ id, mantenciones, compras, permisos, ejecutar }) {
  const fuera = useCompradoFuera(id);
  const piezas = piezasConDesgaste(mantenciones);
  const recos = useQueries({ queries: piezas.map((m) => ({ queryKey: K.de(id, `recomendaciones-${m.codigo}`), queryFn: () => obtenerRecomendaciones(id, m.codigo), enabled: permisos.buscar, staleTime: 5 * 60_000 })) });
  if (!piezas.length) return <Vacio icono={PackageCheck} titulo="Nada con desgaste">Las piezas con datos de tu auto están al día.</Vacio>;
  return (
    <ol className="ga-desgaste">
      {piezas.map((m, i) => {
        const reco = recos[i];
        const vida = vidaUtil(m);
        const Icono = iconoPieza(m.codigo);
        const tono = TONO[estadoTone(m.estado)];
        const repuestos = reco.data && !reco.data.vehiculoSinCatalogo ? reco.data.repuestos.slice(0, 3) : [];
        const nada = reco.data && !repuestos.length;
        return (
          <li key={m.codigo} className={`vp-caja ga-gastada is-${tono}`}>
            <header>
              <i><Icono size={20} aria-hidden="true" /><b>{i + 1}</b></i>
              <div><h3>{m.nombre}</h3><small>{faltanteLabel(m)}</small></div>
              <Estado tono={tono}>{estadoLabel(m.estado)}</Estado>
            </header>
            <BarraVida valor={vida} color="var(--p)" etiqueta={`${m.nombre}: le queda ${vida ?? 0}% de vida`} />
            <YaComprado compras={compras.filter((c) => c.codigo === m.codigo)} />
            {fuera.marcada(m) ? <p className="ga-fuera"><PackageCheck size={18} aria-hidden="true" /> Lo compraste por fuera. <button type="button" className="vp-enlace" onClick={() => fuera.alternar(m)}><Undo2 size={16} aria-hidden="true" /> Deshacer</button></p> : permisos.buscar && (
              reco.isPending ? <Cargando filas={1} texto="Buscando repuestos para tu auto" /> : reco.error ? <p className="ga-apoyo">{mensajeDe(reco.error)}</p> : (
                <>
                  {repuestos.length > 0 && <ul className="ga-repuestos">{repuestos.map((r) => <li key={r.proveedorProductoId}><Link to={productPath({ id: r.proveedorProductoId, titulo: r.nombre })}><span><FotoVista src={resolveMediaUrl(r.imagenUrl)} icono={Package} /></span><div><strong>{r.nombre}</strong><small>{[r.marca, r.proveedor, r.comuna].filter(Boolean).join(' · ')}</small></div><b>{r.precio && r.modoPrecio !== 'quote_only' ? formatCLP(r.precio) : 'Pedir precio'}</b></Link></li>)}</ul>}
                  {nada && <p className="ga-apoyo">{reco.data.vehiculoSinCatalogo ? 'No aseguramos compatibilidad con tu modelo, así que no mostramos repuestos que podrían no servir.' : `Ninguna tienda tiene publicado ${m.nombre.toLowerCase()} para tu auto.`}</p>}
                  <div className="ga-botones">
                    {repuestos.length > 0 && <Link className="vp-boton is-suave" to={`${garagePath(id, 'inspeccion')}?pieza=${m.codigo}`}><Search size={18} aria-hidden="true" /> Ver más repuestos y talleres</Link>}
                    {nada && permisos.encargar && <button type="button" className="vp-boton is-suave" onClick={() => ejecutar({ tipo: 'encargar', repuesto: m.nombre })}><Megaphone size={18} aria-hidden="true" /> Encargarlo</button>}
                    {nada && <button type="button" className="vp-boton is-suave" onClick={() => ejecutar({ tipo: 'asistente', repuesto: m.nombre })}><Bot size={18} aria-hidden="true" /> Preguntar a Repuestín</button>}
                    <button type="button" className="vp-enlace" onClick={() => fuera.alternar(m)}>Lo compré por fuera</button>
                  </div>
                </>
              )
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Lista({ id, vehiculo, mantenciones }) {
  const permisos = usePermisos();
  const { ejecutar, capas } = useAcciones(vehiculo);
  const [ver, setVer] = useState('instalar');
  const { data, error, isPending, refetch } = useQuery({ queryKey: K.de(id, 'compras'), queryFn: () => obtenerComprasPiezas(id), enabled: permisos.compras });
  const nombres = new Map(mantenciones.map((m) => [m.codigo, m.nombre]));
  const gastadas = piezasConDesgaste(mantenciones).length;
  return (
    <>
      <Pestanas etiqueta="Compras de este auto" activa={ver} onElegir={setVer} items={[{ id: 'instalar', texto: 'Mis repuestos' }, { id: 'desgaste', texto: 'Piezas con desgaste', cuantos: gastadas }]} />
      {ver === 'desgaste' ? <Desgaste id={id} mantenciones={mantenciones} compras={data || []} permisos={permisos} ejecutar={ejecutar} />
        // Sin permiso de compras (automotora o tienda) la consulta no corre: se ve la lista vacía, no un «Cargando» eterno.
        : !permisos.compras ? <Instalar id={id} vehiculo={vehiculo} compras={[]} nombres={nombres} permisos={permisos} ejecutar={ejecutar} />
        : isPending ? <Cargando /> : !data ? <ErrorVista onReintentar={refetch}>{mensajeDe(error)}</ErrorVista>
          : <Instalar id={id} vehiculo={vehiculo} compras={data} nombres={nombres} permisos={permisos} ejecutar={ejecutar} />}
      {capas}
    </>
  );
}

export default function Compras({ id }) {
  return (
    <MarcoAuto id={id} vista="compras" icono={ShoppingBag} titulo="Compras para este auto" bajada="Lo que pediste, en qué va, dónde instalarlo y qué le toca comprar."
      consejo={{ texto: 'Elige lo que compraste y te muestro talleres que lo instalan. Cuando lo cambies, márcalo como cambiado: así sigo contando su vida útil.', boton: 'Ir a sus piezas', a: `/garage/${id}/mantencion` }}>
      {({ vehiculo, mantenciones }) => <Lista {...{ id, vehiculo, mantenciones }} />}
    </MarcoAuto>
  );
}
