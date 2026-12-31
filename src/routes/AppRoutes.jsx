import React, { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './AppLayout';
import RequireAuth from './RequireAuth';
import ScrollToTop from './ScrollToTop';
import { COMUNIDAD_ACTIVA } from '../config/comunidad';
import { ROUTES } from './paths';
import CalendarioCuenta from '../components/calendario/CalendarioCuenta';
import RouteErrorBoundary from '../components/RouteErrorBoundary';
import PageLoadingSkeleton from '../components/skeletons/PageLoadingSkeleton';

// Code-splitting por ruta (Fase 8)
const HomePage = lazy(() => import('../pages/HomePage'));
const CatalogPage = lazy(() => import('../pages/CatalogPage'));
const ProductPage = lazy(() => import('../pages/ProductPage'));
const StoresPage = lazy(() => import('../pages/StoresPage'));
const StorePage = lazy(() => import('../pages/StorePage'));
const SharedQuotePage = lazy(() => import('../pages/SharedQuotePage'));
const AccesoSoportePage = lazy(() => import('../pages/AccesoSoportePage'));
const RestablecerClavePage = lazy(() => import('../pages/RestablecerClavePage'));
const HelpCenterPage = lazy(() => import('../pages/HelpCenterPage'));
const HelpHomeView = lazy(() => import('../pages/help/HelpHomeView'));
const HelpCategoryView = lazy(() => import('../pages/help/HelpCategoryView'));
const HelpContactView = lazy(() => import('../pages/help/HelpContactView'));
const HelpAllFaqsView = lazy(() => import('../pages/help/HelpAllFaqsView'));
const TermsPage = lazy(() => import('../pages/TermsPage'));
const PrivacyPage = lazy(() => import('../pages/PrivacyPage'));
const AboutPage = lazy(() => import('../pages/AboutPage'));
const BeneficiosPage = lazy(() => import('../pages/BeneficiosPage'));
const DesarrolladoresPage = lazy(() => import('../pages/DesarrolladoresPage'));
const BeneficiosTiendasPage = lazy(() => import('../pages/BeneficiosTiendasPage'));
const PlanesProximos = lazy(() => import('../components/beneficios/PlanesProximos'));
const BeneficiosTalleresPage = lazy(() => import('../pages/BeneficiosTalleresPage'));
const PlateSearchPage = lazy(() => import('../pages/PlateSearchPage'));
const TalleresPage = lazy(() => import('../pages/TalleresPage'));
const AuctionsPage = lazy(() => import('../pages/AuctionsPage'));
const AuctionDetailPage = lazy(() => import('../pages/AuctionDetailPage'));
const AuctionCheckoutPage = lazy(() => import('../pages/AuctionCheckoutPage'));
const FaultsPage = lazy(() => import('../pages/FaultsPage'));
const FaultDetailPage = lazy(() => import('../pages/FaultDetailPage'));
const TallerPage = lazy(() => import('../pages/TallerPage'));
const WorkshopRegisterPage = lazy(() => import('../pages/WorkshopRegisterPage'));
const DealerRegisterPage = lazy(() => import('../pages/DealerRegisterPage'));
const ReferralLandingPage = lazy(() => import('../pages/ReferralLandingPage'));
const CartPage = lazy(() => import('../pages/CartPage'));
const CheckoutPage = lazy(() => import('../pages/CheckoutPage'));
const ProfilePage = lazy(() => import('../pages/ProfilePage'));
const SellerRegisterPage = lazy(() => import('../pages/SellerRegisterPage'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));
const PurchaseSuccessPage = lazy(() => import('../pages/PurchaseSuccessPage'));
const ActivarTiendaPage = lazy(() => import('../pages/ActivarTiendaPage'));
const BajaProgramadaPage = lazy(() => import('../pages/BajaProgramadaPage'));
const ComunidadPage = lazy(() => import('../pages/ComunidadPage'));
const PlanGaragePage = lazy(() => import('../pages/PlanGaragePage'));
const GaragePage = lazy(() => import('../pages/GaragePage'));
const MesaTrabajoPage = lazy(() => import('../pages/MesaTrabajoPage'));

export default function AppRoutes() {
  return (
    <>
      <ScrollToTop />
      {/* El calendario del icono de arriba: aquí, porque el perfil queda fuera de `AppLayout`. */}
      <CalendarioCuenta />
      <RouteErrorBoundary>
        <Suspense fallback={<PageLoadingSkeleton />}>
          <Routes>
            {/* Rutas con header/footer/carrito del marketplace */}
            <Route element={<AppLayout />}>
              <Route path={ROUTES.home} element={<HomePage />} />
              <Route path={ROUTES.catalog} element={<CatalogPage />} />
              <Route path={ROUTES.catalogCategory} element={<CatalogPage />} />
              <Route path={ROUTES.plateSearch} element={<PlateSearchPage />} />
              <Route path={ROUTES.product} element={<ProductPage />} />
              <Route path={ROUTES.stores} element={<StoresPage />} />
              <Route path={ROUTES.store} element={<StorePage />} />
              {/* Publica: el enlace de "Compartir cotizacion" se abre sin sesion. */}
              <Route path={ROUTES.sharedQuote} element={<SharedQuotePage />} />
              {/* Publica: el enlace del correo de acceso asistido se abre sin sesion; el token firmado es la autorizacion. */}
              <Route path={ROUTES.accesoSoporte} element={<AccesoSoportePage />} />
              {/* Publica: el token del enlace es la autorizacion para crear la contraseña. */}
              <Route path={ROUTES.restablecerClave} element={<RestablecerClavePage />} />
              <Route path={ROUTES.activateStore} element={<RequireAuth><ActivarTiendaPage /></RequireAuth>} />
              <Route path={ROUTES.planCancelled} element={<BajaProgramadaPage />} />
              <Route path={ROUTES.talleres} element={<TalleresPage />} />
              {/* Enlaces viejos del Mural de Anuncios: el anuncio ya no existe, el buscador de
                  talleres es su reemplazo. */}
              <Route path={ROUTES.legacyAdsWall} element={<Navigate to={ROUTES.talleres} replace />} />
              <Route path={ROUTES.legacyAdDetail} element={<Navigate to={ROUTES.talleres} replace />} />
              <Route path={ROUTES.auctions} element={<AuctionsPage />} />
              <Route path={ROUTES.auctionDetail} element={<AuctionDetailPage />} />
              <Route path={ROUTES.auctionCheckout} element={<RequireAuth><AuctionCheckoutPage /></RequireAuth>} />
              {/* El mural y el detalle de una falla son públicos; publicar y participar exige sesión. */}
              <Route path={ROUTES.faults} element={<FaultsPage />} />
              <Route path={ROUTES.faultDetail} element={<FaultDetailPage />} />
              {/* Perfil publico del taller y su registro como cuenta propia. */}
              <Route path={ROUTES.workshop} element={<TallerPage />} />
              <Route path={ROUTES.workshopRegister} element={<WorkshopRegisterPage />} />
              {COMUNIDAD_ACTIVA && <Route path={ROUTES.dealerRegister} element={<DealerRegisterPage />} />}
              {/* QR del taller: página pública de bienvenida con su código de invitación. */}
              <Route path={ROUTES.referral} element={<ReferralLandingPage />} />
              <Route path={ROUTES.about} element={<AboutPage />} />
              <Route path={ROUTES.benefits} element={<BeneficiosPage />} />
              <Route path={ROUTES.developers} element={<DesarrolladoresPage />} />
              <Route path={ROUTES.benefitsStores} element={<BeneficiosTiendasPage />} />
              <Route path={ROUTES.benefitsWorkshops} element={<BeneficiosTalleresPage />} />
              {COMUNIDAD_ACTIVA && <Route path={ROUTES.benefitsDealers} element={<PlanesProximos clave="automotora" />} />}
              {COMUNIDAD_ACTIVA && <Route path={ROUTES.benefitsGarage} element={<PlanesProximos clave="garage" />} />}
              {/* El carrito es público: un invitado tiene que poder revisarlo antes de
                  iniciar sesión. El checkout sí exige sesión. */}
              <Route path={ROUTES.cart} element={<CartPage />} />
              <Route
                path={ROUTES.checkout}
                element={<RequireAuth><CheckoutPage /></RequireAuth>}
              />
              <Route
                path={ROUTES.purchaseSuccess}
                element={<RequireAuth><PurchaseSuccessPage /></RequireAuth>}
              />
              <Route path={ROUTES.workshopJob} element={<RequireAuth><MesaTrabajoPage /></RequireAuth>} />
              {/* Comunidad y Garage: con el interruptor apagado no existen (caen en el 404). */}
              {COMUNIDAD_ACTIVA && [ROUTES.community, ROUTES.communityPost, ROUTES.contests, ROUTES.contest, ROUTES.vehicles, ROUTES.vehicleSale, ROUTES.vehicleGarage, ROUTES.offerGarage, ROUTES.people, ROUTES.person].map((path) => (
                <Route key={path} path={path} element={<ComunidadPage />} />
              ))}
              {COMUNIDAD_ACTIVA && [ROUTES.garageConsult, ROUTES.garageTips, ROUTES.garageReceive, ROUTES.garageShared, ROUTES.garageReports, ROUTES.garageDiagnosis, ROUTES.garageVehicle].map((path) => (
                <Route key={path} path={path} element={<RequireAuth><GaragePage /></RequireAuth>} />
              ))}
              {COMUNIDAD_ACTIVA && <Route path={ROUTES.garagePlan} element={<RequireAuth><PlanGaragePage /></RequireAuth>} />}
              <Route path={ROUTES.notFound} element={<NotFoundPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* Páginas a pantalla completa, sin el chrome del marketplace */}
            {/* Centro de ayuda: header propio + footer del marketplace. `contacto`
                va antes que `:categoria` o el param se lo comería. */}
            <Route path={ROUTES.support} element={<HelpCenterPage />}>
              <Route index element={<HelpHomeView />} />
              <Route path="contacto" element={<HelpContactView />} />
              <Route path="preguntas-frecuentes" element={<HelpAllFaqsView />} />
              <Route path=":categoria" element={<HelpCategoryView />} />
            </Route>

            <Route path={ROUTES.terms} element={<TermsPage />} />
            <Route path={ROUTES.privacy} element={<PrivacyPage />} />
            <Route path={ROUTES.sellerRegister} element={<SellerRegisterPage />} />

            <Route path={ROUTES.profile} element={<Navigate to={`${ROUTES.profile}/resumen`} replace />} />
            {/* Monta el MISMO ProfilePage: el detalle vive dentro del panel y asi reusa todos
                sus handlers -- avanzar estado, cancelar por tienda, calificar -- sin duplicar
                una linea. Va ANTES de `/perfil/:tab`, porque si no `pedidos/123` casaria con la
                ruta de pestaña tomando "pedidos" como tab y el id se perderia. */}
            <Route
              path={ROUTES.profileOrder}
              element={(
                <RequireAuth>
                  <ProfilePage />
                </RequireAuth>
              )}
            />
            {/* Mismo ProfilePage: el detalle de una compra del vendedor. Va antes de
                `/perfil/:tab` por la misma razón que `profileOrder`. */}
            <Route
              path={ROUTES.profilePurchase}
              element={(
                <RequireAuth>
                  <ProfilePage />
                </RequireAuth>
              )}
            />
            <Route
              path={ROUTES.profileTab}
              element={(
                <RequireAuth>
                  <ProfilePage />
                </RequireAuth>
              )}
            />
          </Routes>
        </Suspense>
      </RouteErrorBoundary>
    </>
  );
}


