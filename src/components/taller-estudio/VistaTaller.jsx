import React from 'react';
import { Award, Clock, MapPin, ShieldCheck, Star, Store, Wrench } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { tallerCoverPosition } from '../../services/adapters';
import { formatCLP } from '../../utils/partAssistant';
import { textoHorario } from '../../utils/estudioTaller';
import { Vacio, VistaMarco, Zona } from '../estudio/VistaZona';

function Servicios({ lista }) {
  return (
    <ul className="vt-servicios">
      {lista.map(({ id, name, priceFrom }) => <li key={id}><span>{name}</span><b>{priceFrom != null ? `Desde ${formatCLP(priceFrom)}` : 'A cotizar'}</b></li>)}
    </ul>
  );
}

/** El perfil público del taller en miniatura, con lo que se está editando (no lo publicado). Es una versión simplificada. */
export default function VistaTaller({ taller, datos, borrador, abierta, onAbrir }) {
  const zona = { abierta, onAbrir };
  const aviso = borrador.aviso.trim();
  const destacados = borrador.destacados.map((id) => taller.services.find((s) => String(s.id) === id)).filter(Boolean);
  const etiquetaDe = (valor) => datos.atributosDisponibles.find((x) => x.valor === valor)?.etiqueta;

  return (
    <VistaMarco abierta={abierta}>
      {aviso ? (
        <Zona {...zona} id="aviso" nombre="aviso" className="tv-aviso"><p><span>{aviso}</span><span aria-hidden="true">{aviso}</span></p></Zona>
      ) : abierta === 'aviso' && <Zona {...zona} id="aviso" nombre="aviso" className="tv-aviso"><Vacio>Aquí pasará tu aviso</Vacio></Zona>}

      <div className="tv-portada">
        <Zona {...zona} id="portada" nombre="portada">
          {taller.cover ? <img src={taller.cover} alt="" style={{ objectPosition: tallerCoverPosition(taller.cover) }} /> : <span className="tv-sin-portada" />}
        </Zona>
        <Zona {...zona} id="identidad" nombre="logo" className="tv-identidad">
          {taller.logo ? <img src={taller.logo} alt="" /> : <i><Store size={20} aria-hidden="true" /></i>}
          <strong>{taller.name || 'Tu taller'}</strong>
        </Zona>
      </div>

      <div className="tv-cuerpo">
        <div>
          <Zona {...zona} id="historia" nombre="tu historia" className="tv-tarjeta">
            <h5>Sobre {taller.name || 'el taller'}</h5>
            {borrador.descripcion.trim() ? <p className="tv-historia">{borrador.descripcion}</p> : <Vacio>Aquí va tu historia</Vacio>}
          </Zona>
          {datos.maximoDestacados > 0 && (
            <Zona {...zona} id="destacados" nombre="destacados" className="tv-tarjeta">
              <h5><Star size={12} aria-hidden="true" /> Servicios destacados</h5>
              {destacados.length > 0 ? <Servicios lista={destacados} /> : <Vacio>Aquí van tus mejores servicios</Vacio>}
            </Zona>
          )}
          {(datos.banner || abierta === 'promocion') && (
            <Zona {...zona} id="promocion" nombre="promoción" className="tv-promos">
              {datos.banner ? <div><img src={resolveMediaUrl(datos.banner)} alt="" /></div> : <Vacio>Aquí va el banner de tu promoción</Vacio>}
            </Zona>
          )}
          <Zona {...zona} id="servicios" nombre="servicios" className="tv-tarjeta">
            <h5><Wrench size={12} aria-hidden="true" /> Servicios y precios</h5>
            {taller.services.length > 0 ? <Servicios lista={taller.services.slice(0, 5)} /> : <Vacio>Aquí van tus servicios</Vacio>}
          </Zona>
        </div>

        <div>
          <Zona {...zona} id="horario" nombre="horario" className="tv-tarjeta tv-datos">
            <p><Clock size={13} aria-hidden="true" /> <span>{textoHorario(borrador.horario) || 'Tu horario'}</span></p>
          </Zona>
          <Zona {...zona} id="direccion" nombre="dirección" className="tv-tarjeta tv-datos">
            <p><MapPin size={13} aria-hidden="true" /> <span>{[taller.address, taller.commune].filter(Boolean).join(', ') || 'Tu dirección'}</span></p>
          </Zona>
          <Zona {...zona} id="confianza" nombre="confianza" className="tv-tarjeta tv-datos">
            {borrador.anios && <p><Award size={13} aria-hidden="true" /> <span>{borrador.anios} {borrador.anios === '1' ? 'año' : 'años'} de experiencia</span></p>}
            <p><ShieldCheck size={13} aria-hidden="true" /> <span>{!borrador.garantia ? 'Tu garantía' : /garant/i.test(borrador.garantia) ? borrador.garantia : `Garantía: ${borrador.garantia}`}</span></p>
            {borrador.atributos.map((a) => <p key={a} className="tv-atributo"><span>{etiquetaDe(a)}</span></p>)}
            {borrador.equipamiento.length > 0 && <p><Wrench size={13} aria-hidden="true" /> <span>{borrador.equipamiento.join(', ')}</span></p>}
          </Zona>
          <Zona {...zona} id="fotos" nombre="fotos" className="tv-tarjeta tv-fotos">
            {taller.photos.length > 0 ? taller.photos.map((url) => <img key={url} src={url} alt="" loading="lazy" />) : <Vacio>Tus fotos</Vacio>}
          </Zona>
        </div>
      </div>
    </VistaMarco>
  );
}
