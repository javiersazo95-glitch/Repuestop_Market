import React, { useCallback, useState } from 'react';
import { useContarVisita } from '../services/visitasTienda';
import { useQuery } from '@tanstack/react-query';
import { useDocumentTitle, useNoIndexWhen } from '../routes/useDocumentTitle';
import { storeSeo, storeTitle, usePageSeo } from '../routes/pageSeo';
import { useSobreTienda } from '../hooks/useSobreTienda';
import { qk } from '../services/queryKeys';
import { esNoPublicado } from '../utils/publicacion';
import { ArrowLeft, Heart, MessageCircleMore, MoreHorizontal, PenLine, Store as StoreIcon } from 'lucide-react';
import { OpinionesEnPagina } from './reviews/ProductReviewsSection';
import { useAuth } from '../context/AuthContext';
import ContextualReportButton from './ContextualReportButton';
import { parseShippingMethods, resolveShippingService } from '../data/shippingMethods';
import { getStoreProfileApi, resolveMediaUrl } from '../services/api';
import { adaptStore, DEFAULT_STORE_COVER } from '../services/adapters';
import { useSavedMarketplaceItems } from '../hooks/useSavedMarketplaceItems';
import { useMarketplace } from '../context/MarketplaceContext';
import PartsCatalogView from './PartsCatalogView';
import { HojaOpciones, MenuCompartir, PerfilAviso } from './PerfilPublico';
import TiendaCategorias from './TiendaCategorias';
import TiendaLateral from './TiendaLateral';
import TiendaPatente from './TiendaPatente';
import TiendaPestanas from './TiendaPestanas';
import TiendaPoliticas from './TiendaPoliticas';
import { useDestacados } from '../hooks/useDestacados';
import { Destacadas, HistoriaAbierta, LogoHistoria, useHistorias } from './reels/Historias';
import { TiendaCifras, TiendaIdentidad, TiendaPortada, TiendaPromos } from './TiendaPortada';
import { TiendaBanners, TiendaDestacados, TiendaPromocion } from './TiendaPromociones';
import TiendaPreguntas from './TiendaPreguntas';
import TiendaRepuestos from './TiendaRepuestos';
import TiendaSobre from './TiendaSobre';
import { TiendaAyuda, TiendaCinta, TiendaComparte, TiendaGaleria, TiendaInfo, TiendaPorQue } from './TiendaVitrina';
import { useCompartir } from '../hooks/useCompartir';
import { useVistaTienda } from '../hooks/useVistaTienda';
import { useCatalogUrlState } from '../routes/useCatalogUrlState';
import { useIsMobile } from '../hooks/useIsMobile';
import SocialIcon from './SocialIcon';
import { storeSocialLinks } from '../utils/socialLinks';
import '../styles/social-links.css';
import { formatMinimo, minimoVigente } from '../utils/minimoDespacho';

