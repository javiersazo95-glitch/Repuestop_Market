import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Palette,
  ArrowLeft, LayoutGrid, Package, Heart, UserCog, Store, ShoppingBag,
  MessageSquare, LogOut, Star, TrendingUp, Truck, Check, Save, X,
  Clock, ShieldCheck, PackageCheck, Loader2, Inbox, Search,
  ArrowUpRight, Sparkles, Camera, Upload, Image as ImageIcon,
  AlertTriangle, ReceiptText, Plus, MessageCircleQuestion, Headphones, Wallet,
  Menu, ChevronRight, Home, Car, MapPin, PlayCircle, Gavel, PackageSearch, Wrench, CalendarClock,
  Cog, Gauge, Telescope, Box, QrCode, CreditCard, LifeBuoy, Settings
} from 'lucide-react';
import EngineIcon from './EngineIcon';
import ProfileMoreMenu from './ProfileMoreMenu';
import ProfileSidebar from './ProfileSidebar';
import MiTiendaConfiguracion from './MiTiendaConfiguracion';
import { useConfiguracionTienda } from '../hooks/useConfiguracionTienda';
import { esConfiguracion, FUNCIONES, funcionesQueFaltan } from '../utils/configuracionTienda';
import InvitacionTienda from './tienda-estudio/InvitacionTienda';
import { useInvitacionTienda } from '../hooks/useInvitacionTienda';
import { datosDeTienda } from '../utils/datosTienda';
import AssistantVisibilityScreen from './assistant/visibility/AssistantVisibilityScreen';
import { AssistantMissingPopup, AssistantReminderIcon, AssistantVisibilityCard } from './assistant/visibility/AssistantReminder';
import { useAssistantReminder } from '../utils/assistantReminder';
import ActivacionTiendaAviso from './ActivacionTiendaAviso';
import { tieneMiPlan } from '../utils/activacionTienda';
import { getGuiaInicioTiendaApi } from '../services/api';
import MiTiendaPersonalizar from './MiTiendaPersonalizar';
import MiTallerPersonalizar from './talleres/MiTallerPersonalizar';
import { getActivacionTiendaApi } from '../services/api';
import '../styles/assistant.css';
import '../styles/assistant-visibility.css';
import { MOBILE_APP_TABS } from '../data/mobileAppTabs';
import VideoTutorialModal from './VideoTutorialModal';
import { useAuth } from '../context/AuthContext';
import RepuesTopLogo from './RepuesTopLogo';
import BlockedAccountReviewModal from './BlockedAccountReviewModal';
import SuspensionPanel from './account-suspension/SuspensionPanel';
import SuspensionBanner from './account-suspension/SuspensionBanner';
import AccountClosureModal from './AccountClosureModal';
import MisDatosPerfil from './mis-datos/MisDatosPerfil';
import ProfileSummaryPanel from './ProfileSummaryPanel';
import WorkshopHomeSummary from './workshop/WorkshopHomeSummary';
import SellerHomeSummary from './seller/SellerHomeSummary';
import SellerSettingsScreen from './seller/SellerSettingsScreen';
import { SELLER_SETTINGS } from '../data/sellerSettings';
import ProfileFeedbackPanel from './ProfileFeedbackPanel';
import ProfileOrdersPanel from './ProfileOrdersPanel';
import ProfileQuotesPanel from './ProfileQuotesPanel';
import AuctionsPage from '../pages/AuctionsPage';
import CatalogPage from '../pages/CatalogPage';
import { useIsMobile } from '../hooks/useIsMobile';
import ProfileAuctionManagementPanel from './ProfileAuctionManagementPanel';
import ProfileMyAuctions from './ProfileMyAuctions';
import ProfileCatalogPanel from './ProfileCatalogPanel';
import ProfileMyQuestionsPanel from './ProfileMyQuestionsPanel';
import ProfileStoreSummaryPanel from './ProfileStoreSummaryPanel';
import {
  getBuyerOrdersApi, getSellerOrdersApi, getFavoritesApi,
  confirmOrderPaymentApi,
  getSellerInventoryApi,
  getSellerInventoryCategoriesApi, getSellerInventorySummaryApi, getSellerConversationsApi, getBuyerConversationsApi, getSellerStoreApi, getSellerBankAccountApi, getSellerProductQuestionsApi,
  uploadProfileImageApi, resolveMediaUrl,
  getStoreCoverTemplatesApi, selectStoreCoverTemplateApi,
  saveConversationQuoteApi, sendConversationMessageApi,
  pauseSellerProductApi, resumeSellerProductApi, deleteSellerProductApi, getSellerFullInventoryApi,
  getSellerVerificationStatusApi, submitSellerVerificationApi, appealSellerVerificationApi, acceptSellerAdhesionApi,
  getSellerPendingWithdrawalsApi,
  getAutomotiveServiceAccreditationApi,
} from '../services/api';
import { useMarketplace } from '../context/MarketplaceContext';
import { qk } from '../services/queryKeys';
import { useSellerBlocked } from '../hooks/useSellerBlocked';
import { useBuyerBlocked } from '../hooks/useBuyerBlocked';
import ProductTopManagementModal from './ProductTopManagementModal';
import QuoteDetailModal from './QuoteDetailModal';
import InquiryChatModal from './inquiry/InquiryChatModal';
import { countInquiryNews, inquirySellerState, isInquiryConversation, isQuotesMenuConversation } from '../utils/inquiry';
import ProfileSupportPanel from './ProfileSupportPanel';
import { INVENTORY_PANEL_URL } from '../config/inventoryPanel';
import SellerChatsView from './SellerChatsView';
import ProfileNotificationsBell from './ProfileNotificationsBell';
import ProfileAppointmentsButton from './ProfileAppointmentsButton';
import HeaderWalletButton from './wallet/HeaderWalletButton';
import AccesoAsistidoPanel from './acceso-asistido/AccesoAsistidoPanel';
import AccesoAsistidoResumen from './acceso-asistido/AccesoAsistidoResumen';
import NewCatalogProductModal from './NewCatalogProductModal';
import SellerProductQuestionsPanel from './SellerProductQuestionsPanel';
import SellerWithdrawalsPanel, { isCompleteBankAccount } from './SellerWithdrawalsPanel';
import MiTallerSection from './talleres/MiTallerSection';
import { DEFAULT_STORE_COVER } from '../services/adapters';
import WorkshopAppointmentsSection from './talleres/WorkshopAppointmentsSection';
import WorkshopReferralsPanel from './workshop/WorkshopReferralsPanel';
import ProfileFavoritesPanel from './ProfileFavoritesPanel';
import FaultsList from './faults/FaultsList';
import AutomotiveServiceAccreditation from './AutomotiveServiceAccreditation';
import ProfileWorkshopServicesPanel from './workshop/ProfileWorkshopServicesPanel';
import ProfileServicioTallerPanel from './workshop/ProfileServicioTallerPanel';
import WorkshopBookingStatus from './workshop/WorkshopBookingStatus';
import PlanTallerAviso from './workshop/PlanTallerAviso';
import WorkshopActiveAppointments from './workshop/WorkshopActiveAppointments';
import { useSavedMarketplaceItems } from '../hooks/useSavedMarketplaceItems';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROUTES, productPath, storePath } from '../routes/paths';
import { orderDisplayCode } from '../data/orderIdentity';
import { deliveryTermsLabel, isConversationPaused, quoteChargeBase, quoteShippingCost } from '../utils/quoteFlow';
import { founderDaysLeft, founderShortLabel } from '../utils/founderBenefit';
import FounderBenefitInfo from './FounderBenefitInfo';
import { useParametro, useRemoteData } from '../remoteConfig/hooks';
import { readFlag } from '../remoteConfig/remoteConfig';

function formatQuoteCLP(value) {
  return `$${Math.round(Number(value) || 0).toLocaleString('es-CL')}`;
}
import { normalizeOrderStatus } from '../data/orderStatusFlow';

// Estados en que un pedido ya termino (para "pedidos en curso" del comprador).
const ORDER_CLOSED_STATES = new Set(['ENTREGADO', 'FINALIZADO', 'CANCELADO', 'REEMBOLSADO', 'RECHAZADO']);
// Pedidos que no suman a lo comprado ni a las ventas del mes: no se pagaron o se cancelaron.
const ORDER_NOT_PAID_STATES = new Set(['PENDIENTE', 'CANCELADO', 'RECHAZADO']);

/** Titulo de la actividad reciente segun el estado del pedido (antes decia "Pedido realizado" siempre). */
function recentOrderTitle(order, isSeller) {
  const status = normalizeOrderStatus(order);
  if (status === 'CANCELADO' || status === 'RECHAZADO') return 'Pedido cancelado';
  if (status === 'PENDIENTE') return 'Pago pendiente';
  return isSeller ? 'Nuevo pedido' : 'Pedido realizado';
}

function recentOrderBadge(order) {
  const status = normalizeOrderStatus(order);
  if (status === 'CANCELADO' || status === 'RECHAZADO') return 'badge-red';
  if (status === 'PENDIENTE') return 'badge-amber';
  return 'badge-emerald';
}

export const CATALOG_PAGE_SIZE_OPTIONS = [12, 24, 48];

// `EstadoTienda` del backend. Es el estado de la TIENDA, distinto del de la revision
// documental (`EstadoRevisionVerificacion`), que vive en SellerVerificationCard.
const STORE_STATUS_CHIP = {
  APPROVED: { label: 'Tienda verificada', className: 'chip-approved' },
  PENDING_VERIFICATION: { label: 'Tienda en revisión', className: 'chip-pending' },
  REJECTED: { label: 'Verificación rechazada', className: 'chip-rejected' },
  SUSPENDED: { label: 'Tienda suspendida', className: 'chip-rejected' },
};
const BUYER_PROFILE_COVER_URL = import.meta.env.VITE_BUYER_PROFILE_COVER_URL
  || 'https://pub-650d4cc5c6be42bc9a81e878e6042ea6.r2.dev/Plantillas/Portadas_Perfil/comprador-default.png';

// Los 3 métodos de envío que reconoce el sistema (ver src/data/shippingMethods.js).
// Antes el formulario era un input de texto libre separado por comas ("Starken,
// Chilexpress, Retiro en Tienda") que no coincidía con este modelo y no validaba
// nada; ahora se editan como checkboxes + precio opcional y se serializan al
// mismo formato de string que ya consume el resto de la app.

// Navegación del panel: cada rol ve solo los accesos que le corresponden.
// Los grupos se recorren tal cual para pintar el sidebar, así que un `id` no
// puede repetirse entre grupos (dos ítems quedarían activos a la vez).
// Mantenedor comun (2026-10-20): cada grupo con `flag` se puede ocultar desde el mantenedor
// (`market.perfil.vendedor.<grupo>` / `market.perfil.comprador.<grupo>`). El grupo sin titulo
// (Resumen) no lleva flag: es la portada del panel y no se apaga. Sin bootstrap se ve todo.
const SELLER_SIDEBAR_GROUPS = [
  {
    title: null,
    items: [
      { id: 'resumen', label: 'Resumen', icon: LayoutGrid }
    ]
  },
  {
    title: 'VENTAS',
    flag: 'market.perfil.vendedor.ventas',
    items: [
      { id: 'pedidos', label: 'Pedidos recibidos', icon: ShoppingBag },
      { id: 'productos', label: 'Productos', icon: Package },
      { id: 'cotizaciones', label: 'Cotizaciones', icon: ReceiptText },
      { id: 'gestion_subastas', label: 'Mis ofertas', icon: Gavel },
      { id: 'preguntas_productos', label: 'Preguntas de productos', icon: MessageCircleQuestion },
      { id: 'chats_compradores', label: 'Chats con compradores', icon: MessageSquare }
    ]
  },
  {
    title: 'MI TIENDA',
    flag: 'market.perfil.vendedor.mi-tienda',
    items: [
      { id: 'tienda_datos', label: 'Mi tienda: datos y diseño', icon: Store },
      { id: 'retiros', label: 'Retirar dinero', icon: Wallet },
      // Solo para tiendas con el modelo de suscripcion.
      { id: 'mi_plan', label: 'Mi plan', icon: CreditCard, href: ROUTES.activateStore, soloConPlan: true },
      // Acceso asistido: sale a produccion con el flag `global.acceso-asistido` (apagado si no hay bootstrap).
      { id: 'ayuda_carga', label: 'Ayuda con la carga', icon: LifeBuoy, flag: 'global.acceso-asistido', flagFallback: false },
      // Una sola vista con sus funciones (`utils/configuracionTienda.js`), de Repuestín a Favoritos.
      { id: 'configuracion', label: 'Configuración', icon: Settings }
    ]
  },
  {
    title: 'SOPORTE',
    flag: 'market.perfil.vendedor.soporte',
    items: [
      { id: 'consultas', label: 'Reportes/Soporte', icon: MessageSquare },
      { id: 'soporte', label: 'Centro de ayuda', icon: Headphones, href: ROUTES.support },
      // 19-oct: video tutorial para tiendas; abre una ventana, no es una pestana.
      { id: 'video_tutorial', label: 'Video tutorial', icon: PlayCircle, action: 'video_tutorial' }
    ]
  }
];

// Secciones que ya no existen para la cuenta vendedora (compras y talleres): un enlace guardado vuelve al resumen.
// Favoritos sí está para la tienda: la app lo ofrece en «Explorar» del menú Más del vendedor.
// «Mis datos y perfil» del comprador y del taller, y las secciones que además tienen dirección propia.
const DATOS_TABS = { datos: null, mis_direcciones: 'direcciones', notificaciones: 'notificaciones', cambiar_clave: 'clave' };

const SELLER_REMOVED_TABS = ['compras', 'mis_cotizaciones', 'mis_preguntas', 'chats_vendedor', 'mi_taller', 'citas_taller', 'taller_personalizar'];

// Cuenta suspendida (pruebas en dev, 2026-10-09): la tienda solo atiende lo ya vendido (sus
// pedidos, sus chats con compradores y sus retiros) y el comprador solo sigue lo que ya pago (sus
// pedidos y el chat con la tienda). El backend corta lo demas (`JwtAuthenticationFilter`); aqui
// se esconde para no chocar contra un 403. Las pestanas de comprador de una cuenta tienda (sus
// propias compras) no cambian: la suspension de la tienda no le impide comprar.
const SELLER_BLOCKED_HIDDEN_TABS = [
  'productos',
  'tienda_asistente',
  'cotizaciones',
  'gestion_subastas',
  'preguntas_productos',
  'tienda_datos',
  'tienda_redes',
  'tienda_envios',
  'tienda_marcas',
  'notificaciones',
  'mi_taller',
  'taller_personalizar',
  'citas_taller',
  // Una cuenta suspendida no deja feedback (pruebas en dev, 2026-10-09).
  'feedback',
];

// El comprador suspendido no reclama ni reporta: "Reportes/Soporte" tambien se oculta. El Centro
// de ayuda sigue (es una ruta propia, no una pestana del panel).
const BUYER_BLOCKED_HIDDEN_TABS = [
  'cotizaciones',
  'subastas',
  'mis_preguntas',
  'favoritos',
  'datos',
  'mi_taller',
  'taller_personalizar',
  'consultas',
  'feedback',
];

const BUYER_SIDEBAR_GROUPS = [
  {
    title: null,
    items: [
      { id: 'resumen', label: 'Resumen', icon: LayoutGrid }
    ]
  },
  {
    title: 'MIS COMPRAS',
    flag: 'market.perfil.comprador.mis-compras',
    items: [
      { id: 'pedidos', label: 'Mis pedidos', icon: Package },
      { id: 'cotizaciones', label: 'Mis cotizaciones', icon: ReceiptText },
      { id: 'subastas', label: 'Encargar repuesto', icon: PackageSearch },
      { id: 'mis_fallas', label: 'Mis fallas', icon: EngineIcon },
      { id: 'mis_preguntas', label: 'Mis preguntas', icon: MessageCircleQuestion },
      { id: 'chats_vendedor', label: 'Chats con vendedor', icon: MessageSquare },
      { id: 'favoritos', label: 'Favoritos', icon: Heart }
    ]
  },
  {
    title: 'MI CUENTA',
    flag: 'market.perfil.comprador.mi-cuenta',
    items: [
      { id: 'datos', label: 'Mis datos y perfil', icon: UserCog },
      { id: 'mi_taller', label: 'Mis citas', icon: CalendarClock }
    ]
  },
  {
    title: 'SOPORTE',
    flag: 'market.perfil.comprador.soporte',
    items: [
      { id: 'consultas', label: 'Reportes/Soporte', icon: MessageSquare },
      { id: 'soporte', label: 'Centro de ayuda', icon: Headphones, href: ROUTES.support }
    ]
  }
];

