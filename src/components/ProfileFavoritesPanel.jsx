import React, { useEffect, useMemo, useState } from 'react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { Car, ChevronRight, Heart, MapPin, Package, PackageSearch, Star, Store, Wrench } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getPublicProductApi, removeFavoriteApi, resolveMediaUrl } from '../services/api';
import { getSavedAuctions, setAuctionSaved } from '../services/auctionApi';
import { adaptProduct } from '../services/adapters';
import { qk } from '../services/queryKeys';
import { faultDetailPath, tallerPath, productPath, ROUTES, storePath } from '../routes/paths';
import { useSavedMarketplaceItems } from '../hooks/useSavedMarketplaceItems';
import { useRestoredState } from '../routes/useRestoredState';
import { useScrollMemory } from '../routes/useScrollMemory';
import { conditionLabel } from '../data/productConditions';
import { consejoFavoritos } from '../utils/consejosPerfil';
import { Aviso, BarraBuscar, Cargando, Contadores, Elegir, Estado, Ficha, FiltroOpciones, SinResultados, Vacio, VistaPerfil, usePerfil } from './vista';
import '../styles/vista-agenda.css';

// Cada tipo: su nombre, su color y qué decir cuando no hay ninguno guardado.
const TIPOS = [
  { id: 'products', nombre: 'Repuestos', Icono: Package, tono: 'azul', ruta: ROUTES.catalog, boton: 'Buscar repuestos', vacio: 'Toca el corazón de los repuestos que quieras revisar después.' },
  { id: 'stores', nombre: 'Tiendas', Icono: Store, tono: 'verde', ruta: ROUTES.stores, boton: 'Ver tiendas', vacio: 'Toca el corazón de una tienda para tener su catálogo a mano.' },
  { id: 'talleres', nombre: 'Talleres', Icono: Wrench, tono: 'morado', ruta: ROUTES.talleres, boton: 'Ver talleres', vacio: 'Guarda un taller para volver a ver sus servicios y pedir hora rápido.' },
  { id: 'faults', nombre: 'Fallas', Icono: Car, tono: 'ambar', ruta: ROUTES.faults, boton: 'Ver fallas', vacio: 'Guarda una falla desde su detalle para seguirla o diagnosticarla más tarde.' },
  { id: 'auctions', nombre: 'Encargos', Icono: PackageSearch, tono: 'gris', ruta: ROUTES.auctions, boton: 'Ver encargos', vacio: 'Abre un encargo de repuestos y presiona «Guardar» para tenerlo aquí.' },
];
const ORDEN = [{ id: 'recent', texto: 'Lo último que guardé' }, { id: 'name', texto: 'Nombre (A-Z)' }];
const DISPONIBLES = [{ id: 'all', texto: 'Todos' }, { id: 'si', texto: 'Solo los que tienen unidades' }];

const limpio = (texto) => String(texto || '').toLocaleLowerCase('es');
const juntar = (...partes) => partes.filter(Boolean).join(' · ');

/** Cuántos quedan, en palabras. Sin dato no se afirma nada. */
function disponibilidad(stock) {
  if (stock === null || stock === undefined) return { tono: 'gris', texto: 'Disponibilidad por confirmar' };
  if (stock <= 0) return { tono: 'rojo', texto: 'Se agotó' };
  if (stock <= 5) return { tono: 'ambar', texto: stock === 1 ? 'Queda 1' : `Quedan ${stock}` };
  return { tono: 'verde', texto: `${stock} disponibles` };
}

