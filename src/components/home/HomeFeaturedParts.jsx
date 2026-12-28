import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BadgeCheck, Heart, Inbox, Loader2, MessageCircle, Package, ShoppingCart, Star, Tag, Truck } from 'lucide-react';
import { getPartImage, useCategories } from '../../data/categories';
import { getPublicProductsApi, getRepuestosEnPortadaApi } from '../../services/api';
import { qk } from '../../services/queryKeys';
import { adaptPage, adaptLatestPart, compatibilidadLinea } from '../../services/adapters';
import { useAuth } from '../../context/AuthContext';
import { useFavorites } from '../../hooks/useFavorites';
import { productPath } from '../../routes/paths';
import { ofertasInicio } from '../../utils/ofertasInicio';
import { isModifiedClick } from '../../utils/linkClick';
import { ConditionBadge } from '../ProductCondition';
import ProductTopBadge, { SelloGanado } from '../ProductTopBadge';
import { isPreOwned } from '../../data/productConditions';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import '../../styles/home-comunidad.css';

const FEATURED_COUNT = 4;
const FETCH_COUNT = 12;
const nf = new Intl.NumberFormat('es-CL');

/** Etiqueta de la esquina. Los que pagaron llevan el sello «Promocionado»; los demas, su descuento o que es nuevo. Lo ganado va abajo. */
function badgeOf(product) {
  const discount = Math.round(Number(product.descuento || 0));
  if (discount > 0) return { label: `-${discount}%`, kind: 'discount' };
  return product.etiquetaGanada || Number(product.ventas || 0) > 0 ? null : { label: 'Nuevo', kind: 'offer' };
}

/** Foto del repuesto; si no carga prueba la referencial de la pieza y, al final, un icono neutro. */
function PartPhoto({ src, fallback }) {
  const [current, setCurrent] = React.useState(src);
  React.useEffect(() => { setCurrent(src); }, [src]);
  if (!current) return <Package size={40} className="hb-part-noimg" aria-hidden="true" />;
  return (
    <img
      src={current}
      alt=""
      loading="lazy"
      onError={() => setCurrent(current !== fallback && fallback ? fallback : null)}
    />
  );
}

/** Lo que dice Repuestín del repuesto que se está mirando; sin ninguno, de los que hay. */
function comentario(producto, lista) {
  if (!producto) {
    const mayor = Math.max(0, ...lista.map((p) => Math.round(Number(p.descuento || 0))));
    return mayor > 0 ? `Hoy hay repuestos con hasta ${mayor}% menos. Pasa por uno y te cuento.` : 'Elegí estos para ti. Pasa por uno y te cuento.';
  }
  if (producto.pagado) return 'Su tienda paga para mostrarlo aquí. Revisa que sea para tu modelo.';
  const precio = Number(producto.precio || 0);
  const ahorro = Number(producto.precioOriginal || 0) - precio;
  if (precio > 0 && ahorro > 0) return `Con este ahorras $${nf.format(ahorro)}. Revisa que sea para tu modelo.`;
  if (Number(producto.ventas || 0) > 0) return `Ya lo compraron ${nf.format(producto.ventas)} ${Number(producto.ventas) === 1 ? 'vez' : 'veces'}. Revisa que sea para tu modelo.`;
  return 'Mira la ficha y confirma que sea para tu modelo.';
}

