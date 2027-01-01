import React, { useState } from 'react';
import CapturerContactCard from './CapturerContactCard';
import {
  Calendar, ChevronRight, Clipboard, Cog, Compass, FileText, Hammer, Headphones, Heart, HelpCircle, LifeBuoy, LogOut,
  MessageCircle, MessageSquare, MessagesSquare, PackageCheck, Activity, Search, Settings, ShieldCheck, Store, Tags, Telescope,
  Trash2, Lock, Wallet, X, Users, Inbox, Wrench, QrCode, Share2, FolderOpen, Truck, CreditCard, CarFront, Sparkles,
  Trophy, Gauge, Building2, UserSearch, Crown
} from 'lucide-react';
import EngineIcon from './EngineIcon';
import { COMUNIDAD_ACTIVA } from '../config/comunidad';
import { ROUTES } from '../routes/paths';
import { nombreVista } from '../data/guiasPerfil';
import { useMiPlan } from '../hooks/useMiPlan';
import { usePermisosCuenta } from '../hooks/usePermisosCuenta';
import { PERMISO_DE_VISTA, permisoMirarGarage, SE_ENTRA_IGUAL } from '../utils/permisosTienda';
import Candado from './planes/Candado';
import '../styles/inquiry.css';
import '../styles/candado-plan.css';

/**
 * Menú de la pestaña "Más" de la intranet del celular: es `app/(buyer)/account.tsx`, `app/(seller)/mas.tsx` y
 * `app/(workshop)/mas.tsx` de la app. Una tarjeta de perfil con sus contadores y, debajo, secciones con cabecera de color y
 * una grilla de accesos de 4 por fila (el mismo icono y color en los tres perfiles).
 * `tab` abre esa sección de la cuenta; `to` sale a la página pública equivalente; `action` es feedback o los textos legales.
 */
const COLORS = {
  catalog: '#0066ff', faults: '#EA580C', search: '#4F46E5', stores: '#0D9488', workshops: '#D97706', calendar: '#7C3AED',
  quotes: '#0284C7', orders: '#16A34A', questions: '#0891B2', heart: '#E11D48', flag: '#DC2626', support: '#0066ff',
  help: '#0EA5E9', docs: '#475569', privacy: '#059669', person: '#9333EA', location: '#DB2777', lock: '#64748B', feedback: '#F59E0B',
};

const SECTIONS_META = {
  Explorar: { icon: Compass, color: '#0066ff', subtitle: 'Repuestos, talleres, fallas y encargos' },
  'Mi actividad': { icon: Activity, color: '#7C3AED', subtitle: 'Lo que tienes en curso' },
  'Gestión del taller': { icon: Hammer, color: '#EA580C', subtitle: 'Tu taller, tus compras y tus citas' },
  Comunidad: { icon: MessagesSquare, color: '#0F4EC2', subtitle: 'Publicaciones, concursos y autos en venta' },
  'Garage y Comunidad': { icon: CarFront, color: '#8f1d35', subtitle: 'Tus autos, concursos y autos en venta' },
  'Mi automotora': { icon: Building2, color: '#8f1d35', subtitle: 'Tu flota, tus mensajes y tu empresa' },
  Configuración: { icon: Settings, color: '#0D9488', subtitle: 'Tu tienda y tu cuenta' },
  'Información y ayuda': { icon: LifeBuoy, color: '#0891B2', subtitle: 'Soporte, ayuda y políticas' },
};

const t = (label, icon, color, target) => ({ label, icon, color, ...target });
const HELP_SECTION = [
  t('Hablar con soporte', Headphones, COLORS.support, { tab: 'consultas' }),
  t('Centro de ayuda', HelpCircle, COLORS.help, { to: ROUTES.support }),
  t('Danos tu opinión', MessageCircle, COLORS.questions, { action: 'feedback' }),
  t('Términos y condiciones', FileText, COLORS.docs, { to: ROUTES.terms }),
  t('Política de privacidad', ShieldCheck, COLORS.privacy, { to: ROUTES.privacy }),
];

