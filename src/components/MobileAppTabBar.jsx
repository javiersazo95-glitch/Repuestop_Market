import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { perfilDeCuenta } from '../data/guiasPerfil';
import { pestanasDeCelular } from '../data/mobileAppTabs';
import { useAutomotora } from '../hooks/useAutomotora';
import { profilePath, ROUTES } from '../routes/paths';
import '../styles/mobile-app-tabbar.css';

// Rutas donde la barra estorba: el pago (ya trae su propia barra fija de compra) y el éxito de la compra.
const isHidden = (pathname) => pathname.startsWith(ROUTES.checkout) || pathname.startsWith(ROUTES.purchaseSuccess) || /^\/subastas\/[^/]+\/pago/.test(pathname);

/** ¿Qué pestaña corresponde a la vista en la que está la persona? (para marcarla como actual) */
function activeKeyFor(pathname, items) {
  const by = (...keys) => keys.map((key) => items.find((item) => item.key === key)?.key).find(Boolean) || null;
  const exact = items.find((item) => (item.tab ? pathname === profilePath(item.tab) : item.to === pathname));
  if (exact) return exact.key;
  const seccion = pathname.startsWith('/perfil/') ? pathname.split('/')[2] : null;
  if (seccion === 'pedidos' && items.some((i) => i.key === 'pedidos')) return 'pedidos';
  if (seccion === 'fallas_taller') return by('fallas');
  if (pathname.startsWith(ROUTES.catalog)) return by('repuestos', 'inventario');
  if (pathname.startsWith(ROUTES.faults)) return by('fallas');
  if (pathname.startsWith(ROUTES.vehicles)) return by('comprar', 'comunidad');
  if (pathname.startsWith(ROUTES.community)) return by('comunidad');
  if (pathname.startsWith(ROUTES.auctions)) return by('busco', 'buscan');
  if (pathname.startsWith('/garage')) return by('flota');
  return null;
}

/**
 * Barra de navegación inferior del celular para quien ya inició sesión: la de la app (`AppBottomTabBar.tsx`), siempre a la vista en el market y en
 * la cuenta. `visibles`: en la cuenta, las secciones que el perfil puede ver (una cuenta bloqueada no ve todas). `onMas` y `avisosMas`: el menú
 * completo, cuando la cuenta ya está abierta.
 */
export default function MobileAppTabBar({ visibles, onIr, onMas, avisosMas = 0 }) {
  const { isLoggedIn, role, user } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const profile = ['SELLER', 'WORKSHOP', 'BUYER'].includes(role) ? perfilDeCuenta(role, user) : null;
  const { totalPendientes } = useAutomotora();
  const visible = isLoggedIn && Boolean(profile) && !isHidden(pathname);
  useEffect(() => {
    if (!visible) return undefined;
    document.body.classList.add('has-app-tabbar');
    return () => document.body.classList.remove('has-app-tabbar');
  }, [visible]);
  if (!visible) return null;

  const items = pestanasDeCelular(profile).filter((item) => !item.tab || !visibles || visibles.has(item.tab));
  const activeKey = activeKeyFor(pathname, items);
  const abrir = (item) => {
    onIr?.();
    if (item.mas) { if (onMas) onMas(); else navigate(`${profilePath('resumen')}?mas=1`); } else navigate(item.to || profilePath(item.tab));
  };

  return (
    <nav className="mobile-app-tabbar" aria-label="Secciones principales">
      {items.map((item) => {
        const avisos = item.mas ? avisosMas : item.key === 'bandeja' ? totalPendientes : 0;
        return (
          <button key={item.key} type="button" aria-current={item.key === activeKey ? 'page' : undefined} aria-haspopup={item.mas ? 'dialog' : undefined} onClick={() => abrir(item)}>
            {item.mas ? <Menu size={24} aria-hidden="true" /> : <img src={`/iconos/${item.icono}.webp`} width="30" height="30" alt="" />}
            <span>{item.label}</span>
            {avisos > 0 && <em aria-label={`${avisos} sin atender`}>{avisos > 99 ? '99+' : avisos}</em>}
          </button>
        );
      })}
    </nav>
  );
}
