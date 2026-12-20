import React, { useCallback, lazy, Suspense } from 'react';
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { PROFILE_TABS, profileOrderPath, profilePath, ROUTES } from '../routes/paths';
import { useAppNavigation } from '../routes/useAppNavigation';
import { useDocumentTitle } from '../routes/useDocumentTitle';
import { useSellerApproval } from '../hooks/useSellerApproval';
import { useSellerBlocked } from '../hooks/useSellerBlocked';
import { esConfiguracion } from '../utils/configuracionTienda';
import { useAuth } from '../context/AuthContext';
import { perfilDeCuenta } from '../data/guiasPerfil';
import { COMUNIDAD_ACTIVA } from '../config/comunidad';
import { destinoTaller } from '../utils/estudioTaller';
import { rolTieneGarage } from '../hooks/useTieneGarage';

const CuentaAutomotora = lazy(() => import('../components/automotora/CuentaAutomotora'));
const ProfileDashboard = lazy(() => import('../components/ProfileDashboard'));

function ProfileSkeleton() {
  return (
    <div className="container py-12 flex justify-center items-center min-h-[400px]">
      <div className="animate-pulse flex flex-col items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-slate-200" />
        <div className="h-4 w-48 bg-slate-200 rounded" />
        <div className="h-3 w-32 bg-slate-100 rounded" />
      </div>
    </div>
  );
}

