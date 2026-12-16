import React, { useEffect, useRef } from 'react';
import { CalendarCheck, Clock, Home, Lock, MapPin, MessageCircle, Phone, ShieldCheck, Star, Store, Wrench, Zap } from 'lucide-react';
import { tallerCoverPosition } from '../../services/adapters';
import { desplazamiento } from '../../utils/estudioTienda';
import { solo24Horas, telefonoLegible, textoHorario } from '../../utils/estudioTaller';
import { resolveMediaUrl } from '../../services/api';
import { Vacio, Zona } from '../tienda-estudio/EstudioVistaPrevia';

/** El perfil público del taller en miniatura, en su mismo orden, con lo que se está editando (no lo publicado). Tocar una zona abre su sección. */
export default function TallerVistaPrevia({ taller, vitrina, valores, activo, conPlan, maximoFotos, abierta, onAbrir }) {
  const marcoRef = useRef(null);
  const zona = { abierta, onAbrir };
  const solo24 = solo24Horas(valores);
  const horario = textoHorario(valores);

  // La miniatura se desplaza sola (sin mover la página) hasta lo que se está editando.
  useEffect(() => {
    const marco = marcoRef.current;
    const destino = marco?.querySelector(`[data-zona="${abierta}"]`);
    if (destino) marco.scrollTo?.({ top: Math.max(0, destino.offsetTop - marco.clientHeight / 3), behavior: desplazamiento() });
  }, [abierta]);

  return (
    <div className="tv" ref={marcoRef}>
      {(valores.aviso.trim() || abierta === 'aviso') && (
        <Zona {...zona} id="aviso" nombre="aviso" className="tv-aviso">
          {valores.aviso.trim() ? <p><span>{valores.aviso}</span><span aria-hidden="true">{valores.aviso}</span></p> : <Vacio>Aquí pasará tu aviso</Vacio>}
        </Zona>
      )}

      <div className="tv-portada">
        <Zona {...zona} id="portada" nombre="portada"><img src={taller.cover} alt="" style={{ objectPosition: tallerCoverPosition(taller.cover) }} /></Zona>
        <Zona {...zona} id="identidad" nombre="nombre y logo" className="tv-identidad">
          {taller.logo ? <img src={taller.logo} alt="" /> : <i><Store size={20} aria-hidden="true" /></i>}
          <strong>{taller.name}</strong>
        </Zona>
      </div>

      <div className="tv-cuerpo">
        <div>
          <Zona {...zona} id="sobre" nombre="sobre tu taller" className="tv-tarjeta">
            <h5>Sobre {taller.name}</h5>
            {valores.descripcion.trim() ? <p className="tv-historia">{valores.descripcion}</p> : <Vacio>Aquí te presentas</Vacio>}
            {valores.anios && <small>{Number(valores.anios) === 1 ? '1 año' : `${Number(valores.anios)} años`} de experiencia</small>}
          </Zona>

          <Zona {...zona} id="servicios" nombre="servicios" className="tv-tarjeta">
            <h5><Wrench size={12} aria-hidden="true" /> Servicios y precios</h5>
            {taller.services.length > 0 ? (
              <ul className="tt-servicios">
                {taller.services.slice(0, 6).map((s) => (
                  <li key={s.id}><span>{s.featured && <Star size={10} fill="currentColor" aria-label="Destacado" />}{s.name}</span><b>{s.priceText}</b></li>
                ))}
              </ul>
            ) : <Vacio>Aquí van tus servicios con su precio</Vacio>}
            {taller.services.length > 6 && <small>y {taller.services.length - 6} más</small>}
          </Zona>

          {vitrina.banner && <Zona {...zona} id="aviso" nombre="banner" className="tv-promos"><div><img src={resolveMediaUrl(vitrina.banner)} alt="" /></div></Zona>}
          <Zona {...zona} id="distingue" nombre="distinción" className="tv-tarjeta tv-datos">
            <p><ShieldCheck size={13} aria-hidden="true" /> <span>{valores.garantia ? `Garantía: ${valores.garantia}` : 'Tu garantía'}</span></p>
            {valores.atributos.map((a) => <p key={a} className="tv-atributo"><span>{vitrina.atributosDisponibles.find((x) => x.valor === a)?.etiqueta}</span></p>)}
            {valores.equipamiento.length > 0 && <p><Wrench size={13} aria-hidden="true" /> <span>{valores.equipamiento.join(', ')}</span></p>}
          </Zona>
          {maximoFotos > 0 && (
            <Zona {...zona} id="fotos" nombre="fotos" className="tv-tarjeta tv-fotos">
              {taller.photos.length > 0 ? taller.photos.slice(0, maximoFotos).map((url) => <img key={url} src={url} alt="" loading="lazy" />) : <Vacio>Tus fotos</Vacio>}
            </Zona>
          )}
        </div>

        <div>
          <Zona {...zona} id="contacto" nombre="contacto" className={`tv-tarjeta tv-datos tt-contacto ${activo === false ? 'is-oculto' : ''}`}>
            <p><Phone size={13} aria-hidden="true" /> <span>{telefonoLegible(valores.telefono) || 'Tu teléfono'}</span></p>
            <p><MessageCircle size={13} aria-hidden="true" /> <span>{valores.whatsapp ? `WhatsApp ${telefonoLegible(valores.whatsapp)}` : 'Tu WhatsApp'}</span></p>
            {activo === false && <p><Lock size={13} aria-hidden="true" /> <span>Se verá al activar {conPlan ? 'tu plan' : 'el agendamiento'}</span></p>}
          </Zona>
          <Zona {...zona} id="horario" nombre="horario" className="tv-tarjeta tv-datos">
            <p><Clock size={13} aria-hidden="true" /> <span>{horario || 'Tu horario'}</span></p>
            {valores.horario.atiende24Horas && !solo24 && <p><Zap size={13} aria-hidden="true" /> <span>Urgencias 24/7</span></p>}
            {valores.reservas && !solo24 && horario && <p><CalendarCheck size={13} aria-hidden="true" /> <span>Agenda en línea</span></p>}
          </Zona>
          <Zona {...zona} id="direccion" nombre="dirección" className="tv-tarjeta tv-datos">
            <p><MapPin size={13} aria-hidden="true" /> <span>{[taller.address, taller.commune].filter(Boolean).join(', ') || 'Tu dirección'}</span></p>
            {valores.domicilio && <p><Home size={13} aria-hidden="true" /> <span>Va a domicilio</span></p>}
          </Zona>
        </div>
      </div>

      <Zona {...zona} id="compras" nombre="entrega y factura" className="tv-privado">
        <p><Lock size={13} aria-hidden="true" /> <span><b>Tu cuenta y tus compras</b><br />Solo lo ves tú, no tus clientes.</span></p>
      </Zona>
    </div>
  );
}