const PLANES = t('Planes y precios', Crown, '#b26b00', { tab: 'planes' });
const REELS = t('Reels de publicidad', Sparkles, '#7C3AED', { tab: 'reels_publicidad' });

const GARAGE_Y_COMUNIDAD = COMUNIDAD_ACTIVA ? [['Garage y Comunidad', [
  t(nombreVista('buyer', 'garage'), CarFront, COLORS.catalog, { tab: 'garage' }),
  t('Comunidad', MessagesSquare, COLORS.search, { to: ROUTES.community }),
  t('Concursos', Trophy, COLORS.workshops, { to: ROUTES.contests }),
  t('Autos en venta', Tags, COLORS.orders, { to: ROUTES.vehicles }),
  t(nombreVista('buyer', 'mis_ventas'), Inbox, COLORS.quotes, { tab: 'mis_ventas' }),
  t('Consultar un Garage', Search, COLORS.person, { to: ROUTES.garageConsult }),
]]] : [];

// La tienda y el taller no tienen Garage ni venden vehículos.
const SOLO_COMUNIDAD = COMUNIDAD_ACTIVA ? [['Comunidad', [
  t('Comunidad', MessagesSquare, COLORS.search, { to: ROUTES.community }),
  t('Concursos', Trophy, COLORS.workshops, { to: ROUTES.contests }),
  t('Autos en venta', Tags, COLORS.orders, { to: ROUTES.vehicles }),
  t(nombreVista('seller', 'mis_ventas'), Inbox, COLORS.quotes, { tab: 'mis_ventas' }),
  t('Consultar un Garage', Search, COLORS.person, { to: ROUTES.garageConsult }),
]]] : [];