export default function ProfilePage() {
  // `/perfil/pedidos/:orderId` monta esta misma pagina. Cuando viene `orderId`, el panel
  // muestra el DETALLE de ese pedido en lugar del listado -- misma pestaña, con su propio
  // "atras" del navegador -- en vez de abrirlo como popup.
  const { tab, orderId } = useParams();
  const { pathname, search } = useLocation();
  // `/perfil/compras/:orderId` y `/perfil/pedidos/:orderId` nombran el param igual; se
  // distinguen por el path para saber si el detalle se ve como comprador o como vendedor.
  const isPurchaseDetail = Boolean(orderId) && pathname.startsWith('/perfil/compras/');
  const navigate = useNavigate();
  useDocumentTitle('Mi cuenta');
  const nav = useAppNavigation();
  const { role, user } = useAuth();
  // plan_retorno_flow.md Fase 3: PagoController redirige aqui con
  // ?status=failure|pending&orderId=... cuando el pago no quedo aprobado. Se pasa a
  const [searchParams, setSearchParams] = useSearchParams();
  const paymentStatus = searchParams.get('status');
  const paymentOrderId = searchParams.get('orderId');
  // Enlaces profundos de la campana de notificaciones: `?pedido=` abre el detalle del
  // pedido y `?ticket=` la consulta de soporte. Sin esto la notificacion dejaba al
  // usuario en la pestaña correcta pero sin abrir lo que le avisaron.
  const deepLinkOrderId = searchParams.get('pedido');
  const deepLinkTicketId = searchParams.get('ticket');
  const deepLinkQuoteId = searchParams.get('cotizacion');

  const handleClearDeepLink = useCallback((paramKey) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete(paramKey);
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  // Una tienda que el backoffice todavia no aprueba no tiene panel: su lugar es el flujo
  // de postulacion, que es donde sube documentos y ve en que fase va. Solo la aprobacion
  // del backoffice abre esta puerta.
  const { isSeller, isApproved, isUnknown } = useSellerApproval();
  // La tienda BLOQUEADA es otro caso y NO va a `/vender`: tiene banner y apelacion en el
  // panel. Mandarla a postular seria decirle que se registre de nuevo.
  const { isBlocked } = useSellerBlocked();
  const mustCompleteApplication = isSeller && !isBlocked && !isUnknown && !isApproved;

  // `replace`: el panel corrige una pestana que la cuenta suspendida no puede ver sin dejarla en
  // el historial (si no, "atras" volvia a ella y quedaba en un bucle).
  const handleTabChange = useCallback((nextTab, options) => {
    // Entre funciones de «Configuración» la vista es la misma: ella acomoda el scroll.
    const mismaVista = isSeller && esConfiguracion(tab) && esConfiguracion(nextTab);
    navigate(profilePath(nextTab), { replace: Boolean(options?.replace), state: mismaVista ? { mismaVista } : undefined });
  }, [navigate, isSeller, tab]);

  // El centro de ayuda salió del perfil: los enlaces y marcadores viejos a
  // /perfil/soporte siguen funcionando apuntando a la vista propia.
  if (tab === 'soporte') {
    return <Navigate to={ROUTES.support} replace />;
  }

  if (mustCompleteApplication) {
    return <Navigate to={ROUTES.sellerRegister} replace />;
  }

  if (tab === 'direcciones') {
    return <Navigate to={profilePath('resumen')} replace />;
  }

  // La acreditación del servicio automotriz vive dentro de "Mi taller", igual que lo que antes
  // era "Gestión de anuncios". Los enlaces viejos caen ahí.
  if (tab === 'acreditar_servicio' || tab === 'anuncios') {
    return <Navigate to={profilePath('mi_taller')} replace />;
  }

  // Los datos y la personalización de la tienda son una sola vista.
  if (tab === 'tienda_personalizar') {
    return <Navigate to={profilePath('tienda_datos')} replace />;
  }

  // «Compras» y «Mis cotizaciones» son de la tienda que compra: para un comprador o un taller la misma
  // lista está en «Pedidos» y «Cotizaciones», y estas direcciones abrían la vista en blanco.
  const equivalente = !isSeller && { compras: 'pedidos', mis_cotizaciones: 'cotizaciones' }[isPurchaseDetail ? 'compras' : tab];
  if (equivalente) {
    return <Navigate to={`${isPurchaseDetail ? profileOrderPath(orderId) : profilePath(equivalente)}${search}`} replace />;
  }

  // El taller reúne sus datos y su perfil en una sola vista: los enlaces de antes abren su sección.
  const destino = role === 'WORKSHOP' && destinoTaller(tab, searchParams);
  if (destino) return <Navigate to={destino} replace />;

  // `/perfil/pedidos/:orderId` no declara `:tab`, asi que `tab` llega vacio: sin esta guarda la
  // ruta del detalle caia en el 404 antes de renderizar nada. Su pestaña es siempre "pedidos".
  if (!orderId && !PROFILE_TABS.includes(tab)) {
    return <Navigate to={ROUTES.notFound} state={{ requestedPath: `${ROUTES.profile}/${tab}` }} replace />;
  }

  if (perfilDeCuenta(role, user) === 'dealer') {
    return (
      <Suspense fallback={<ProfileSkeleton />}>
        <CuentaAutomotora tab={orderId ? 'resumen' : tab} onTabChange={handleTabChange} onBackToStore={nav.goHome} ticketId={deepLinkTicketId} onClearDeepLink={handleClearDeepLink} abrirMas={searchParams.has('mas')} />
      </Suspense>
    );
  }
  // Pestañas de la automotora, o del Garage: con el interruptor apagado, o en una tienda o un taller.
  if (['flota', 'bandeja', 'mi_automotora'].includes(tab) || (!COMUNIDAD_ACTIVA && ['garage', 'mis_ventas'].includes(tab)) || (!COMUNIDAD_ACTIVA && tab === 'planes' && perfilDeCuenta(role, user) === 'buyer') || (tab === 'garage' && !rolTieneGarage(role))) {
    return <Navigate to={profilePath('resumen')} replace />;
  }

  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfileDashboard
        initialTab={orderId ? (isPurchaseDetail ? 'compras' : 'pedidos') : tab}
        detailOrderId={isPurchaseDetail ? undefined : orderId}
        detailPurchaseId={isPurchaseDetail ? orderId : undefined}
        onTabChange={handleTabChange}
        deepLinkOrderId={deepLinkOrderId}
        deepLinkTicketId={deepLinkTicketId}
        deepLinkQuoteId={deepLinkQuoteId}
        onClearDeepLink={handleClearDeepLink}
        onBackToStore={nav.goHome}
        paymentStatus={paymentStatus}
        paymentOrderId={paymentOrderId}
      />
    </Suspense>
  );
}

