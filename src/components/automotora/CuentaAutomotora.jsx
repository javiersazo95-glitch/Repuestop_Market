import React, { lazy, Suspense, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowUpRight, Building2, CarFront, Crown, Gauge, Headphones, Home, Inbox, LogOut, Menu, MessageSquare, PlayCircle, Tags, UserCog, UserRound,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { nombreVista } from '../../data/guiasPerfil';
import { ESTADO_SOLICITUD, useAutomotora } from '../../hooks/useAutomotora';
import { useBuyerBlocked } from '../../hooks/useBuyerBlocked';
import { personPath, ROUTES } from '../../routes/paths';
import { resolveMediaUrl } from '../../services/api';
import AccesosComunidad from '../comunidad/AccesosComunidad';
import AccountClosureModal from '../AccountClosureModal';
import BlockedAccountReviewModal from '../BlockedAccountReviewModal';
import SuspensionBanner from '../account-suspension/SuspensionBanner';
import MisDatosPerfil from '../mis-datos/MisDatosPerfil';
import ProfileFeedbackPanel from '../ProfileFeedbackPanel';
import { useAnchoMinimo } from '../../hooks/useAnchoMinimo';
import { menuConMiPlan, useMiPlan } from '../../hooks/useMiPlan';
import BotonMas from '../BotonMas';
import MobileAppTabBar from '../MobileAppTabBar';
import ProfileMoreMenu from '../ProfileMoreMenu';
import ProfileNotificationsBell from '../ProfileNotificationsBell';
import ProfileSidebar from '../ProfileSidebar';
import TienditaBoton, { abrirTiendita } from '../tiendita/Tiendita';
import CompraLista from '../tiendita/CompraLista';
import ProfileSupportPanel from '../ProfileSupportPanel';
import RepuesTopLogo from '../RepuesTopLogo';
import { Cargando } from '../vista';
import ChipPlan from '../planes/ChipPlan';
import MiAutomotora from './MiAutomotora';
import '../../styles/automotora.css';

const PlanesCuenta = lazy(() => import('../planes/PlanesCuenta'));
const PanelAutomotora = lazy(() => import('./PanelAutomotora'));
const FlotaAutomotora = lazy(() => import('./FlotaAutomotora'));
const BandejaAutomotora = lazy(() => import('./BandejaAutomotora'));

const MOVIL = { resumen: lazy(() => import('../movil/automotora/Panel')), flota: lazy(() => import('../movil/automotora/Flota')), bandeja: lazy(() => import('../movil/automotora/Bandeja')), mi_automotora: lazy(() => import('../movil/automotora/MiAutomotora')) };

const item = (id, icon, extra) => ({ id, label: nombreVista('dealer', id), icon, ...extra });
const GRUPOS = [
  { title: null, items: [item('resumen', Gauge)] },
  { title: 'VENDER', items: [item('flota', CarFront), item('bandeja', Inbox)] },
  {
    title: 'COMPRAR',
    items: [
      { id: 'ir_vehiculos', label: 'Comprar vehículos', icon: Tags, href: ROUTES.vehicles },
    ],
  },
  { title: 'MI AUTOMOTORA', items: [item('mi_automotora', Building2), { id: 'planes', label: 'Planes y precios', icon: Crown }, { id: 'reels_publicidad', label: 'Reels de publicidad', icon: PlayCircle }, { id: 'ir_perfil', label: 'Mi perfil público', icon: UserRound }, item('datos', UserCog)] },
  { title: 'SOPORTE', items: [item('consultas', MessageSquare), { id: 'soporte', label: 'Centro de ayuda', icon: Headphones, href: ROUTES.support }] },
];
const PESTANAS = new Set(['resumen', 'flota', 'bandeja', 'mi_automotora', 'datos', 'consultas', 'feedback', 'planes', 'reels_publicidad']);
/** Secciones de «Mi cuenta» que tienen dirección propia. */
const DATOS = { mis_direcciones: 'direcciones', notificaciones: 'notificaciones', cambiar_clave: 'clave' };
const iniciales = (nombre) => String(nombre || 'RT').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

/** La cuenta de una automotora: solo vende y compra vehículos. El mismo armazón de los otros perfiles, en burdeo. */
export default function CuentaAutomotora({ tab, onTabChange, onBackToStore, ticketId, onClearDeepLink, abrirMas }) {
  const navigate = useNavigate();
  const mio = useMiPlan();
  const { user, logout } = useAuth();
  const { estado, nombre, logoUrl, pendientes, totalPendientes } = useAutomotora();
  const { isBlocked, blockReason, suspension } = useBuyerBlocked();
  const [mas, setMas] = useState(Boolean(abrirMas));
  // «Más» de una pantalla de la app llega con ?mas=1: se abre el menú una vez y se limpia la URL.
  useEffect(() => { if (abrirMas) { setMas(true); navigate({ search: '' }, { replace: true }); } }, [abrirMas]); // eslint-disable-line react-hooks/exhaustive-deps
  const [cerrando, setCerrando] = useState(false);
  const [apelando, setApelando] = useState(false);
  const [fotoRota, setFotoRota] = useState(null);
  const celular = !useAnchoMinimo(769);
  const activa = DATOS[tab] ? 'datos' : tab;
  const valida = PESTANAS.has(activa);
  const usuarioId = user?.userId ?? user?.id;

  // Una pestaña de otro perfil (compras, citas…) vuelve al panel.
  useEffect(() => { if (!valida) onTabChange('resumen', { replace: true }); }, [valida]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { window.scrollTo({ top: 0 }); }, [tab]);
  useEffect(() => {
    if (!mas) return undefined;
    document.body.classList.add('profile-sheet-open');
    const cerrar = (event) => { if (event.key === 'Escape') setMas(false); };
    document.addEventListener('keydown', cerrar);
    return () => { document.body.classList.remove('profile-sheet-open'); document.removeEventListener('keydown', cerrar); };
  }, [mas]);

  const salir = () => { logout(); onBackToStore(); };
  const elegir = ({ id, href }) => {
    setMas(false);
    if (id === 'reels_publicidad') abrirTiendita('reels');
    else if (id === 'ir_perfil') navigate(personPath(usuarioId));
    else if (href) navigate(href);
    else onTabChange(id);
  };
  const foto = resolveMediaUrl(logoUrl);
  const Movil = celular && MOVIL[activa];
  const texto = ESTADO_SOLICITUD[estado] || ESTADO_SOLICITUD.SIN_SOLICITUD;

  return (
    <div className="profile-dashboard buyer-profile-dashboard" data-active-tab={activa} data-role="dealer">
      <div className="profile-topbar">
        <div className="profile-topbar-inner">
          <button type="button" className="profile-logo-group au-boton-limpio" onClick={onBackToStore} aria-label="Ir al inicio de RepuesTop"><RepuesTopLogo height={38} /></button>
          <div className="profile-topbar-actions">
            <button type="button" className="btn-back-to-store" onClick={() => navigate(ROUTES.vehicles)}><ArrowLeft size={16} /><span>Ver autos en venta</span></button>
            <button type="button" className="btn-visit-my-store" onClick={() => navigate(personPath(usuarioId))}><Building2 size={16} /><span>Ver mi perfil público</span><ArrowUpRight size={14} /></button>
          </div>
          <button type="button" className="profile-mobile-back" onClick={() => (activa === 'resumen' ? onBackToStore() : navigate(-1))} aria-label="Volver"><ArrowLeft size={22} /></button>
          <span className="profile-mobile-heading">
            <span className="profile-mobile-title" aria-live="polite">{nombreVista('dealer', activa) || 'Mi cuenta'}</span>
            <span className="profile-mobile-role is-buyer"><CarFront size={11} /><span><i>Cuenta </i>automotora</span></span>
          </span>
          <button type="button" className="profile-mobile-home" onClick={onBackToStore} aria-label="Ir al inicio"><Home size={20} /></button>
          <div className="profile-topbar-user">
            <div className="profile-role-chip chip-buyer"><span>Automotora</span></div>
            <TienditaBoton variant="topbar" /><ProfileNotificationsBell user={user} />
            <button type="button" className="btn-topbar-logout" onClick={salir}><LogOut size={15} /><span>Salir</span></button>
            <BotonMas abierto={mas} onAbrir={() => setMas(true)} />
          </div>
        </div>
      </div>

      <div className="facebook-cover-hero-container">
        <div className="facebook-cover-banner au-cubierta" />
        <div className="facebook-hero-bar">
          <div className="facebook-avatar-wrapper"><div className="profile-hero-avatar facebook-avatar-circle">{foto && fotoRota !== foto ? <img src={foto} alt="" referrerPolicy="no-referrer" onError={() => setFotoRota(foto)} /> : iniciales(nombre)}</div></div>
          <div className="facebook-hero-info">
            <div className="facebook-hero-title-row">
              <h1 className="facebook-hero-name">{nombre}</h1>
              <span className={`store-status-chip ${estado === 'APROBADO' ? 'chip-approved' : ['RECHAZADO', 'SUSPENDIDO'].includes(estado) ? 'chip-rejected' : 'chip-pending'}`}><span>{texto.titulo}</span></span>
            </div>
            <p className="facebook-hero-email">{user?.email}</p>
            <div className="profile-hero-tags"><ChipPlan className="hero-tag member-tag-contrast" /></div>
          </div>
          {!isBlocked && <AccesosComunidad esAutomotora activa={activa} />}
          {activa === 'resumen' && <button type="button" className="btn-hero-cta" onClick={() => onTabChange('flota')}><CarFront size={16} /><span>Ver mi flota</span></button>}
        </div>
        {/* Lo comprado en la Tiendita: Repuestín dice dónde quedó y lleva directo a usarlo. */}
        {activa === 'resumen' && !isBlocked && (
          <CompraLista perfil="dealer" onIr={(destino) => {
            const rutas = { inicio: ROUTES.home, comunidad: ROUTES.community, directorio: ROUTES.vehicles, informes: ROUTES.garageReports, perfil: personPath(usuarioId) };
            if (rutas[destino]) navigate(rutas[destino]);
            else onTabChange('flota');
          }} />
        )}
      </div>

      <div className="profile-body">
        <ProfileSidebar perfil="dealer" grupos={menuConMiPlan(GRUPOS, mio)} activa={activa} conteos={{ bandeja: totalPendientes }} pendientes={{ mi_automotora: ['SIN_SOLICITUD', 'POR_CORREGIR', 'RECHAZADO'].includes(estado) ? 1 : 0 }}
          esVisible={() => true} onElegir={elegir} onFeedback={isBlocked ? undefined : () => onTabChange('feedback')} onCerrarCuenta={() => setCerrando(true)} />
        <main className="profile-main">
          {isBlocked && <SuspensionBanner suspension={suspension} onOpen={() => setApelando(true)} />}
          <Suspense fallback={<div className="vp"><Cargando /></div>}>
            {Movil && <Movil onIr={onTabChange} pendientes={pendientes} />}
            {!Movil && activa === 'resumen' && <PanelAutomotora onIr={onTabChange} />}
            {!Movil && activa === 'flota' && <FlotaAutomotora />}
            {!Movil && activa === 'bandeja' && <BandejaAutomotora pendientes={pendientes} />}
            {!Movil && activa === 'mi_automotora' && <MiAutomotora />}
            {activa === 'datos' && <MisDatosPerfil key={tab} user={user} seccionInicial={DATOS[tab]} disponibles={PESTANAS} onIr={onTabChange} onCambiarFoto={() => onTabChange('mi_automotora')} onCerrarCuenta={() => setCerrando(true)} />}
            {activa === 'consultas' && <ProfileSupportPanel user={user} deepLinkTicketId={ticketId} onClearDeepLink={onClearDeepLink} />}
            {activa === 'planes' && <PlanesCuenta />}
            {activa === 'feedback' && <ProfileFeedbackPanel />}
          </Suspense>
        </main>
      </div>

      <MobileAppTabBar visibles={PESTANAS} onIr={() => setMas(false)} onMas={() => setMas(true)} />
      {mas && (
        <>
          <button type="button" className="profile-sheet-backdrop" aria-label="Cerrar menú" onClick={() => setMas(false)} />
          <div id="profile-more-sheet" className="profile-sheet">
            <ProfileMoreMenu profile="dealer" displayName={nombre} email={user?.email} avatarUrl={foto} initials={iniciales(nombre)} availableTabs={PESTANAS} activeTab={activa} counts={{ bandeja: totalPendientes }}
              onTab={(id) => { if (id === 'reels_publicidad') { setMas(false); abrirTiendita('reels'); } else onTabChange(id); }} onTo={navigate} onFeedback={() => onTabChange('feedback')} onProfile={() => navigate(personPath(usuarioId))} onDeleteAccount={() => setCerrando(true)} onLogout={salir} onClose={() => setMas(false)} />
          </div>
        </>
      )}
      <AccountClosureModal isOpen={cerrando} onClose={() => setCerrando(false)} isSeller={false} />
      <BlockedAccountReviewModal isOpen={apelando} onClose={() => setApelando(false)} isBuyerBlocked={isBlocked} blockReason={blockReason} effectiveBuyerId={user?.buyerId} />
    </div>
  );
}

