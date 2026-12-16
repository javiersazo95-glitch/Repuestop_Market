import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, Loader2, Star } from 'lucide-react';
import { getDestacadosTiendaApi } from '../services/api';
import { adaptProduct } from '../services/adapters';
import { bannerPromocion, ultimoDia } from '../utils/promociones';
import { useAgregarRepuesto } from '../hooks/useAgregarRepuesto';
import { consultaPromocion, usePromocionesTienda } from '../hooks/usePromocionesTienda';
import TiendaRepuesto from './TiendaRepuesto';
import '../styles/tienda-perfil.css';

const cuantos = (n) => `${n} ${n === 1 ? 'repuesto' : 'repuestos'} en oferta`;

/** Los banners vigentes al pie de «Inicio». Sin promociones muestra lo que llega como hijo. */
export function TiendaBanners({ storeId, onAbrir, children }) {
  const { data, isPending } = usePromocionesTienda(storeId);
  if (isPending) return null;
  if (!data?.length) return children;
  return data.map((p) => (
    <button key={p.id} type="button" className="tp-oferta" onClick={() => onAbrir(p.id)}
      aria-label={`${p.nombre}: ver ${cuantos(p.productos)}, hasta el ${ultimoDia(p.hasta)}`}>
      <img src={bannerPromocion(p.plantilla)} alt="" width="869" height="160" loading="lazy" />
      <span><b>{p.etiqueta}</b> {cuantos(p.productos)} · hasta el {ultimoDia(p.hasta)}</span>
    </button>
  ));
}

function Grilla({ consulta, onView, vacio }) {
  const { agregar, dialogo } = useAgregarRepuesto();
  const productos = (consulta.data || []).map(adaptProduct).filter(Boolean);
  if (consulta.isPending) return <p className="tp-estado"><Loader2 size={18} className="spin" /> Cargando…</p>;
  if (consulta.isError) {
    return <p className="tp-estado" role="alert">No pudimos cargar los repuestos. <button type="button" className="tp-enlace" onClick={() => consulta.refetch()}>Reintentar</button></p>;
  }
  if (!productos.length) return <p className="tp-estado">{vacio}</p>;
  return (
    <>
      <ul className="tp-grilla">
        {productos.map((p) => <TiendaRepuesto key={p.id} producto={p} onView={onView} onAgregar={agregar} />)}
      </ul>
      {dialogo}
    </>
  );
}

const Volver = ({ onVolver }) => (
  <button type="button" className="tp-enlace" onClick={onVolver}><ChevronLeft size={16} aria-hidden="true" /> Volver al inicio de la tienda</button>
);

/** Todos los repuestos de una promoción, con su banner y la rebaja. */
function Promocion({ storeId, promocionId, promocion, onView, onVolver }) {
  const consulta = useQuery(consultaPromocion(storeId, promocionId));
  const terminada = consulta.error?.status === 404;

  return (
    <section className="tp-tarjeta tp-promocion">
      {onVolver && <Volver onVolver={onVolver} />}
      {promocion && <img src={bannerPromocion(promocion.plantilla)} alt={promocion.nombre} width="869" height="160" />}
      <h2>{promocion?.etiqueta || 'Promoción'}</h2>
      {promocion && <p>{cuantos(promocion.productos)} hasta el {ultimoDia(promocion.hasta)}.</p>}
      {terminada ? <p className="tp-estado">Esta promoción ya terminó.</p>
        : <Grilla consulta={consulta} onView={onView} vacio="Esta promoción ya terminó." />}
    </section>
  );
}

/** Lo que se abre al tocar un banner. Sin una promoción elegida («Ver todos») muestra todas, una bajo la otra. */
export function TiendaPromocion({ storeId, promocionId, onView, onVolver }) {
  const { data, isPending } = usePromocionesTienda(storeId);
  if (promocionId) {
    return <Promocion storeId={storeId} promocionId={promocionId} promocion={data?.find((p) => String(p.id) === String(promocionId))} onView={onView} onVolver={onVolver} />;
  }
  if (!data?.length) {
    return (
      <section className="tp-tarjeta tp-promocion">
        <Volver onVolver={onVolver} />
        <p className="tp-estado">{isPending ? <><Loader2 size={18} className="spin" /> Cargando…</> : 'La tienda no tiene promociones por ahora.'}</p>
      </section>
    );
  }
  return data.map((p, i) => (
    <Promocion key={p.id} storeId={storeId} promocionId={p.id} promocion={p} onView={onView} onVolver={i === 0 ? onVolver : undefined} />
  ));
}

/** Todos los repuestos que la tienda eligió destacar. */
export function TiendaDestacados({ storeId, onView, onVolver }) {
  const consulta = useQuery({
    queryKey: ['tienda-destacados', storeId],
    queryFn: () => getDestacadosTiendaApi(storeId),
    enabled: Boolean(storeId),
    staleTime: 60 * 1000,
  });
  return (
    <section className="tp-tarjeta tp-promocion">
      <Volver onVolver={onVolver} />
      <h2><Star size={22} aria-hidden="true" /> Repuestos destacados</h2>
      <Grilla consulta={consulta} onView={onView} vacio="La tienda no tiene repuestos destacados por ahora." />
    </section>
  );
}
