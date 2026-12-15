import React from 'react';
import { BadgeCheck, Calendar, ReceiptText, ShieldCheck, ShoppingBag, Star, Truck } from 'lucide-react';
import { resumenDespacho } from '../utils/despachoTienda';
import { formatRating } from '../services/reviews';
import '../styles/tienda-perfil.css';

/** La portada: a la izquierda el nombre sobre azul y a la derecha la imagen de la tienda, entera y sin texto encima. */
export function TiendaPortada({ nombre, verificada, imagen, especialidad, children }) {
  return (
    <div className="tp-portada">
      <img className="tp-portada-foto" src={imagen} alt="" />
      <span className="tp-portada-franja" aria-hidden="true" />
      <div className="container tp-portada-texto">
        {children}
        {/* El nombre ya va en el <h1> de abajo: aqui es parte del diseño. */}
        <div aria-hidden="true">
          <strong className={nombre.length > 24 ? 'is-largo' : ''}>{nombre} {verificada && <BadgeCheck size={30} />}</strong>
          <span>Repuestos Automotrices</span>
          <i />
          {especialidad && <p>{especialidad}</p>}
        </div>
      </div>
    </div>
  );
}

/** Logo, nombre, nota y los botones (que llegan como hijos). */
export function TiendaIdentidad({ logo, nombre, verificada, rating, opiniones, onOpiniones, children }) {
  return (
    <div className="container tp-identidad">
      {logo}
      <div className="tp-identidad-texto">
        <h1>{nombre} {verificada && <BadgeCheck size={22} aria-label="Tienda verificada" />}</h1>
        <p>{verificada ? 'Tienda verificada en RepuesTop' : 'Casa de repuestos en RepuesTop'}</p>
        <button type="button" onClick={onOpiniones} title="Ver opiniones de compradores">
          {opiniones > 0 ? (
            <>
              <span className="tp-estrellas" aria-label={`${formatRating(rating)} de 5 estrellas`}>
                {Array.from({ length: 5 }, (_, i) => <Star key={i} size={18} className={i < Math.round(rating) ? '' : 'is-vacia'} />)}
              </span>
              <strong>{formatRating(rating)}</strong>
              <span>({opiniones.toLocaleString('es-CL')} {opiniones === 1 ? 'opinión' : 'opiniones'})</span>
            </>
          ) : <span>Aún sin opiniones</span>}
        </button>
      </div>
      <div className="tp-acciones">{children}</div>
    </div>
  );
}

/** La franja de datos. Solo cifras reales: sin ventas todavía va el año de inicio y, sin ninguno de los dos, ese espacio no aparece. */
export function TiendaCifras({ productos, ventas, rating, opiniones, anioInicio, metodosEnvio }) {
  const despacho = resumenDespacho(metodosEnvio);
  const cifras = [
    [ShoppingBag, productos.toLocaleString('es-CL'), productos === 1 ? 'Producto en tienda' : 'Productos en tienda'],
    ventas > 0
      ? [ReceiptText, ventas.toLocaleString('es-CL'), ventas === 1 ? 'Venta realizada' : 'Ventas realizadas']
      : anioInicio && [Calendar, `Desde ${anioInicio}`, 'En el rubro'],
    opiniones > 0 ? [Star, `${formatRating(rating)}/5`, 'Calificación de clientes'] : [Star, 'Sin opiniones', 'Sé el primero en opinar'],
    [Truck, despacho.titulo, despacho.detalle],
    [ShieldCheck, 'Compra protegida', 'Garantía y respaldo'],
  ].filter(Boolean);

  return (
    <div className="container">
      <ul className="tp-cifras">
        {cifras.map(([Icono, titulo, detalle]) => (
          <li key={detalle}>
            <Icono size={32} strokeWidth={1.7} aria-hidden="true" />
            <span><strong>{titulo}</strong>{detalle}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Dos accesos al catalogo, al pie de «Inicio». */
export function TiendaPromos({ onPrecios, onProductos }) {
  return (
    <div className="tp-promos">
      <button type="button" className="tp-promo is-roja" onClick={onPrecios}>
        <span>
          <strong>Mejores <br />precios</strong>
          <small>Los repuestos de la tienda, del más barato al más caro</small>
          <em>Ver precios</em>
        </span>
        <img src="/category-parts/brakes-subcategories/discos.png" alt="" loading="lazy" />
      </button>
      <button type="button" className="tp-promo is-azul" onClick={onProductos}>
        <span>
          <strong>Repuestos <small>Originales y Alternativos</small></strong>
          <small>Filtra por marca, categoría y compatibilidad</small>
          <em>Ver productos</em>
        </span>
        <img src="/category-parts/filters-subcategories/filtro-aceite.png" alt="" loading="lazy" />
      </button>
    </div>
  );
}
