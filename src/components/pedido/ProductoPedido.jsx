import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Loader2, Package } from 'lucide-react';
import { Link } from 'react-router-dom';
import { resolveMediaUrl, getPublicProductApi } from '../../services/api';
import { adaptProduct } from '../../services/adapters';
import { isCancelledItem } from '../../data/orderIdentity';
import { conditionLabel } from '../../data/productConditions';
import { buyerCompatibilityText } from '../../utils/buyerCompatibility';
import { productPath } from '../../routes/paths';
import { FotoVista, Estado } from '../vista';

const pesos = (valor) => `$${Number(valor || 0).toLocaleString('es-CL')}`;

/**
 * Un repuesto del pedido, con su ficha técnica desplegable. El pedido no guarda las especificaciones: se piden al abrir.
 * Si la tienda ya dio de baja el producto, se muestra solo lo que guarda el pedido.
 */
export default function ProductoPedido({ item, order, onNavigate }) {
  const [abierta, setAbierta] = useState(false);
  const [detalle, setDetalle] = useState(null);
  const [carga, setCarga] = useState('idle');
  // Qué producto ya se pidió: va en un ref para que abrir y cerrar mientras carga no descarte la respuesta.
  const pedidoRef = useRef(null);
  const montadoRef = useRef(true);
  useEffect(() => {
    montadoRef.current = true; // StrictMode monta dos veces en desarrollo.
    return () => { montadoRef.current = false; };
  }, []);

  const foto = resolveMediaUrl(item.imagenUrl || item.imageUrl || item.productPhotoUri || item.imageUrls?.[0]);
  const nombre = item.nombre || item.productName || item.name || 'Repuesto de vehículo';
  const marca = item.marca || item.productBrand || item.brand || '';
  const sku = item.sku || item.productSku || '';
  const cantidad = Number(item.cantidad || item.quantity || 1);
  const precio = Number(item.precioUnitario || item.precio || item.unitPrice || 0);
  const cancelado = isCancelledItem(item);
  const devuelto = Number(item.montoReembolsado ?? item.refundedAmount ?? 0);
  const productoId = item.productoId || item.productId || item.id;
  // El auto con que se compró este repuesto; en compras antiguas, el del pedido.
  const vehiculo = item.vehiculoMarca || item.vehiculoModelo || item.vehiculoCatalogoId
    ? { catalogoId: item.vehiculoCatalogoId, marca: item.vehiculoMarca, modelo: item.vehiculoModelo, anio: item.vehiculoAnio }
    : order?.vehiculoMarca || order?.vehiculoModelo
      ? { catalogoId: order.vehiculoCatalogoId, marca: order.vehiculoMarca, modelo: order.vehiculoModelo, anio: order.vehiculoAnio }
      : null;

  useEffect(() => {
    if (!abierta || !productoId || pedidoRef.current === productoId) return;
    pedidoRef.current = productoId;
    setCarga('loading');
    getPublicProductApi(productoId)
      .then((dto) => {
        if (!montadoRef.current) return;
        setDetalle(adaptProduct(dto));
        setCarga('done');
      })
      .catch(() => { if (montadoRef.current) setCarga('error'); });
  }, [abierta, productoId]);

  // La condición con que se compró; en pedidos antiguos, la que tiene hoy la publicación.
  const condicion = item.condicion || detalle?.condicion || null;
  const ficha = [
    ['Categoría', detalle?.categoriaNombre || item.categoria || item.productCategory || null],
    ['Código de la tienda', detalle?.skuProveedor || sku || null],
    ['Condición', condicion ? conditionLabel(condicion) : null],
    ['Le sirve a', buyerCompatibilityText({
      compatibilidad: detalle?.compatibilidad || [],
      vehicle: vehiculo,
      esUniversal: Boolean(item.esUniversal ?? detalle?.esUniversal),
    }) || null],
    ['Código OEM', detalle?.referenciaOem || null],
  ].filter(([, valor]) => Boolean(valor));

  return (
    <li className={`vped-producto ${cancelado ? 'is-cancelado' : ''}`}>
      <div className="vped-producto-fila">
        <span className="vp-ficha-foto"><FotoVista src={foto} icono={Package} /></span>
        <div className="vp-ficha-texto">
          {productoId ? <Link to={productPath({ id: productoId, titulo: nombre })} onClick={onNavigate}>{nombre}</Link> : <strong>{nombre}</strong>}
          <p>{[marca, condicion && conditionLabel(condicion), sku && `Código ${sku}`].filter(Boolean).join(' · ')}</p>
          {cancelado && <Estado tono="gris">Cancelado{devuelto > 0 ? ` · devolución de ${pesos(devuelto)}` : ''}</Estado>}
        </div>
        <div className="vped-producto-precio">
          <strong>{pesos(precio * cantidad)}</strong>
          <small>{cantidad === 1 ? '1 unidad' : `${cantidad} unidades de ${pesos(precio)}`}</small>
        </div>
      </div>
      <button type="button" className="vp-enlace" onClick={() => setAbierta((v) => !v)} aria-expanded={abierta}>
        <ChevronDown size={17} className={abierta ? 'is-girado' : ''} aria-hidden="true" /> {abierta ? 'Ocultar la ficha' : 'Ver la ficha del repuesto'}
      </button>
      {abierta && (
        <div className="vped-producto-ficha">
          {carga === 'loading' ? (
            <p role="status"><Loader2 size={16} className="spin-icon" aria-hidden="true" /> Cargando la ficha…</p>
          ) : carga === 'error' || ficha.length === 0 ? (
            <p>La tienda ya no tiene publicado este repuesto.</p>
          ) : (
            <dl className="vp-datos">{ficha.map(([nombreDato, valor]) => <div key={nombreDato}><dt>{nombreDato}</dt><dd>{valor}</dd></div>)}</dl>
          )}
          {detalle?.descripcion && <p className="vped-descripcion">{detalle.descripcion}</p>}
        </div>
      )}
    </li>
  );
}
