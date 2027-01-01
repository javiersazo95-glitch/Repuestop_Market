import React from 'react';
import { BadgeCheck, Calendar, Crown, ReceiptText, ShieldCheck, ShoppingBag, Star, Truck } from 'lucide-react';
import { resumenDespacho } from '../utils/despachoTienda';
import { formatRating } from '../services/reviews';
import { PerfilCifras } from './PerfilPublico';
import '../styles/tienda-perfil.css';
import '../styles/vitrina-destacados.css';

/** La portada de una tienda o un taller: a la izquierda el nombre sobre azul y a la derecha su imagen, entera y sin texto encima. */
export function TiendaPortada({ nombre, verificada, imagen, especialidad, rubro = 'Repuestos Automotrices', destacada, children }) {
  return (
    <div className="tp-portada">
      <img className="tp-portada-foto" src={imagen} alt="" />
      <span className="tp-portada-franja" aria-hidden="true" />
      {destacada && <span className="tp-sello-destacada" title="Paga por salir primero"><Crown size={16} aria-hidden="true" /> {destacada}</span>}
      <div className="container tp-portada-texto">
        {children}
        {/* El nombre ya va en el <h1> de abajo: aqui es parte del diseño. */}
        <div aria-hidden="true">
          <strong className={nombre.length > 24 ? 'is-largo' : ''}>{nombre} {verificada && <BadgeCheck size={30} />}</strong>
          <span>{rubro}</span>
          <i />
          {especialidad && <p>{especialidad}</p>}
        </div>
      </div>
    </div>
  );
}

/** Logo, nombre, nota y los botones (que llegan como hijos). `detalle`: una línea más bajo la nota. `fundadora`: lleva la corona. `reels`: sus destacadas, si tiene. */
export function TiendaIdentidad({ logo, nombre, verificada, rating, opiniones, onOpiniones, lema, detalle, destacada, fundadora, reels, children }) {
  return (
    <div className={`container tp-identidad ${reels ? 'con-reels' : ''}`}>
      {logo}
      <div className="tp-identidad-texto">
        <h1>{nombre} {verificada && <BadgeCheck size={22} aria-label="Verificado por RepuesTop" />}{destacada && <span className="tp-chip-destacada"><Crown size={13} aria-hidden="true" /> {destacada}</span>}{fundadora && <span className="tp-chip-destacada is-fundadora" title="De las primeras tiendas de RepuesTop"><Crown size={13} aria-hidden="true" /> Fundadora</span>}</h1>
        <p>{lema || (verificada ? 'Tienda verificada en RepuesTop' : 'Casa de repuestos en RepuesTop')}</p>
        <button type="button" onClick={onOpiniones} title="Ver las opiniones">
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
        {detalle}
      </div>
      {reels}
      <div className="tp-acciones">{children}</div>
    </div>
  );
}

/** La franja de datos. Solo cifras reales: sin ventas todavía va el año de inicio y, sin ninguno de los dos, ese espacio no aparece. */
export function TiendaCifras({ productos, ventas, rating, opiniones, anioInicio, metodosEnvio }) {
  const despacho = resumenDespacho(metodosEnvio);
  return (
    <PerfilCifras cifras={[
      [ShoppingBag, productos.toLocaleString('es-CL'), productos === 1 ? 'Producto en tienda' : 'Productos en tienda'],
      ventas > 0
        ? [ReceiptText, ventas.toLocaleString('es-CL'), ventas === 1 ? 'Venta realizada' : 'Ventas realizadas']
        : anioInicio && [Calendar, `Desde ${anioInicio}`, 'En el rubro'],
      opiniones > 0 ? [Star, `${formatRating(rating)}/5`, 'Calificación de clientes'] : [Star, 'Sin opiniones', 'Sé el primero en opinar'],
      [Truck, despacho.titulo, despacho.detalle],
      [ShieldCheck, 'Compra protegida', 'Garantía y respaldo'],
    ]} />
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
