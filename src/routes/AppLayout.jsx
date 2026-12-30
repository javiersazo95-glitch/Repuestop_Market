import React, { useEffect, useRef } from 'react';
import { Navigate, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import AboutHeader from '../components/about/AboutHeader';
import AuthModal from '../components/AuthModal';
import MobileAppTabBar from '../components/MobileAppTabBar';
import CartAddedToast from '../components/CartAddedToast';
import QuotationRequestModal from '../components/QuotationRequestModal';
import { useAuth } from '../context/AuthContext';
import { useMarketplace } from '../context/MarketplaceContext';
import { useAnchoMinimo } from '../hooks/useAnchoMinimo';
import { useAutomotora } from '../hooks/useAutomotora';
import { rutaProhibidaAutomotora } from '../utils/automotora';
import { useAppNavigation } from './useAppNavigation';
import { catalogPath, profilePath, ROUTES } from './paths';
import { parseCatalogPagePath } from '../data/catalogPages';

/**
 * Chrome compartido (header, footer, carrito y modales globales) para todas las
 * rutas públicas del marketplace. Las páginas a pantalla completa —perfil y
 * registro de vendedor— quedan fuera de este layout.
 */
export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nav = useAppNavigation();
  const {
    activeVehicle, cartCount,
    isAuthModalOpen, authModalOptions, openAuthModal, closeAuthModal,
    quoteProduct, closeQuote,
    searchQuery, setSearchQuery,
  } = useMarketplace();
  const { isLoggedIn, isRestoringSession, user } = useAuth();
  const { esAutomotora } = useAutomotora();
  // En el celular, el Garage y la Comunidad se ven como en la app: traen su propia barra de arriba y no llevan el encabezado ni el pie del market.
  const celular = !useAnchoMinimo(769);
  const comoApp = celular && (isLoggedIn || isRestoringSession) && /^\/(garage|comunidad)(\/|$)/.test(location.pathname);
  const isAboutPage = location.pathname === ROUTES.about;

  // Detección de link de referido o solicitud directa de registro:
  // Si la URL trae `ref=...` o `crear_cuenta=true` / `registro=true` / `register=true`,
  // abre directamente el popup de creación de cuenta rápida (selección Comprador vs Proveedor).
  const hasTriggeredRefModal = useRef(false);
  useEffect(() => {
    if (isLoggedIn) return;
    const hasRef = searchParams.has('ref');
    const wantsRegister = searchParams.get('crear_cuenta') === 'true'
      || searchParams.get('registro') === 'true'
      || searchParams.get('register') === 'true';

    if ((hasRef || wantsRegister) && !hasTriggeredRefModal.current) {
      hasTriggeredRefModal.current = true;
      openAuthModal({ initialStep: 'select_role', isRegistrationFlow: true });
    }
  }, [searchParams, isLoggedIn, openAuthModal]);

  // Una ruta protegida redirige aquí marcando `requireAuth`: abrimos el login y
  // recordamos a dónde quería ir el usuario.
  const redirectedFrom = location.state?.from;
  useEffect(() => {
    if (location.state?.requireAuth && !isLoggedIn) openAuthModal();
    // `openAuthModal` sale del value memoizado de MarketplaceContext y cambia de
    // referencia cada vez que `isAuthModalOpen` cambia (ver su useMemo). Si entra
    // en este array, cerrar el modal recalcula esa referencia, este efecto se
    // repite, `location.state.requireAuth` sigue en true y el modal se reabre
    // solo -- se cierra y aparece de nuevo al instante.
  }, [location.state, isLoggedIn]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sincronizar el buscador global con la ruta: si el usuario no está en el catálogo,
  // el input del header se limpia automáticamente para una nueva búsqueda fresca.
  useEffect(() => {
    if (location.pathname !== ROUTES.catalog && !parseCatalogPagePath(location.pathname)) {
      if (searchQuery) setSearchQuery('');
    }
  }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // El buscador del header es global: al enviarlo la búsqueda queda en la URL
  // del catálogo (`/repuestos?q=...`), así se puede compartir y refrescar.
  const submitSearch = () => {
    const term = searchQuery.trim();
    // En una página fija de categoría o pieza, el filtro está en la ruta y no en los parámetros.
    const fija = parseCatalogPagePath(location.pathname)?.page;
    // Solo se busca dentro de una categoría que la persona eligió. Un id sin nombre lo dejó la búsqueda anterior
    // ("amortiguador yaris") y no se ve en pantalla: con él, buscar después "bujía" daba 0.
    const elegida = searchParams.has('categoria');
    navigate(catalogPath(
      fija ? { category: fija.categoria, subcategory: fija.pieza } : elegida && {
        category: searchParams.get('categoria'),
        categoryId: searchParams.get('categoriaId'),
        subcategory: searchParams.get('subcategoria'),
        subcategoryId: searchParams.get('subcategoriaId'),
      },
      { q: term }
    ));
  };

  return (
    <div className="repuestop-high-trust-app">
      {comoApp ? null : isAboutPage ? (
        <AboutHeader
          onBack={nav.goBack}
          onHome={nav.goHome}
          onSeller={nav.goSellerRegister}
          onLogin={openAuthModal}
        />
      ) : <Header
        activeVehicle={activeVehicle}
        onOpenAuthModal={openAuthModal}
        onOpenProfile={nav.goProfile}
        onOpenHome={nav.goHome}
        onOpenHelp={nav.goHelp}
        cartCount={cartCount}
        onOpenCart={nav.goCart}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onSearchSubmit={submitSearch}
        onSelectCategory={(filter, extra) => nav.goCatalog(filter, extra)}
      />}

      {/* Una automotora solo vende y compra vehículos: lo de repuestos y talleres la devuelve a su panel. */}
      {esAutomotora && rutaProhibidaAutomotora(location.pathname) ? <Navigate to={profilePath('resumen')} replace /> : <Outlet />}

      {!comoApp && <Footer />}

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={closeAuthModal}
        modalOptions={authModalOptions}
        onOpenSellerRegister={nav.goSellerRegister}
        onLoginSuccess={() => {
          // Si el usuario está comprando, iniciar sesión no debe sacarlo del flujo.
          const enFlujoDeCompra = location.pathname.startsWith(ROUTES.cart)
            || location.pathname.startsWith(ROUTES.checkout);
          if (!enFlujoDeCompra) {
            // El taller entra directo a su Espacio de trabajo; el resto, a su resumen.
            const defaultTarget = profilePath(localStorage.getItem('repuestop_role') === 'WORKSHOP' ? 'espacio_trabajo' : 'resumen');
            navigate(redirectedFrom || authModalOptions?.redirectTo || defaultTarget, { replace: true });
          }
        }}
      />

      <QuotationRequestModal
        product={quoteProduct}
        isOpen={!!quoteProduct}
        onClose={closeQuote}
        activeVehicle={activeVehicle}
        user={user}
        isLoggedIn={isLoggedIn}
        onRequireLogin={() => {
          closeQuote();
          openAuthModal();
        }}
      />

      <CartAddedToast />
      <MobileAppTabBar />

    </div>
  );
}

