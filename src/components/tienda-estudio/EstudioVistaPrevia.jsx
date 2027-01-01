import React from 'react';
import { Calendar, Clock, Lock, MapPin, Package, RefreshCcw, ShieldCheck, Star, Store, Tag } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { formatCLP } from '../../utils/partAssistant';
import { bannerPromocion, porcentajeRebaja, tituloPromociones } from '../../utils/promociones';
import { Vacio, VistaMarco, Zona } from '../estudio/VistaZona';

/**
 * El perfil público en miniatura, con lo que se está editando (no lo publicado). Es una versión simplificada: tocar una
 * zona abre su sección.
 */
export default function EstudioVistaPrevia({ tienda, logo, datos, borrador, detalles, promociones, plantillas, borradorPromocion, abierta, onAbrir }) {
  const nombre = tienda.nombre.trim();
  const etiquetaDe = (lista, valor) => lista?.find((x) => x.valor === valor)?.etiqueta;
  const destacados = borrador.destacados.slice(0, datos.maximoDestacados ?? undefined).map((id) => detalles[id]).filter((p) => p && p.activo !== false);
  const zona = { abierta, onAbrir };

  const banners = promociones.filter((p) => p.vigente && p.id !== borradorPromocion?.id)
    .map((p) => ({
      id: p.id,
      plantilla: p.plantilla,
      productos: p.productos.filter((x) => x.enOferta).map((x) => ({ id: x.id, nombre: x.nombre, imagen: resolveMediaUrl(x.imagenUrl), precio: Number(x.precio), oferta: Number(x.precioOferta) })),
    }));
  if (borradorPromocion?.plantilla) {
    banners.unshift({ id: 'borrador', plantilla: borradorPromocion.plantilla, productos: borradorPromocion.repuestos });
  }
  const enPromocion = banners.flatMap((b) => b.productos);

  return (
    <VistaMarco abierta={abierta} seguir={borradorPromocion?.plantilla}>
      {borrador.aviso.trim() ? (
        <Zona {...zona} id="aviso" nombre="aviso" className="tv-aviso"><p><span>{borrador.aviso}</span><span aria-hidden="true">{borrador.aviso}</span></p></Zona>
      ) : abierta === 'aviso' && <Zona {...zona} id="aviso" nombre="aviso" className="tv-aviso"><Vacio>Aquí pasará tu aviso</Vacio></Zona>}

      <div className="tv-portada">
        <Zona {...zona} id="portada" nombre="portada">
          {datos.portadaUrl ? <img src={resolveMediaUrl(datos.portadaUrl)} alt="" /> : <span className="tv-sin-portada" />}
        </Zona>
        <Zona {...zona} id="identidad" nombre="nombre y logo" className="tv-identidad">
          {logo ? <img src={logo} alt="" /> : <i><Store size={20} aria-hidden="true" /></i>}
          <strong>{nombre || 'Tu tienda'}</strong>
        </Zona>
      </div>

      <div className="tv-cuerpo">
        <div>
          <Zona {...zona} id="historia" nombre="tu historia" className="tv-tarjeta">
            <h5>Sobre {nombre || 'la tienda'}</h5>
            {borrador.descripcion.trim() ? <p className="tv-historia">{borrador.descripcion}</p> : <Vacio>Aquí va tu historia</Vacio>}
          </Zona>

          <Zona {...zona} id="destacados" nombre="destacados" className="tv-tarjeta">
            <h5><Star size={12} aria-hidden="true" /> Repuestos destacados</h5>
            {destacados.length > 0 ? (
              <ul className="tv-fila">
                {destacados.slice(0, 12).map((p) => (
                  <li key={p.id}>
                    <span>{p.imagen ? <img src={p.imagen} alt="" loading="lazy" /> : <Package size={16} aria-hidden="true" />}</span>
                    <em>{p.titulo}</em>
                    <b>{p.soloCotizacion ? 'A cotizar' : formatCLP(p.precio)}</b>
                  </li>
                ))}
              </ul>
            ) : <Vacio>Aquí desfilan tus mejores repuestos</Vacio>}
          </Zona>

          <Zona {...zona} id="promociones" nombre="promociones" className="tv-promos">
            {enPromocion.length > 0 && (
              <div>
                <h5><Tag size={12} aria-hidden="true" /> {tituloPromociones(banners.map((b) => b.plantilla))}</h5>
                <ul className="tv-fila">
                  {enPromocion.slice(0, 12).map((p) => {
                    const rebaja = porcentajeRebaja(p.precio, p.oferta);
                    return (
                      <li key={p.id}>
                        <span>{p.imagen ? <img src={p.imagen} alt="" loading="lazy" /> : <Package size={16} aria-hidden="true" />}{rebaja > 0 && <i>−{rebaja}%</i>}</span>
                        <em>{p.nombre}</em>
                        {rebaja > 0 ? <><s>{formatCLP(p.precio)}</s><b>{formatCLP(p.oferta)}</b></> : <b>{formatCLP(p.precio)}</b>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            {banners.length > 0 ? banners.map((b) => (
              <div key={`${b.id}-${b.plantilla}`} className={b.id === 'borrador' ? 'is-nuevo' : ''}>
                <img src={bannerPromocion(b.plantilla)} alt="" />
                <small><b>{plantillas.find((p) => p.codigo === b.plantilla)?.etiqueta}</b> {b.productos.length} {b.productos.length === 1 ? 'repuesto' : 'repuestos'} en oferta</small>
              </div>
            )) : <Vacio>Aquí va el banner de tu promoción</Vacio>}
            {datos.bannerUrl && <div><img src={resolveMediaUrl(datos.bannerUrl)} alt="" /></div>}
          </Zona>
        </div>

        <div>
          <Zona {...zona} id="horario" nombre="horario" className="tv-tarjeta tv-datos">
            <p><Clock size={13} aria-hidden="true" /> <span>{borrador.horario || 'Tu horario'}</span></p>
          </Zona>
          <Zona {...zona} id="direccion" nombre="dirección" className="tv-tarjeta tv-datos">
            <p><MapPin size={13} aria-hidden="true" /> <span>{tienda.comuna || 'Tu comuna'}</span></p>
          </Zona>
          <Zona {...zona} id="confianza" nombre="confianza" className="tv-tarjeta tv-datos">
            {borrador.anioInicio && <p><Calendar size={13} aria-hidden="true" /> <span>Desde {borrador.anioInicio}</span></p>}
            <p><ShieldCheck size={13} aria-hidden="true" /> <span>{etiquetaDe(datos.garantiasDisponibles, borrador.garantia) || 'Tu garantía'}</span></p>
            {borrador.cambios.map((c) => <p key={c}><RefreshCcw size={13} aria-hidden="true" /> <span>{etiquetaDe(datos.cambiosDisponibles, c)}</span></p>)}
            {borrador.atributos.map((a) => <p key={a} className="tv-atributo"><span>{etiquetaDe(datos.atributosDisponibles, a)}</span></p>)}
          </Zona>
          {datos.maximoFotos > 0 && (
            <Zona {...zona} id="fotos" nombre="fotos" className="tv-tarjeta tv-fotos">
              {datos.fotos.length > 0 ? datos.fotos.map((url) => <img key={url} src={resolveMediaUrl(url)} alt="" loading="lazy" />) : <Vacio>Tus fotos</Vacio>}
            </Zona>
          )}
        </div>
      </div>

      <Zona {...zona} id="representante" nombre="representante" className="tv-privado">
        <p><Lock size={13} aria-hidden="true" /> <span><b>{tienda.representante.trim() || 'Representante'}</b> {tienda.telefono || 'Sin teléfono'}<br />Solo lo ve RepuesTop, no tus compradores.</span></p>
      </Zona>
    </VistaMarco>
  );
}