/** Lo que cada tipo muestra en su ficha. */
const FICHA = {
  products: (p) => ({
    nombre: p.titulo,
    foto: p.imagen,
    buscar: [p.titulo, p.marca, p.categoriaNombre, p.vendedor],
    arriba: juntar(p.marca, p.categoriaNombre),
    datos: [
      juntar(p.condicion && conditionLabel(p.condicion), p.referenciaOem && `OEM ${p.referenciaOem}`),
      <span key="tienda" className="vg-linea"><Store size={16} aria-hidden="true" /> {juntar(p.vendedor || 'Tienda asociada', p.ciudadVendedor)}</span>,
      Number(p.rating) > 0 && <span key="nota" className="vg-linea"><Star size={16} fill="#f5a300" color="#f5a300" aria-hidden="true" /> {Number(p.rating).toFixed(1)}</span>,
    ],
    precio: Number(p.precio) > 0 ? `$${Number(p.precio).toLocaleString('es-CL')}` : 'A cotizar',
    estado: disponibilidad(p.stock),
    boton: 'Ver repuesto',
    ir: [productPath(p)],
  }),
  stores: (t) => ({
    nombre: t.nombre || t.storeName || 'Tienda',
    foto: resolveMediaUrl(t.logoUrl || t.userProfileUrl || t.imagenUrl),
    buscar: [t.nombre, t.storeName, t.ciudad, t.comuna],
    arriba: 'Casa de repuestos',
    datos: [(t.ciudad || t.comuna) && <span key="donde" className="vg-linea"><MapPin size={16} aria-hidden="true" /> {t.ciudad || t.comuna}</span>],
    boton: 'Ver tienda',
    ir: [storePath(t), { state: { store: t } }],
  }),
  talleres: (t) => ({
    nombre: t.name,
    foto: t.cover || t.photos?.[0],
    buscar: [t.name, t.commune],
    arriba: t.services?.[0]?.name || 'Taller automotriz',
    datos: [
      t.commune && <span key="donde" className="vg-linea"><MapPin size={16} aria-hidden="true" /> {t.commune}</span>,
      t.priceFrom != null && `Desde $${Number(t.priceFrom).toLocaleString('es-CL')}`,
    ],
    boton: 'Ver taller',
    ir: [tallerPath(t), { state: { taller: t } }],
  }),
  faults: (f) => ({
    nombre: f.titulo || 'Falla automotriz',
    foto: resolveMediaUrl(f.fotoVehiculo),
    buscar: [f.titulo, f.marca, f.modelo, f.comuna],
    arriba: [f.marca, f.modelo, f.anio].filter(Boolean).join(' ') || 'Auto no informado',
    datos: [<span key="donde" className="vg-linea"><MapPin size={16} aria-hidden="true" /> {juntar(f.comuna, f.region) || 'Ubicación no informada'}</span>],
    boton: 'Ver falla',
    ir: [faultDetailPath(f), { state: { fromMural: true } }],
  }),
  auctions: (e) => ({
    nombre: e.repuestoSolicitado || 'Encargo de repuestos',
    foto: resolveMediaUrl(e.fotoPrincipalUrl),
    buscar: [e.repuestoSolicitado, e.marca, e.modelo],
    arriba: [e.marca, e.modelo, e.anio].filter(Boolean).join(' ') || 'Auto no informado',
    datos: [],
    estado: e.estado === 'ACTIVA' ? { tono: 'verde', texto: 'Recibe ofertas' } : { tono: 'gris', texto: 'Cerrado' },
    boton: 'Ver encargo',
    ir: [`${ROUTES.auctions}/${e.id}`],
  }),
};

/**
 * Favoritos del comprador, del taller y de la tienda: repuestos, tiendas, talleres, fallas y encargos guardados. En la
 * tienda va dentro de «Configuración», que ya pone el marco y el título.
 */
