import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Pause, Play, ShoppingCart, Star, Tag } from 'lucide-react';
import { getDestacadosTiendaApi, getStoreProductsApi } from '../services/api';
import { adaptProduct } from '../services/adapters';
import { useAgregarRepuesto } from '../hooks/useAgregarRepuesto';
import { useRepuestosEnPromocion } from '../hooks/usePromocionesTienda';
import { tituloPromociones, ultimoDia } from '../utils/promociones';
import TiendaRepuesto from './TiendaRepuesto';
import '../styles/tienda-perfil.css';

const EN_LA_FILA = 12;
/** Para la fila sin promociones: alcanza a llenarla aunque algunos ya salgan en «Repuestos destacados». */
const A_PEDIR = 24;

const CADA_MS = 3500;

/** Avanza la fila sola y vuelve al principio al llegar al final. Con «reducir movimiento» no se mueve. */
function useAvanceSolo(lista, activo) {
  const quieta = useRef(false);
  useEffect(() => {
    if (!activo || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const avanzar = setInterval(() => {
      const fila = lista.current;
      if (!fila || quieta.current || document.hidden || fila.scrollWidth <= fila.clientWidth + 4) return;
      const alFinal = fila.scrollLeft + fila.clientWidth >= fila.scrollWidth - 4;
      const paso = fila.children[1].offsetLeft - fila.children[0].offsetLeft;
      fila.scrollTo({ left: alFinal ? 0 : fila.scrollLeft + paso, behavior: 'smooth' });
    }, CADA_MS);
    return () => clearInterval(avanzar);
  }, [lista, activo]);
  // Se detiene mientras la persona mira o usa la fila.
  const parar = () => { quieta.current = true; };
  const seguir = () => { quieta.current = false; };
  return { onMouseEnter: parar, onMouseLeave: seguir, onFocus: parar, onBlur: seguir, onTouchStart: parar };
}

function Fila({ titulo, Icono, productos, onView, onAgregar, verMas, onVerMas, enMovimiento = false, children }) {
  const lista = useRef(null);
  const [pausada, setPausada] = useState(false);
  const mover = (sentido) => lista.current?.scrollBy({ left: sentido * lista.current.clientWidth * 0.8, behavior: 'smooth' });
  const avance = useAvanceSolo(lista, enMovimiento && !pausada);

  return (
    <section className="tp-tarjeta tp-fila" aria-label={titulo} {...(enMovimiento ? avance : {})}>
      <header className="tp-titulo">
        <h2><Icono size={22} aria-hidden="true" /> {titulo}</h2>
        <span>
          {enMovimiento && productos.length > 5 && (
            <button type="button" onClick={() => setPausada((v) => !v)} aria-label={pausada ? 'Mover los repuestos' : 'Detener el movimiento'}>
              {pausada ? <Play size={16} /> : <Pause size={16} />}
            </button>
          )}
          <button type="button" onClick={onVerMas}>{verMas} <ChevronRight size={16} aria-hidden="true" /></button>
        </span>
      </header>
      {children}
      <ul ref={lista}>
        {productos.map((producto) => <TiendaRepuesto key={producto.id} producto={producto} onView={onView} onAgregar={onAgregar} />)}
      </ul>
      {productos.length > 5 && (
        <>
          <button type="button" className="tp-flecha" onClick={() => mover(-1)} aria-label="Repuestos anteriores"><ChevronLeft size={22} /></button>
          <button type="button" className="tp-flecha is-siguiente" onClick={() => mover(1)} aria-label="Más repuestos"><ChevronRight size={22} /></button>
        </>
      )}
    </section>
  );
}

/**
 * Los repuestos de «Inicio»: los que la tienda eligio destacar y, despues, los de sus promociones, que tambien se abren
 * desde cada banner. Sin promociones se muestran los publicados, con un titulo que no diga otra cosa.
 */
export default function TiendaRepuestos({ storeId, onView, onVerTodos, onVerDestacados, onVerPromocion }) {
  const { agregar, dialogo } = useAgregarRepuesto();
  const destacados = useQuery({
    queryKey: ['tienda-destacados', storeId],
    queryFn: () => getDestacadosTiendaApi(storeId),
    enabled: Boolean(storeId),
    staleTime: 60 * 1000,
  });
  const { promociones, repuestos, cargando } = useRepuestosEnPromocion(storeId);

  const elegidos = (destacados.data || []).map(adaptProduct).filter(Boolean);
  // Sin promociones, los recomendados: ese orden respeta los Top de la tienda.
  const publicados = useQuery({
    queryKey: ['tienda-recomendados', storeId],
    queryFn: ({ signal }) => getStoreProductsApi(storeId, { size: A_PEDIR, sort: 'stock,desc', signal }),
    enabled: Boolean(storeId) && !cargando && !repuestos.length,
    staleTime: 60 * 1000,
  });
  const otros = (publicados.data?.content || []).map(adaptProduct).filter((p) => p && !elegidos.some((e) => e.id === p.id));

  const comun = { onView, onAgregar: agregar, onVerMas: onVerTodos };

  return (
    <>
      {elegidos.length > 0 && (
        <Fila {...comun} titulo="Repuestos destacados" Icono={Star} productos={elegidos.slice(0, EN_LA_FILA)} enMovimiento
          verMas="Ver más" onVerMas={onVerDestacados} />
      )}
      {repuestos.length > 0 ? (
        <Fila {...comun} titulo={tituloPromociones(promociones.map((p) => p.plantilla))} Icono={Tag} productos={repuestos.slice(0, EN_LA_FILA)}
          verMas="Ver todos" onVerMas={() => onVerPromocion(promociones.length === 1 ? promociones[0].id : null)}>
          <div className="tp-vigentes">
            {promociones.map((p) => (
              <button key={p.id} type="button" onClick={() => onVerPromocion(p.id)}><b>{p.etiqueta}</b> hasta el {ultimoDia(p.hasta).replace(/ de \d{4}$/, '')}</button>
            ))}
          </div>
        </Fila>
      ) : !cargando && otros.length > 0 && (
        <Fila {...comun} titulo="Repuestos de la tienda" Icono={ShoppingCart} productos={otros.slice(0, EN_LA_FILA)} verMas="Ver todos" />
      )}
      {dialogo}
    </>
  );
}
