import React, { useEffect, useRef } from 'react';
import { Calendar, Clock, Lock, MapPin, Package, Pencil, RefreshCcw, ShieldCheck, Star, Store } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { formatCLP } from '../../utils/partAssistant';
import { desplazamiento } from '../../utils/estudioTienda';
import { bannerPromocion, porcentajeRebaja } from '../../utils/promociones';

export function Zona({ id, abierta, nombre, className = '', onAbrir, children }) {
  return (
    <div className={`tv-zona ${className} ${abierta === id ? 'is-activa' : ''}`} data-zona={id}>
      {children}
      <button type="button" aria-label={`Editar ${nombre}`} onClick={() => onAbrir(id)}><span><Pencil size={12} aria-hidden="true" /> {nombre}</span></button>
    </div>
  );
}

export const Vacio = ({ children }) => <p className="tv-vacio">{children}</p>;

/**
 * El perfil público en miniatura, con lo que se está editando (no lo publicado). Es una versión simplificada: tocar una
 * zona abre su sección.
 */
export default function EstudioVistaPrevia({ tienda, logo, datos, borrador, detalles, promociones, plantillas, borradorPromocion, abierta, onAbrir }) {
  const marcoRef = useRef(null);
  const nombre = tienda.nombre.trim();
  const etiquetaDe = (lista, valor) => lista?.find((x) => x.valor === valor)?.etiqueta;
  const destacados = borrador.destacados.map((id) => detalles[id]).filter((p) => p && p.activo !== false);
  const zona = { abierta, onAbrir };

  const banners = promociones.filter((p) => p.vigente && p.id !== borradorPromocion?.id)
    .map((p) => ({ id: p.id, plantilla: p.plantilla, cuantos: p.productos.length }));
  if (borradorPromocion?.plantilla) {
    banners.unshift({ id: 'borrador', plantilla: borradorPromocion.plantilla, cuantos: borradorPromocion.repuestos.length, productos: borradorPromocion.repuestos });
  }

  // La miniatura se desplaza sola (sin mover la página) hasta lo que se está editando.
  const plantillaEnCurso = borradorPromocion?.plantilla;
  useEffect(() => {
    const marco = marcoRef.current;
    const destino = marco?.querySelector(`[data-zona="${abierta}"]`);
    if (destino) marco.scrollTo?.({ top: Math.max(0, destino.offsetTop - marco.clientHeight / 3), behavior: desplazamiento() });
  }, [abierta, plantillaEnCurso]);

  return (
    <div className="tv" ref={marcoRef}>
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
            {banners.length > 0 ? banners.map((b) => (
              <div key={`${b.id}-${b.plantilla}`} className={b.id === 'borrador' ? 'is-nuevo' : ''}>
                <img src={bannerPromocion(b.plantilla)} alt="" />
                <small><b>{plantillas.find((p) => p.codigo === b.plantilla)?.etiqueta}</b> {b.cuantos} {b.cuantos === 1 ? 'repuesto' : 'repuestos'} en oferta</small>
                {b.productos?.length > 0 && (
                  <ul className="tv-fila">
                    {b.productos.slice(0, 12).map((p) => {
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
                )}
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
    </div>
  );
}