// Perfil Taller: compra como un comprador (mismo grupo de compras) y suma lo propio de su taller. Publicar
// avisos, el catalogo de servicios, el Diagnostico y las fallas de los clientes viven solo aqui.
const WORKSHOP_SIDEBAR_GROUPS = [
  {
    title: null,
    items: [
      { id: 'resumen', label: 'Resumen', icon: LayoutGrid }
    ]
  },
  {
    title: 'MI TALLER',
    flag: 'market.perfil.taller.mi-taller',
    items: [
      { id: 'mural_fallas', label: 'Fallas automotrices', icon: EngineIcon, href: ROUTES.faults },
      { id: 'mi_taller', label: 'Mi taller', icon: Wrench },
      { id: 'taller_personalizar', label: 'Personalizar mi taller', icon: Palette },
      // Como en la app: solo con el plan de talleres encendido.
      { id: 'diagnostico', label: 'Mi plan', icon: CreditCard, soloPlanTaller: true },
      { id: 'citas_taller', label: 'Citas del taller', icon: CalendarClock },
      { id: 'invitar_compradores', label: 'Invitar compradores', icon: QrCode }
    ]
  },
  {
    title: 'MIS COMPRAS',
    flag: 'market.perfil.taller.mis-compras',
    items: [
      { id: 'pedidos', label: 'Mis pedidos', icon: Package },
      { id: 'cotizaciones', label: 'Mis cotizaciones', icon: ReceiptText },
      { id: 'subastas', label: 'Encargar repuesto', icon: PackageSearch },
      { id: 'mis_preguntas', label: 'Mis preguntas', icon: MessageCircleQuestion },
      { id: 'chats_vendedor', label: 'Chats con vendedor', icon: MessageSquare },
      { id: 'favoritos', label: 'Favoritos', icon: Heart }
    ]
  },
  {
    title: 'MI CUENTA',
    flag: 'market.perfil.taller.mi-cuenta',
    items: [
      { id: 'datos', label: 'Mis datos y perfil', icon: UserCog }
    ]
  },
  {
    title: 'SOPORTE',
    flag: 'market.perfil.taller.soporte',
    items: [
      { id: 'consultas', label: 'Reportes/Soporte', icon: MessageSquare },
      { id: 'soporte', label: 'Centro de ayuda', icon: Headphones, href: ROUTES.support }
    ]
  }
];

// Pestañas de la barra inferior del celular por perfil: ver `data/mobileAppTabs.js` (la comparte la barra global).

const ORDER_STATUS_LABELS = {
  PENDIENTE: 'Pendiente de pago',
  PAGADO: 'Pagado',
  EN_PREPARACION: 'En preparación',
  ENVIADO: 'Enviado',
  ENTREGADO: 'Entregado',
  CANCELADO: 'Cancelado',
  EN_MEDIACION: 'En mediación',
  FINALIZADO: 'Finalizado',
};

const ORDER_STATUS_STYLES = {
  PENDIENTE: 'status-pending',
  PAGADO: 'status-pending',
  EN_PREPARACION: 'status-pending',
  ENVIADO: 'status-shipping',
  ENTREGADO: 'status-done',
  FINALIZADO: 'status-done',
  CANCELADO: 'status-cancelled',
  EN_MEDIACION: 'status-cancelled',
};

