import React from 'react';
import { History, Heart, MapPin, PackageCheck, ShieldCheck, ShoppingBag, Sparkles, Star, Store, Tag } from 'lucide-react';
import CategoryIconTile from './CategoryIconTile';
import ProductTopBadge, { SelloGanado } from './ProductTopBadge';
import { getPartImage, useCategories } from '../data/categories';
import { isProductTopActive } from '../utils/productTop';
import { compatibilidadLinea } from '../services/adapters';
import { productPath } from '../routes/paths';
import { isModifiedClick } from '../utils/linkClick';
import { ConditionBadge } from './ProductCondition';
import { conditionLabel, isPreOwned, toProductCondition } from '../data/productConditions';

const CATEGORY_LABELS = {
  frenos: 'Frenos',
  motor: 'Motor',
  suspension: 'Suspensión',
  iluminacion: 'Iluminación',
  aceites: 'Filtros',
  electrico: 'Eléctrico',
  carroceria: 'Carrocería',
  neumaticos: 'Neumáticos',
};

/** Marca, modelo, años y versión del vehículo declarado, para verlo de un vistazo (5-oct). */
function getCompatibility(product) {
  return compatibilidadLinea(product.compatibilidad) || 'Compatibilidad multimarca';
}

function getPartBrand(product) {
  const explicitBrand = String(product.marcaRepuesto || product.marca || product.productBrand || product.brand || product.fabricante || '').trim();
  if (explicitBrand) return explicitBrand;

  const knownBrands = ['Brembo', 'Bosch', 'Gates', 'KYB', 'Mann-Filter', 'Mann', 'NGK', 'Denso', 'SKF', 'Valeo', 'Monroe'];
  return knownBrands.find((brand) => String(product.titulo || '').toLowerCase().includes(brand.toLowerCase())) || 'Genérico';
}

function getPartType(product) {
  const value = toProductCondition(product.condicion);
  if (isPreOwned(value)) return { label: conditionLabel(value), icon: History, kind: 'pre-owned' };
  if (value === 'ALTERNATIVO') return { label: conditionLabel(value), icon: Sparkles, kind: 'alternative' };
  if (value === 'ORIGINAL') return { label: conditionLabel(value), icon: ShieldCheck, kind: 'original' };
  const condition = String(product.condicion || product.tipoRepuesto || '').toLowerCase();
  if (condition.includes('altern')) return { label: 'Alternativo', icon: Sparkles, kind: 'alternative' };
  if (condition.includes('original') || condition.includes('oem')) return { label: 'Original', icon: ShieldCheck, kind: 'original' };
  // Sin condición conocida (publicaciones antiguas con "NUEVO") no se adivina si es original o
  // alternativo: la ficha dice "Nuevo" y la tarjeta también.
  return { label: 'Nuevo', icon: ShieldCheck, kind: 'original' };
}