const MENUS = {
  dealer: [
    ['Mi automotora', [
      PLANES, REELS,
      t(nombreVista('dealer', 'resumen'), Gauge, '#8f1d35', { tab: 'resumen' }),
      t(nombreVista('dealer', 'flota'), CarFront, COLORS.catalog, { tab: 'flota' }),
      t(nombreVista('dealer', 'bandeja'), Inbox, COLORS.questions, { tab: 'bandeja' }),
      t(nombreVista('dealer', 'mi_automotora'), Building2, COLORS.stores, { tab: 'mi_automotora' }),
      t(nombreVista('dealer', 'datos'), Settings, COLORS.lock, { tab: 'datos' }),
    ]],
    ['Garage y Comunidad', [
      t('Comprar vehículos', Tags, COLORS.orders, { to: ROUTES.vehicles }),
      t('Comunidad', MessagesSquare, COLORS.search, { to: ROUTES.community }),
      t('Concursos', Trophy, COLORS.workshops, { to: ROUTES.contests }),
      t('Buscar personas', UserSearch, COLORS.person, { to: ROUTES.people }),
      t('Consultar un Garage', Search, COLORS.quotes, { to: ROUTES.garageConsult }),
    ]],
    ['Información y ayuda', HELP_SECTION],
  ],
  buyer: [
    ['Explorar', [
      t('Marketplace de repuestos', Cog, COLORS.catalog, { tab: 'repuestos' }),
      t(nombreVista('buyer', 'mis_fallas'), EngineIcon, COLORS.faults, { tab: 'mis_fallas' }),
      t(nombreVista('buyer', 'subastas'), Search, COLORS.search, { tab: 'subastas' }),
      t('Casas de repuestos', Store, COLORS.stores, { to: ROUTES.stores }),
      t('Talleres y servicios', Hammer, COLORS.workshops, { to: ROUTES.talleres }),
    ]],
    ['Mi actividad', [
      PLANES,
      t(nombreVista('buyer', 'cotizaciones'), Tags, COLORS.quotes, { tab: 'cotizaciones' }),
      t(nombreVista('buyer', 'pedidos'), PackageCheck, COLORS.orders, { tab: 'pedidos' }),
      t(nombreVista('buyer', 'mi_taller'), Calendar, COLORS.calendar, { tab: 'mi_taller' }),
      t(nombreVista('buyer', 'mis_preguntas'), MessageSquare, COLORS.questions, { tab: 'mis_preguntas' }),
      t(nombreVista('buyer', 'favoritos'), Heart, COLORS.heart, { tab: 'favoritos' }),
      t(nombreVista('buyer', 'chats_vendedor'), MessagesSquare, COLORS.questions, { tab: 'chats_vendedor' }),
    ]],
    ...GARAGE_Y_COMUNIDAD,
    ['Información y ayuda', HELP_SECTION],
  ],
  seller: [
    ['Explorar', [
      t(nombreVista('seller', 'buscan'), Telescope, COLORS.search, { tab: 'buscan' }),
      t(nombreVista('seller', 'favoritos'), Heart, COLORS.heart, { tab: 'favoritos' }),
    ]],
    ['Mi actividad', [
      PLANES, REELS,
      t(nombreVista('seller', 'cotizaciones'), Clipboard, COLORS.quotes, { tab: 'cotizaciones' }),
      t(nombreVista('seller', 'pedidos'), Inbox, COLORS.orders, { tab: 'pedidos' }),
      t(nombreVista('seller', 'preguntas_productos'), MessageSquare, COLORS.questions, { tab: 'preguntas_productos' }),
      t(nombreVista('seller', 'retiros'), Wallet, COLORS.orders, { tab: 'retiros' }),
      // Acceso asistido: solo aparece si el flag global.acceso-asistido esta encendido (availableTabs viene del menu lateral).
      t(nombreVista('seller', 'ayuda_carga'), LifeBuoy, COLORS.support, { tab: 'ayuda_carga' }),
      t(nombreVista('seller', 'chats_compradores'), MessagesSquare, COLORS.questions, { tab: 'chats_compradores' }),
    ]],
    ['Configuración', [
      // El tablero completo y, debajo, los accesos directos de `app/(seller)/mas.tsx` con el mismo icono.
      t('Configuración', Settings, COLORS.stores, { tab: 'configuracion' }),
      t('Que Repuestín te recomiende', Sparkles, '#6B4EFF', { tab: 'tienda_asistente' }),
      t(nombreVista('seller', 'tienda_datos'), Store, COLORS.stores, { tab: 'tienda_datos' }),
      t('Redes sociales', Share2, COLORS.person, { tab: 'tienda_redes' }),
      t('Documentos', FolderOpen, COLORS.docs, { tab: 'tienda_documentos' }),
      t('Métodos de envío', Truck, COLORS.orders, { tab: 'tienda_envios' }),
      t('Datos bancarios', CreditCard, COLORS.quotes, { tab: 'tienda_bancarios' }),
      t('Marcas especialistas', CarFront, COLORS.workshops, { tab: 'tienda_marcas' }),
      t('Cambiar contraseña', Lock, COLORS.lock, { tab: 'cambiar_clave' }),
    ]],
    ...SOLO_COMUNIDAD,
    ['Información y ayuda', HELP_SECTION],
  ],
  workshop: [
    ['Explorar', [
      t('Marketplace de repuestos', Cog, COLORS.catalog, { tab: 'repuestos' }),
      t(nombreVista('workshop', 'mural_fallas'), EngineIcon, COLORS.faults, { to: ROUTES.faults }),
      t(nombreVista('workshop', 'fallas_taller'), MessagesSquare, COLORS.faults, { tab: 'fallas_taller' }),
      t(nombreVista('workshop', 'subastas'), Search, COLORS.search, { tab: 'subastas' }),
      t('Casas de repuestos', Store, COLORS.stores, { to: ROUTES.stores }),
    ]],
    ['Gestión del taller', [
      t(nombreVista('workshop', 'espacio_trabajo'), Wrench, COLORS.stores, { tab: 'espacio_trabajo' }),
      REELS,
      t(nombreVista('workshop', 'cotizaciones'), Tags, COLORS.quotes, { tab: 'cotizaciones' }),
      t(nombreVista('workshop', 'pedidos'), PackageCheck, COLORS.orders, { tab: 'pedidos' }),
      t(nombreVista('workshop', 'mis_preguntas'), MessageSquare, COLORS.questions, { tab: 'mis_preguntas' }),
      t(nombreVista('workshop', 'chats_vendedor'), MessagesSquare, COLORS.questions, { tab: 'chats_vendedor' }),
      // Mi taller lleva el icono de taller (llave), distinto del de «Casas de repuestos» (tienda).
      t(nombreVista('workshop', 'mi_taller'), Wrench, COLORS.stores, { tab: 'mi_taller' }),
      t(nombreVista('workshop', 'diagnostico'), CreditCard, COLORS.quotes, { tab: 'diagnostico' }),
      t(nombreVista('workshop', 'citas_taller'), Calendar, COLORS.calendar, { tab: 'citas_taller' }),
      t(nombreVista('workshop', 'clientes_taller'), Users, COLORS.person, { tab: 'clientes_taller' }),
      t(nombreVista('workshop', 'invitar_compradores'), QrCode, COLORS.search, { tab: 'invitar_compradores' }),
      t(nombreVista('workshop', 'favoritos'), Heart, COLORS.heart, { tab: 'favoritos' }),
    ]],
    ...SOLO_COMUNIDAD,
    ['Información y ayuda', HELP_SECTION],
  ],
};

