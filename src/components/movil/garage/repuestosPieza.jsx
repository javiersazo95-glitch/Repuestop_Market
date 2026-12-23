import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { getCategoryVisuals, getPartImage, useCategories } from '../../../data/categories';
import { conditionLabel, isPreOwned, toProductCondition } from '../../../data/productConditions';
import { useFavorites } from '../../../hooks/useFavorites';
import { productPath, profileOrderPath, workshopPath } from '../../../routes/paths';
import { adaptProduct, compatibilidadLinea } from '../../../services/adapters';
import { resolveMediaUrl } from '../../../services/api';
import { formatCLP } from '../../../utils/garage/base';
import { estadoCompraLabel, fechaCompraLabel } from '../../../utils/garage/desgaste';
import { isProductTopActive } from '../../../utils/productTop';
import CategoryIconTile from '../../CategoryIconTile';
import ProductTopBadge from '../../ProductTopBadge';
import { Boton, Estado, Ico, Tocable, Txt } from '../ui';
import ICONOS from '../ui/iconosApp';

/** El icono que manda el servidor para la pieza; si la app no lo tiene, el de mantención. */
export const iconoPieza = (pieza) => (ICONOS[pieza?.icono] ? pieza.icono : 'construct-outline');

const seCotiza = (r) => !(r.precio > 0) || /COTIZ|QUOTE/i.test(r.modoPrecio || '');

/** «850 m», «3,4 km» o «12 km». */
export function distancia(km) {
  if (km == null) return null;
  if (km < 0.95) return `${Math.max(100, Math.round(km * 10) * 100)} m`;
  return km < 10 ? `${km.toFixed(1).replace('.', ',')} km` : `${Math.round(km)} km`;
}

/** Una foto que, si falta o no carga, deja lo que se ponga dentro. */
export function Foto({ src, alt = '', className = '', children }) {
  const [rota, setRota] = useState(null);
  const url = resolveMediaUrl(src);
  return <span className={`af-foto ${className}`}>{url && rota !== url ? <img src={url} alt={alt} loading="lazy" referrerPolicy="no-referrer" onError={() => setRota(url)} /> : children}</span>;
}

/** Logo del taller; sin él, una llave sobre el azul de la marca. */
export const LogoTaller = ({ src, nombre, s = 36 }) => <span className="af-logo" style={{ width: s, height: s }}><Foto src={src} alt={`Foto de ${nombre || 'el taller'}`}><Ico n="construct" s={Math.round(s * 0.45)} /></Foto></span>;

/** La categoría de un repuesto y, si la hay, la foto de su subcategoría. */
function useIconoDe({ nombre, subcategoriaNombre, categoriaNombre }) {
  const { HEADER_CATEGORIES } = useCategories();
  const limpio = (v) => String(v || '').trim().toLowerCase();
  const categoria = HEADER_CATEGORIES.find((c) => categoriaNombre && limpio(c.nombre) === limpio(categoriaNombre));
  return { categoria: { ...getCategoryVisuals(categoriaNombre), ...Object.fromEntries(Object.entries(categoria || {}).filter(([, v]) => v)) }, imagen: getPartImage(subcategoriaNombre) || getPartImage(nombre) };
}

const Mosaico = ({ categoria, s }) => <span className="af-mosaico" style={{ width: s, height: s }}><CategoryIconTile iconName={categoria.iconName} iconUrl={categoria.iconUrl} color={categoria.color} size={Math.round(s * 0.5)} /></span>;

/** La foto de la subcategoría como en el Market; sin ella, el icono de su categoría. */
export function IconoSubcategoria({ repuesto, s = 44 }) {
  const { categoria, imagen } = useIconoDe(repuesto);
  return imagen ? <span className="af-subcategoria" style={{ width: s, height: s }}><Foto src={imagen}><Mosaico categoria={categoria} s={s} /></Foto></span> : <Mosaico categoria={categoria} s={s} />;
}

export function IconoCategoria({ repuesto, s = 32 }) {
  return <Mosaico categoria={useIconoDe(repuesto).categoria} s={s} />;
}

/** La ficha del catálogo de una recomendación; sin ella, lo que trae la recomendación. */
export const productoDe = (r, fichas) => adaptProduct(fichas?.find((f) => f.id === r.proveedorProductoId) || {
  id: r.proveedorProductoId, repuestoId: r.repuestoId, nombrePublicado: r.nombre, marcaRepuesto: r.marca, precio: r.precio ?? 0, precioAnterior: r.precioAnterior, pricingMode: r.modoPrecio,
  storeName: r.proveedor, sellerCity: r.comuna, imageUrls: r.imagenUrl ? [r.imagenUrl] : [], stock: r.stock, condicion: r.condicion, destacado: r.destacado, esUniversal: r.universal,
});