function FeaturedCard({ product, onView, onMirar, isFavorite, onToggleFavorite }) {
  const { CATEGORY_IMAGE_BY_ID } = useCategories();
  const category = product.categoria || 'motor';
  const price = Number(product.precio || 0);
  const cotizar = product.soloCotizacion || !price;
  const oldPrice = Number(product.precioOriginal || 0);
  const discount = Math.round(Number(product.descuento || 0));
  const badge = badgeOf(product);
  const rating = Number(product.rating || product.calificacion || 0);
  const sales = typeof product.ventas === 'number' && product.ventas > 0 ? product.ventas : null;
  const storeName = product.vendedor || product.tienda || 'Tienda RepuesTop';
  const storeLogo = product.logoTienda || product.storeIconUrl || product.tiendaLogo || null;
  const referenceImage = getPartImage(product.titulo, product.subcategoria, product.categoriaNombre) || CATEGORY_IMAGE_BY_ID[category];
  const image = product.imagen || product.imagenes?.[0] || product.imageUrls?.[0] || referenceImage;
  const compat = compatibilidadLinea(product.compatibilidad);
  // 16-nov: titulo y "Comprar ahora" son <a href> reales para que Google llegue a la ficha desde
  // el inicio (ver MarketplaceProductCard). El clic normal sigue pasando por onView.
  const href = productPath(product);

  return (
    <article className={`hb-part ${product.pagado ? 'is-pagado' : ''}`} onMouseEnter={onMirar} onFocus={onMirar}>
      <div className="hb-part-media" onClick={() => onView?.(product)}>
        {product.pagado ? <ProductTopBadge compact /> : badge && <span className={`hb-part-badge is-${badge.kind}`}>{badge.label}</span>}
        <SelloGanado etiqueta={product.etiquetaGanada} />
        {isPreOwned(product.condicion) && <ConditionBadge condition={product.condicion} compact className="hb-part-condition" />}
        <button
          type="button"
          className={`hb-part-fav ${isFavorite ? 'is-active' : ''}`}
          aria-label={isFavorite ? 'Quitar de favoritos' : 'Agregar a favoritos'}
          onClick={(event) => { event.stopPropagation(); onToggleFavorite?.(product); }}
        >
          <Heart size={20} fill={isFavorite ? '#ef4444' : 'none'} color={isFavorite ? '#ef4444' : 'currentColor'} />
        </button>
        <PartPhoto src={image} fallback={referenceImage} />
      </div>
      <div className="hb-part-body">
        <h3 onClick={() => onView?.(product)}>
          <a
            href={href}
            onClick={(event) => {
              if (isModifiedClick(event)) event.stopPropagation();
              else event.preventDefault();
            }}
          >
            {product.titulo}
          </a>
        </h3>
        <p className="hb-part-sub">{compat || product.categoriaNombre || 'Compatibilidad multimarca'}</p>
        <div className="hb-part-store">
          {storeLogo ? <img src={storeLogo} alt="" /> : <span className="hb-part-store-dot" aria-hidden="true"><Tag size={11} /></span>}
          <strong>{storeName}</strong>
          {product.verificado !== false && <BadgeCheck size={15} aria-label="Tienda verificada" />}
        </div>
        {(rating > 0 || sales != null) && (
          <div className="hb-part-rating">
            {rating > 0 && <><Star size={13} fill="currentColor" aria-hidden="true" /> <b>{rating.toFixed(1)}</b></>}
            {sales != null && <span>({nf.format(sales)} {sales === 1 ? 'venta' : 'ventas'})</span>}
          </div>
        )}
        <div className="hb-part-ship"><Truck size={14} aria-hidden="true" /> Envío a todo Chile</div>
        <div className="hb-part-price">
          <strong>{cotizar ? 'A cotizar' : `$${nf.format(price)} CLP`}</strong>
          {oldPrice > price && price > 0 && (
            <>
              <del>${nf.format(oldPrice)} CLP</del>
              {discount > 0 && <span>-{discount}%</span>}
            </>
          )}
        </div>
        <a
          className="hb-part-buy"
          href={href}
          onClick={(event) => {
            if (isModifiedClick(event)) return;
            event.preventDefault();
            onView?.(product);
          }}
        >
          {cotizar ? <><MessageCircle size={16} aria-hidden="true" /> Cotizar</> : <><ShoppingCart size={16} aria-hidden="true" /> Comprar ahora</>}
        </a>
      </div>
    </article>
  );
}

/** Inicio · "Aprovecha las mejores ofertas en repuestos": los que pagaron en la Tiendita, y luego los con descuento y los mas vendidos. */
export default function HomeFeaturedParts({ onQuickView, onOpenCatalog }) {
  const { user, isLoggedIn } = useAuth();
  const { isFavorite, toggleFavorite } = useFavorites(user?.userId ?? user?.id);

  const { data: parts = [], isLoading, error } = useQuery({
    queryKey: qk.products({ featured: FETCH_COUNT }),
    queryFn: async () => adaptPage(
      await getPublicProductsApi({ page: 0, size: FETCH_COUNT, sort: 'createdAt,desc' }),
      adaptLatestPart,
    ).items,
    staleTime: 60 * 1000,
  });
  // Sin respuesta se muestran solo las ofertas normales.
  const { data: pagados } = useQuery({
    queryKey: [...qk.products(), 'portada'],
    queryFn: async ({ signal }) => adaptPage({ content: await getRepuestosEnPortadaApi({ signal }) }, adaptLatestPart).items,
    staleTime: 60 * 1000,
    retry: false,
  });
  const [mirando, setMirando] = React.useState(null);
  const featured = React.useMemo(() => ofertasInicio(pagados, [...parts]
    .sort((a, b) => (Number(b.descuento || 0) > 0) - (Number(a.descuento || 0) > 0)
      || Number(b.descuento || 0) - Number(a.descuento || 0)
      || Number(b.ventas || 0) - Number(a.ventas || 0))
    , FEATURED_COUNT), [parts, pagados]);

  return (
    <section className="hb-offers" aria-labelledby="home-offers-title">
      <div className="hb-offers-lado">
        <h2 id="home-offers-title">Las mejores ofertas <em>en repuestos</em></h2>
        <div className="hb-dice">
          <span className="hc-sello"><RepuestinAvatar size={84} /></span>
          <p key={mirando?.id || 'todas'}>{comentario(mirando, featured)}</p>
        </div>
        {onOpenCatalog && (
          <button type="button" className="hb-btn is-noche" onClick={onOpenCatalog}>
            Ver todas las ofertas <ArrowRight size={18} aria-hidden="true" />
          </button>
        )}
      </div>

      {isLoading && <div className="hb-offers-state"><Loader2 size={22} className="spin-icon" /> Cargando repuestos…</div>}
      {!isLoading && (error || featured.length === 0) && (
        <div className="hb-offers-state"><Inbox size={22} /> {error ? 'No se pudieron cargar los repuestos.' : 'Aún no hay repuestos publicados en el sistema.'}</div>
      )}

      <div className="hb-offers-grid" onMouseLeave={() => setMirando(null)}>
        {featured.map((part) => (
          <FeaturedCard
            key={part.id}
            product={part}
            onView={onQuickView}
            onMirar={() => setMirando(part)}
            isFavorite={isFavorite(part.id)}
            onToggleFavorite={isLoggedIn ? toggleFavorite : undefined}
          />
        ))}
      </div>
    </section>
  );
}
