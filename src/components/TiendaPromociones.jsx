import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, Loader2, Star } from 'lucide-react';
import { getDestacadosTiendaApi, getProductosPromocionApi, getPromocionesTiendaApi } from '../services/api';
import { adaptProduct } from '../services/adapters';
import { fechaLarga } from '../utils/activacionTienda';
import { bannerPromocion } from '../utils/promociones';
import { useAgregarRepuesto } from '../hooks/useAgregarRepuesto';
import TiendaRepuesto from './TiendaRepuesto';
import '../styles/tienda-perfil.css';

/** El backend manda el instante en que termina (las 00:00 del día siguiente): se muestra el último día incluido. */
const ultimoDia = (hasta) => fechaLarga(new Date(new Date(hasta).getTime() - 1000).toISOString());
const cuantos = (n) => `${n} ${n === 1 ? 'repuesto' : 'repuestos'} en oferta`;

function usePromocionesTienda(storeId) {
  return useQuery({
    queryKey: ['tienda-promociones', storeId],
    queryFn: () => getPromocionesTiendaApi(storeId),
    enabled: Boolean(storeId),
    staleTime: 60 * 1000,
  });
}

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

/** Lo que se abre al tocar un banner: todos sus repuestos con la rebaja. */
export function TiendaPromocion({ storeId, promocionId, onView, onVolver }) {
  const promocion = usePromocionesTienda(storeId).data?.find((p) => String(p.id) === String(promocionId));
  const consulta = useQuery({
    queryKey: ['tienda-promocion', storeId, promocionId],
    queryFn: () => getProductosPromocionApi(storeId, promocionId),
    enabled: Boolean(storeId && promocionId),
    staleTime: 60 * 1000,
    // Quitada o terminada: no sirve insistir.
    retry: (veces, error) => error?.status !== 404 && veces < 2,
  });
  const terminada = consulta.error?.status === 404;

  return (
    <section className="tp-tarjeta tp-promocion">
      <Volver onVolver={onVolver} />
      {promocion && <img src={bannerPromocion(promocion.plantilla)} alt={promocion.nombre} width="869" height="160" />}
      <h2>{promocion?.etiqueta || 'Promoción'}</h2>
      {promocion && <p>{cuantos(promocion.productos)} hasta el {ultimoDia(promocion.hasta)}.</p>}
      {terminada ? <p className="tp-estado">Esta promoción ya terminó.</p>
        : <Grilla consulta={consulta} onView={onView} vacio="Esta promoción ya terminó." />}
    </section>
  );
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