const reciente = (fecha) => fecha && Date.now() - new Date(fecha).getTime() < 2 * 86_400_000;
const CALIDAD = { ALTERNATIVO: ['es-alternativo', 'sparkles-outline'], USADO: ['es-usado', 'time-outline'] };

/** La misma tarjeta del catálogo de repuestos. */
export function TarjetaRepuesto({ repuesto, fichas }) {
  const { user } = useAuth();
  const { isFavorite, toggleFavorite } = useFavorites(user?.id);
  const p = productoDe(repuesto, fichas);
  const guardado = isFavorite(p.id);
  const condicion = toProductCondition(p.condicion);
  const calidad = p.condicion && conditionLabel(condicion);
  const [tono, icono] = isPreOwned(condicion) ? CALIDAD.USADO : CALIDAD[condicion] || ['es-original', 'shield-checkmark-outline'];
  const sinStock = p.stock <= 0;
  const stock = sinStock ? (p.consultarStock ? 'Por encargo' : 'Sin stock') : `${p.stock} en stock`;
  const foto = p.imagen || p.imagenes?.[0];
  return (
    <article className="af-repuesto">
      <div className="af-repuesto-foto">
        <Foto src={foto} alt={`Foto de ${p.titulo}`}><Ico n="cube-outline" s={40} c="var(--borde-osc)" /></Foto>
        <span className="af-repuesto-insignias">
          {isPreOwned(condicion) && <em className="es-usado">{calidad}</em>}
          {isProductTopActive(p) && <ProductTopBadge compact className="af-top" />}
          {p.descuento > 0 ? <em className="es-oferta">🔥 Oferta</em> : reciente(p.createdAt) && <em className="es-nuevo">Recién publicado</em>}
        </span>
        <button type="button" className="af-corazon" aria-pressed={guardado} aria-label={`${guardado ? 'Quitar de favoritos' : 'Agregar a favoritos'}: ${p.titulo}`} onClick={() => toggleFavorite(p)}><Ico n={guardado ? 'heart' : 'heart-outline'} s={20} /></button>
      </div>
      <div className="af-repuesto-datos">
        <Link to={productPath(p)}><Txt as="h3" l={2} className="af-repuesto-nombre">{p.titulo}</Txt></Link>
        <Txt c="muted" l={1} className="af-repuesto-sirve">{compatibilidadLinea(p.compatibilidad) || 'Compatibilidad multimarca'}</Txt>
        <span className="af-marcas">{calidad && <b className={tono}><Ico n={icono} s={10} />{calidad}</b>}{p.marca && <b><Ico n="pricetag-outline" s={10} />{p.marca}</b>}</span>
        <span className="af-repuesto-tienda"><Foto src={p.logoTienda}><img src="/repuestop_icon.png" alt="" /></Foto><Txt v="label" l={1}>{p.vendedor || 'Tienda no informada'}</Txt>{p.vendedorFundador && <Ico n="m:crown" s={12} c="var(--oro)" />}<span><Ico n="location-outline" s={11} /><Txt l={1}>{p.ciudadVendedor || 'Sin comuna'}</Txt></span></span>
        <span className="af-repuesto-stock">{p.reviewCount > 0 && <span><Ico n="star" s={11} c="#F0A30A" />{Number(p.rating).toFixed(1)} ({p.reviewCount})</span>}<span>{p.ventas != null && <small>{p.ventas} {p.ventas === 1 ? 'vendido' : 'vendidos'}</small>}<b className={sinStock ? 'es-mal' : p.stock <= 5 ? 'es-ojo' : 'es-bien'}>{stock}</b></span></span>
        <span className="af-repuesto-precio"><Txt v="price" l={1}>{seCotiza(repuesto) ? 'A cotizar' : formatCLP(p.precio)}</Txt>{p.precioOriginal > p.precio && <s>{formatCLP(p.precioOriginal)}</s>}</span>
      </div>
    </article>
  );
}