export default function ProfileFavoritesPanel({ userId, productFavorites = [], isLoading, error }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const enConfiguracion = usePerfil() === 'seller';
  // Pestaña, búsqueda y scroll se recuperan al volver de un repuesto, taller o tienda.
  const [activeTab, setActiveTab] = useRestoredState('favoritos', 'activeTab', 'all');
  const [query, setQuery] = useRestoredState('favoritos', 'query', '');
  const [disponibles, setDisponibles] = useRestoredState('favoritos', 'disponibles', 'all');
  const [orden, setOrden] = useRestoredState('favoritos', 'orden', 'recent');
  const [removingId, setRemovingId] = useState(null);
  useScrollMemory(!isLoading);
  const { savedTalleres, savedStores, savedFaults, toggleTaller, toggleStore, toggleFault } = useSavedMarketplaceItems(userId);
  // Los encargos guardados viven en el backend; talleres, tiendas y fallas, en el dispositivo.
  const [savedAuctions, setSavedAuctions] = useState([]);
  useEffect(() => {
    if (!userId) return undefined;
    let active = true;
    getSavedAuctions().then((list) => { if (active) setSavedAuctions(Array.isArray(list) ? list : []); }).catch(() => {});
    return () => { active = false; };
  }, [userId]);

  // Ficha de cada favorito (tienda, marca, categoría, calidad y stock real), como hace la app: el favorito del backend solo
  // trae nombre, precio e imagen. Si una ficha falla, la tarjeta se arma con lo que trae el favorito.
  const detailQueries = useQueries({
    queries: productFavorites.map((favorite) => ({
      queryKey: qk.product(String(favorite.proveedorProductoId)),
      queryFn: async ({ signal }) => adaptProduct(await getPublicProductApi(favorite.proveedorProductoId, { signal })),
      enabled: Boolean(favorite.proveedorProductoId),
      staleTime: 60 * 1000,
      retry: 1,
    })),
  });
  const detailsKey = detailQueries.map((item) => item.dataUpdatedAt).join(',');
  const products = useMemo(() => productFavorites.map((favorite, index) => {
    const detail = detailQueries[index]?.data || null;
    return {
      ...(detail || {}),
      ...favorite,
      id: favorite.proveedorProductoId,
      titulo: detail?.titulo || favorite.nombre,
      imagen: detail?.imagen || resolveMediaUrl(favorite.imagenUrl),
      precio: detail?.precio ?? favorite.precio,
      favoritoId: favorite.id,
      createdAt: favorite.createdAt,
      // Stock comprable: el del backend en el favorito (0 si está pausado o inactivo) y, si no viene, el de la ficha.
      stock: favorite.stock ?? detail?.stock ?? null,
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [productFavorites, detailsKey]);

  const removeAuction = async (auction) => {
    setSavedAuctions((current) => current.filter((item) => item.id !== auction.id));
    await setAuctionSaved(auction.id, false).catch(() => setSavedAuctions((current) => [...current, auction]));
  };

  const removeProduct = async (product) => {
    if (!userId || !product.favoritoId || removingId) return;
    setRemovingId(product.id);
    try {
      await removeFavoriteApi(userId, product.favoritoId);
      await queryClient.invalidateQueries({ queryKey: qk.favorites(userId) });
    } finally {
      setRemovingId(null);
    }
  };

  const guardados = { products, stores: savedStores, talleres: savedTalleres, faults: savedFaults, auctions: savedAuctions };
  const quitar = { products: removeProduct, stores: toggleStore, talleres: toggleTaller, faults: toggleFault, auctions: removeAuction };
  const total = TIPOS.reduce((suma, { id }) => suma + guardados[id].length, 0);
  const actual = TIPOS.find(({ id }) => id === activeTab);
  const term = limpio(query.trim());
  const cuando = (item) => String(item.createdAt || item.savedAt || '');
  const secciones = TIPOS.filter(({ id }) => activeTab === 'all' || activeTab === id).map((tipo) => ({
    ...tipo,
    fichas: guardados[tipo.id].map((item) => ({ item, ...FICHA[tipo.id](item) }))
      .filter(({ item, buscar }) => (!term || limpio(buscar.join(' ')).includes(term)) && (disponibles === 'all' || tipo.id !== 'products' || (item.stock ?? 1) > 0))
      .sort((a, b) => (orden === 'name' ? String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es') : cuando(b.item).localeCompare(cuando(a.item)))),
  })).filter(({ fichas }) => fichas.length > 0);

  const consejo = isLoading ? null : consejoFavoritos(total);
  const contenido = (
    <>
      {error && <Aviso tono="rojo">No pudimos actualizar tus repuestos favoritos. Intenta recargar la página.</Aviso>}
      {isLoading ? <Cargando texto="Cargando tus favoritos…" /> : (
        <>
          <Contadores activo={actual ? activeTab : 'all'} onElegir={setActiveTab} items={[
            { id: 'all', valor: total, texto: 'Todo', icono: Heart, tono: 'azul' },
            ...TIPOS.map(({ id, nombre, Icono, tono }) => ({ id, valor: guardados[id].length, texto: nombre, icono: Icono, tono })),
          ]} />
          {total > 0 && (
            <BarraBuscar valor={query} onCambio={setQuery} placeholder="Busca en lo que guardaste"
              activos={disponibles === 'all' ? 0 : 1} onLimpiar={() => setDisponibles('all')}
              filtros={products.length > 0 && <FiltroOpciones titulo="Repuestos" opciones={DISPONIBLES} elegidas={disponibles} onElegir={setDisponibles} />}>
              <Elegir etiqueta="Ordenar" valor={orden} opciones={ORDEN} onCambio={setOrden} />
            </BarraBuscar>
          )}
          {total === 0 && !actual ? (
            <Vacio icono={Heart} titulo="Todavía no guardas nada" accion={<button type="button" className="vp-boton" onClick={() => navigate(ROUTES.catalog)}>Buscar repuestos</button>}>
              Toca el corazón en un repuesto, una tienda o un taller y quedará aquí.
            </Vacio>
          ) : actual && guardados[actual.id].length === 0 ? (
            <Vacio icono={actual.Icono} titulo={`Aún no guardas ${actual.nombre.toLowerCase()}`} accion={<button type="button" className="vp-boton" onClick={() => navigate(actual.ruta)}>{actual.boton}</button>}>
              {actual.vacio}
            </Vacio>
          ) : secciones.length === 0 ? (
            <SinResultados que="nada con eso" onLimpiar={() => { setQuery(''); setDisponibles('all'); }} />
          ) : secciones.map(({ id, nombre, Icono, fichas }) => (
            <section key={id} className="vg-seccion">
              <div className="vp-subtitulo"><h3>{nombre} <span className="vg-cuantas">{fichas.length}</span></h3></div>
              <div className="vp-lista is-doble">
                {fichas.map(({ item, nombre: titulo, foto, arriba, datos, precio, estado, boton, ir }) => (
                  <Ficha key={item.id} className="vg-favorito" foto={foto || undefined} icono={Icono} arriba={arriba} titulo={titulo} datos={datos} precio={precio}
                    estado={estado && <Estado tono={estado.tono}>{estado.texto}</Estado>}
                    onAbrir={() => navigate(...ir)}
                    acciones={(
                      <>
                        <button type="button" className="vp-boton" onClick={() => navigate(...ir)}>{boton} <ChevronRight size={17} aria-hidden="true" /></button>
                        {id === 'products' && item.proveedorId && (
                          <button type="button" className="vp-boton is-suave" onClick={() => navigate(storePath({ id: item.proveedorId, nombre: item.vendedor }), { state: { store: { id: item.proveedorId, nombre: item.vendedor } } })}>Ver tienda</button>
                        )}
                        <button type="button" className="vp-enlace vg-quitar" disabled={id === 'products' && removingId === item.id} onClick={() => quitar[id](item)} aria-label={`Quitar ${titulo} de favoritos`}>
                          <Heart size={18} fill="currentColor" aria-hidden="true" /> {id === 'products' && removingId === item.id ? 'Quitando…' : 'Quitar'}
                        </button>
                      </>
                    )} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </>
  );

  if (enConfiguracion) return <div className="vp vg vg-favoritos">{contenido}</div>;
  return (
    <VistaPerfil vista="favoritos" className="vg vg-favoritos" icono={Heart} consejo={consejo && { ...consejo, alTocar: () => navigate(ROUTES.catalog) }}>
      {contenido}
    </VistaPerfil>
  );
}