export default function MarketplaceProductCard({ product, onView, fallbackCity, isFavorite = false, onToggleFavorite }) {
  const category = product.categoria || 'motor';
  const { CATEGORY_ICON_BY_ID, CATEGORY_ICON_URL_BY_ID, CATEGORY_COLOR_BY_ID, CATEGORY_IMAGE_BY_ID } = useCategories();
  const price = Number(product.precio || 0);
  const oldPrice = Number(product.precioOriginal || 0);
  const isOffer = Number(product.descuento || 0) > 0;
  const isTop = isProductTopActive(product);
  const badgeLabel = isOffer ? `🔥 ${product.ofertaEtiqueta || 'Oferta'}` : null;
  const city = product.ciudad || product.ciudadVendedor || fallbackCity || 'Santiago, RM';
  const partBrand = getPartBrand(product);
  const partType = getPartType(product);
  const PartTypeIcon = partType.icon;
  const storeName = product.vendedor || product.tienda || 'Tienda RepuesTop';
  const storeLogo = product.logoTienda || product.storeIconUrl || product.tiendaLogo || null;
  // Sin dato de stock no se afirma nada: antes un stock desconocido se leia como 0 y la tarjeta
  // decia "Sin stock" (pasaba con todos los favoritos).
  const rawStock = product.stock ?? product.stockAvailable;
  const stockKnown = rawStock !== null && rawStock !== undefined && rawStock !== '';
  const stock = Number(rawStock ?? 0);
  // Nota real o nada. Antes caía a 4.8 cuando no había calificaciones: una tienda recién
  // aprobada aparecía con 4.8 sin una sola reseña (pruebas de lanzamiento, O53), igual que
  // lo que ya se había quitado de la ficha.
  const rating = Number(product.rating || product.calificacion || 0);
  // La foto registrada por la tienda siempre tiene prioridad.
  //
  // Para las publicaciones sin foto el respaldo es la imagen de LA PIEZA que nombra el
  // título (`getPartImage`), no la de su categoría: con la de categoría, cuatro repuestos
  // de carrocería distintos salían con el mismo auto azul y tres de motor con el mismo
  // bloque, y una grilla de fotos repetidas se lee como un error del filtro. La de
  // categoría queda como último recurso para títulos que no se parecen a nada.
  const referenceImage = getPartImage(product.titulo, product.subcategoria, product.categoriaNombre)
    || CATEGORY_IMAGE_BY_ID[category];
  const productImage = product.imagen
    || product.imagenes?.[0]
    || product.imageUrls?.[0]
    || referenceImage;

  const favoriteActive = Boolean(isFavorite || product.favorito || product.isFavorite);
  // 16-nov: el titulo y "Ver detalle" son <a href> reales. Google solo sigue enlaces, y con
  // onClick sueltos no habia ningun camino hacia las fichas: las conocia solo por el sitemap
  // y quedaban "Descubiertas: sin indexar". El clic normal sigue pasando por onView (que puede
  // abrir una vista rapida); Ctrl/Cmd+clic abre la ficha en otra pestana como cualquier enlace.
  const detailHref = productPath(product);

  return (
    <article className="market-product-card">
      <div className="market-product-media" onClick={() => onView?.(product)}>
        <CategoryIconTile
          iconName={CATEGORY_ICON_BY_ID[category]}
          iconUrl={CATEGORY_ICON_URL_BY_ID[category]}
          color={CATEGORY_COLOR_BY_ID[category]}
          image={productImage}
          fallbackImage={referenceImage}
          size={34}
        />
        {isTop && <ProductTopBadge compact className="market-product-top-badge" />}
        {isPreOwned(product.condicion) && <ConditionBadge condition={product.condicion} compact className="market-product-condition" />}
        {badgeLabel && <span className="market-product-badge offer">{badgeLabel}</span>}
        <SelloGanado etiqueta={product.etiquetaGanada} />
        <button
          className={`market-product-favorite ${favoriteActive ? 'is-active' : ''}`}
          type="button"
          aria-label={favoriteActive ? 'Quitar de favoritos' : 'Agregar a favoritos'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite?.(product);
          }}
        >
          <Heart size={21} fill={favoriteActive ? '#ef4444' : 'none'} color={favoriteActive ? '#ef4444' : 'currentColor'} />
        </button>
      </div>

      <div className="market-product-content">
        <h3 onClick={() => onView?.(product)}>
          {/* El clic normal sube al h3 (en celular su ::after cubre la tarjeta entera). */}
          <a
            href={detailHref}
            onClick={(event) => {
              if (isModifiedClick(event)) event.stopPropagation();
              else event.preventDefault();
            }}
          >
            {product.titulo}
          </a>
        </h3>
        <p className="market-product-compatibility">{getCompatibility(product)}</p>
        <div className="market-product-tags">
          <span className="market-product-category" data-category={category}>
            <CategoryIconTile iconName={CATEGORY_ICON_BY_ID[category]} iconUrl={CATEGORY_ICON_URL_BY_ID[category]} color={CATEGORY_COLOR_BY_ID[category]} size={11} className="market-product-tag-icon" />
            {product.categoriaNombre || CATEGORY_LABELS[category] || 'Repuesto'}
          </span>
          <span className={`market-product-origin ${partType.kind}`}><PartTypeIcon size={11} /> {partType.label}</span>
          <span className="market-product-brand"><Tag size={11} /> {partBrand}</span>
        </div>

        <div className="market-product-store">
          {storeLogo ? (
            <img className="market-product-store-logo" src={storeLogo} alt={storeName} />
          ) : (
            <Store size={13} />
          )}
          <span className="market-product-store-name">{storeName}</span>
          <span className="market-product-store-city"><MapPin size={11} /> {city}</span>
        </div>

        <div className="market-product-meta">
          {rating > 0 && <span className="market-product-rating"><Star size={12} /> {rating.toFixed(1)}</span>}
          {/* Unidades vendidas: dentro de cada grupo del listado ordena lo mas vendido, asi se ve por que va antes. */}
          {typeof product.ventas === 'number' && (
            <span className="market-product-sales">
              <ShoppingBag size={12} /> {product.ventas} {product.ventas === 1 ? 'vendido' : 'vendidos'}
            </span>
          )}
          {stockKnown && (
            <span className={`market-product-stock ${stock <= 0 ? (product.consultarStock ? 'encargo' : 'out') : stock <= 5 ? 'low' : ''}`}>
              <PackageCheck size={12} /> {stock > 0 ? `${stock} en stock` : product.consultarStock ? 'Por encargo' : 'Sin stock'}
            </span>
          )}
        </div>

        <div className="market-product-price">
          <strong>{product.soloCotizacion || !price ? 'A cotizar' : `$${price.toLocaleString('es-CL')} CLP`}</strong>
          {oldPrice > price && price > 0 && <del>${oldPrice.toLocaleString('es-CL')}</del>}
        </div>

        <a
          className="market-product-detail"
          href={detailHref}
          onClick={(event) => {
            if (isModifiedClick(event)) return;
            event.preventDefault();
            onView?.(product);
          }}
        >
          Ver detalle
        </a>
      </div>
    </article>
  );
}