export default function StorePublicProfileView({
  store,
  onBackToStores,
  // Volver a donde se abrio la tienda; sin el, vuelve al directorio.
  onBack,
  backLabel = 'Volver a Casas de repuestos',
  onQuickView,
  onOpenQuote,
  activeVehicle: initialActiveVehicle,
  onVehicleChange,
  onEditStore
}) {
  const { user } = useAuth();
  const { openAuthModal } = useMarketplace();
  const initialStoreId = typeof store === 'string' ? null : store?.id;

  const [logoError, setLogoError] = useState(false);
  // Filtros y pagina del inventario en la URL de la tienda: al abrir un repuesto y volver, el
  // catalogo queda igual. La tienda ya va en la ruta, asi que no se repite como filtro.
  const catalogUrl = useCatalogUrlState();
  const { syncUrl: syncCatalogUrl } = catalogUrl;
  const syncStoreCatalogUrl = useCallback(
    (state) => syncCatalogUrl({ ...state, advanced: { ...(state.advanced || {}), storeId: null } }),
    [syncCatalogUrl]
  );

  // Movil (5-oct): la portada queda limpia (imagen y logo); guardar, compartir, reportar y
  // editar viven en una hoja que abre un solo icono sobre la portada.
  const isMobile = useIsMobile();
  const [mobileActionsOpen, setMobileActionsOpen] = useState(false);
  const cerrarOpciones = useCallback(() => setMobileActionsOpen(false), []);
  const { isStoreSaved, toggleStore } = useSavedMarketplaceItems(user?.userId ?? user?.id);


  // Ficha pública de la tienda con TanStack Query
  // El error NO se traga: si `GET /tiendas/{id}` falla hay que decirlo, no inventar una
  // tienda. Antes devolvia null y el componente caia en un objeto de demostracion, asi
  // que una tienda inexistente -o bloqueada, que ahora responde 404- se veia como una
  // ficha normal con nombre y RUT de otra empresa.
  const { data: fetchedStore, isLoading: storeLoading, error: storeError, refetch: retryStore } = useQuery({
    queryKey: qk.store(initialStoreId),
    queryFn: async ({ signal }) => adaptStore(await getStoreProfileApi(initialStoreId, { signal })),
    enabled: Boolean(initialStoreId),
  });
  const storeNotPublished = esNoPublicado(storeError);
  useContarVisita(fetchedStore ? initialStoreId : null);

  // Normaliza lo que llega por `state` desde el directorio para pintar la cabecera
  // mientras viaja la ficha completa. NO inventa valores: un dato que el backend no
  // mando se muestra vacio, no con el de una tienda de ejemplo.
  const resolveStore = (inputStore) => {
    if (!inputStore || typeof inputStore === 'string' || !inputStore.nombre) return null;
    return {
      id: inputStore.id,
      nombre: inputStore.nombre,
      rut: inputStore.rut || '',
      tipo: inputStore.tipo || '',
      ciudad: inputStore.ciudad || '',
      totalPublicaciones: inputStore.totalPublicaciones ?? 0,
      rating: inputStore.rating ?? 0,
      reviewCount: inputStore.reviewCount ?? 0,
      responseRate: inputStore.responseRate ?? null,
      responseTimeLabel: inputStore.responseTimeLabel || '',
      verificadoFecha: inputStore.verificadoFecha || '',
      marcasEspecialistas: Array.isArray(inputStore.marcasEspecialistas) ? inputStore.marcasEspecialistas : [],
      marcasVehiculoDisponibles: Array.isArray(inputStore.marcasVehiculoDisponibles) ? inputStore.marcasVehiculoDisponibles : [],
      metodosEnvio: Array.isArray(inputStore.metodosEnvio) ? inputStore.metodosEnvio : [],
      minimoDespacho: inputStore.minimoDespacho ?? null,
      logoUrl: inputStore.logoUrl || null,
      coverUrl: inputStore.coverUrl || DEFAULT_STORE_COVER,
      instagramUrl: inputStore.instagramUrl || null,
      facebookUrl: inputStore.facebookUrl || null,
      tiktokUrl: inputStore.tiktokUrl || null,
      descripcion: inputStore.descripcion || '',
      avisoTienda: inputStore.avisoTienda || '',
      direccion: inputStore.direccion || '',
      telefono: inputStore.telefono || '',
      email: inputStore.email || '',
      esOficial: !!inputStore.esOficial,
    };
  };

  // Mientras viaja la ficha se usa lo precargado del directorio, que son datos reales.
  const previewStore = resolveStore(store);
  // Si el backend dice que no existe, la precarga NO sirve de reemplazo: llegar desde un
  // directorio ya cargado en otra pestana mostraria igual una tienda que acaba de dejar de
  // publicar. El 404 manda sobre lo que traiamos en la mano.
  const currentStore = storeNotPublished ? null : (fetchedStore || previewStore);
  const esDestacada = useDestacados('tiendas').es(currentStore?.id ?? store?.id);
  // No existe, o dejo de ser publica (suspendida o bloqueada por mediacion, que responden
  // 404). Un fallo pasajero no cuenta: ver utils/publicacion.
  const storeUnavailable = storeNotPublished || (!currentStore && !storeLoading && !storeError);
  const storeFailed = Boolean(storeError) && !storeNotPublished && !currentStore;
  // Titulo y SEO con la ficha completa: quien entra directo (Google, un enlace compartido) no
  // trae la precarga del directorio y antes veia "Tienda | RepuesTop".
  useDocumentTitle(storeTitle(currentStore) || 'Tienda');
  const { data: sobreTienda } = useSobreTienda(fetchedStore?.id);
  usePageSeo(fetchedStore && !storeNotPublished ? storeSeo(fetchedStore, sobreTienda) : null);
  useNoIndexWhen(storeUnavailable);
  const storeId = currentStore?.id;
  const historias = useHistorias('tienda', storeId);
  const rating = Number(currentStore?.rating ?? 0);
  const reviewCount = Number(currentStore?.reviewCount ?? 0);
  const responseRate = currentStore?.responseRate != null ? Number(currentStore.responseRate) : null;
  const shippingMethods = parseShippingMethods(currentStore?.metodosEnvio);
  const specialistBrands = (currentStore?.marcasEspecialistas || [])
    .map((brand) => typeof brand === 'string' ? brand : (brand?.nombre || brand?.name || ''))
    .filter(Boolean);
  const socialLinks = storeSocialLinks(currentStore);
  // Solo las redes con enlace; abren el perfil de la tienda en otra pestaña.
  const redes = socialLinks.length > 0 && (
    <div className="store-social-links">
      {socialLinks.map((social) => (
        <a
          key={social.key}
          href={social.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="store-social-link"
          aria-label={`${social.label} de ${currentStore.nombre}`}
          title={social.label}
        >
          <SocialIcon network={social.key} size={15} />
        </a>
      ))}
    </div>
  );
  const isVerified = currentStore?.esOficial || rating >= 4.5;
  const isOwnStore = Boolean(
    onEditStore ||
    (user?.sellerId && (String(user.sellerId) === String(storeId) || String(user.sellerId) === String(currentStore?.proveedorId))) ||
    (user?.storeId && (String(user.storeId) === String(storeId) || String(user.storeId) === String(currentStore?.proveedorId))) ||
    (user?.tiendaId && (String(user.tiendaId) === String(storeId) || String(user.tiendaId) === String(currentStore?.proveedorId))) ||
    (user?.proveedorId && (String(user.proveedorId) === String(storeId) || String(user.proveedorId) === String(currentStore?.proveedorId))) ||
    (user?.userId && String(user.userId) === String(currentStore?.proveedorId || currentStore?.id)) ||
    (user?.id && String(user.id) === String(currentStore?.proveedorId || currentStore?.id)) ||
    (user?.storeName && currentStore?.nombre && user.storeName.toLowerCase().trim() === currentStore.nombre.toLowerCase().trim()) ||
    (user?.nombreTienda && currentStore?.nombre && user.nombreTienda.toLowerCase().trim() === currentStore.nombre.toLowerCase().trim())
  );

  const vistas = useVistaTienda(storeId);
  const busquedaPorPatente = (
    <TiendaPatente vehiculo={initialActiveVehicle} onVehiculo={onVehicleChange} onVerRepuestos={vistas.abrirTodos} />
  );

  const compartir = useCompartir({
    titulo: currentStore?.nombre || 'RepuesTop',
    texto: `Mira los repuestos de ${currentStore?.nombre || 'esta tienda'} en RepuesTop`,
  });

  const toggleSavedStore = () => {
    if (!user) { openAuthModal(); return; }
    toggleStore(currentStore);
  };

  if (storeUnavailable || !currentStore) {
    return (
      <div className="store-public-profile-wrapper">
        <div className="store-unavailable-panel">
          {storeUnavailable ? (
            <>
              <span className="store-unavailable-icon"><StoreIcon size={30} /></span>
              <h2>Esta tienda no está disponible</h2>
              <p>
                Puede que haya dejado de publicar en RepuesTop o que el enlace no
                corresponda a ninguna tienda. Revisa el directorio para encontrar otras
                tiendas con el repuesto que buscas.
              </p>
              <button type="button" className="btn-auth-primary" onClick={onBackToStores}>
                Ver todas las tiendas
              </button>
            </>
          ) : storeFailed ? (
            <>
              <span className="store-unavailable-icon"><StoreIcon size={30} /></span>
              <h2>No pudimos cargar la tienda</h2>
              <p>{storeError.message}</p>
              <button type="button" className="btn-auth-primary" onClick={() => retryStore()}>
                Reintentar
              </button>
            </>
          ) : (
            <p className="store-unavailable-loading">Cargando la tienda…</p>
          )}
        </div>
      </div>
    );
  }

  const portada = currentStore.coverUrl || DEFAULT_STORE_COVER;
  const fotos = (sobreTienda?.fotos || []).map(resolveMediaUrl).filter(Boolean);
  const totalProductos = Math.max(Number(currentStore.totalPublicaciones ?? 0), vistas.total);
  const guardada = isStoreSaved(currentStore.id);

  const logo = (
    <div className="store-avatar-box">
      {currentStore.logoUrl && !logoError ? (
        <img src={currentStore.logoUrl} alt={currentStore.nombre} className="store-avatar-img" onError={() => setLogoError(true)} />
      ) : (
        <div className="store-avatar-fallback" style={{ backgroundColor: currentStore.bgColor || '#0066ff' }}>
          <span>{currentStore.initials || 'RT'}</span>
        </div>
      )}
    </div>
  );

  const infoTienda = (
    <TiendaInfo
      horario={sobreTienda?.horario}
      anioInicio={sobreTienda?.anioInicio}
      productos={totalProductos.toLocaleString('es-CL')}
      envios={shippingMethods.map((metodo) => resolveShippingService(metodo).label).join(', ') || 'Sin métodos declarados'}
      minimo={minimoVigente(currentStore.minimoDespacho) ? formatMinimo(currentStore.minimoDespacho) : null}
      respuesta={currentStore.responseTimeLabel}
      marcas={specialistBrands.join(', ')}
      registro={currentStore.verificadoFecha}
    />
  );

  return (
    <div className={`store-public-profile-wrapper${esDestacada ? ' tp-destacada' : ''}`}>
      <TiendaCinta texto={currentStore.avisoTienda} />

      {/* En el celular la portada queda limpia: solo la imagen, con volver y las opciones encima. */}
      <TiendaPortada
        nombre={currentStore.nombre}
        verificada={isVerified}
        imagen={portada}
        destacada={esDestacada ? 'Tienda destacada' : null}
        especialidad={specialistBrands.length ? `Especialistas en ${specialistBrands.slice(0, 3).join(', ')}` : currentStore.ciudad}
      >
        {isMobile ? (
          <div className="store-mobile-cover-bar">
            <button className="store-cover-icon-button" onClick={onBack || onBackToStores} type="button" aria-label={backLabel}>
              <ArrowLeft size={18} />
            </button>
            <button
              className="store-cover-icon-button"
              onClick={() => setMobileActionsOpen(true)}
              type="button"
              aria-label="Guardar, compartir y más opciones de la tienda"
              aria-haspopup="dialog"
              aria-expanded={mobileActionsOpen}
            >
              <MoreHorizontal size={19} />
            </button>
          </div>
        ) : (
          <div className="tp-portada-barra">
            <button type="button" onClick={onBack || onBackToStores}><ArrowLeft size={15} /> {backLabel}</button>
            {onEditStore && <button type="button" onClick={onEditStore}><PenLine size={14} /> Editar tienda</button>}
          </div>
        )}
      </TiendaPortada>

      <TiendaIdentidad
        logo={<LogoHistoria historias={historias} nombre={currentStore.nombre}>{logo}</LogoHistoria>}
        reels={historias.reels.length > 0 && <Destacadas historias={historias} nombre={currentStore.nombre} />}
        destacada={esDestacada ? 'Promocionada' : null}
        fundadora={currentStore.fundador}
        nombre={currentStore.nombre}
        verificada={isVerified}
        rating={rating}
        opiniones={reviewCount}
        onOpiniones={() => vistas.abrir('opiniones')}
      >
        <button
          className={`tp-boton ${guardada ? 'is-guardada' : ''}`}
          onClick={toggleSavedStore}
          type="button"
          aria-pressed={guardada}
          title={guardada ? 'Quitar tienda de favoritos' : 'Guardar tienda en favoritos'}
        >
          <Heart size={19} className={guardada ? 'fill-current' : ''} aria-hidden="true" />
          <span>{guardada ? 'Siguiendo' : 'Seguir tienda'}</span>
        </button>
        <button type="button" className="tp-boton is-claro" onClick={() => vistas.abrir('preguntas')}>
          <MessageCircleMore size={19} aria-hidden="true" />
          <span>Contactar</span>
        </button>
        {!isMobile && <MenuCompartir opciones={compartir.opciones} titulo="Compartir enlace de la tienda" />}
      </TiendaIdentidad>
      <HistoriaAbierta historias={historias} nombre={currentStore.nombre} logo={currentStore.logoUrl} boton="Ver sus repuestos" alTocar={() => vistas.abrir('productos')} />

      <TiendaCifras
        productos={totalProductos}
        ventas={currentStore.ventas}
        rating={rating}
        opiniones={reviewCount}
        anioInicio={sobreTienda?.anioInicio}
        metodosEnvio={currentStore.metodosEnvio}
      />

      {isMobile && mobileActionsOpen && (
        <HojaOpciones
          nombre={currentStore.nombre}
          etiqueta="Opciones de la tienda"
          guardar={{ texto: guardada ? 'Quitar de tiendas guardadas' : 'Guardar tienda', Icono: Heart, activa: guardada, elegir: toggleSavedStore }}
          compartir={compartir.opciones}
          onCerrar={cerrarOpciones}
        >
          {/* Reportar exige sesion (ContextualReportButton no se pinta sin usuario). */}
          {(onEditStore || (!isOwnStore && user)) && <small className="store-actions-group-label">Más</small>}
          {onEditStore && (
            <button type="button" className="store-actions-option" onClick={() => { cerrarOpciones(); onEditStore(); }}>
              <PenLine size={18} /> <span>Editar tienda</span>
            </button>
          )}
          {!isOwnStore && (
            <ContextualReportButton
              tipoObjeto="TIENDA"
              objetoId={storeId}
              objetoTitulo={currentStore.nombre}
              className="store-actions-option is-danger"
              label="Reportar tienda"
            />
          )}
        </HojaOpciones>
      )}

      <TiendaPestanas vistas={vistas} productos={totalProductos} opiniones={reviewCount} />

      {vistas.enCatalogo ? (
        <>
          <div className="container tp-patente is-catalogo">{busquedaPorPatente}</div>
          {/* El MISMO catálogo de /repuestos (filtros en el servidor, paginado real) con la tienda fija. */}
          {vistas.mostrarCatalogo && (
            <PartsCatalogView
              key={vistas.montaje}
              lockedStoreId={storeId}
              storeName={currentStore.nombre}
              storeLogo={currentStore.logoUrl}
              activeVehicle={vistas.enPestanaDeMarca ? null : initialActiveVehicle}
              onVehicleChange={onVehicleChange}
              onQuickView={onQuickView}
              onOpenQuote={onOpenQuote}
              initialCatalogFilter={catalogUrl.filter}
              initialSearchQuery={catalogUrl.query}
              initialPage={catalogUrl.page}
              initialShowAll={catalogUrl.showAll}
              initialAdvancedFilters={catalogUrl.advanced}
              onNavigationStateChange={syncStoreCatalogUrl}
            />
          )}
        </>
      ) : (
        <div className="container tp-cuerpo">
          <div className="tp-principal">
            {vistas.seccion === 'inicio' && (
              <>
                <TiendaSobre key={storeId} nombre={currentStore.nombre} ciudad={currentStore.ciudad} descripcion={currentStore.descripcion} foto={fotos[0]} />
                <TiendaCategorias categorias={vistas.categorias} onElegir={vistas.abrirCategoria} onVerTodas={() => vistas.abrir('categorias')} />
                <TiendaRepuestos storeId={storeId} onView={onQuickView} onVerTodos={vistas.abrirTodos}
                  onVerDestacados={() => vistas.abrir('destacados')} onVerPromocion={vistas.abrirPromocion} />
                {sobreTienda?.bannerUrl && (
                  <img className="tp-banner" src={resolveMediaUrl(sobreTienda.bannerUrl)} alt={`Ofertas de ${currentStore.nombre}`} loading="lazy" />
                )}
                <TiendaBanners storeId={storeId} onAbrir={vistas.abrirPromocion}>
                  <TiendaPromos onPrecios={vistas.abrirPorPrecio} onProductos={vistas.abrirTodos} />
                </TiendaBanners>
              </>
            )}

            {vistas.seccion === 'promocion' && (
              <TiendaPromocion storeId={storeId} promocionId={vistas.promocionId} onView={onQuickView} onVolver={() => vistas.abrir(null)} />
            )}
            {vistas.seccion === 'destacados' && <TiendaDestacados storeId={storeId} onView={onQuickView} onVolver={() => vistas.abrir(null)} />}

            {vistas.seccion === 'categorias' && vistas.listo && <TiendaCategorias categorias={vistas.categorias} onElegir={vistas.abrirCategoria} />}

            {vistas.seccion === 'opiniones' && (
              <OpinionesEnPagina kind="store" id={storeId} title="Opiniones de la tienda"
                emptyText="Las escriben los compradores después de recibir su pedido." />
            )}

            {vistas.seccion === 'informacion' && (
              <>
                {infoTienda}
                <TiendaPorQue nombre={currentStore.nombre} atributos={sobreTienda?.atributos} />
                <TiendaGaleria contenedor="" nombre={currentStore.nombre} imagenes={[...new Set([portada, ...fotos])]} />
                <TiendaComparte
                  contenedor=""
                  nombre={currentStore.nombre}
                  onCopiar={compartir.copiar}
                  onCompartir={compartir.compartir}
                />
              </>
            )}

            {vistas.seccion === 'politicas' && <TiendaPoliticas tienda={currentStore} sobre={sobreTienda} />}

            {vistas.seccion === 'preguntas' && (
              <>
                <TiendaPreguntas tienda={currentStore} onProductos={vistas.abrirTodos} onPoliticas={() => vistas.abrir('politicas')} />
                <TiendaAyuda tienda={currentStore} />
              </>
            )}
          </div>

          <TiendaLateral
            tienda={currentStore}
            sobre={sobreTienda}
            vistas={vistas}
            patente={busquedaPorPatente}
            redes={redes}
            reportar={!isOwnStore && !isMobile && (
              <ContextualReportButton
                tipoObjeto="TIENDA"
                objetoId={storeId}
                objetoTitulo={currentStore.nombre}
                className="tp-enlace"
                label="Reportar tienda"
              />
            )}
          />
        </div>
      )}

      <PerfilAviso texto={compartir.aviso} />
    </div>
  );
}