export default function ProfileMoreMenu({
  profile, displayName, email, avatarUrl, initials, stats = [], availableTabs, activeTab, storeLink = null, hints = {}, counts = {},
  onTab, onTo, onFeedback, onProfile, onDeleteAccount, onLogout, onClose, capturer = null,
}) {
  // Botón «Mi reclutador» del encabezado del taller (como la app): abre los datos de quien lo captó.
  const [recruiterOpen, setRecruiterOpen] = useState(false);
  const { permitido, conCandado, clave } = usePermisosCuenta();
  const mio = useMiPlan();
  const miPlan = mio && t('Mi plan', Crown, '#b26b00', { to: mio.ruta });
  const sections = MENUS[profile]
    .map(([title, items]) => [title, items.map((item) => (item === PLANES && miPlan) || item).filter((item) => !item.tab || availableTabs.has(item.tab))])
    .filter(([, items]) => items.length > 0);

  const vistaDe = (item) => (item.to === ROUTES.faults ? 'mural_fallas' : item.tab);
  const permisoDe = (item) => (item.to === ROUTES.garageConsult ? permisoMirarGarage(clave) : PERMISO_DE_VISTA[vistaDe(item)]);
  const cerrado = (item) => Boolean(permisoDe(item)) && !permitido(permisoDe(item));

  const open = (item) => {
    onClose();
    if (cerrado(item) && !SE_ENTRA_IGUAL.includes(vistaDe(item))) conCandado(permisoDe(item)).onClick();
    else if (item.action === 'feedback') onFeedback();
    else if (item.to) onTo(item.to);
    else onTab(item.tab);
  };

  return (
    <div className="pmm" role="dialog" aria-modal="true" aria-label="Más opciones de mi cuenta">
      <div className="pmm-grip" aria-hidden="true" />
      <button type="button" className="pmm-close" aria-label="Cerrar" onClick={onClose}><X size={18} /></button>
      <div className="pmm-scroll">
        <section className="pmm-hero">
          <div className="pmm-hero-top">
            <span className="pmm-avatar">{avatarUrl ? <img src={avatarUrl} alt="" referrerPolicy="no-referrer" /> : initials}</span>
            <button type="button" className="pmm-hero-text" onClick={() => { onClose(); onProfile(); }} aria-label="Ver mi perfil">
              <strong>{displayName}</strong>
              {email && <small>{email}</small>}
              <span className="pmm-hero-link">Ver mi perfil <ChevronRight size={14} /></span>
            </button>
            {profile === 'workshop' && (
              <button type="button" className="pmm-recruiter" aria-label="Ver mi reclutador de talleres" onClick={() => setRecruiterOpen(true)}><Users size={20} /></button>
            )}
          </div>
          {stats.length > 0 && (
            <div className="pmm-stats">
              {stats.map((stat) => {
                const StatIcon = stat.icon;
                return (
                  <button key={stat.label} type="button" onClick={() => { onClose(); onTab(stat.tab); }} aria-label={`${stat.label}: ${stat.value}`}>
                    <span><StatIcon size={14} /> <b>{stat.value > 999 ? '999+' : stat.value}</b></span>
                    <small>{stat.label}</small>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {storeLink && (
          <a className="pmm-store-link" href={storeLink} target="_blank" rel="noopener noreferrer" onClick={onClose}>
            <Store size={17} /> <span>Visitar mi tienda</span> <ChevronRight size={15} />
          </a>
        )}

        {sections.map(([title, items]) => {
          const meta = SECTIONS_META[title];
          const SectionIcon = meta.icon;
          return (
            <section key={title} className="pmm-section" aria-label={`Sección ${title}`}>
              <header style={{ background: `${meta.color}12` }}>
                <i style={{ background: meta.color }} />
                <span className="pmm-section-icon" style={{ background: meta.color }}><SectionIcon size={16} /></span>
                <span className="pmm-section-copy"><strong>{title}</strong><small>{meta.subtitle}</small></span>
              </header>
              <div className="pmm-grid">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = item.tab && activeTab === item.tab;
                  // Novedades de la sección (p. ej. preguntas de disponibilidad nuevas en «Cotizaciones»).
                  const count = item.tab ? Number(counts[item.tab] || 0) : 0;
                  const conCierre = cerrado(item);
                  const label = conCierre ? `${item.label}, no incluido en tu plan` : count > 0 ? `${item.label} (${count} ${count === 1 ? 'nueva' : 'nuevas'})` : item.tab && hints[item.tab] ? `${item.label} (${hints[item.tab]})` : item.label;
                  return (
                    <button key={`${title}-${item.label}`} type="button" className={active ? 'is-active' : ''} onClick={() => open(item)} aria-label={label}>
                      <span className="pmm-tile-icon" style={{ background: `${item.color}1F`, color: item.color }}><Icon size={20} />
                        {conCierre ? <em className="pmm-tile-hint con-candado"><Candado clave={permisoDe(item)} corto /></em> : count > 0
                          ? <em className="pmm-tile-count">{count > 99 ? '99+' : count}</em>
                          : item.tab && hints[item.tab] && <em className="pmm-tile-hint">{hints[item.tab]}</em>}
                      </span>
                      <span className="pmm-tile-label">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}

        {recruiterOpen && (
          <div className="pmm-recruiter-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setRecruiterOpen(false); }}>
            <div className="pmm-recruiter-sheet" role="dialog" aria-modal="true" aria-label="Mi reclutador de talleres">
              <div className="pmm-recruiter-head"><strong>Mi reclutador</strong><button type="button" aria-label="Cerrar" onClick={() => setRecruiterOpen(false)}><X size={18} /></button></div>
              {capturer
                ? <CapturerContactCard capturer={capturer} context="ads" />
                : <p className="pmm-recruiter-empty">Aún no tienes un reclutador asignado. Si necesitas ayuda, escríbenos desde el Centro de ayuda.</p>}
            </div>
          </div>
        )}

        <div className="pmm-actions">
          <button type="button" className="pmm-logout" onClick={() => { onClose(); onLogout(); }}><LogOut size={18} /> Cerrar sesión</button>
          <button type="button" className="pmm-delete" onClick={() => { onClose(); onDeleteAccount(); }}><Trash2 size={15} /> Cerrar cuenta</button>
        </div>
      </div>
    </div>
  );
}