/** Repuestos para la pieza en una fila que se desliza. `rapido`: botón «Agregar» en cada uno. */
export function Carrusel({ pieza, reco, sinCabecera, verTodo, onEncargar, rapido }) {
  const { data, error, isPending } = reco;
  const vacio = error || data?.vehiculoSinCatalogo || data?.repuestos.length === 0;
  return (
    <div className="af-grupo">
      {!sinCabecera && <div className="af-rotulo"><Ico n="cart" s={16} c="var(--p)" /><Txt v="label" c="muted">REPUESTOS PARA CAMBIAR {pieza.nombre.toUpperCase()}</Txt>{verTodo && <Link className="af-ver" to={verTodo}>Ver todo</Link>}</div>}
      {isPending ? <div className="ap-cargando af-siluetas" role="status" aria-label="Buscando repuestos"><i /><i /></div> : vacio ? (
        <button type="button" className="af-encargar" disabled={!onEncargar} onClick={onEncargar}>
          <Ico n="megaphone" s={20} c="var(--p)" />
          <span><Txt v="caption" w={700}>{error ? 'No pudimos cargar los repuestos' : data.vehiculoSinCatalogo ? 'No aseguramos compatibilidad con tu modelo' : `Ninguna tienda tiene publicado ${pieza.nombre.toLowerCase()} para tu auto`}</Txt>{onEncargar && <Txt v="caption" c="muted">Encárgalo y las tiendas te cotizan con los datos de tu auto.</Txt>}</span>
          {onEncargar && <Ico n="chevron-forward" s={16} c="var(--gris-luz)" />}
        </button>
      ) : (
        <div className="af-desliza">
          {data.repuestos.slice(0, 8).map((r) => {
            const puesto = rapido?.puestos.has(String(r.proveedorProductoId));
            return (
              <div key={r.proveedorProductoId} className="af-columna">
                <TarjetaRepuesto repuesto={r} fichas={data.fichas} />
                {rapido && !seCotiza(r) && <button type="button" className={`af-agregar ${puesto ? 'es-puesto' : ''}`} disabled={puesto} aria-label={`${puesto ? 'En el carrito' : 'Agregar al carrito'}: ${r.nombre}`} onClick={() => rapido.agregar(productoDe(r, data.fichas))}><Ico n={puesto ? 'checkmark' : 'cart'} s={16} />{puesto ? 'En el carrito' : 'Agregar'}</button>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Lo que ya se compró para esta pieza. */
export function CompraAviso({ compras }) {
  if (!compras.length) return null;
  return (
    <div className="af-comprado">
      <div><Ico n="bag-check" s={20} /><Txt v="caption" w={800}>Ya compraste este repuesto</Txt></div>
      {compras.map((c) => (
        <Link key={`${c.pedidoId}-${c.proveedorProductoId}`} to={profileOrderPath(c.pedidoId)} aria-label={`Ver pedido de ${c.nombre}`}>
          <span><Txt v="caption" w={700}>{c.nombre}</Txt><Txt v="caption" w={700} c="success">{estadoCompraLabel(c)}</Txt><Txt v="label" c="muted">{[`Comprado el ${fechaCompraLabel(c.fechaCompra)}`, c.tienda].filter(Boolean).join(' · ')}</Txt></span>
          <Txt v="caption" w={700} c="primary">Ver pedido</Txt>
        </Link>
      ))}
    </div>
  );
}

/** La pieza no está publicada: las salidas, en una sola fila. */
export function SinRepuesto({ onEncargar, onRepuestin, onFuera }) {
  return (
    <div className="af-grupo">
      <Txt v="caption" c="muted">No lo encontramos publicado</Txt>
      <div className="af-salidas">{[onEncargar && ['megaphone-outline', 'Encargar', onEncargar], ['sparkles-outline', 'Preguntar a Repuestín', onRepuestin], ['bag-check-outline', 'Lo compré por fuera', onFuera]].filter(Boolean).map(([icono, texto, alTocar]) => <button key={texto} type="button" onClick={alTocar}><Ico n={icono} s={20} /><Txt v="label" centro>{texto}</Txt></button>)}</div>
    </div>
  );
}

const Nota = ({ nota, opiniones }) => (opiniones > 0 ? <span className="af-nota" role="img" aria-label={`Calificación ${Number(nota).toFixed(1)} de 5, ${opiniones} ${opiniones === 1 ? 'opinión' : 'opiniones'}`}><Ico n="star" s={13} c="var(--ojo)" /><Txt v="caption" w={700}>{Number(nota || 0).toFixed(1).replace('.', ',')}</Txt><Txt v="caption" c="muted">({opiniones})</Txt></span> : <Txt v="caption" c="muted">Sin opiniones aún</Txt>);

/** Talleres que instalan la pieza, en tarjetas que se deslizan. Sin `onElegir`, llevan a su perfil. */
export function FilaTalleres({ talleres, onElegir }) {
  return (
    <div className="af-desliza">
      {talleres.map((t) => (
        <Tocable key={t.id} className="af-taller" to={onElegir ? undefined : workshopPath(t.id)} onClick={onElegir && (() => onElegir(t))} aria-label={`${onElegir && t.puedeAgendar ? 'Agendar con' : 'Ver perfil de'} ${t.nombre}`}>
          <Foto src={t.logoUrl} alt=""><Ico n="storefront-outline" s={20} c="var(--p)" /></Foto>
          {t.destacado && <Txt v="overline" c="primary" centro>Promocionado</Txt>}
          <Txt v="label" w={700} centro>{t.nombre}</Txt>
          <Nota nota={t.calificacion} opiniones={t.opiniones} />
          <Txt v="label" c="muted" centro>{[t.comuna, distancia(t.distanciaKm)].filter(Boolean).join(' · ')}</Txt>
          <Txt v="label" c="primary" centro>{t.especialistaMarca ? 'Especialista en tu marca' : t.motivo}</Txt>
        </Tocable>
      ))}
    </div>
  );
}

/** Un taller recomendado en una tarjeta a lo ancho. `onAgendar`: abre la agenda. */
export function TallerCarta({ taller: t, onAgendar }) {
  return (
    <article className="ap-carta af-taller-carta">
      <Link to={workshopPath(t.id)} aria-label={`Ver ${t.nombre}`}><Foto src={t.logoUrl} alt=""><Ico n="construct-outline" s={24} /></Foto></Link>
      <div>
        <Link to={workshopPath(t.id)} tabIndex={-1}><Txt v="strong" l={1}>{t.nombre}</Txt></Link>
        <Txt v="caption" c="muted" l={1}>{[t.comuna, distancia(t.distanciaKm)].filter(Boolean).join(' · ')}</Txt>
        {t.precioDesde > 0 && <Txt v="strong">Desde {formatCLP(t.precioDesde)}</Txt>}
        {t.motivo && <Txt v="caption" l={2}>{t.motivo}</Txt>}
        <footer>
          <span>{t.calificacion != null && t.opiniones > 0 && <span className="af-nota"><Ico n="star" s={12} c="#F0A30A" /><Txt v="caption" w={600}>{Number(t.calificacion).toFixed(1).replace('.', ',')} ({t.opiniones})</Txt></span>}{t.especialistaMarca && <Estado tono="green" chico>Especialista</Estado>}</span>
          {t.puedeAgendar && onAgendar ? <Boton alto="sm" onClick={() => onAgendar(t)}>Agendar</Boton> : <Boton alto="sm" tipo="borde" to={workshopPath(t.id)}>Ver taller</Boton>}
        </footer>
      </div>
    </article>
  );
}

const leer = (clave, vacio) => { try { return JSON.parse(localStorage.getItem(clave)) || vacio; } catch { return vacio; } };
const guardar = (clave, valor) => { try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* Sin espacio: se olvida al salir. */ } };

/** Lo que se recuerda de un auto en este teléfono. */
function useRecuerdo(clave, vacio) {
  const [valor, setValor] = useState(() => leer(clave, vacio));
  useEffect(() => { setValor(leer(clave, vacio)); }, [clave]); // eslint-disable-line react-hooks/exhaustive-deps
  return [valor, (nuevo) => { guardar(clave, nuevo); setValor(nuevo); }];
}

/** Las zonas del auto que ya se abrieron. */
export function useZonasVistas(id) {
  const [vistas, setVistas] = useRecuerdo(`garageZonasDescubiertas:${id}`, []);
  return { vistas, ver: (zona) => { if (!vistas.includes(zona)) setVistas([...vistas, zona]); } };
}

/** Piezas que el dueño marcó como compradas por fuera; se olvidan cuando la cambia. */
export function useCompradoFuera(id) {
  const [marcas, setMarcas] = useRecuerdo(`garageCompradoFuera:${id}`, {});
  const marcada = (m) => m.codigo in marcas && marcas[m.codigo] === (m.ultimaFecha || '');
  return { marcada, alternar: (m) => { const { [m.codigo]: _, ...resto } = marcas; setMarcas(marcada(m) ? resto : { ...resto, [m.codigo]: m.ultimaFecha || '' }); } };
}
