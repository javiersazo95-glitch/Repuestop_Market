import React, { useState } from 'react';
import { ShoppingCart, Star } from 'lucide-react';
import { useCategories, getPartImage } from '../data/categories';
import { formatRating } from '../services/reviews';
import { productPath } from '../routes/paths';
import { isModifiedClick } from '../utils/linkClick';
import '../styles/tienda-perfil.css';

/** La tarjeta de un repuesto en el perfil de la tienda. En oferta lleva su etiqueta, la rebaja y el precio anterior tachado. */
export default function TiendaRepuesto({ producto, onView, onAgregar }) {
  const { CATEGORY_IMAGE_BY_ID } = useCategories();
  const [fotoRota, setFotoRota] = useState(false);
  const referencia = getPartImage(producto.titulo, producto.subcategoria, producto.categoriaNombre)
    || CATEGORY_IMAGE_BY_ID[producto.categoria] || '/category-parts/catalogo-general-v1.png';
  const abrir = (evento) => {
    if (isModifiedClick(evento)) return;
    evento.preventDefault();
    onView?.(producto);
  };
  const conPrecio = !producto.soloCotizacion && producto.precio > 0;
  const seCompra = conPrecio && producto.stock > 0;
  const rebajado = conPrecio && producto.descuento > 0;

  return (
    <li className="tp-repuesto">
      {rebajado && <span className="tp-etiqueta">{producto.ofertaEtiqueta || 'Oferta'}</span>}
      <a href={productPath(producto)} onClick={abrir}>
        <img src={(!fotoRota && producto.imagen) || referencia} alt="" loading="lazy" onError={() => setFotoRota(true)} />
        <strong>{producto.titulo}</strong>
      </a>
      <p>
        {producto.reviewCount > 0 && (
          <><Star size={15} aria-hidden="true" /> <b>{formatRating(producto.rating)}</b> ({producto.reviewCount})</>
        )}
      </p>
      <span className="tp-precio">
        {rebajado && <small><del>${producto.precioOriginal.toLocaleString('es-CL')}</del> <em>−{producto.descuento}%</em></small>}
        {conPrecio ? `$${producto.precio.toLocaleString('es-CL')}` : 'A cotizar'}
      </span>
      {seCompra ? (
        <button type="button" className="tp-boton" onClick={() => onAgregar(producto)} aria-label={`Agregar al carro: ${producto.titulo}`}>
          <ShoppingCart size={17} aria-hidden="true" /> Agregar
        </button>
      ) : (
        <a className="tp-boton is-claro" href={productPath(producto)} onClick={abrir}>Ver detalle</a>
      )}
    </li>
  );
}