function initialsFromName(name) {
  if (!name) return 'RT';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function formatCLP(value) {
  return Number(value || 0).toLocaleString('es-CL');
}

function orderTitle(order) {
  const items = order.items || [];
  if (items.length === 0) return `Pedido ${orderDisplayCode(order)}`;
  if (items.length === 1) return items[0].nombre || items[0].name;
  return `${items[0].nombre || items[0].name} y ${items.length - 1} más`;
}

function OrderStatusIcon({ estado }) {
  const statusClass = ORDER_STATUS_STYLES[estado] || 'status-pending';
  const Icon = estado === 'ENTREGADO' || estado === 'FINALIZADO' ? PackageCheck : estado === 'ENVIADO' ? Truck : Clock;
  return (
    <div className={`order-icon-badge ${statusClass}`}>
      <Icon size={17} />
    </div>
  );
}

export function LoadingRow() {
  return (
    <div className="profile-loading-state">
      <Loader2 size={18} className="spin-icon" />
      <span>Cargando datos desde el servidor...</span>
    </div>
  );
}

export function EmptyState({ label }) {
  return (
    <div className="profile-empty-state">
      <Inbox size={22} />
      <span>{label}</span>
    </div>
  );
}

// Datos del producto que usan los filtros del inventario (marca del repuesto, del vehículo y años).
const partBrandOf = (product) => String(product.marcaRepuesto || product.brand || product.marca || '').trim();
const vehicleBrandOf = (product) => String(product.compatibilidadMarca || product.vehicleBrand || '').trim();
function yearsOf(product) {
  const from = Number(product.anioDesde ?? product.anioInicio);
  const to = Number(product.anioHasta ?? product.anioFin ?? from);
  if (!Number.isInteger(from) || from < 1950) return [];
  const last = Number.isInteger(to) && to >= from ? Math.min(to, from + 80) : from;
  return Array.from({ length: last - from + 1 }, (_, index) => from + index);
}

export default function ProfileDashboard({ onBackToStore, initialTab = 'resumen', onTabChange, paymentStatus, paymentOrderId, deepLinkOrderId, deepLinkTicketId, deepLinkQuoteId, onClearDeepLink, detailOrderId, detailPurchaseId }) {
  const isMobileView = useIsMobile();
  const { user, role, logout, refreshProfile } = useAuth();
  // El centro de ayuda dejó de ser una pestaña del perfil: vive en /ayuda y se
  // navega hacia allá desde el sidebar y los accesos rápidos.
  const navigate = useNavigate();
  const location = useLocation();
  const canGoBack = Boolean(location.key && location.key !== 'default');
  const [activeTab, setActiveTabState] = useState(initialTab);
  const [profileNavOpen, setProfileNavOpen] = useState(() => new URLSearchParams(location.search).get('mas') === '1');
  // «Más» de la barra inferior global llega con ?mas=1: se abre el menú una vez y se limpia la URL.
  useEffect(() => {
    if (new URLSearchParams(location.search).get('mas') === '1') {
      setProfileNavOpen(true);
      navigate(location.pathname, { replace: true });
    }
  }, [location.search]); // eslint-disable-line react-hooks/exhaustive-deps
  const [videoTutorialOpen, setVideoTutorialOpen] = useState(false);

  useEffect(() => {
    setActiveTabState(initialTab);
  }, [initialTab]);

  // Cada pestaña es una URL propia (`/perfil/pedidos`), así el panel se puede
  // compartir, refrescar y recorrer con los botones atrás/adelante del navegador.
  // Sección con que parte «Mi tienda: datos y diseño» o «Mis datos y perfil» cuando las abren la guía de inicio, Repuestín o el asistente.
  const [seccionTienda, setSeccionTienda] = useState(null);
  const setActiveTab = useCallback((tab) => {
    setActiveTabState(tab);
    setSeccionTienda(null);
    onTabChange?.(tab);
  }, [onTabChange]);
  // Cada sección entra con un movimiento corto, para que se note que se cambió de lugar.
  // Las funciones de «Configuración» de la tienda son un mismo lugar.
  const enConfiguracion = role === 'SELLER' && esConfiguracion(activeTab);
  const lugar = enConfiguracion ? 'configuracion' : activeTab;
  const mainRef = useRef(null);
  const lugarVisto = useRef(lugar);
  useEffect(() => {
    if (lugarVisto.current === lugar) return;
    lugarVisto.current = lugar;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    mainRef.current?.animate?.(
      [{ opacity: 0, transform: 'translateX(22px)' }, { opacity: 1, transform: 'none' }],
      { duration: 320, easing: 'cubic-bezier(.2, .8, .3, 1)' },
    );
  }, [lugar]);
  const abrirEstudio = (seccion) => { setActiveTab('tienda_datos'); setSeccionTienda(seccion); };
  const abrirMisDatos = (seccion) => { setActiveTab('datos'); setSeccionTienda(seccion); };

  // U6 (5-oct): "Por despachar" y "Cotizaciones por responder" abren su pestaña ya filtrada con el
  // mismo criterio del contador. `nonce` remonta el panel para que un segundo toque vuelva a filtrar
  // aunque la persona haya cambiado el filtro a mano; al salir de la pestaña el filtro se olvida.
  const [panelPreset, setPanelPreset] = useState(null);
  const openFilteredTab = useCallback((tab, filter) => {
    setPanelPreset({ tab, filter, nonce: Date.now() });
    setActiveTab(tab);
  }, [setActiveTab]);
  useEffect(() => {
    if (panelPreset && panelPreset.tab !== activeTab) setPanelPreset(null);
  }, [activeTab, panelPreset]);
  const presetFor = (tab) => (panelPreset?.tab === tab ? panelPreset : null);
  // Flecha de la app bar en movil (<=768px). En escritorio el boton dice "Volver a la tienda" y
  // va al home; en el celular es una flecha sola y la persona espera volver UNA vista atras:
  // exactamente a donde estaba (la lista de pedidos con sus filtros, la vista desde donde abrio
  // "Retirar dinero", etc.). Solo si entro directo por URL se sube un nivel: detalle del pedido
  // -> su lista; cualquier seccion -> Resumen; y desde Resumen -> la tienda.
  const handleMobileBack = useCallback(() => {
    if (canGoBack) { navigate(-1); return; }
    if (detailPurchaseId) { setActiveTab('compras'); return; }
    if (detailOrderId) { setActiveTab('pedidos'); return; }
    if (activeTab !== 'resumen') { setActiveTab('resumen'); return; }
    onBackToStore();
  }, [canGoBack, navigate, detailPurchaseId, detailOrderId, activeTab, setActiveTab, onBackToStore]);
  const [showMediaModal, setShowMediaModal] = useState(null);
  const [mediaInput, setMediaInput] = useState('');
  const [mediaFile, setMediaFile] = useState(null);
  // `alert()` no abre nada en un navegador embebido: el archivo invalido se rechazaba
  // en silencio y parecia que el boton no hacia nada. El aviso va dentro del modal.
  const [mediaError, setMediaError] = useState('');
  const [isSavingMedia, setIsSavingMedia] = useState(false);
  const [showCoverTemplatesModal, setShowCoverTemplatesModal] = useState(false);
  const [coverTemplates, setCoverTemplates] = useState([]);
  const [selectedCoverTemplateId, setSelectedCoverTemplateId] = useState(null);
  const [isLoadingCoverTemplates, setIsLoadingCoverTemplates] = useState(false);
  const [isSavingCoverTemplate, setIsSavingCoverTemplate] = useState(false);
  const [coverTemplateError, setCoverTemplateError] = useState('');
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);

  const [showBlockedReviewModal, setShowBlockedReviewModal] = useState(false);

  const inventoryPanelUrl = INVENTORY_PANEL_URL;

  const handleOpenMediaModal = (type) => {
    setShowMediaModal(type);
    setMediaFile(null);
    setMediaInput(resolveMediaUrl(user?.userProfileUrl || storeInfo?.logoUrl || ''));
  };

  const handleOpenCoverTemplates = async () => {
    setShowCoverTemplatesModal(true);
    setCoverTemplateError('');
    setIsLoadingCoverTemplates(true);
    try {
      const templates = await getStoreCoverTemplatesApi();
      const normalizedTemplates = (Array.isArray(templates) ? templates : []).map((template) => ({
        ...template,
        url: resolveMediaUrl(template.url),
      }));
      const currentCover = resolveMediaUrl(user?.coverUrl || storeInfo?.coverUrl || '') || DEFAULT_STORE_COVER;
      const currentTemplate = normalizedTemplates.find((template) => template.url === currentCover);
      setCoverTemplates(normalizedTemplates);
      setSelectedCoverTemplateId(currentTemplate?.id || null);
    } catch (error) {
      setCoverTemplateError(error?.message || 'No se pudieron cargar las plantillas de portada.');
    } finally {
      setIsLoadingCoverTemplates(false);
    }
  };

  const handleSaveCoverTemplate = async () => {
    if (!selectedCoverTemplateId) return;
    setIsSavingCoverTemplate(true);
    setCoverTemplateError('');
    try {
      const result = await selectStoreCoverTemplateApi(selectedCoverTemplateId);
      const coverUrl = resolveMediaUrl(result.coverUrl);
      // storeInfo viene de React Query: se invalida la caché en vez de mutar
      // un estado local que ya no existe.
      queryClient.invalidateQueries({ queryKey: qk.sellerStore(effectiveSellerId) });
      await refreshProfile({ coverUrl });
      setShowCoverTemplatesModal(false);
    } catch (error) {
      setCoverTemplateError(error?.message || 'No se pudo guardar la portada seleccionada.');
    } finally {
      setIsSavingCoverTemplate(false);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setMediaError('');
    if (!file.type.startsWith('image/')) {
      setMediaError('Selecciona un archivo de imagen válido (PNG, JPG o WEBP).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMediaError('La imagen no puede superar los 5 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setMediaInput(event.target.result);
        setMediaFile(file);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveMediaUrl = async (e) => {
    e.preventDefault();
    if (!mediaFile || isSavingMedia) return;

    setIsSavingMedia(true);
    setMediaError('');
    try {
      const uploaded = await uploadProfileImageApi(mediaFile);
      const uploadedUrl = resolveMediaUrl(uploaded.userProfileUrl);
      await refreshProfile({ userProfileUrl: uploadedUrl, logoUrl: uploadedUrl });
      if (isSeller && effectiveSellerId) {
        queryClient.invalidateQueries({ queryKey: qk.sellerStore(effectiveSellerId) });
      }
      closeMediaModal();
    } catch (error) {
      setMediaError(error?.message || 'No se pudo guardar la imagen.');
    } finally {
      setIsSavingMedia(false);
    }
  };

  const closeMediaModal = () => {
    setShowMediaModal(null);
    setMediaInput('');
    setMediaFile(null);
    setMediaError('');
  };

  const queryClient = useQueryClient();

  // Datos del perfil y rol
  const isSeller = role === 'SELLER';
  const isWorkshop = role === 'WORKSHOP';
  // Declarado antes de la consulta de acreditacion, que lo usa: despues rompia todo el perfil
  // ("Cannot access ... before initialization").
  const effectiveUserId = user?.userId || user?.buyerId || user?.compradorId || user?.id;
  // Como la tienda: el taller solo entra a su panel con el expediente aprobado. Sin enviar, en
  // revision, por corregir o rechazado ve unicamente su acreditacion.
  const workshopAccreditation = useQuery({
    queryKey: ['workshop-accreditation-gate', effectiveUserId],
    queryFn: () => getAutomotiveServiceAccreditationApi(),
    enabled: isWorkshop,
    staleTime: 30_000,
  });
  const workshopPendingApproval = isWorkshop
    && workshopAccreditation.isSuccess
    && String(workshopAccreditation.data?.estado || 'SIN_SOLICITUD').toUpperCase() !== 'APROBADO';
  const baseSidebarGroups = isSeller ? SELLER_SIDEBAR_GROUPS : isWorkshop ? WORKSHOP_SIDEBAR_GROUPS : BUYER_SIDEBAR_GROUPS;
  const effectiveSellerId = user?.sellerId || user?.proveedorId || user?.tiendaId || user?.userId || user?.id;
  const effectiveBuyerId = user?.buyerId || user?.compradorId;
  const [selectedCatalogProduct, setSelectedCatalogProduct] = useState(null);
  const [selectedTopProduct, setSelectedTopProduct] = useState(null);
  const [selectedQuote, setSelectedQuote] = useState(null);
  // "Reportar vendedor" desde el menú de la tarjeta abre la cotización con el reporte listo (como `openReport` en la app).
  const [quoteOpenReport, setQuoteOpenReport] = useState(false);

  // Catálogo: paginado en el servidor
  const [catalogPage, setCatalogPage] = useState(0);
  const [catalogPageSize, setCatalogPageSize] = useState(CATALOG_PAGE_SIZE_OPTIONS[0]);
  const [catalogSearchInput, setCatalogSearchInput] = useState('');
  const [catalogSearchTerm, setCatalogSearchTerm] = useState('');
  // Filtro por categoria del catalogo. `null` = todas. Viaja al servidor junto con la
  // pagina: el inventario esta paginado, asi que filtrarlo en el navegador solo dejaria los
  // productos de esa categoria que cayeron en la pagina que se esta mirando.
  const [catalogCategoryId, setCatalogCategoryId] = useState(null);
  const [catalogTopFeedback, setCatalogTopFeedback] = useState('');
  // Errores de acciones sobre el catálogo (marcar Top). El error de carga del
  // listado lo aporta React Query en `catalogQuery.error`.
  const [catalogActionError, setCatalogActionError] = useState(null);
  const [updatingTopProductId, setUpdatingTopProductId] = useState(null);
  const [updatingPauseProductId, setUpdatingPauseProductId] = useState(null);
  const [deletingProductId, setDeletingProductId] = useState(null);
  const [questionsProductFilter, setQuestionsProductFilter] = useState(null);
  const [showNewProductModal, setShowNewProductModal] = useState(false);

  // Queries centralizadas con TanStack Query
  const ordersQuery = useQuery({
    queryKey: isSeller ? qk.sellerOrders(effectiveSellerId) : qk.buyerOrders(effectiveUserId),
    queryFn: async ({ signal }) => {
      const res = isSeller
        ? await getSellerOrdersApi(effectiveSellerId, { signal })
        : await getBuyerOrdersApi(effectiveUserId, { signal });
      return res?.content || (Array.isArray(res) ? res : []);
    },
    enabled: Boolean(isSeller ? effectiveSellerId : effectiveUserId),
    staleTime: 60 * 1000,
  });

  // "Mis compras" del vendedor: los pedidos donde ES el comprador. Misma clave y forma que
  // el listado del comprador -- para un no-vendedor este query queda deshabilitado porque
  // `ordersQuery` ya trae esos mismos datos con esa misma clave.
  const purchasesQuery = useQuery({
    queryKey: qk.buyerOrders(effectiveUserId),
    queryFn: async ({ signal }) => {
      const res = await getBuyerOrdersApi(effectiveUserId, { signal });
      return res?.content || (Array.isArray(res) ? res : []);
    },
    enabled: Boolean(isSeller && effectiveUserId),
    staleTime: 60 * 1000,
  });

  const favoritesQuery = useQuery({
    queryKey: qk.favorites(effectiveUserId),
    queryFn: async ({ signal }) => {
      const res = await getFavoritesApi(effectiveUserId, { signal });
      return Array.isArray(res) ? res : (res?.content || []);
    },
    // Tambien para el vendedor: los favoritos son parte de su experiencia de comprador.
    enabled: Boolean(effectiveUserId),
    staleTime: 60 * 1000,
  });

  const conversationsQuery = useQuery({
    queryKey: qk.conversations(isSeller ? effectiveSellerId : effectiveUserId, isSeller),
    queryFn: ({ signal }) => isSeller ? getSellerConversationsApi(effectiveSellerId, { signal }) : getBuyerConversationsApi(effectiveUserId, { signal }),
    enabled: Boolean(isSeller ? effectiveSellerId : effectiveUserId),
    staleTime: 60 * 1000,
    // La tienda se entera sola de una pregunta de disponibilidad nueva de Repuestín (contador del menú).
    refetchInterval: isSeller ? 30 * 1000 : false,
  });

  // "Mis cotizaciones" del vendedor: las conversaciones de cotizacion donde el es el
  // COMPRADOR. Para un no-vendedor `conversationsQuery` ya trae estas mismas.
  const buyerConversationsQuery = useQuery({
    queryKey: qk.conversations(effectiveUserId, false),
    queryFn: ({ signal }) => getBuyerConversationsApi(effectiveUserId, { signal }),
    enabled: Boolean(isSeller && effectiveUserId),
    staleTime: 60 * 1000,
  });

  const storeInfoQuery = useQuery({
    queryKey: qk.sellerStore(effectiveSellerId),
    queryFn: ({ signal }) => getSellerStoreApi(effectiveSellerId, { signal }),
    enabled: Boolean(isSeller && effectiveSellerId),
    staleTime: 5 * 60 * 1000,
  });

  // "Configurar métodos de pago" del checklist: la cuenta bancaria vive en su propio endpoint (cifrada),
  // no en la tienda. Antes se buscaba en storeInfo con campos que no existen y el paso nunca se marcaba.
  const bankAccountQuery = useQuery({
    queryKey: qk.sellerBankAccount(effectiveSellerId),
    queryFn: () => getSellerBankAccountApi(effectiveSellerId),
    enabled: Boolean(isSeller && effectiveSellerId),
    staleTime: 5 * 60 * 1000,
  });

  // El estado de bloqueo lo resuelve `useSellerBlocked`, que es la misma fuente que usan
  // el header, el carrito y el centro de ayuda. Tenerlo resuelto en cada vista era como
  // termino este bug la primera vez: cinco nombres de campo inventados, ninguno real.
  const {
    isBlocked: isSellerBlocked,
    blockReason: sellerBlockReason,
    blockReasonIsClaim,
    complianceMode: sellerComplianceMode,
    complianceDeadlines: sellerComplianceDeadlines,
    suspension: sellerSuspension,
  } = useSellerBlocked();
  const { isBlocked: isBuyerBlocked, blockReason: buyerBlockReason, suspension: buyerSuspension } = useBuyerBlocked();
  // «Que Repuestín te recomiende» (como el layout de la app): la tienda que aún no registra qué trabaja ve el aviso
  // «Estás perdiendo clientes» una vez y después un ícono de advertencia junto a la campana, hasta que registre.
  const assistantReminder = useAssistantReminder(effectiveSellerId, Boolean(isSeller && !isSellerBlocked));
  // «Mi tienda: datos y diseño»: mientras falte algo, Repuestín invita a seguir y los accesos quedan encendidos.
  const datosTienda = useMemo(() => datosDeTienda(user, storeInfoQuery.data), [user, storeInfoQuery.data]);
  const { avance: avanceTienda, nunca: sinInvitacion, invitar, cerrar: cerrarInvitacion, noMostrarMas } = useInvitacionTienda(effectiveSellerId, {
    activa: isSeller && !isSellerBlocked && activeTab !== 'tienda_datos' && !storeInfoQuery.isPending,
    logo: user?.userProfileUrl || storeInfoQuery.data?.logoUrl,
    tienda: datosTienda,
  });
  const personalizacion = avanceTienda && isSeller && !isSellerBlocked
    ? { texto: avanceTienda.faltan.length === 1 ? 'Falta 1' : `Faltan ${avanceTienda.faltan.length}`, clase: `falta-algo ${sinInvitacion ? 'is-quieto' : ''}` }
    : null;
  // Una cosa a la vez: primero el aviso «Estás perdiendo clientes», si está a la vista.
  const invitacion = personalizacion && invitar && activeTab === 'resumen' && !assistantReminder.showPopup && (
    <InvitacionTienda avance={avanceTienda} onAbrir={abrirEstudio} onCerrar={cerrarInvitacion} onNoMostrarMas={noMostrarMas} />
  );
  const openAssistantScreen = useCallback(() => setActiveTab('tienda_asistente'), [setActiveTab]);
  // Guia de inicio (I10): los pasos de «Completa tu tienda» salen del backend, que es la misma fuente que ve el backoffice.
  const { data: guiaInicio } = useQuery({
    queryKey: ['guia-inicio', effectiveSellerId],
    queryFn: () => getGuiaInicioTiendaApi(effectiveSellerId),
    enabled: Boolean(isSeller && effectiveSellerId),
    staleTime: 60 * 1000,
  });
  const { data: planTienda } = useQuery({
    queryKey: ['activacion-tienda', effectiveSellerId],
    queryFn: () => getActivacionTiendaApi(effectiveSellerId),
    enabled: Boolean(isSeller && effectiveSellerId),
    staleTime: 60 * 1000,
  });
  const tienePlan = tieneMiPlan(planTienda);
  // Un usuario esta bloqueado por un lado u otro, nunca ambos a la vez en la
  // practica (son dos suspensiones independientes en el backend).
  const blockReason = isSellerBlocked ? sellerBlockReason : buyerBlockReason;
  // Solo se apela lo que el backend permite (`canAppeal`, igual que la app): una suspension
  // temporal se cumple sola y una revision ya pedida no se repite. Si el dato no vino (sesion
  // anterior al bloqueo), se ofrece y decide el backend.
  const suspensionRole = isSellerBlocked ? 'SELLER' : 'BUYER';
  const accountSuspension = isSellerBlocked ? sellerSuspension : (isBuyerBlocked ? buyerSuspension : null);
  const refreshAccountStatus = () => {
    queryClient.invalidateQueries({ queryKey: qk.sellerAccountStatus(effectiveSellerId) });
    queryClient.invalidateQueries({ queryKey: qk.buyerAccountStatus(effectiveBuyerId) });
  };

  // Se ocultan las pestanas de operacion, no la navegacion entera: resumen y
  // Reportes/Soporte siguen accesibles (para el vendedor ademas pedidos en solo
  // lectura). Soporte es justamente donde vive la mediacion que suele originar el
  // bloqueo.
  // Grupos que el dueno oculto desde el Mantenedor comun. Se leen los flags del bootstrap (no un
  // `useFlag` por grupo) porque la lista de grupos depende del rol.
  const remoteConfigData = useRemoteData();
  // Con el plan de talleres encendido, la visibilidad y las citas van en el plan y ya no se pagan con Monedas.
  const planTallerActivo = useParametro('taller.plan.activo', false);
  const accesoAsistidoHabilitado = readFlag(remoteConfigData, 'global.acceso-asistido', false);
  const sidebarGroups = useMemo(() => {
    const enabledGroups = baseSidebarGroups
      .filter((group) => !group.flag || readFlag(remoteConfigData, group.flag, true))
      // Items con su propio flag (p. ej. "Ayuda con la carga"): fuera si el mantenedor lo apaga.
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => (!item.soloPlanTaller || planTallerActivo)
          && (!item.flag || readFlag(remoteConfigData, item.flag, item.flagFallback ?? true))),
      }))
      .filter((group) => group.items.length > 0);
    const hiddenTabs = isSellerBlocked
      ? SELLER_BLOCKED_HIDDEN_TABS
      : isBuyerBlocked
        ? BUYER_BLOCKED_HIDDEN_TABS
        : null;
    if (!hiddenTabs) return enabledGroups;
    return enabledGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => !hiddenTabs.includes(item.id)),
      }))
      .filter((group) => group.items.length > 0);
  }, [baseSidebarGroups, remoteConfigData, planTallerActivo, isSellerBlocked, isBuyerBlocked]);

  // Version movil: items de la barra inferior y titulo de la app bar. Solo derivan de
  // `sidebarGroups` y `activeTab`; no hay estado nuevo.
  const sidebarItems = useMemo(() => sidebarGroups.flatMap((group) => group.items), [sidebarGroups]);
  const funcionesVisibles = useMemo(() => (
    isSeller && sidebarItems.some((item) => item.id === 'configuracion')
      ? FUNCIONES.map((funcion) => funcion.id).filter((id) => !isSellerBlocked || !SELLER_BLOCKED_HIDDEN_TABS.includes(id))
      : []
  ), [sidebarItems, isSeller, isSellerBlocked]);
  const pestanasDisponibles = new Set([...sidebarItems.map((item) => item.id), ...funcionesVisibles, 'repuestos', 'buscan']);
  const mobilePrimaryTabs = useMemo(() => (
    MOBILE_APP_TABS[isSeller ? 'seller' : isWorkshop ? 'workshop' : 'buyer']
      // Una cuenta bloqueada no ve las secciones que el sidebar oculta.
      .filter((item) => !item.tab || item.virtual || sidebarItems.some((entry) => entry.id === item.tab))
  ), [sidebarItems, isSeller, isWorkshop]);
  const mobileSectionTitle = useMemo(() => {
    if (activeTab === 'feedback') return 'Dejar feedback';
    if (activeTab === 'repuestos') return 'Repuestos';
    if (activeTab === 'fallas_taller') return 'Fallas automotrices';
    if (activeTab === 'buscan') return 'Atender encargos';
    if (SELLER_SETTINGS[activeTab]) return SELLER_SETTINGS[activeTab].title;
    return sidebarItems.find((item) => item.id === activeTab)?.label
      || (isSeller && FUNCIONES.find((funcion) => funcion.id === activeTab)?.titulo) || 'Mi cuenta';
  }, [sidebarItems, activeTab, isSeller]);

  // Hoja "Mas" abierta: se bloquea el scroll del body por CLASE (no por style inline,
  // para no pisar el guardado/restaurado de `body.style.overflow` que hacen los modales)
  // y se cierra con Escape. Mismo patron del drawer del header.
  useEffect(() => {
    if (!profileNavOpen) return undefined;
    document.body.classList.add('profile-sheet-open');
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setProfileNavOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.classList.remove('profile-sheet-open');
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [profileNavOpen]);

  // Ocultar la pestana no basta: la web navega por URL (`/perfil/productos`), asi que
  // un enlace guardado o el boton atras entran igual. Al detectar el bloqueo se vuelve
  // al resumen.
  // Reemplaza la entrada del historial (no la apila): con push, "atras" volvia a la pestana oculta,
  // esta la volvia a sacar y la persona quedaba atrapada (pruebas en dev, 2026-10-09).
  // Publicar avisos, acreditar el taller y su agenda son del perfil Taller: un enlace guardado a
  // `/perfil/fallas_taller` (o a las pestañas del taller) de otra cuenta vuelve al resumen.
  useEffect(() => {
    const soloTaller = ['fallas_taller', 'servicios_taller', 'diagnostico', 'invitar_compradores', 'taller_personalizar'].includes(activeTab);
    const soloComprador = activeTab === 'mis_fallas';
    // «Citas del taller» es de la cuenta Taller (y de una tienda con taller): el comprador solo tiene «Mis citas».
    const citasDeTaller = activeTab === 'citas_taller' && !isWorkshop;
    // La cuenta vendedora es solo vendedora: no compra ni tiene taller, citas ni favoritos de comprador.
    const soloNoVendedor = isSeller && SELLER_REMOVED_TABS.includes(activeTab);
    // «Que Repuestín te recomiende» es de la tienda: un comprador o taller con el enlace vuelve al resumen.
    const soloVendedor = ['tienda_asistente', 'configuracion'].includes(activeTab) && !isSeller;
    if ((soloTaller && !isWorkshop) || (soloComprador && isWorkshop) || citasDeTaller || soloNoVendedor || soloVendedor) {
      setActiveTabState('resumen');
      onTabChange?.('resumen', { replace: true });
    }
  }, [activeTab, isWorkshop, isSeller, onTabChange]);

  useEffect(() => {
    const oculta = (isSellerBlocked && SELLER_BLOCKED_HIDDEN_TABS.includes(activeTab))
      || (isBuyerBlocked && BUYER_BLOCKED_HIDDEN_TABS.includes(activeTab));
    if (oculta) {
      setActiveTabState('resumen');
      onTabChange?.('resumen', { replace: true });
    }
  }, [isSellerBlocked, isBuyerBlocked, activeTab, onTabChange]);

  const inventorySummaryQuery = useQuery({
    queryKey: qk.sellerInventorySummary(effectiveSellerId),
    queryFn: ({ signal }) => getSellerInventorySummaryApi(effectiveSellerId, { signal }),
    enabled: Boolean(isSeller && effectiveSellerId),
    staleTime: 60 * 1000,
  });

  // Saldo listo para retirar, solo para el boton "Retirar dinero" del hero movil en Resumen.
  // Misma fuente que SellerWithdrawalsPanel (`/retiros/pendientes` -> totalARetirar).
  const pendingWithdrawalsQuery = useQuery({
    queryKey: ['seller', effectiveSellerId, 'withdrawals', 'pending-hero'],
    queryFn: () => getSellerPendingWithdrawalsApi(effectiveSellerId),
    enabled: Boolean(isSeller && effectiveSellerId && activeTab === 'resumen'),
    staleTime: 60 * 1000,
  });
  const withdrawableAmount = Number(
    pendingWithdrawalsQuery.data?.totalARetirar ?? pendingWithdrawalsQuery.data?.disponibleRetiro ?? 0
  );

  // Vehiculo con el que el comprador busca (guardado en el navegador por el marketplace).
  const { activeVehicle } = useMarketplace();

  // Filtro por estado y orden del inventario (paridad con la app). El servidor no los resuelve,
  // asi que cuando estan activos se trabaja sobre el inventario completo y se pagina aca.
  const [catalogStatusFilter, setCatalogStatusFilter] = useState('all');
  const [catalogSort, setCatalogSort] = useState('default');
  // Marca del repuesto, marca del vehículo y año: los mismos filtros del inventario del Panel de
  // vendedor. Tampoco los resuelve el servidor, y sus opciones salen del inventario completo.
  const [catalogPartBrand, setCatalogPartBrand] = useState('');
  const [catalogVehicleBrand, setCatalogVehicleBrand] = useState('');
  const [catalogYear, setCatalogYear] = useState('');
  const catalogLocalMode = catalogStatusFilter !== 'all' || catalogSort !== 'default'
    || Boolean(catalogPartBrand || catalogVehicleBrand || catalogYear);
  const fullInventoryQuery = useQuery({
    queryKey: qk.sellerFullInventory(user?.sellerId),
    queryFn: ({ signal }) => getSellerFullInventoryApi(user.sellerId, { signal }),
    enabled: Boolean(isSeller && activeTab === 'productos' && user?.sellerId),
    staleTime: 60 * 1000,
  });

  const catalogQuery = useQuery({
    queryKey: qk.sellerInventory(user?.sellerId, { page: catalogPage, size: catalogPageSize, texto: catalogSearchTerm, categoriaId: catalogCategoryId }),
    queryFn: ({ signal }) => getSellerInventoryApi(user.sellerId, {
      page: catalogPage,
      size: catalogPageSize,
      texto: catalogSearchTerm || undefined,
      categoriaId: catalogCategoryId || undefined,
      signal,
    }),
    enabled: Boolean(isSeller && activeTab === 'productos' && user?.sellerId),
    staleTime: 60 * 1000,
  });

  // Opciones del filtro por categoria. Van aparte del listado a proposito: si salieran de la
  // pagina cargada, al elegir una categoria desaparecerian todas las demas y no se podria
  // cambiar de filtro sin limpiarlo antes.
  const catalogCategoriesQuery = useQuery({
    queryKey: qk.sellerInventoryCategories(user?.sellerId),
    queryFn: ({ signal }) => getSellerInventoryCategoriesApi(user.sellerId, { signal }),
    enabled: Boolean(isSeller && activeTab === 'productos' && user?.sellerId),
    staleTime: 5 * 60 * 1000,
  });

  const productQuestionsQuery = useQuery({
    queryKey: qk.sellerProductQuestions(user?.sellerId),
    queryFn: ({ signal }) => getSellerProductQuestionsApi(user.sellerId, { signal }),
    // También al abrir el menú Más: su tarjeta de perfil muestra cuántas preguntas tiene la tienda (como la app).
    enabled: Boolean(isSeller && user?.sellerId && (['productos', 'preguntas_productos'].includes(activeTab) || profileNavOpen)),
    staleTime: 60 * 1000,
  });

  const orders = ordersQuery.data || [];
  // Para el vendedor, sus compras salen del query aparte; para el comprador son las mismas.
  const purchases = isSeller ? (purchasesQuery.data || []) : orders;

  /**
   * Vuelta de Flow con el pago aprobado. El movil sondea `confirmar-pago` hasta 60
   * veces porque nunca abandona la pantalla; aca la pagina se destruyo al saltar a
   * Flow y volvio con el resultado en la URL, asi que una sola llamada basta para
   * que el pedido deje de verse PENDIENTE sin esperar al webhook.
   */
  useEffect(() => {
    if (paymentStatus !== 'success' || !paymentOrderId || !effectiveUserId) return undefined;
    let active = true;
    confirmOrderPaymentApi(effectiveUserId, paymentOrderId)
      .then(() => {
        if (active) queryClient.invalidateQueries({ queryKey: qk.buyerOrders(effectiveUserId) });
      })
      .catch(() => {
        // El webhook de Flow actualiza igual el pedido; esto solo adelanta el refresco.
      });
    return () => { active = false; };
  }, [paymentStatus, paymentOrderId, effectiveUserId, queryClient]);

  const favorites = favoritesQuery.data || [];
  const { savedTalleres: savedFavoriteTalleres, savedStores: savedFavoriteStores, savedFaults: savedFavoriteFaults } = useSavedMarketplaceItems(effectiveUserId);
  const favoritesTotal = favorites.length + savedFavoriteTalleres.length + savedFavoriteStores.length + savedFavoriteFaults.length;
  const conversations = conversationsQuery.data || [];
  // Cotizaciones donde el usuario es el COMPRADOR. Para el vendedor salen del query aparte;
  // para el comprador son las mismas de arriba. `quotesAsBuyer` decide con que set y en que
  // modo se pinta el panel de cotizaciones (el vendedor lo ve en modo comprador solo en la
  // pestaña "Mis cotizaciones").
  const buyerConversations = isSeller ? (buyerConversationsQuery.data || []) : conversations;
  const quotesAsBuyer = !isSeller || activeTab === 'mis_cotizaciones';
  const activeQuoteSource = quotesAsBuyer && isSeller ? buyerConversations : conversations;

  // Notificación de cotización: abre el detalle/chat apenas la lista esté cargada.
  const openedQuoteDeepLinkRef = useRef(null);
  useEffect(() => {
    if (!deepLinkQuoteId) {
      openedQuoteDeepLinkRef.current = null;
      return;
    }
    if (openedQuoteDeepLinkRef.current === deepLinkQuoteId) return;
    const matches = (c) => (
      String(c.id) === String(deepLinkQuoteId) ||
      String(c.cotizacion?.id) === String(deepLinkQuoteId) ||
      String(c.cotizacionId) === String(deepLinkQuoteId)
    );
    const found = (conversations || []).find(matches);
    // Un vendedor que compra en otra tienda tiene esa cotización en "Mis cotizaciones", no en
    // las de su tienda: antes el aviso no abría nada.
    const foundAsBuyer = !found && isSeller ? (buyerConversations || []).find(matches) : null;
    if (!found && !foundAsBuyer) return;
    openedQuoteDeepLinkRef.current = deepLinkQuoteId;
    if (foundAsBuyer && activeTab !== 'mis_cotizaciones') setActiveTab('mis_cotizaciones');
    setSelectedQuote(found || foundAsBuyer);
  }, [deepLinkQuoteId, conversations, buyerConversations, isSeller, activeTab, setActiveTab]);
  const storeInfo = storeInfoQuery.data || null;
  const estadosConfiguracion = useConfiguracionTienda(effectiveSellerId, {
    activa: Boolean(isSeller && !isSellerBlocked && effectiveSellerId),
    abierta: activeTab,
    tienda: storeInfo,
    cuentaQuery: bankAccountQuery,
    favoritos: favorites.length,
  });
  const faltanConfiguracion = isSeller && !isSellerBlocked ? funcionesQueFaltan(estadosConfiguracion).length : 0;
  const isSellerFounder = Boolean(storeInfo?.founder ?? user?.founder ?? user?.fundador);
  const inventorySummary = inventorySummaryQuery.data || null;
  const localCatalog = useMemo(() => {
    if (!catalogLocalMode) return null;
    const term = String(catalogSearchTerm || '').toLowerCase().trim();
    const stockOf = (product) => Number(product.stock ?? product.stockDisponible ?? 0);
    const priceOf = (product) => Number(product.precio ?? product.precioVenta ?? product.price ?? 0);
    const pausedOf = (product) => Boolean(product.pausado || product.isPaused || product.activo === false);
    const filtered = (fullInventoryQuery.data || []).filter((product) => {
      if (catalogCategoryId && String(product.categoriaId) !== String(catalogCategoryId)) return false;
      if (term) {
        const text = [product.nombrePublicado, product.repuestoNombre, product.nombre, product.skuProveedor, product.sku]
          .filter(Boolean).join(' ').toLowerCase();
        if (!text.includes(term)) return false;
      }
      if (catalogPartBrand && partBrandOf(product) !== catalogPartBrand) return false;
      if (catalogVehicleBrand && vehicleBrandOf(product) !== catalogVehicleBrand) return false;
      if (catalogYear && !yearsOf(product).includes(Number(catalogYear))) return false;
      const paused = pausedOf(product);
      const stock = stockOf(product);
      if (catalogStatusFilter === 'active') return !paused && stock > 0;
      if (catalogStatusFilter === 'paused') return paused;
      if (catalogStatusFilter === 'out') return !paused && stock <= 0;
      if (catalogStatusFilter === 'low') return !paused && stock > 0 && stock <= 3;
      return true;
    });
    const nameOf = (product) => String(product.nombrePublicado || product.repuestoNombre || product.nombre || '');
    const sorted = [...filtered].sort((a, b) => {
      if (catalogSort === 'price-asc') return priceOf(a) - priceOf(b);
      if (catalogSort === 'price-desc') return priceOf(b) - priceOf(a);
      if (catalogSort === 'stock-asc') return stockOf(a) - stockOf(b);
      if (catalogSort === 'name') return nameOf(a).localeCompare(nameOf(b), 'es');
      return 0;
    });
    const totalPages = Math.max(1, Math.ceil(sorted.length / catalogPageSize));
    const page = Math.min(catalogPage, totalPages - 1);
    return {
      content: sorted.slice(page * catalogPageSize, (page + 1) * catalogPageSize),
      totalElements: sorted.length,
      totalPages,
    };
  }, [catalogLocalMode, fullInventoryQuery.data, catalogSearchTerm, catalogCategoryId, catalogStatusFilter, catalogSort, catalogPage, catalogPageSize, catalogPartBrand, catalogVehicleBrand, catalogYear]);
  // Opciones de los desplegables, desde el inventario completo (como en el Panel de vendedor).
  const catalogFilterOptions = useMemo(() => {
    const products = fullInventoryQuery.data || [];
    const sortText = (values) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
    return {
      partBrands: sortText(products.map(partBrandOf)),
      vehicleBrands: sortText(products.map(vehicleBrandOf)),
      years: [...new Set(products.flatMap(yearsOf))].sort((a, b) => b - a),
    };
  }, [fullInventoryQuery.data]);
  const sellerProducts = (localCatalog ? localCatalog.content : catalogQuery.data?.content) || [];
  const catalogCategories = catalogCategoriesQuery.data || [];
  const catalogTotalPages = localCatalog ? localCatalog.totalPages : (catalogQuery.data?.totalPages ?? 0);
  const catalogTotalElements = localCatalog ? localCatalog.totalElements : (catalogQuery.data?.totalElements ?? 0);
  const isCatalogLoading = localCatalog ? fullInventoryQuery.isLoading : catalogQuery.isLoading;
  const catalogError = (localCatalog ? fullInventoryQuery.error?.message : catalogQuery.error?.message) || catalogActionError || null;
  const productQuestions = productQuestionsQuery.data || [];
  const sellerQuestionsCount = Array.isArray(productQuestions) ? productQuestions.length : 0;
  const productQuestionsLoading = productQuestionsQuery.isLoading;
  const productQuestionsError = productQuestionsQuery.error?.message || '';

  const isLoadingData = isSeller ? (ordersQuery.isLoading || storeInfoQuery.isLoading) : ordersQuery.isLoading;
  const dataError = ordersQuery.error?.message || null;

  const displayName = user?.userName || user?.nombre || (isSeller ? user?.storeName : null) || 'Usuario Repuestop';
  // El banner del taller lleva una imagen fija de taller por CSS (`.facebook-cover-banner.is-workshop-cover`).
  const profileCoverUrl = isSeller
    ? (resolveMediaUrl(user?.coverUrl || storeInfo?.coverUrl || '') || DEFAULT_STORE_COVER)
    : isWorkshop
      ? null
      : BUYER_PROFILE_COVER_URL;
  // Version corta para la pildora del encabezado: "sep. 2026".
  const memberSinceShort = user?.createdAt ? new Date(user.createdAt).toLocaleDateString('es-CL', { year: 'numeric', month: 'short' }) : null;

  /**
   * `proveedorId` acota la transicion a UNA tienda: es como el comprador confirma la
   * recepcion y finaliza tienda por tienda. Nulo mantiene el alcance de siempre (todas las
   * subordenes vivas), que es lo que usan el pedido de una sola tienda y el listado.
   */
  const handleSaveCatalogProduct = async (productId, updatedFields) => {
    queryClient.invalidateQueries({ queryKey: qk.sellerInventory(user?.sellerId, { page: catalogPage, size: catalogPageSize, texto: catalogSearchTerm, categoriaId: catalogCategoryId }) });
    setSelectedCatalogProduct((prev) =>
      prev && prev.id === productId ? { ...prev, ...updatedFields } : prev
    );
  };

  const handleSendQuoteResponse = async (quoteId, responseData) => {
    const savedQuote = await saveConversationQuoteApi(quoteId, responseData);
    // El monto del aviso es el que pagara el comprador: productos menos descuento mas el
    // envio dentro de la comuna (lo que cobra el checkout y la base de la comision).
    const quoteForTotal = savedQuote || responseData;
    const total = quoteChargeBase(quoteForTotal);
    const shipping = quoteShippingCost(quoteForTotal);
    const method = deliveryTermsLabel(savedQuote?.condicionesEntrega || responseData.condicionesEntrega);
    const notificationText = [
      `Cotización enviada por ${formatQuoteCLP(total)}${shipping > 0 ? ` (incluye despacho ${formatQuoteCLP(shipping)})` : ''}.`,
      method ? `Método de envío: ${method}.` : '',
      // 28-nov: cotización por encargo (consulta por stock): pagarla reserva la pieza.
      Number(quoteForTotal?.tiempoEncargoDias) > 0
        ? `Por encargo: llega en ${quoteForTotal.tiempoEncargoDias} ${Number(quoteForTotal.tiempoEncargoDias) === 1 ? 'día' : 'días'}; al pagar reservas la pieza y la tienda la manda a pedir.`
        : '',
    ].filter(Boolean).join(' ');
    const sentMessage = await sendConversationMessageApi(quoteId, notificationText).catch(() => null);
    queryClient.invalidateQueries({ queryKey: qk.conversations(isSeller ? effectiveSellerId : effectiveUserId, isSeller) });
    setSelectedQuote((prev) =>
      prev && prev.id === quoteId ? { ...prev, cotizacion: savedQuote, ultimoMensaje: sentMessage?.texto || notificationText } : prev
    );
    return savedQuote;
  };

  const handleQuoteMarkedRead = useCallback(() => {
    // Refresca el set que corresponde: cuando el vendedor mira "Mis cotizaciones" es el
    // listado del comprador, no el suyo.
    queryClient.invalidateQueries({
      queryKey: quotesAsBuyer
        ? qk.conversations(effectiveUserId, false)
        : qk.conversations(isSeller ? effectiveSellerId : effectiveUserId, isSeller),
    });
  }, [quotesAsBuyer, isSeller, effectiveSellerId, effectiveUserId, queryClient]);

  const questionCountForProduct = (product) => {
    const embeddedCount = product.questionCount ?? product.preguntasCount ?? product.totalPreguntas;
    if (embeddedCount !== undefined && embeddedCount !== null) return Number(embeddedCount) || 0;
    return productQuestions.filter((question) => String(question.productoId ?? question.productId ?? question.product?.id ?? question.producto?.id ?? '') === String(product.id)).length;
  };

  const quoteSummary = useMemo(() => {
    // Las preguntas de disponibilidad de Repuestín también son del menú Cotizaciones (como en la app).
    const quoteOnly = (activeQuoteSource || []).filter(isQuotesMenuConversation);
    const isPending = (conversation) => (isInquiryConversation(conversation)
      ? inquirySellerState(conversation) === 'pending'
      : !conversation.cotizacion || isConversationPaused(conversation));
    return {
      total: quoteOnly.length,
      // Con una modificación pendiente la cotización está en pausa: vuelve a "por responder".
      pending: quoteOnly.filter(isPending).length,
      sent: quoteOnly.filter((conversation) => !isPending(conversation) && (isInquiryConversation(conversation) || Boolean(conversation.cotizacion))).length,
      unread: quoteOnly.reduce((total, conversation) => total + Number(conversation.mensajesNoLeidos || 0), 0),
    };
  }, [activeQuoteSource]);

  // Contador del menú «Cotizaciones» de la tienda: solo preguntas de disponibilidad de Repuestín con novedades.
  const inquiryNewsCount = useMemo(() => (isSeller ? countInquiryNews(conversations) : 0), [isSeller, conversations]);
  const menuCounts = useMemo(() => ({ cotizaciones: inquiryNewsCount }), [inquiryNewsCount]);

  const handleCatalogSearchSubmit = (e) => {
    e.preventDefault();
    setCatalogPage(0);
    setCatalogSearchTerm(catalogSearchInput.trim());
  };

  const handleCatalogPageSizeChange = (size) => {
    setCatalogPageSize(size);
    setCatalogPage(0);
  };

  // Volver a la primera pagina es obligatorio: quedarse en la pagina 4 de "todas" al filtrar
  // una categoria con dos productos mostraria un listado vacio sin explicacion.
  const handleCatalogCategoryChange = (categoriaId) => {
    setCatalogCategoryId(categoriaId || null);
    setCatalogPage(0);
  };

  const handleCatalogClearFilters = () => {
    setCatalogSearchInput('');
    setCatalogSearchTerm('');
    setCatalogCategoryId(null);
    setCatalogPartBrand('');
    setCatalogVehicleBrand('');
    setCatalogYear('');
    setCatalogStatusFilter('all');
    setCatalogSort('default');
    setCatalogPage(0);
  };

  const handleCatalogProductCreated = () => {
    setCatalogPage(0);
    setCatalogSearchInput('');
    setCatalogSearchTerm('');
    setCatalogCategoryId(null);
    queryClient.invalidateQueries({ queryKey: ['sellerInventory'] });
    // El producto nuevo puede estrenar una categoria: sin esto el filtro no la ofreceria
    // hasta que caduque su staleTime.
    queryClient.invalidateQueries({ queryKey: qk.sellerInventoryCategories(effectiveSellerId) });
    queryClient.invalidateQueries({ queryKey: qk.sellerInventorySummary(effectiveSellerId) });
  };

  const handleCatalogProductSaved = (savedProduct) => {
    const pid = savedProduct?.id || selectedCatalogProduct?.id;
    setSelectedCatalogProduct(null);
    queryClient.invalidateQueries({ queryKey: ['sellerInventory'] });
    queryClient.invalidateQueries({ queryKey: qk.sellerInventorySummary(effectiveSellerId) });
    if (pid) {
      queryClient.invalidateQueries({ queryKey: qk.product(pid) });
      queryClient.invalidateQueries({ queryKey: ['products', pid] });
      queryClient.removeQueries({ queryKey: qk.product(pid) });
    }
    queryClient.invalidateQueries({ queryKey: ['products'] });
    queryClient.invalidateQueries({ queryKey: ['compatVersionsForProduct'] });
    queryClient.invalidateQueries({ queryKey: ['vehicleCatalogDetails'] });
  };

  const handleToggleProductTop = (product) => {
    if (!user?.sellerId || !product?.id || updatingTopProductId) return;
    setCatalogActionError(null);
    setCatalogTopFeedback('');
    setSelectedTopProduct(product);
  };

  const handleProductTopUpdated = (updated, message) => {
    setUpdatingTopProductId(null);
    setCatalogTopFeedback(`${message} El repuesto tendrá prioridad en las búsquedas.`);
    queryClient.invalidateQueries({ queryKey: ['sellerInventory'] });
    queryClient.invalidateQueries({ queryKey: ['products'] });
    setSelectedCatalogProduct((previous) => previous?.id === updated?.id ? { ...previous, ...updated } : previous);
  };

  const handleToggleProductPause = async (product, pause) => {
    if (!user?.sellerId || !product?.id || updatingPauseProductId) return;
    setUpdatingPauseProductId(product.id);
    setCatalogActionError(null);
    setCatalogTopFeedback('');
    try {
      if (pause) {
        await pauseSellerProductApi(user.sellerId, product.id);
        setCatalogTopFeedback('Publicación pausada: el producto no aparecerá en búsquedas públicas.');
      } else {
        await resumeSellerProductApi(user.sellerId, product.id);
        setCatalogTopFeedback('Publicación reanudada: el producto vuelve a estar visible para compradores.');
      }
      queryClient.invalidateQueries({ queryKey: ['sellerInventory'] });
      queryClient.invalidateQueries({ queryKey: qk.sellerInventorySummary(effectiveSellerId) });
    } catch (error) {
      setCatalogActionError(error.message || 'No se pudo cambiar el estado de la publicación.');
    } finally {
      setUpdatingPauseProductId(null);
    }
  };

  // Publicar exige un metodo de envio configurado, como en la app
  // (useCreateProductShippingMethodGuard): un repuesto sin forma de entrega no se puede comprar.
  const openNewProductModal = () => {
    const shippingMethods = String(storeInfo?.shippingMethods || user?.shippingMethods || '').trim();
    if (isSeller && !shippingMethods) {
      if (window.confirm('Método de envío requerido\n\nPrimero registra al menos un método de envío antes de publicar un repuesto.\n\n¿Ir a configurarlo ahora?')) {
        setActiveTab('tienda_envios');
      }
      return;
    }
    setShowNewProductModal(true);
  };
  // Las listas de acciones estan memorizadas: llaman siempre a la version vigente (con los
  // metodos de envio ya cargados) a traves de esta referencia.
  const openNewProductModalRef = useRef(openNewProductModal);
  openNewProductModalRef.current = openNewProductModal;

  // Eliminar un producto (baja logica en el backend). La app ya lo tenia; en la web solo se
  // podia pausar y un producto que ya no se vende quedaba para siempre en el catalogo.
  const handleDeleteProduct = async (product) => {
    if (!user?.sellerId || !product?.id || deletingProductId) return;
    const title = product.nombrePublicado || product.repuestoNombre || product.nombre || 'este producto';
    if (!window.confirm(`¿Eliminar "${title}"?\n\nDejará de aparecer en tu catálogo y en las búsquedas. Los pedidos y cotizaciones anteriores se conservan. Si solo quieres ocultarlo un tiempo, usa Pausar.`)) {
      return;
    }
    setDeletingProductId(product.id);
    setCatalogActionError(null);
    setCatalogTopFeedback('');
    try {
      await deleteSellerProductApi(user.sellerId, product.id);
      setCatalogTopFeedback('Producto eliminado del catálogo.');
      setSelectedCatalogProduct((previous) => (previous?.id === product.id ? null : previous));
      queryClient.invalidateQueries({ queryKey: ['sellerInventory'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: qk.sellerInventorySummary(effectiveSellerId) });
    } catch (error) {
      setCatalogActionError(error.message || 'No se pudo eliminar el producto.');
    } finally {
      setDeletingProductId(null);
    }
  };

  const handleLogout = () => {
    logout();
    onBackToStore();
  };

  const openFeedback = () => {
    setActiveTab('feedback');
  };

  // 13-oct (prueba en prod): sumaba pedidos cancelados o sin pagar, y al comprador le mostraba el
  // neto de la tienda (totalVendedor): un pedido de $1.000 cancelado salia "Total comprado $906".
  // Solo cuenta lo pagado; el comprador ve lo que pago (menos lo devuelto) y la tienda su neto.
  const ordersThisMonthTotal = (orders || []).reduce((sum, o) => {
    if (!o.createdAt || ORDER_NOT_PAID_STATES.has(normalizeOrderStatus(o))) return sum;
    const d = new Date(o.createdAt);
    const now = new Date();
    if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) {
      const monto = isSeller ? (o.totalVendedor ?? o.total) : (o.totalActivo ?? o.activeTotal ?? o.total);
      return sum + Number(monto ?? 0);
    }
    return sum;
  }, 0);

  const shippingOrdersCount = (orders || []).filter((o) => o.estado === 'ENVIADO').length;

  // Contadores del hero movil (solo Resumen). Vendedor: lo que pide accion hoy. Comprador:
  // lo que todavia esta en curso. Se calculan sobre la misma pagina de pedidos ya cargada.
  const ordersToDispatchCount = (orders || []).filter((o) => {
    const status = normalizeOrderStatus(o);
    return status === 'PAGADO' || status === 'EN_PREPARACION';
  }).length;
  const lowStockCount = Number(inventorySummary?.bajoStock ?? 0);
  const openOrdersCount = (orders || []).filter((o) => !ORDER_CLOSED_STATES.has(normalizeOrderStatus(o))).length;
  const hasActiveVehicle = Boolean(activeVehicle?.marca || activeVehicle?.patente);
  const deliveryComuna = user?.deliveryComuna || user?.comuna || '';

  // Checklist de puesta a punto de la cuenta. El vendedor completa su tienda;
  // el comprador completa los datos que necesita para comprar y recibir.
  const onboardingSteps = useMemo(() => {
    if (!isSeller) {
      return [
        {
          id: 'avatar',
          label: 'Subir tu foto de perfil',
          completed: Boolean(user?.userProfileUrl),
          action: () => handleOpenMediaModal('avatar')
        },
        {
          id: 'contacto',
          label: 'Completar nombre y teléfono',
          completed: Boolean((user?.userName || user?.nombre) && (user?.phone || user?.telefono)),
          action: () => abrirMisDatos(user?.userName || user?.nombre ? 'contacto' : 'identidad')
        },
        {
          id: 'rut',
          label: 'Registrar tu RUT',
          completed: Boolean(user?.taxId),
          action: () => abrirMisDatos('factura')
        },
        {
          id: 'direccion',
          label: 'Agregar una dirección de envío',
          completed: Boolean(user?.address),
          action: () => abrirMisDatos('direcciones')
        },
        {
          id: 'compra',
          label: 'Realizar tu primera compra',
          completed: (orders || []).length > 0,
          action: () => onBackToStore()
        },
      ];
    }
    if (guiaInicio?.pasos?.length) {
      const tieneLogo = Boolean(user?.userProfileUrl || storeInfo?.logoUrl);
      const acciones = {
        // Primero el logo (ventana de imagen); con el logo puesto, la portada se sube en «Mi tienda: datos y diseño».
        LOGO_PORTADA: () => (tieneLogo ? abrirEstudio('portada') : handleOpenMediaModal('avatar')),
        PRODUCTOS: () => openNewProductModalRef.current(),
        ENVIO: () => setActiveTab('tienda_envios'),
        RETIROS: () => setActiveTab('retiros'),
        COTIZACION: () => setActiveTab('cotizaciones'),
        COMPARTIR: () => abrirEstudio('compartir'),
      };
      return guiaInicio.pasos.map((paso) => ({
        id: paso.clave,
        label: paso.titulo,
        completed: paso.completo,
        action: acciones[paso.clave] || (() => setActiveTab('tienda_datos')),
      }));
    }
    return [
      {
        id: 'logo',
        label: 'Subir logo de la tienda',
        completed: Boolean(user?.userProfileUrl || storeInfo?.logoUrl),
        action: () => handleOpenMediaModal('avatar')
      },
      {
        id: 'shipping',
        label: 'Agregar métodos de envío',
        completed: Boolean(storeInfo?.shippingMethods && String(storeInfo.shippingMethods).trim().length > 0),
        action: () => setActiveTab('tienda_envios')
      },
      {
        id: 'payment',
        label: 'Configurar métodos de pago',
        completed: isCompleteBankAccount(bankAccountQuery.data),
        action: () => setActiveTab('retiros')
      },
      {
        id: 'products',
        label: 'Publicar al menos 5 productos',
        completed: (inventorySummary?.total || sellerProducts?.length || 0) >= 5,
        action: () => openNewProductModalRef.current()
      },
    ];
  }, [isSeller, user, storeInfo, bankAccountQuery.data, inventorySummary, sellerProducts, orders, guiaInicio]);

  const completedOnboardingCount = useMemo(
    () => onboardingSteps.filter((step) => step.completed).length,
    [onboardingSteps]
  );

  // KPIs del Resumen. Mismo layout para ambos roles, métricas distintas: el
  // vendedor ve su tienda, el comprador ve sus compras.
  const overviewStats = useMemo(() => {
    if (isSeller) {
      return [
        {
          id: 'productos', tone: 'blue', icon: Package, label: 'Productos publicados',
          value: inventorySummary?.total ?? sellerProducts?.length ?? 0,
          actionLabel: 'Ver catálogo', onClick: () => setActiveTab('productos'),
        },
        {
          id: 'pedidos', tone: 'emerald', icon: ShoppingBag, label: 'Pedidos recibidos',
          value: orders?.length ?? 0,
          actionLabel: 'Ver pedidos', onClick: () => setActiveTab('pedidos'),
        },
        {
          id: 'rating', tone: 'amber', icon: Star, label: 'Calificación promedio',
          value: storeInfo?.rating ? Number(storeInfo.rating).toFixed(1) : '—',
          // "Ver opiniones" llevaba a Datos de la tienda, donde no hay opiniones: la calificacion
          // se ve en la tienda publica, que es lo que ven los compradores.
          actionLabel: 'Ver mi tienda',
          onClick: () => (user?.sellerId ? navigate(storePath({ id: user.sellerId, nombre: storeInfo?.storeName || user?.storeName })) : setActiveTab('tienda_datos')),
        },
        {
          id: 'ventas', tone: 'purple', icon: TrendingUp, label: 'Ventas este mes',
          value: `$${formatCLP(ordersThisMonthTotal)}`,
          actionLabel: 'Ver estadísticas', onClick: () => setActiveTab('pedidos'),
        },
      ];
    }
    return [
      {
        id: 'pedidos', tone: 'blue', icon: Package, label: 'Pedidos realizados',
        value: orders?.length ?? 0,
        actionLabel: 'Ver pedidos', onClick: () => setActiveTab('pedidos'),
      },
      {
        id: 'envios', tone: 'emerald', icon: Truck, label: 'Envíos en camino',
        value: shippingOrdersCount,
        actionLabel: 'Seguir envíos', onClick: () => setActiveTab('pedidos'),
      },
      {
        id: 'cotizaciones', tone: 'amber', icon: ReceiptText, label: 'Cotizaciones activas',
        value: quoteSummary.total,
        actionLabel: 'Ver cotizaciones', onClick: () => setActiveTab('cotizaciones'),
      },
      {
        id: 'favoritos', tone: 'purple', icon: Heart, label: 'Favoritos guardados',
        value: favoritesTotal,
        actionLabel: 'Ver favoritos', onClick: () => setActiveTab('favoritos'),
      },
    ];
  }, [isSeller, inventorySummary, sellerProducts, orders, storeInfo, ordersThisMonthTotal,
      shippingOrdersCount, quoteSummary.total, favoritesTotal, setActiveTab, navigate, user?.sellerId, user?.storeName]);

  // Mismo orden en todos los perfiles: primero lo que se usa a diario. Descripciones de una línea.
  const overviewActions = useMemo(() => {
    if (isSeller) {
      return [
        { id: 'pedidos', tone: 'blue', icon: ShoppingBag, title: 'Gestionar pedidos', description: 'Despacha y actualiza', onClick: () => setActiveTab('pedidos') },
        { id: 'cotizaciones', tone: 'purple', icon: ReceiptText, title: 'Responder cotizaciones', description: 'Atiende a tus clientes', onClick: () => openFilteredTab('cotizaciones', 'pending') },
        { id: 'nuevo', tone: 'emerald', icon: Plus, title: 'Agregar producto', description: 'Publica un repuesto', onClick: () => openNewProductModalRef.current() },
        { id: 'retiros', tone: 'emerald', icon: Wallet, title: 'Retirar dinero', description: 'Pide tu depósito', onClick: () => setActiveTab('retiros') },
        { id: 'tienda', tone: 'sky', icon: Store, title: 'Mi tienda', description: 'Datos y diseño', onClick: () => setActiveTab('tienda_datos') },
        { id: 'video_tutorial', tone: 'blue', icon: PlayCircle, title: 'Aprende a usar RepuesTop', description: 'Video para tiendas', onClick: () => setVideoTutorialOpen(true) },
      ];
    }
    if (isWorkshop) {
      return [
        { id: 'fallas', tone: 'amber', icon: EngineIcon, title: 'Fallas automotrices', description: 'Deja tu diagnóstico', onClick: () => navigate(ROUTES.faults) },
        planTallerActivo
          ? { id: 'diagnostico', tone: 'purple', icon: CalendarClock, title: 'Plan del taller', description: 'Buscador y citas', onClick: () => setActiveTab('diagnostico') }
          : { id: 'diagnostico', tone: 'purple', icon: CalendarClock, title: 'Servicio de agendamiento', description: 'Citas en línea', onClick: () => setActiveTab('diagnostico') },
        { id: 'mi_taller', tone: 'sky', icon: Wrench, title: 'Mi taller', description: 'Servicios y horario', onClick: () => setActiveTab('mi_taller') },
        { id: 'subastas', tone: 'blue', icon: PackageSearch, title: 'Encargar repuesto', description: 'Recibe ofertas', onClick: () => setActiveTab('subastas') },
        { id: 'cotizaciones', tone: 'purple', icon: ReceiptText, title: 'Mis cotizaciones', description: 'Respuestas de tiendas', onClick: () => setActiveTab('cotizaciones') },
        { id: 'soporte', tone: 'blue', icon: Headphones, title: 'Centro de ayuda', description: 'Dudas y reportes', onClick: () => navigate(ROUTES.support) },
      ];
    }
    return [
      { id: 'pedidos', tone: 'blue', icon: Package, title: 'Mis pedidos', description: 'Estado de tus compras', onClick: () => setActiveTab('pedidos') },
      { id: 'cotizaciones', tone: 'purple', icon: ReceiptText, title: 'Mis cotizaciones', description: 'Compara respuestas', onClick: () => setActiveTab('cotizaciones') },
      { id: 'favoritos', tone: 'amber', icon: Heart, title: 'Repuestos favoritos', description: 'Los que guardaste', onClick: () => setActiveTab('favoritos') },
      { id: 'mi_taller', tone: 'emerald', icon: CalendarClock, title: 'Mis citas', description: 'Tus visitas a talleres', onClick: () => setActiveTab('mi_taller') },
      { id: 'datos', tone: 'sky', icon: UserCog, title: 'Mis datos y perfil', description: 'Datos y direcciones', onClick: () => setActiveTab('datos') },
      { id: 'soporte', tone: 'blue', icon: Headphones, title: 'Centro de ayuda', description: 'Dudas y reportes', onClick: () => navigate(ROUTES.support) },
    ];
  }, [isSeller, isWorkshop, planTallerActivo, setActiveTab, openFilteredTab, navigate]);

  const recentActivities = useMemo(() => {
    const list = [];

    (orders || []).slice(0, 4).forEach((ord) => {
      list.push({
        id: `ord-${ord.id}`,
        type: 'order',
        title: recentOrderTitle(ord, isSeller),
        detail: `Pedido ${orderDisplayCode(ord, isSeller ? 'seller' : 'buyer')} - ${orderTitle(ord)}`,
        date: ord.createdAt || ord.fecha || Date.now() - 86400000,
        badgeClass: recentOrderBadge(ord),
        action: () => setActiveTab('pedidos')
      });
    });

    (conversations || []).slice(0, 3).forEach((conv) => {
      list.push({
        id: `conv-${conv.id}`,
        type: 'quote',
        title: 'Cotización respondida',
        detail: conv.partName ? `Cotización ${conv.partName}` : `Cotización #${conv.id}`,
        date: conv.updatedAt || conv.createdAt || Date.now() - 172800000,
        badgeClass: 'badge-purple',
        action: () => setActiveTab('cotizaciones')
      });
    });

    if (isSeller && (sellerProducts || []).length > 0) {
      (sellerProducts || []).slice(0, 2).forEach((prod) => {
        list.push({
          id: `prod-${prod.id}`,
          type: 'product',
          title: 'Producto publicado',
          detail: prod.nombre || prod.name || 'Repuesto en catálogo',
          date: prod.createdAt || Date.now() - 7200000,
          badgeClass: 'badge-blue',
          action: () => setActiveTab('productos')
        });
      });
    }

    list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    return list.slice(0, 5);
  }, [orders, conversations, isSeller, sellerProducts]);

  if (workshopPendingApproval) {
    return (
      <div className="profile-dashboard buyer-profile-dashboard">
        <div className="profile-topbar">
          <div className="profile-topbar-inner">
            <div className="profile-logo-group" onClick={onBackToStore}>
              <RepuesTopLogo height={38} />
            </div>
            <div className="profile-topbar-actions">
              <button className="btn-back-to-store" onClick={onBackToStore}>
                <ArrowLeft size={16} />
                <span>{isWorkshop ? 'Volver al inicio' : 'Volver a la tienda'}</span>
              </button>
            </div>
          </div>
        </div>
        <div style={{ maxWidth: 1120, margin: '0 auto', padding: '24px 16px' }}>
          <AutomotiveServiceAccreditation
            user={user}
            onSaved={() => workshopAccreditation.refetch()}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`profile-dashboard ${isSeller ? 'seller-profile-dashboard' : 'buyer-profile-dashboard'}`} data-active-tab={activeTab} data-role={isSeller ? 'seller' : isWorkshop ? 'workshop' : 'buyer'}>
      {/* Top Bar */}
      <div className="profile-topbar">
        <div className="profile-topbar-inner">
          <div className="profile-logo-group" onClick={onBackToStore}>
            <RepuesTopLogo height={38} />
          </div>

          <div className="profile-topbar-actions">
            <button className="btn-back-to-store" onClick={onBackToStore}>
              <ArrowLeft size={16} />
              <span>{isWorkshop ? 'Volver al inicio' : 'Volver a la tienda'}</span>
            </button>

            {isSeller && user?.sellerId && (
              <a
                className="btn-visit-my-store"
                href={storePath({ id: user.sellerId, nombre: storeInfo?.storeName || user?.storeName })}
                target="_blank"
                rel="noopener noreferrer"
                title="Se abre en una pestaña nueva: es exactamente como los compradores ven tu tienda."
              >
                <Store size={16} />
                <span>Visitar mi tienda</span>
                <ArrowUpRight size={14} />
              </a>
            )}
          </div>

          {/* Solo visibles en movil (<=768px): flecha "una vista atras" y titulo de la seccion
              activa en la app bar. */}
          <button type="button" className="profile-mobile-back" onClick={handleMobileBack} aria-label="Volver">
            <ArrowLeft size={22} />
          </button>
          {/* Solo movil: titulo de la seccion con el tipo de cuenta debajo, y acceso directo al
              inicio (la flecha de atras se queda dentro de la intranet; este boton si sale). */}
          <span className="profile-mobile-heading">
            <span className="profile-mobile-title" aria-live="polite">{mobileSectionTitle}</span>
            <span className={`profile-mobile-role ${isSeller ? 'is-seller' : 'is-buyer'}`}>
              {isSeller ? <Store size={11} /> : isWorkshop ? <Wrench size={11} /> : <ShoppingBag size={11} />}
              <span>{isSeller ? 'Cuenta vendedor' : isWorkshop ? 'Cuenta taller' : 'Cuenta comprador'}</span>
            </span>
          </span>
          <button type="button" className="profile-mobile-home" onClick={onBackToStore} aria-label="Ir al inicio" title="Ir al inicio">
            <Home size={20} />
          </button>

          <div className="profile-topbar-user">
            <div className={`profile-role-chip ${isSeller ? 'chip-seller' : 'chip-buyer'}`}>
              <span>{isSeller ? 'Proveedor' : isWorkshop ? 'Taller' : 'Comprador'}</span>
            </div>
            <HeaderWalletButton variant="topbar" />
            {/* Las citas son de compradores y talleres; una tienda no las pide ni las recibe. */}
            {!isSeller && <ProfileAppointmentsButton user={user} />}
            {assistantReminder.showHeaderIcon && activeTab !== 'tienda_asistente' && <AssistantReminderIcon onPress={openAssistantScreen} />}
            <ProfileNotificationsBell user={user} />
            <button className="btn-topbar-logout" onClick={handleLogout}>
              <LogOut size={15} />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </div>

      {/* Facebook Style Cover & Hero Header */}
      <div className={`facebook-cover-hero-container ${invitacion && !isMobileView ? 'con-invitacion' : ''}`}>
        {/* Cover Photo Banner */}
        {/* El taller lleva una imagen generica de taller: sus portadas oficiales (5:2, con texto) se cortaban en esta
            franja tan ancha. Su portada la cambia en "Mi taller". */}
        <div
          className={`facebook-cover-banner${isWorkshop ? ' is-workshop-cover' : ''}`}
          style={isWorkshop ? undefined : {
            backgroundImage: profileCoverUrl
              ? `url(${profileCoverUrl})`
              : 'linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #0066ff 100%)',
          }}
        >
          {isSeller && (
            <button
              className={`btn-change-cover-photo ${personalizacion?.clase || ''}`}
              onClick={() => setActiveTab('tienda_datos')}
            >
              <Palette size={15} aria-hidden="true" />
              <span>Personalizar mi tienda</span>
              {personalizacion && <b>{personalizacion.texto}</b>}
            </button>
          )}
        </div>

        {/* Info Bar Below Cover (High Contrast) */}
        <div className="facebook-hero-bar">
          <div className="facebook-avatar-wrapper">
            <div className="profile-hero-avatar facebook-avatar-circle">
              {user?.userProfileUrl || storeInfo?.logoUrl ? (
                <img src={user?.userProfileUrl || storeInfo?.logoUrl} alt="" referrerPolicy="no-referrer" />
              ) : (
                initialsFromName(displayName)
              )}
            </div>
            <button
              className="btn-change-avatar-camera"
              onClick={() => handleOpenMediaModal('avatar')}
              title="Cambiar Foto de Perfil / Logo"
            >
              <Camera size={13} />
            </button>
          </div>

          <div className="facebook-hero-info">
            <div className="facebook-hero-title-row">
              <h1 className="facebook-hero-name">
                {isSeller ? (storeInfo?.storeName || user?.storeName || displayName) : displayName}
              </h1>
              {/* `EstadoTienda` tiene cuatro valores. Antes solo se miraba APPROVED y
                  todo lo demas caia en "Tienda en Revision", asi que una tienda
                  rechazada o suspendida se veia como si estuviera en tramite. */}
              {isSeller && storeInfo?.status && (
                <span className={`store-status-chip ${STORE_STATUS_CHIP[storeInfo.status]?.className || 'chip-pending'}`}>
                  <span>{STORE_STATUS_CHIP[storeInfo.status]?.label || 'Tienda en revisión'}</span>
                </span>
              )}
            </div>

            <p className="facebook-hero-email">{user?.email}</p>

            <div className="profile-hero-tags">
              {memberSinceShort && <span className="hero-tag member-tag-contrast">Miembro desde {memberSinceShort}</span>}
              {/* Solo las tiendas marcadas como fundadoras en el backoffice
                  (`PATCH /backoffice/founders/{id}` -> `Proveedor.fundador`, que viaja
                  en `TiendaResponseDTO.founder`). Antes salía para TODO vendedor, así
                  que cualquiera creía tener el beneficio.
                  Marcha blanca (2026-10-18): servicio 0% desde la aprobación (2 meses si postulo hasta el 10-nov, 1 mes desde el 11-nov);
                  `founderUntil` (puede venir null) alimenta el contador de días. Con 7 días
                  o menos el chip sube un poco el tono (`is-ending`). */}
              {isSeller && storeInfo?.founder && !storeInfo.conSuscripcion && (() => {
                const founderUntil = storeInfo.founderUntil ?? user?.founderUntil ?? null;
                const founderSince = storeInfo.founderSince ?? user?.founderSince ?? null;
                const { daysLeft, endsAt } = founderDaysLeft(founderUntil);
                const isEnding = Boolean(endsAt) && daysLeft !== null && daysLeft <= 7;
                // 19-oct: el "i" abre el detalle del servicio gratis (en que consiste, comision,
                // de cuanto es, cuando empieza y termina); la corona queda para verlo de un vistazo.
                return (
                  <span className={`hero-tag founder-tag-contrast${isEnding ? ' is-ending' : ''}`}>
                    Fundador · {founderShortLabel(founderUntil)}
                    <FounderBenefitInfo founderSince={founderSince} founderUntil={founderUntil} />
                  </span>
                );
              })()}
            </div>
          </div>

          {/* Solo movil (<=768px) y solo en Resumen: llena la franja bajo la portada con lo
              que la persona necesita ver primero. Vendedor: calificacion y accesos con lo
              pendiente de hoy. Comprador: su vehiculo, lo que tiene en curso y donde recibe.
              En escritorio no existe (ver profile-mobile.css). */}
          {activeTab === 'resumen' && (
            <div className="hero-mobile-extras">
              {isSeller ? (
                <>
                  <div className="hero-mobile-badges">
                    <span className="hero-tag tag-contrast hero-tag-rating">
                      <Star size={12} strokeWidth={2.4} />
                      {storeInfo?.rating ? Number(storeInfo.rating).toFixed(1) : 'Sin calificar'}
                      {storeInfo?.reviewCount > 0 && (
                        <em>({Number(storeInfo.reviewCount).toLocaleString('es-CL')} {Number(storeInfo.reviewCount) === 1 ? 'opinión' : 'opiniones'})</em>
                      )}
                    </span>
                    {inventorySummary?.total != null && (
                      <span className="hero-tag tag-contrast">
                        <Package size={12} /> {Number(inventorySummary.publicados ?? inventorySummary.total).toLocaleString('es-CL')} publicados
                      </span>
                    )}
                  </div>
                  <div className="hero-mobile-counters" role="list">
                    <button type="button" role="listitem" className={`hero-counter ${ordersToDispatchCount > 0 ? 'is-alert' : ''}`} onClick={() => openFilteredTab('pedidos', ['pending', 'preparing'])}>
                      <Truck size={16} />
                      <strong>{ordersToDispatchCount}</strong>
                      <span>Por despachar</span>
                    </button>
                    <button type="button" role="listitem" className={`hero-counter ${quoteSummary.pending > 0 ? 'is-alert' : ''}`} onClick={() => openFilteredTab('cotizaciones', 'pending')}>
                      <ReceiptText size={16} />
                      <strong>{quoteSummary.pending}</strong>
                      <span>Cotizaciones por responder</span>
                    </button>
                    <button type="button" role="listitem" className={`hero-counter ${lowStockCount > 0 ? 'is-warn' : ''}`} onClick={() => setActiveTab('productos')}>
                      <AlertTriangle size={16} />
                      <strong>{lowStockCount}</strong>
                      <span>Bajo stock</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <button type="button" className={`hero-vehicle-card ${hasActiveVehicle ? '' : 'is-empty'}`} onClick={() => navigate(ROUTES.home)}>
                    <span className="hero-vehicle-ic"><Car size={20} /></span>
                    <span className="hero-vehicle-body">
                      {hasActiveVehicle ? (
                        <>
                          <strong>{[activeVehicle.marca, activeVehicle.modelo, activeVehicle.anio].filter(Boolean).join(' ')}</strong>
                          <em>{activeVehicle.patente ? `Patente ${activeVehicle.patente}` : 'Tu vehículo'} · Cambiar</em>
                        </>
                      ) : (
                        <>
                          <strong>Ingresa tu patente</strong>
                          <em>Para ver solo repuestos compatibles con tu auto</em>
                        </>
                      )}
                    </span>
                    <ChevronRight size={16} className="hero-vehicle-arrow" />
                  </button>
                  <div className="hero-mobile-counters" role="list">
                    <button type="button" role="listitem" className="hero-counter" onClick={() => setActiveTab('pedidos')}>
                      <Package size={16} />
                      <strong>{openOrdersCount}</strong>
                      <span>Pedidos en curso</span>
                    </button>
                    <button type="button" role="listitem" className={`hero-counter ${shippingOrdersCount > 0 ? 'is-alert' : ''}`} onClick={() => setActiveTab('pedidos')}>
                      <Truck size={16} />
                      <strong>{shippingOrdersCount}</strong>
                      <span>Envíos en camino</span>
                    </button>
                    <button type="button" role="listitem" className={`hero-counter ${quoteSummary.unread > 0 ? 'is-alert' : ''}`} onClick={() => setActiveTab('cotizaciones')}>
                      <ReceiptText size={16} />
                      <strong>{quoteSummary.sent}</strong>
                      <span>Cotizaciones respondidas</span>
                    </button>
                  </div>
                  <button type="button" className="hero-delivery-line" onClick={() => setActiveTab('datos')}>
                    <MapPin size={13} />
                    <span>{deliveryComuna ? `Entregas en ${deliveryComuna}` : 'Agrega tu dirección de entrega'}</span>
                    <em>{deliveryComuna ? 'Editar' : 'Completar'}</em>
                  </button>
                </>
              )}
            </div>
          )}

          {/* El hero es compartido por todas las pestañas: este CTA solo va en
              Resumen para no repetirse en cada pantalla (ya está en el sidebar
              y en Acciones rápidas del Resumen). */}
          {isSeller && activeTab === 'resumen' && (
            <button
              type="button"
              className="btn-withdraw-money-hero"
              onClick={() => setActiveTab('retiros')}
              title="Ir a Retirar dinero"
            >
              <Wallet size={16} />
              <span>Retirar dinero</span>
              {/* Solo movil: el monto listo para retirar, dentro del mismo boton. */}
              {withdrawableAmount > 0 && <span className="hero-cta-amount">${formatCLP(withdrawableAmount)}</span>}
            </button>
          )}

          {!isSeller && activeTab === 'resumen' && (
            <button
              type="button"
              className="btn-hero-cta"
              onClick={() => navigate(ROUTES.catalog)}
              title="Ir al catálogo de repuestos"
            >
              <Search size={16} />
              <span>Buscar repuestos</span>
            </button>
          )}
        </div>
        {!isMobileView && invitacion}
      </div>

      <div className="profile-body">
        <ProfileSidebar
          perfil={isSeller ? 'seller' : isWorkshop ? 'workshop' : 'buyer'}
          grupos={sidebarGroups}
          activa={lugar}
          pendientes={{ configuracion: faltanConfiguracion }}
          conteos={menuCounts}
          porCompletar={personalizacion ? { tienda_datos: avanceTienda.faltan.length } : undefined}
          sinPulso={sinInvitacion}
          esVisible={(item) => !item.soloConPlan || tienePlan}
          onElegir={(item) => {
            setProfileNavOpen(false);
            if (item.action === 'video_tutorial') setVideoTutorialOpen(true);
            else if (item.href) navigate(item.href);
            else setActiveTab(item.id);
          }}
          onFeedback={!isSellerBlocked && !isBuyerBlocked ? openFeedback : undefined}
          onCerrarCuenta={() => setShowDeleteAccountModal(true)}
        />

        {/* Main Content */}
        <main className="profile-main" ref={mainRef}>
          {dataError && (
            <div className="auth-alert alert-error">
              <X size={16} />
              <span>{dataError}</span>
            </div>
          )}

          {(isSellerBlocked || isBuyerBlocked) && activeTab !== 'resumen' && (
            <SuspensionBanner suspension={accountSuspension} onOpen={() => setActiveTab('resumen')} />
          )}

          {isLoadingData ? (
            <div className="profile-panel"><LoadingRow /></div>
          ) : (
            <>
              {activeTab === 'resumen' && (isSellerBlocked || isBuyerBlocked) && (
                <SuspensionPanel
                  role={suspensionRole}
                  suspension={accountSuspension}
                  onPrimary={() => setActiveTab('pedidos')}
                  onSecondary={() => setActiveTab('retiros')}
                  onLogout={handleLogout}
                  onAppeal={() => setShowBlockedReviewModal(true)}
                  onRefresh={refreshAccountStatus}
                  onHelp={() => navigate(ROUTES.support)}
                />
              )}
              {(activeTab === 'resumen' || activeTab === 'mi_taller') && isWorkshop && !isBuyerBlocked && planTallerActivo && (
                <PlanTallerAviso onOpenPlan={() => setActiveTab('diagnostico')} />
              )}
              {activeTab === 'resumen' && isWorkshop && !isBuyerBlocked && (
                <WorkshopActiveAppointments onOpenAppointments={() => setActiveTab('citas_taller')} />
              )}
              {activeTab === 'resumen' && isWorkshop && !isBuyerBlocked && !isMobileView && (
                <WorkshopBookingStatus onOpenWorkshop={() => setActiveTab('mi_taller')} onOpenService={() => setActiveTab('diagnostico')} />
              )}
              {activeTab === 'resumen' && isWorkshop && isMobileView && !isBuyerBlocked && (
                <WorkshopHomeSummary
                  onOpenAppointments={() => setActiveTab('citas_taller')}
                  onOpenFaults={() => setActiveTab('fallas_taller')}
                  onOpenOrders={() => setActiveTab('pedidos')}
                  onOpenNeeds={() => setActiveTab('subastas')}
                  onNewNeed={() => setActiveTab('subastas')}
                  onOpenWorkshop={() => setActiveTab('mi_taller')}
                  onOpenService={() => setActiveTab('diagnostico')}
                />
              )}
              {/* Modelo con suscripcion: sin activar, la tienda no se ve. Va antes que todo lo demas. */}
              {activeTab === 'resumen' && isSeller && !isSellerBlocked && !isBuyerBlocked && (
                <ActivacionTiendaAviso sellerId={effectiveSellerId} />
              )}
              {/* Acceso asistido: si soporte pide entrar (o ya está dentro), lo primero que ve el vendedor, con el contador. */}
              {activeTab === 'resumen' && isSeller && accesoAsistidoHabilitado && !isSellerBlocked && !isBuyerBlocked && (
                <AccesoAsistidoResumen sellerId={effectiveSellerId} onVerDetalle={() => setActiveTab('ayuda_carga')} />
              )}
              {/* Arriba de todo mientras el perfil para Repuestín esté incompleto (como el inicio de la tienda en la app). */}
              {activeTab === 'resumen' && isSeller && !isSellerBlocked && !isBuyerBlocked && (
                <AssistantVisibilityCard sellerId={effectiveSellerId} onOpen={openAssistantScreen} />
              )}
              {/* En el celular no hay portada: la invitación encabeza el resumen. */}
              {isMobileView && invitacion}
              {activeTab === 'resumen' && isSeller && isMobileView && !isSellerBlocked && !isBuyerBlocked && (
                <SellerHomeSummary
                  sellerId={effectiveSellerId}
                  storeName={storeInfo?.storeName || user?.storeName}
                  city={storeInfo?.ciudad || storeInfo?.comuna || user?.city}
                  isOpen={storeInfo?.isOpen ?? storeInfo?.abierto ?? null}
                  logo={resolveMediaUrl(user?.userProfileUrl || storeInfo?.logoUrl || '')}
                  founder={storeInfo?.founder && !storeInfo.conSuscripcion ? { since: storeInfo.founderSince ?? user?.founderSince ?? null, until: storeInfo.founderUntil ?? user?.founderUntil ?? null } : null}
                  orders={orders || []}
                  loading={ordersQuery.isLoading}
                  openChats={(conversations || []).filter((conversation) => (
                    (!conversation.tipo || String(conversation.tipo).toLowerCase() === 'cotizacion')
                    && (!conversation.cotizacion || isConversationPaused(conversation))
                  ))}
                  quoteSentCount={quoteSummary.sent}
                  onOpenOrders={() => setActiveTab('pedidos')}
                  onOpenChats={() => openFilteredTab('cotizaciones', 'pending')}
                  onOpenProducts={() => setActiveTab('productos')}
                  onPersonalizar={() => setActiveTab('tienda_datos')}
                  personalizacion={personalizacion}
                  onOpenWithdrawals={() => setActiveTab('retiros')}
                  onPublish={() => openNewProductModalRef.current()}
                  onOpenProduct={(productId) => navigate(productPath({ id: productId }))}
                />
              )}
              {activeTab === 'resumen' && !(isWorkshop && isMobileView) && !(isSeller && isMobileView) && !isSellerBlocked && !isBuyerBlocked && (
                <ProfileSummaryPanel
                  isSeller={isSeller}
                  user={user}
                  overviewStats={overviewStats}
                  overviewActions={overviewActions}
                  recentActivities={recentActivities}
                  onboardingSteps={onboardingSteps}
                  completedOnboardingCount={completedOnboardingCount}
                  onViewAllActivity={() => setActiveTab('pedidos')}
                />
              )}

              <ProfileOrdersPanel
                activeTab={activeTab}
                sellerOrdersPreset={presetFor('pedidos')}
                isSeller={isSeller}
                isSellerBlocked={isSellerBlocked}
                sellerComplianceMode={sellerComplianceMode}
                sellerComplianceDeadlines={sellerComplianceDeadlines}
                isBuyerBlocked={isBuyerBlocked}
                user={user}
                effectiveUserId={effectiveUserId}
                effectiveSellerId={effectiveSellerId}
                orders={orders}
                purchases={purchases}
                ordersLoading={ordersQuery.isLoading}
                purchasesLoading={purchasesQuery.isLoading}
                detailOrderId={detailOrderId}
                detailPurchaseId={detailPurchaseId}
                deepLinkOrderId={deepLinkOrderId}
                onClearDeepLink={onClearDeepLink}
                paymentStatus={paymentStatus}
                paymentOrderId={paymentOrderId}
              />

              {/* Se monta cuando la URL ya es /perfil/repuestos: el catálogo escribe sus filtros en la URL y con la ruta vieja la devolvía a la pestaña anterior. */}
              {activeTab === 'repuestos' && location.pathname.endsWith('/repuestos') && <CatalogPage />}
              {activeTab === 'buscan' && <AuctionsPage embedded initialTab="MURAL" />}
              {activeTab === 'subastas' && (isMobileView ? <AuctionsPage embedded initialTab="MIS" /> : <ProfileMyAuctions />)}
              {activeTab === 'gestion_subastas' && isSeller && <ProfileAuctionManagementPanel />}

              {activeTab === 'mis_preguntas' && (
                <ProfileMyQuestionsPanel effectiveUserId={effectiveUserId} />
              )}

              {activeTab === 'favoritos' && !isSeller && (
                <ProfileFavoritesPanel
                  userId={effectiveUserId}
                  productFavorites={favorites}
                  isLoading={favoritesQuery.isLoading}
                  error={favoritesQuery.error}
                />
              )}

              {activeTab === 'tienda' && isSeller && (
                <ProfileStoreSummaryPanel
                  storeInfo={storeInfo}
                  displayName={displayName}
                  inventorySummary={inventorySummary}
                  storeUrl={user?.sellerId ? storePath({ id: user.sellerId, nombre: storeInfo?.storeName || user?.storeName }) : null}
                />
              )}

              {activeTab === 'productos' && isSeller && (
                <ProfileCatalogPanel
                  sellerProducts={sellerProducts}
                  catalogTotalElements={catalogTotalElements}
                  catalogTotalPages={catalogTotalPages}
                  isCatalogLoading={isCatalogLoading}
                  catalogError={catalogError}
                  catalogTopFeedback={catalogTopFeedback}
                  catalogSearchInput={catalogSearchInput}
                  setCatalogSearchInput={setCatalogSearchInput}
                  catalogSearchTerm={catalogSearchTerm}
                  catalogCategories={catalogCategories}
                  catalogTotalInventory={inventorySummary?.total}
                  catalogCategoryId={catalogCategoryId}
                  onCategoryChange={handleCatalogCategoryChange}
                  onSearchSubmit={handleCatalogSearchSubmit}
                  catalogPage={catalogPage}
                  setCatalogPage={setCatalogPage}
                  catalogPageSize={catalogPageSize}
                  onPageSizeChange={handleCatalogPageSizeChange}
                  catalogStatusFilter={catalogStatusFilter}
                  onStatusFilterChange={(value) => { setCatalogStatusFilter(value); setCatalogPage(0); }}
                  catalogSort={catalogSort}
                  onSortChange={(value) => { setCatalogSort(value); setCatalogPage(0); }}
                  catalogPartBrand={catalogPartBrand}
                  onPartBrandChange={(value) => { setCatalogPartBrand(value); setCatalogPage(0); }}
                  catalogPartBrands={catalogFilterOptions.partBrands}
                  catalogVehicleBrand={catalogVehicleBrand}
                  onVehicleBrandChange={(value) => { setCatalogVehicleBrand(value); setCatalogPage(0); }}
                  catalogVehicleBrands={catalogFilterOptions.vehicleBrands}
                  catalogYear={catalogYear}
                  onYearChange={(value) => { setCatalogYear(value); setCatalogPage(0); }}
                  catalogYears={catalogFilterOptions.years}
                  onClearFilters={handleCatalogClearFilters}
                  inventoryPanelUrl={inventoryPanelUrl}
                  questionCountForProduct={questionCountForProduct}
                  onSelectProduct={(item) => setSelectedCatalogProduct(item)}
                  onOpenQuestionsForProduct={(productId) => {
                    setQuestionsProductFilter(productId);
                    setActiveTab('preguntas_productos');
                  }}
                  onAddProduct={openNewProductModal}
                  onToggleTop={handleToggleProductTop}
                  updatingTopProductId={updatingTopProductId}
                  onTogglePause={handleToggleProductPause}
                  updatingPauseProductId={updatingPauseProductId}
                  onDeleteProduct={handleDeleteProduct}
                  deletingProductId={deletingProductId}
                />
              )}

              {activeTab === 'preguntas_productos' && isSeller && (
                <SellerProductQuestionsPanel
                  questions={productQuestions}
                  products={sellerProducts || []}
                  loading={productQuestionsLoading}
                  error={productQuestionsError}
                  initialProductId={questionsProductFilter}
                  onClearProduct={() => setQuestionsProductFilter(null)}
                  onQuestionAnswered={() => queryClient.invalidateQueries({ queryKey: qk.sellerProductQuestions(effectiveSellerId) })}
                />
              )}

              {(activeTab === 'cotizaciones' || (isSeller && activeTab === 'mis_cotizaciones')) && (
                <ProfileQuotesPanel
                  key={presetFor(activeTab)?.nonce ?? 'quotes'}
                  initialFilter={presetFor(activeTab)?.filter}
                  quotesAsBuyer={quotesAsBuyer}
                  quoteSummary={quoteSummary}
                  activeQuoteSource={activeQuoteSource}
                  onSelectQuote={(conversation, options) => { setQuoteOpenReport(Boolean(options?.openReport)); setSelectedQuote(conversation); }}
                />
              )}

              {enConfiguracion && (
                <MiTiendaConfiguracion
                  abierta={activeTab === 'configuracion' ? null : activeTab}
                  visibles={funcionesVisibles}
                  estados={estadosConfiguracion}
                  guiar={!isSellerBlocked}
                  onAbrir={(id) => setActiveTab(id || 'configuracion')}
                  user={user}
                  storeInfo={storeInfo}
                  sellerId={effectiveSellerId}
                  propias={{
                    tienda_asistente: (
                      <AssistantVisibilityScreen
                        sellerId={effectiveSellerId}
                        storeName={storeInfo?.storeName || user?.storeName}
                        storePhoto={user?.userProfileUrl || storeInfo?.logoUrl || null}
                        isMobile={isMobileView}
                        onOpenTab={(tab, seccion) => (seccion ? abrirEstudio(seccion) : setActiveTab(tab))}
                        onOpenFiltered={openFilteredTab}
                      />
                    ),
                    favoritos: (
                      <ProfileFavoritesPanel
                        userId={effectiveUserId}
                        productFavorites={favorites}
                        isLoading={favoritesQuery.isLoading}
                        error={favoritesQuery.error}
                      />
                    ),
                  }}
                />
              )}
              {activeTab === 'mi_taller' && <MiTallerSection />}
              {activeTab === 'taller_personalizar' && isWorkshop && <MiTallerPersonalizar disponibles={pestanasDisponibles} onIr={setActiveTab} />}
              {activeTab === 'citas_taller' && (isWorkshop || isSeller) && <WorkshopAppointmentsSection />}
              {activeTab === 'invitar_compradores' && isWorkshop && <WorkshopReferralsPanel />}
              {(activeTab === 'mis_fallas' || activeTab === 'fallas_taller') && <FaultsList heading={false} />}
              {activeTab === 'servicios_taller' && isWorkshop && <div className="profile-panel"><ProfileWorkshopServicesPanel onBack={() => setActiveTab('mi_taller')} /></div>}
              {activeTab === 'diagnostico' && isWorkshop && <ProfileServicioTallerPanel onOpenAds={() => setActiveTab('mi_taller')} />}

              {activeTab === 'retiros' && isSeller && (
                <SellerWithdrawalsPanel sellerId={user?.sellerId} sellerEmail={user?.email} />
              )}

              {activeTab === 'ayuda_carga' && isSeller && accesoAsistidoHabilitado && <AccesoAsistidoPanel sellerId={user?.sellerId} />}

              {activeTab === 'consultas' && (
                <ProfileSupportPanel user={user} deepLinkTicketId={deepLinkTicketId} onClearDeepLink={onClearDeepLink} />
              )}

              {activeTab === 'chats_vendedor' && (
                <SellerChatsView user={user} mode="buyer" orders={isSeller ? purchasesQuery.data : ordersQuery.data} />
              )}

              {activeTab === 'chats_compradores' && isSeller && (
                <SellerChatsView user={user} mode="seller" orders={ordersQuery.data} />
              )}

              {activeTab === 'feedback' && !isSellerBlocked && !isBuyerBlocked && <ProfileFeedbackPanel />}

              {SELLER_SETTINGS[activeTab] && !enConfiguracion && (isSeller || (isBuyerBlocked && activeTab in DATOS_TABS)) && (
                <SellerSettingsScreen section={activeTab} user={user} storeInfo={storeInfo} sellerId={effectiveSellerId} />
              )}

              {isSeller && !isSellerBlocked && (activeTab === 'tienda_datos' || activeTab === 'datos') && (
                storeInfoQuery.isPending ? <p className="te-cargando"><Loader2 size={20} className="spin" /> Preparando tu tienda…</p> : (
                  <MiTiendaPersonalizar
                    sellerId={effectiveSellerId}
                    user={user}
                    tienda={storeInfo}
                    logo={resolveMediaUrl(user?.userProfileUrl || storeInfo?.logoUrl || '')}
                    portadaPerfil={user?.coverUrl}
                    seccionInicial={seccionTienda}
                    disponibles={pestanasDisponibles}
                    onIr={setActiveTab}
                    onCambiarLogo={() => handleOpenMediaModal('avatar')}
                    onCambiarPlantilla={handleOpenCoverTemplates}
                    onPortadaSubida={(url) => {
                      queryClient.invalidateQueries({ queryKey: qk.sellerStore(effectiveSellerId) });
                      return refreshProfile({ coverUrl: resolveMediaUrl(url) });
                    }}
                  />
                )
              )}
              {!isSeller && !isBuyerBlocked && activeTab in DATOS_TABS && (
                <MisDatosPerfil
                  key={activeTab}
                  user={user}
                  esTaller={isWorkshop}
                  seccionInicial={seccionTienda || DATOS_TABS[activeTab]}
                  disponibles={pestanasDisponibles}
                  onIr={setActiveTab}
                  onCambiarFoto={() => handleOpenMediaModal('avatar')}
                  onCerrarCuenta={() => setShowDeleteAccountModal(true)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Navegacion movil (<=768px). Hijos directos de .profile-dashboard: el topbar tiene
          backdrop-filter y seria el containing block de un `position: fixed`. Reutiliza los
          mismos items y el mismo onClick que el sidebar; en escritorio va display:none. */}
      <nav className="profile-bottom-bar" aria-label="Secciones principales">
        {mobilePrimaryTabs.map((item) => {
          const Icon = item.icon;
          const isActive = Boolean(item.tab) && activeTab === item.tab;
          return (
            <button
              key={item.key}
              type="button"
              className={`profile-bottom-bar-item ${isActive ? 'active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                setProfileNavOpen(false);
                if (item.to) navigate(item.to);
                else setActiveTab(item.tab);
              }}
            >
              <Icon size={24} />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          className={`profile-bottom-bar-item ${profileNavOpen ? 'active' : ''}`}
          aria-expanded={profileNavOpen}
          aria-controls="profile-more-sheet"
          onClick={() => setProfileNavOpen(true)}
          aria-label={inquiryNewsCount > 0 ? `Más, ${inquiryNewsCount} preguntas de disponibilidad nuevas` : undefined}
          style={inquiryNewsCount > 0 ? { position: 'relative' } : undefined}
        >
          <Menu size={22} />
          {inquiryNewsCount > 0 && <em className="inq-tab-count" aria-hidden="true">{inquiryNewsCount > 99 ? '99+' : inquiryNewsCount}</em>}
          <span>Más</span>
        </button>
      </nav>

      <AssistantMissingPopup
        open={assistantReminder.showPopup && activeTab !== 'tienda_asistente'}
        storeName={storeInfo?.storeName || user?.storeName}
        storePhoto={user?.userProfileUrl || storeInfo?.logoUrl || null}
        onRegister={() => { assistantReminder.dismiss(); openAssistantScreen(); }}
        onExit={assistantReminder.dismiss}
      />

      {profileNavOpen && (
        <>
          <button type="button" className="profile-sheet-backdrop" aria-label="Cerrar menú" onClick={() => setProfileNavOpen(false)} />
          <div id="profile-more-sheet" className="profile-sheet">
            <ProfileMoreMenu
              profile={isSeller ? 'seller' : isWorkshop ? 'workshop' : 'buyer'}
              displayName={isSeller ? (storeInfo?.storeName || user?.storeName || displayName) : displayName}
              email={user?.email}
              avatarUrl={user?.userProfileUrl || storeInfo?.logoUrl}
              initials={initialsFromName(displayName)}
              availableTabs={pestanasDisponibles}
              activeTab={activeTab}
              counts={menuCounts}
              hints={isSeller ? {
                tienda_datos: personalizacion?.texto,
                configuracion: faltanConfiguracion === 1 ? 'Falta 1' : faltanConfiguracion > 1 ? `Faltan ${faltanConfiguracion}` : null,
                tienda_envios: storeInfo && !String(storeInfo.shippingMethods || '').trim() ? 'Falta' : null,
                tienda_bancarios: bankAccountQuery.isSuccess && !isCompleteBankAccount(bankAccountQuery.data) ? 'Falta' : null,
              } : {}}
              stats={isSeller ? [
                // Los tres contadores del perfil de la tienda en la app: pedidos, cotizaciones y preguntas.
                { label: 'Pedidos', value: (orders || []).filter((order) => !['FALLIDO', 'FAILED'].includes(String(order.estadoPago || '').toUpperCase())).length, icon: ShoppingBag, tab: 'pedidos' },
                { label: 'Cotizaciones', value: quoteSummary.total, icon: ReceiptText, tab: 'cotizaciones' },
                { label: 'Preguntas', value: sellerQuestionsCount, icon: MessageCircleQuestion, tab: 'preguntas_productos' },
              ] : isWorkshop ? [] : [
                { label: 'Pedidos en curso', value: openOrdersCount, icon: Package, tab: 'pedidos' },
                { label: 'Cotizaciones', value: quoteSummary.sent, icon: ReceiptText, tab: 'cotizaciones' },
                { label: favorites.length === 1 ? 'Favorito' : 'Favoritos', value: favorites.length, icon: Heart, tab: 'favoritos' },
              ]}
              capturer={isWorkshop ? (user?.captadorPublicidad || user?.captadorCasaRepuestos || null) : null}
              storeLink={isSeller && user?.sellerId ? storePath({ id: user.sellerId, nombre: storeInfo?.storeName || user?.storeName }) : null}
              onTab={setActiveTab}
              onTo={(path) => navigate(path)}
              onFeedback={openFeedback}
              onProfile={() => setActiveTab(isSeller ? 'tienda_datos' : 'datos')}
              onDeleteAccount={() => setShowDeleteAccountModal(true)}
              onLogout={handleLogout}
              onClose={() => setProfileNavOpen(false)}
            />
          </div>
        </>
      )}

      {selectedCatalogProduct && (
        <NewCatalogProductModal
          product={selectedCatalogProduct}
          sellerId={user?.sellerId}
          isFounder={isSellerFounder}
          onClose={() => setSelectedCatalogProduct(null)}
          onCreated={handleCatalogProductSaved}
        />
      )}

      {selectedTopProduct && (
        <ProductTopManagementModal
          product={selectedTopProduct}
          sellerId={user?.sellerId}
          onClose={() => setSelectedTopProduct(null)}
          onUpdated={handleProductTopUpdated}
        />
      )}

      {selectedQuote && isInquiryConversation(selectedQuote) && (
        <InquiryChatModal
          conversation={selectedQuote}
          mode={quotesAsBuyer ? 'buyer' : 'seller'}
          isFounder={isSellerFounder}
          user={user}
          onClose={() => {
            setSelectedQuote(null);
            openedQuoteDeepLinkRef.current = null;
            onClearDeepLink?.('cotizacion');
          }}
          onChanged={handleQuoteMarkedRead}
          onMarkedRead={handleQuoteMarkedRead}
        />
      )}
      {selectedQuote && !isInquiryConversation(selectedQuote) && (
        <QuoteDetailModal
          quote={selectedQuote}
          initialReport={quoteOpenReport}
          mode={quotesAsBuyer ? 'buyer' : 'seller'}
          isFounder={isSellerFounder}
          onClose={() => {
            setSelectedQuote(null);
            openedQuoteDeepLinkRef.current = null;
            onClearDeepLink?.('cotizacion');
          }}
          onSendQuoteResponse={handleSendQuoteResponse}
          onMarkedRead={handleQuoteMarkedRead}
          user={user}
          storeInfo={storeInfo}
        />
      )}

      <AccountClosureModal
        isOpen={showDeleteAccountModal}
        onClose={() => setShowDeleteAccountModal(false)}
        isSeller={isSeller}
      />

      {showCoverTemplatesModal && createPortal(
        <div
          className="store-cover-template-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSavingCoverTemplate) setShowCoverTemplatesModal(false);
          }}
        >
          <section className="store-cover-template-modal" role="dialog" aria-modal="true" aria-labelledby="cover-template-title">
            <header className="store-cover-template-header">
              <div className="store-cover-template-heading">
                <span className="store-cover-template-icon" aria-hidden="true"><ImageIcon size={22} /></span>
                <div>
                  <span className="store-cover-template-eyebrow"><Sparkles size={13} /> Portadas oficiales RepuesTop</span>
                  <h2 id="cover-template-title">Elige el fondo de tu tienda</h2>
                  <p>Selecciona una plantilla profesional. La imagen se adaptará automáticamente a tu portada.</p>
                </div>
              </div>
              <button
                type="button"
                className="store-cover-template-close"
                onClick={() => setShowCoverTemplatesModal(false)}
                disabled={isSavingCoverTemplate}
                aria-label="Cerrar selector de portadas"
              >
                <X size={20} />
              </button>
            </header>

            <div className="store-cover-template-body">
              <div className="store-cover-template-notice">
                <ShieldCheck size={17} />
                <span>Puedes escoger una de estas imágenes de fondo. Por seguridad y consistencia visual, no se permiten portadas personales.</span>
              </div>

              {isLoadingCoverTemplates ? (
                <div className="store-cover-template-loading"><Loader2 className="spin-icon" size={24} /> Cargando plantillas...</div>
              ) : (
                <div className="store-cover-template-grid" role="radiogroup" aria-label="Plantillas de portada disponibles">
                  {coverTemplates.map((template) => {
                    const isSelected = selectedCoverTemplateId === template.id;
                    return (
                      <button
                        type="button"
                        key={template.id}
                        className={`store-cover-template-card ${isSelected ? 'is-selected' : ''}`}
                        onClick={() => setSelectedCoverTemplateId(template.id)}
                        role="radio"
                        aria-checked={isSelected}
                      >
                        <span className="store-cover-template-preview">
                          <img src={template.url} alt={`Vista previa: ${template.name}`} />
                          <span className="store-cover-template-check"><Check size={16} strokeWidth={3} /></span>
                        </span>
                        <span className="store-cover-template-copy">
                          <strong>{template.name}</strong>
                          <small>{template.description}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {coverTemplateError && (
                <div className="store-cover-template-error" role="alert"><AlertTriangle size={16} /> {coverTemplateError}</div>
              )}
            </div>

            <footer className="store-cover-template-footer">
              <span><ShieldCheck size={15} /> Imágenes alojadas de forma segura en Cloudflare R2</span>
              <div>
                <button type="button" className="btn-auth-secondary" onClick={() => setShowCoverTemplatesModal(false)} disabled={isSavingCoverTemplate}>
                  Cancelar
                </button>
                <button type="button" className="btn-auth-primary" onClick={handleSaveCoverTemplate} disabled={!selectedCoverTemplateId || isSavingCoverTemplate}>
                  {isSavingCoverTemplate ? <Loader2 size={16} className="spin-icon" /> : <Check size={16} />}
                  {isSavingCoverTemplate ? 'Guardando...' : 'Usar esta portada'}
                </button>
              </div>
            </footer>
          </section>
        </div>,
        document.body
      )}

      {showMediaModal && (
        <div className="order-modal-backdrop" onClick={() => setShowMediaModal(null)}>
          <div className="order-modal-container" style={{ maxWidth: '540px' }} onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="order-modal-header">
              <div className="order-modal-title-group">
                <div className="order-modal-icon-badge">
                  <Camera size={20} />
                </div>
                <div>
                  <h2 style={{ fontSize: '17px', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                    {showMediaModal === 'avatar' ? 'Cambiar Foto de Perfil / Logo' : 'Cambiar Imagen de Portada'}
                  </h2>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    {showMediaModal === 'avatar' ? 'Imagen comercial de perfil' : 'Banner de fondo estilo Facebook'}
                  </span>
                </div>
              </div>
              <button type="button" className="btn-close-modal" onClick={closeMediaModal} aria-label="Cerrar">
                <X size={18} />
              </button>
            </div>

            {/* Body Form */}
            <form onSubmit={handleSaveMediaUrl} className="order-modal-body" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Resolution Spec Badge */}
              <div className={`resolution-spec-badge ${showMediaModal === 'avatar' ? 'spec-badge-blue' : 'spec-badge-purple'}`}>
                <ImageIcon size={15} />
                <div>
                  <span className="spec-badge-title">Resolución Recomendada Exacta:</span>
                  <strong className="spec-badge-value">
                    {showMediaModal === 'avatar' ? '400 x 400 px (Formato Cuadrado / Circular 1:1)' : '1200 x 450 px (Formato Panorámico 8:3)'}
                  </strong>
                </div>
              </div>

              <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                {showMediaModal === 'avatar'
                  ? 'Sube tu logo o foto de perfil. Para una visualización óptima en la plataforma y en las tarjetas del Home, utiliza una imagen cuadrada de al menos 400x400 píxeles.'
                  : 'Sube la imagen de portada de tu tienda. Para un encuadre perfecto en la cabecera estilo Facebook, utiliza una imagen panorámica de al menos 1200x450 píxeles.'}
              </p>

              {/* Upload File Button Box */}
              <div className="upload-file-option-box">
                <label className="btn-upload-file-picker">
                  <Upload size={20} />
                  <div className="upload-btn-text">
                    <strong>Cargar archivo desde mi equipo</strong>
                    <span>
                      {showMediaModal === 'avatar'
                        ? 'Formato PNG, JPG o WEBP (Sugerido: 400 x 400 px)'
                        : 'Formato PNG, JPG o WEBP (Sugerido: 1200 x 450 px)'}
                    </span>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileSelect}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>

              {mediaInput && (
                <div style={{ background: '#f8fafc', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: '8px', textTransform: 'uppercase' }}>
                    Vista Previa en Vivo:
                  </span>
                  {showMediaModal === 'avatar' ? (
                    <div className="avatar-preview-circle">
                      <img src={mediaInput} alt="Preview" onError={(e) => { e.target.style.display = 'none'; }} />
                    </div>
                  ) : (
                    <div className="cover-preview-rect">
                      <img src={mediaInput} alt="Preview" onError={(e) => { e.target.style.display = 'none'; }} />
                    </div>
                  )}
                </div>
              )}

              {mediaError && <p className="confirm-dialog-error">{mediaError}</p>}

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '12px', paddingTop: '14px', borderTop: '1px solid var(--border-subtle)', marginTop: '4px' }}>
                <button type="button" className="btn-auth-secondary" onClick={closeMediaModal} disabled={isSavingMedia}>
                  Cancelar
                </button>
                <button type="submit" className="btn-auth-primary" disabled={!mediaFile || isSavingMedia} style={{ width: 'auto' }}>
                  {isSavingMedia ? <Loader2 size={16} className="spin-icon" /> : <Save size={16} />}
                  {isSavingMedia ? 'Guardando…' : 'Guardar Imagen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showNewProductModal && isSeller && (
        <NewCatalogProductModal
          sellerId={user?.sellerId}
          isFounder={isSellerFounder}
          onClose={() => setShowNewProductModal(false)}
          onCreated={handleCatalogProductCreated}
        />
      )}

      {isSeller && <VideoTutorialModal isOpen={videoTutorialOpen} onClose={() => setVideoTutorialOpen(false)} />}

      {/* Modal de Solicitud de Revisión de Cuenta Bloqueada */}
      <BlockedAccountReviewModal
        isOpen={showBlockedReviewModal}
        onClose={() => setShowBlockedReviewModal(false)}
        isBuyerBlocked={isBuyerBlocked}
        blockReason={blockReason}
        blockReasonIsClaim={blockReasonIsClaim}
        effectiveSellerId={effectiveSellerId}
        effectiveBuyerId={effectiveBuyerId}
      />

    </div>
  );
}
