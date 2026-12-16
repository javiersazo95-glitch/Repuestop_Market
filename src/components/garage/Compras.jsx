import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Package, Search, ShoppingBag } from 'lucide-react';
import { productPath, profilePurchasePath } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import { obtenerComprasPiezas } from '../../services/garageApi';
import { claveCompra, estadoCompraLabel, fechaCompraLabel, packsDeCompras } from '../../utils/garage/desgaste';
import { vehiculoTitulo } from '../../utils/garage/garage';
import { Cargando, ErrorVista, Estado, FotoVista, Vacio } from '../vista';
import { K, MarcoAuto, mensajeDe, plural } from './comun';
import { useAcciones } from './useAcciones';

const LLEGO = ['ENTREGADO', 'FINALIZADO'];

function Lista({ id, vehiculo, mantenciones }) {
  const { ejecutar, capas } = useAcciones(vehiculo);
  const { data, error, isPending, refetch } = useQuery({ queryKey: K.de(id, 'compras'), queryFn: () => obtenerComprasPiezas(id) });
  const nombres = new Map(mantenciones.map((m) => [m.codigo, m.nombre]));
  if (isPending) return <Cargando />;
  if (!data) return <ErrorVista onReintentar={refetch}>{mensajeDe(error)}</ErrorVista>;
  const packs = packsDeCompras(data);
  return (
    <>
      {packs.length === 0 ? <Vacio icono={ShoppingBag} titulo={`Aún no compras nada para tu ${vehiculoTitulo(vehiculo)}`} accion={<button type="button" className="vp-boton" onClick={() => ejecutar({ tipo: 'buscar' })}><Search size={18} aria-hidden="true" /> Buscar repuestos</button>}>Lo que compres en RepuesTop para este auto aparece aquí, con su pieza.</Vacio> : packs.map((p) => (
        <section key={p.pedidoId} className="vp-caja">
          <header><h3>Compra del {fechaCompraLabel(p.fecha)}</h3><Link className="vp-enlace" to={profilePurchasePath(p.pedidoId)}>Ver la compra</Link></header>
          <ul className="ga-repuestos">{p.compras.map((c) => (
            <li key={claveCompra(c)}><Link to={productPath({ id: c.proveedorProductoId, titulo: c.nombre })}><span><FotoVista src={resolveMediaUrl(c.imagenUrl)} icono={Package} /></span><div><strong>{c.nombre}</strong><small>{[c.tienda, plural(c.cantidad, 'unidad', 'unidades'), nombres.get(c.codigo) && `para ${nombres.get(c.codigo).toLowerCase()}`].filter(Boolean).join(' · ')}</small></div><Estado tono={LLEGO.includes(c.estado) ? 'verde' : 'azul'}>{estadoCompraLabel(c)}</Estado></Link></li>
          ))}</ul>
        </section>
      ))}
      {capas}
    </>
  );
}

export default function Compras({ id }) {
  return (
    <MarcoAuto id={id} vista="compras" icono={ShoppingBag} titulo="Compras para este auto" bajada="Los repuestos que pediste y en qué van." consejo={{ texto: 'Cuando te llegue un repuesto y lo instales, márcalo como cambiado: así sigo contando su vida útil.', boton: 'Ir a sus piezas', a: `/garage/${id}/mantencion` }}>
      {({ vehiculo, mantenciones }) => <Lista {...{ id, vehiculo, mantenciones }} />}
    </MarcoAuto>
  );
}
