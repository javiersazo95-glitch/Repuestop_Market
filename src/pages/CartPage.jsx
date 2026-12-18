import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Car, Loader2, Lock, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import { useIsMobile } from '../hooks/useIsMobile';
import PortadaVista, { RepuestinTip } from '../components/vivo/PortadaVista';
import { RepuestinAvatar } from '../components/assistant/AssistantBits';
import { dichoCarrito } from '../data/repuestinMarket';
import '../styles/compra-vivo.css';
import { useMarketplace } from '../context/MarketplaceContext';
import { useSellerBlocked } from '../hooks/useSellerBlocked';
import { useBuyerBlocked } from '../hooks/useBuyerBlocked';
import { useAuth } from '../context/AuthContext';
import { resolveShippingService } from '../data/shippingMethods';
import { ROUTES } from '../routes/paths';
import { useAppNavigation } from '../routes/useAppNavigation';
import CartStoreGroup from '../components/CartStoreGroup';
import CheckoutSummaryPanel from '../components/CheckoutSummaryPanel';
import { useCompatibilityCheck } from '../hooks/useCompatibilityCheck';
import { cartCompatSummary, compatVehicleLabel, toCompatVehicle } from '../utils/compatibilityCheck';

export default function CartPage() {
  const navigate = useNavigate();
  const nav = useAppNavigation();
  const esCelular = useIsMobile();
  const { isBlocked: isSellerBlockedAccount } = useSellerBlocked();
  const { isBlocked: isBuyerBlockedAccount } = useBuyerBlocked();
  const isBlockedAccount = isSellerBlockedAccount || isBuyerBlockedAccount;
  const { isLoggedIn } = useAuth();
  const {
    cartItems, cartCount, cartTotals, cartError, dismissCartError,
    updateCartQuantity, removeFromCart,
    activeVehicle, openAuthModal,
  } = useMarketplace();

  const groups = useMemo(() => {
    const byStore = new Map();
    cartItems.forEach((item) => {
      const key = String(item.proveedorId || item.vendedor || item.id);
      if (!byStore.has(key)) {
        byStore.set(key, { key, proveedorId: item.proveedorId, vendedor: item.vendedor, items: [] });
      }
      byStore.get(key).items.push(item);
    });
    return [...byStore.values()];
  }, [cartItems]);

  // Solo se usa cuando el costo de envío es 0: si hay monto, el resumen muestra el monto.
  // El método de entrega todavía no se elige acá (se pregunta por tienda en el
  // checkout), así que acá casi siempre da "Por definir".
  const shippingLabel = useMemo(() => {
    const services = cartItems
      .map((item) => item.shippingMethod)
      .filter(Boolean)
      .map((method) => resolveShippingService(method).name);
    if (services.length === 0) return 'Por definir';
    if (services.every((name) => name === 'Retiro en tienda')) return 'Retiro en tienda';
    // "Por pagar" y no "Por coordinar": el backend marca este caso como
    // `tipoEnvio = "courier_por_pagar"` (el courier se le paga al recibir) y la app móvil
    // usa la misma etiqueta.
    if (services.some((name) => name === 'Envío fuera de la comuna')) return 'Por pagar';
    return 'Sin costo';
  }, [cartItems]);

  // Con un vehículo activo (el de la búsqueda por patente) se revisa cada repuesto contra él:
  // un resumen arriba y una línea en cada producto. Sin vehículo evaluable no se consulta nada.
  const compatEnabled = Boolean(toCompatVehicle(activeVehicle));
  const compatEntries = useMemo(() => (compatEnabled ? cartItems.map((item) => ({
    productoId: item.id,
    esUniversal: Boolean(item.esUniversal),
    vehicle: activeVehicle,
  })) : []), [compatEnabled, cartItems, activeVehicle]);
  const { statusOf: compatStatusOf } = useCompatibilityCheck(compatEntries, { enabled: compatEnabled });
  const compatStatuses = compatEntries.map((entry) => compatStatusOf(entry.productoId, entry.vehicle, entry.esUniversal));
  const compatLoading = compatStatuses.includes('loading');
  const compatSummary = compatEnabled && !compatLoading ? cartCompatSummary(compatStatuses, activeVehicle) : '';

  // Productos de la tienda de quien compra: no se pueden pagar (el backend rechaza el pedido entero).
  const ownStoreItems = cartItems.filter((item) => item.ownStore);

  const goToCheckout = () => {
    if (!isLoggedIn) {
      openAuthModal();
      return;
    }
    navigate(ROUTES.checkout);
  };

  // Cuenta bloqueada: el backend responde 403 a todo el lado comprador, asi que la
  // compra no puede completarse. Se dice por que, en vez de dejar que falle sola.
  if (isBlockedAccount) {
    return (
      <main className="cart-page">
        <div className="cart-page-shell">
          <div className="cart-empty">
            <Lock size={40} strokeWidth={1.4} />
            <h1>Tu cuenta está bloqueada</h1>
            <p>
              Mientras se revisa tu caso no puedes comprar en RepuesTop. Puedes enviar una
              solicitud de revisión desde tu perfil.
            </p>
            <div className="cart-empty-actions">
              <button type="button" className="cart-empty-primary" onClick={() => nav.goProfile('resumen')}>
                Ir a mi perfil
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (cartItems.length === 0) {
    return (
      <main className={`cart-page${esCelular ? '' : ' es-vivo'}`}>
        <div className="cart-page-shell">
          {/* El aviso también va con el carrito vacío: al iniciar sesión se puede haber quitado el
              único producto (por ejemplo, uno de la propia tienda). */}
          {cartError && (
            <div className="cart-page-alert" role="alert">
              <AlertTriangle size={15} />
              <span>{cartError}</span>
              <button type="button" onClick={dismissCartError} aria-label="Cerrar aviso"><X size={14} /></button>
            </div>
          )}
          <div className="cart-empty">
            {esCelular ? <ShoppingBag size={40} strokeWidth={1.4} /> : <span className="hc-sello cart-empty-sello"><RepuestinAvatar size={96} /></span>}
            <h1>Tu carrito está vacío</h1>
            <p>{esCelular ? 'Busca tu repuesto por patente o código OEM, o entra al catálogo por categoría.' : dichoCarrito({ vacio: true })}</p>
            <div className="cart-empty-actions">
              <button type="button" className="cart-empty-primary" onClick={() => nav.goCatalog()}>
                Ver el catálogo
              </button>
              <button type="button" className="cart-empty-secondary" onClick={nav.goHome}>
                Buscar por patente
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className={`cart-page apc-page${esCelular ? '' : ' es-vivo'}`}>
      <div className="cart-page-shell">
        {esCelular ? (
          <header className="cart-page-head">
            <button type="button" className="apc-back" style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer' }} onClick={() => nav.goCatalog()}>
              <ArrowLeft size={15} /> Seguir comprando
            </button>
            <h1 className="apc-title">Mi carrito</h1>
            <p className="apc-sub">{cartCount} {cartCount === 1 ? 'producto' : 'productos'} de {groups.length} {groups.length === 1 ? 'tienda' : 'tiendas'}</p>
            <RepuestinTip texto={dichoCarrito({ tiendas: groups.length, sinVehiculo: !compatEnabled })} />
          </header>
        ) : (
          <PortadaVista
            tono="carrito"
            id="carrito-titulo"
            etiqueta="Compra protegida"
            icono={ShieldCheck}
            compacta
            titulo="Mi carrito"
            fuerte={`${cartCount} ${cartCount === 1 ? 'producto' : 'productos'} de ${groups.length} ${groups.length === 1 ? 'tienda' : 'tiendas'}`}
            repuestin={dichoCarrito({ tiendas: groups.length, sinVehiculo: !compatEnabled })}
            acciones={(
              <button type="button" className="hb-btn is-vidrio" onClick={() => nav.goCatalog()}><ArrowLeft size={18} aria-hidden="true" /> Seguir comprando</button>
            )}
          />
        )}

        {cartError && (
          <div className="cart-page-alert" role="alert">
            <AlertTriangle size={15} />
            <span>{cartError}</span>
            <button type="button" onClick={dismissCartError} aria-label="Cerrar aviso"><X size={14} /></button>
          </div>
        )}

        {compatEnabled && (compatLoading || compatSummary) && (
          <p className="cart-compat-summary" role="status" aria-live="polite">
            {compatLoading ? <Loader2 size={15} className="spin-icon" aria-hidden="true" /> : <Car size={15} aria-hidden="true" />}
            <span>
              {compatLoading
                ? `Revisando compatibilidad con tu ${compatVehicleLabel(activeVehicle) || 'vehículo'}…`
                : compatSummary}
            </span>
          </p>
        )}

        <div className="cart-page-layout">
          <div className="cart-page-main">
            <section className="apc-card">
              <h2><span>1</span> Tu pedido por tienda</h2>
              {groups.map((group) => (
              <CartStoreGroup
                key={group.key}
                group={group}
                activeVehicle={activeVehicle}
                compatStatusOf={compatEnabled
                  ? (item) => compatStatusOf(item.id, activeVehicle, Boolean(item.esUniversal))
                  : null}
                onUpdateQuantity={updateCartQuantity}
                onRemove={removeFromCart}
              />
              ))}
              <p className="apc-note" style={{ margin: 0 }}>El envío y para qué vehículo es cada repuesto se eligen en el siguiente paso, antes de pagar.</p>
            </section>
          </div>

          <CheckoutSummaryPanel
            itemCount={cartCount}
            subtotal={cartTotals.subtotal}
            costoEnvio={cartTotals.costoEnvio}
            total={cartTotals.total}
            shippingLabel={shippingLabel}
            ctaLabel={isLoggedIn ? 'Continuar la compra' : 'Inicia sesión para continuar'}
            onCta={goToCheckout}
            ctaDisabled={ownStoreItems.length > 0}
            warning={ownStoreItems.length > 0
              ? `No puedes comprar productos de tu propia tienda. Quita ${ownStoreItems.length === 1 ? `"${ownStoreItems[0].titulo}"` : `los ${ownStoreItems.length} productos marcados`} para continuar.`
              : undefined}
          />
        </div>
      </div>
    </main>
  );
}
