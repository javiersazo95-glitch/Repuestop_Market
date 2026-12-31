import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlarmClock, ArrowLeft, Award, BadgeCheck, Calendar, CalendarCheck, CheckCircle2, Clock, ExternalLink, Heart, Home, Image, Info,
  Mail, MapPin, MessageCircle, MessagesSquare, MoreHorizontal, PenLine, Phone, ShieldCheck, Siren, Star, Tag, Wrench,
} from 'lucide-react';
import { SERVICE_CATEGORIES } from '../../data/talleresData';
import { registrarVisitaTaller } from '../../services/visitasTaller';
import { formatRating } from '../../services/reviews';
import { profilePath } from '../../routes/paths';
import { canBookTaller } from '../../utils/tallerBooking';
import { confirmWhatsappContact, formatWhatsappDisplay } from '../../utils/whatsappContact';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useCompartir } from '../../hooks/useCompartir';
import { useIsMobile } from '../../hooks/useIsMobile';
import { useSavedMarketplaceItems } from '../../hooks/useSavedMarketplaceItems';
import { useTallerOwnership } from './useTallerOwnership';
import { leerAutoCita, leerFechaCita } from '../../utils/autoCita';
import BookingModal from './BookingModal';
import { leerContextoCompra } from '../../utils/talleresSugeridos';
import ContextualReportButton from '../ContextualReportButton';
import MobileStickyBar from '../MobileStickyBar';
import { HojaOpciones, MenuCompartir, PerfilAviso, PerfilCifras, PerfilPestanas } from '../PerfilPublico';
import TiendaSobre from '../TiendaSobre';
import { Destacadas, HistoriaAbierta, LogoHistoria, useHistorias } from '../reels/Historias';
import { CitasCompletas } from './CupoCitas';
import { TiendaIdentidad, TiendaPortada } from '../TiendaPortada';
import { useDestacados } from '../../hooks/useDestacados';
import { FichaDatos, TiendaCinta, TiendaComparte, TiendaGaleria, TiendaPorQue } from '../TiendaVitrina';
import { OpinionesEnPagina } from '../reviews/ProductReviewsSection';
import TallerLateral from '../taller-perfil/TallerLateral';
import TallerPreguntas from '../taller-perfil/TallerPreguntas';
import { TallerCategorias, TallerMarcas, TallerServicios, TallerServiciosInicio } from '../taller-perfil/TallerServicios';
import '../../styles/tienda-perfil.css';
import '../../styles/taller-perfil.css';

const SECCIONES = ['servicios', 'galeria', 'opiniones', 'informacion', 'preguntas'];

const anios = (n) => `${n} ${n === 1 ? 'año' : 'años'}`;

const mesYAnio = (valor) => {
  const fecha = valor ? new Date(valor) : null;
  return fecha && !Number.isNaN(fecha.getTime()) ? `Desde ${fecha.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' })}` : null;
};

/** El perfil público del taller, con el mismo diseño del de la tienda. Muestra lo que el taller edita en «Mi taller: datos y diseño». */
export default function TallerProfileView({ taller, onBack, backLabel = 'Volver a talleres' }) {
  useEffect(() => { registrarVisitaTaller(taller.id); }, [taller.id]);

  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const [logoFallo, setLogoFallo] = useState(false);
  const historias = useHistorias('taller', taller.id);
  const [opcionesAbiertas, setOpcionesAbiertas] = useState(false);
  const cerrarOpciones = useCallback(() => setOpcionesAbiertas(false), []);
  const [agendando, setAgendando] = useState(false);
  const [bloqueo, setBloqueo] = useState('');
  const { user, isLoggedIn } = useAuth();
  const { openAuthModal } = useMarketplace();
  const { isTallerSaved, toggleTaller } = useSavedMarketplaceItems(user?.userId ?? user?.id);
  const { isOwn, blockIfOwnTaller } = useTallerOwnership();
  const compartir = useCompartir({ titulo: taller.name, texto: `Mira el taller ${taller.name} en RepuesTop` });

  const propio = isOwn(taller);
  const esDestacado = useDestacados('talleres').es(taller.id);
  const guardado = isTallerSaved(taller.id);
  const agenda = canBookTaller(taller);

  // La sección vive en la dirección, para volver y compartir. Sin una conocida (o con el «resumen» de antes), Inicio.
  const vista = params.get('vista');
  const autoCita = leerAutoCita(params);
  // Desde los talleres sugeridos de una compra: qué destacar y con qué se arma la cita (como en la app).
  const compra = leerContextoCompra(taller.id, params.get('compra'));
  const seccion = SECCIONES.includes(vista) ? vista : 'inicio';
  const abrir = (clave, filtros = {}) => {
    setParams((actual) => {
      const siguiente = new URLSearchParams(actual);
      ['vista', 'area', 'servicio'].forEach((x) => siguiente.delete(x));
      if (clave) siguiente.set('vista', clave);
      Object.entries(filtros).forEach(([k, v]) => v && siguiente.set(k, v));
      return siguiente;
    });
    const barra = document.getElementById('taller-pestanas');
    if (barra && barra.getBoundingClientRect().top < 0) barra.scrollIntoView();
  };

  const guardar = () => { if (isLoggedIn) toggleTaller(taller); else openAuthModal(); };
  const editar = () => navigate(profilePath('mi_taller'));

  // Nadie se agenda, se llama ni se escribe a sí mismo.
  const contactar = (accion, hacer) => () => {
    const bloqueado = blockIfOwnTaller(taller, accion);
    setBloqueo(bloqueado?.message || '');
    if (!bloqueado) hacer();
  };
  // La cita se pide siempre en general: no se agenda desde un servicio puntual.
  const contactos = [
    agenda && { clave: 'agendar', texto: 'Agendar hora', Icono: Calendar, elegir: contactar('booking', () => setAgendando(true)) },
    taller.whatsapp && {
      clave: 'whatsapp', texto: 'WhatsApp', Icono: MessageCircle,
      elegir: contactar('whatsapp', () => {
        if (!confirmWhatsappContact(taller.name, taller.whatsapp)) return;
        const texto = encodeURIComponent(`Hola ${taller.name}, vi su perfil en RepuesTop y quiero consultar por sus servicios.`);
        window.open(`https://wa.me/${String(taller.whatsapp).replace(/\D/g, '')}?text=${texto}`, '_blank', 'noopener,noreferrer');
      }),
    },
    taller.phone && {
      clave: 'llamar', texto: taller.only24Hours ? 'Llamar ahora' : 'Llamar', Icono: Phone,
      elegir: contactar('call', () => { window.location.href = `tel:${taller.phone.replace(/\s+/g, '')}`; }),
    },
    // Su plan no muestra el teléfono: se le escribe por correo.
    taller.email && !taller.phone && {
      clave: 'correo', texto: 'Escribir por correo', Icono: Mail,
      elegir: contactar('email', () => { window.location.href = `mailto:${taller.email.replace(/[?&\s]/g, '')}?subject=${encodeURIComponent(`Consulta para ${taller.name} desde RepuesTop`)}`; }),
    },
  ].filter(Boolean);
  const llamar = contactos.find(({ clave }) => clave === 'llamar');

  const areas = taller.categories.map((id) => SERVICE_CATEGORIES.find((c) => c.id === id)?.label).filter(Boolean);
  const experiencia = taller.info?.yearsExperience;
  const garantia = taller.info?.warranty && taller.info.warranty !== 'Sin garantía' ? taller.info.warranty : '';
  const equipamiento = taller.info?.equipment || [];
  const citas = taller.metrics?.appointments || 0;
  const imagenes = [...new Set([taller.cover, ...taller.photos].filter(Boolean))];

  // Calle y número llegan solo con el servicio del taller activo; sin él, el mapa muestra la comuna.
  const ubicacion = [taller.address, taller.commune, taller.region].filter(Boolean).join(', ');
  const lugar = encodeURIComponent(taller.address && taller.latitude != null && taller.longitude != null
    ? `${taller.latitude},${taller.longitude}` : `${ubicacion}, Chile`);
  const mapa = `https://www.google.com/maps/search/?api=1&query=${lugar}`;

  const cifras = [
    experiencia ? [Award, anios(experiencia), 'De experiencia'] : citas > 0 && [CalendarCheck, citas.toLocaleString('es-CL'), citas === 1 ? 'Cita confirmada' : 'Citas confirmadas'],
    taller.priceFrom != null
      ? [Tag, `Desde $${taller.priceFrom.toLocaleString('es-CL')}`, taller.services.length === 1 ? 'En su servicio' : `En sus ${taller.services.length} servicios`]
      : taller.services.length > 0 && [Wrench, taller.services.length, taller.services.length === 1 ? 'Servicio publicado' : 'Servicios publicados'],
    taller.reviewsCount > 0 ? [Star, `${formatRating(taller.rating)}/5`, 'Calificación de clientes'] : [Star, 'Sin opiniones', 'Sé el primero en opinar'],
    taller.is24Hours ? [AlarmClock, taller.only24Hours ? 'Atención 24 horas' : 'Urgencias 24/7', 'Todos los días']
      : agenda ? [CalendarCheck, 'Agenda en línea', 'Reserva gratis'] : taller.homeService && [Home, 'Va a domicilio', 'En su comuna'],
    garantia ? [ShieldCheck, `Garantía: ${garantia}`, 'En sus trabajos'] : [ShieldCheck, 'Taller acreditado', 'Revisado por RepuesTop'],
  ];

  const pestana = (clave, Icono, texto) => ({ clave, Icono, texto, elegir: () => abrir(clave === 'inicio' ? null : clave) });
  const conCantidad = (texto, n) => (n > 0 ? `${texto} (${n.toLocaleString('es-CL')})` : texto);

  const reporte = (clase) => (
    <ContextualReportButton tipoObjeto="TALLER" objetoId={taller.id} objetoTitulo={taller.name} className={clase} label="Reportar taller" />
  );
  const porQue = (
    <TiendaPorQue nombre={taller.name} atributos={taller.highlights}>
      {equipamiento.length > 0 && (
        <div className="tf-equipos">
          <h3>Equipamiento con que trabaja</h3>
          <ul>{equipamiento.map((x) => <li key={x}><CheckCircle2 size={18} aria-hidden="true" /> {x}</li>)}</ul>
        </div>
      )}
    </TiendaPorQue>
  );

  return (
    <div className={`store-public-profile-wrapper${esDestacado ? ' tp-destacada' : ''}`}>
      <TiendaCinta texto={taller.notice} etiqueta="Aviso del taller" />

      <TiendaPortada
        nombre={taller.name}
        verificada
        imagen={taller.cover}
        destacada={esDestacado ? 'Taller destacado' : null}
        rubro="Servicio Automotriz"
        especialidad={taller.specialistBrands.length ? `Especialistas en ${taller.specialistBrands.slice(0, 3).join(', ')}` : areas.slice(0, 3).join(' · ')}
      >
        {isMobile ? (
          <div className="store-mobile-cover-bar">
            <button className="store-cover-icon-button" onClick={onBack} type="button" aria-label={backLabel}><ArrowLeft size={18} /></button>
            <button className="store-cover-icon-button" onClick={() => setOpcionesAbiertas(true)} type="button"
              aria-label="Guardar, compartir y más opciones del taller" aria-haspopup="dialog" aria-expanded={opcionesAbiertas}>
              <MoreHorizontal size={19} />
            </button>
          </div>
        ) : (
          <div className="tp-portada-barra">
            <button type="button" onClick={onBack}><ArrowLeft size={15} /> {backLabel}</button>
            {propio && <button type="button" onClick={editar}><PenLine size={14} /> Editar mi taller</button>}
          </div>
        )}
      </TiendaPortada>

      <TiendaIdentidad
        logo={(
          <LogoHistoria historias={historias} nombre={taller.name}><div className="store-avatar-box">
            {taller.logo && !logoFallo
              ? <img src={taller.logo} alt={`Logo de ${taller.name}`} className="store-avatar-img" onError={() => setLogoFallo(true)} />
              : <div className="store-avatar-fallback"><span>{(taller.name || 'T').split(/\s+/).slice(0, 2).map((x) => x[0]).join('').toUpperCase()}</span></div>}
          </div></LogoHistoria>
        )}
        reels={historias.reels.length > 0 && <Destacadas historias={historias} nombre={taller.name} />}
        nombre={taller.name}
        destacada={esDestacado ? 'Promocionado' : null}
        verificada
        lema="Taller verificado en RepuesTop"
        rating={taller.rating}
        opiniones={taller.reviewsCount}
        onOpiniones={() => abrir('opiniones')}
        detalle={ubicacion && <p className="tf-comuna"><MapPin size={15} aria-hidden="true" /> {[taller.commune, taller.region].filter(Boolean).join(', ')}</p>}
      >
        {propio
          ? <button type="button" className="tp-boton" onClick={editar}><PenLine size={19} aria-hidden="true" /> <span>Editar mi taller</span></button>
          : contactos.slice(0, isMobile ? 2 : 1).map(({ clave, texto, Icono, elegir }, i) => (
            <button key={clave} type="button" className={`tp-boton ${i ? 'is-claro' : ''}`} onClick={elegir}><Icono size={19} aria-hidden="true" /> <span>{texto}</span></button>
          ))}
        {(!isMobile || (!propio && contactos.length === 0)) && (
          <button type="button" className={`tp-boton is-claro ${guardado ? 'is-guardada' : ''}`} onClick={guardar} aria-pressed={guardado}>
            <Heart size={19} className={guardado ? 'fill-current' : ''} aria-hidden="true" /> <span>{guardado ? 'Guardado' : 'Guardar'}</span>
          </button>
        )}
        {!isMobile && <MenuCompartir opciones={compartir.opciones} titulo="Compartir enlace del taller" />}
      </TiendaIdentidad>
      <HistoriaAbierta historias={historias} nombre={taller.name} logo={taller.logo} boton="Ver sus servicios" alTocar={() => abrir('servicios')} />

      {taller.bookingFull && !propio && <CitasCompletas taller={taller} />}

      <PerfilCifras cifras={cifras} />

      {isMobile && opcionesAbiertas && (
        <HojaOpciones
          nombre={taller.name}
          etiqueta="Opciones del taller"
          guardar={{ texto: guardado ? 'Quitar de talleres guardados' : 'Guardar taller', Icono: Heart, activa: guardado, elegir: guardar }}
          compartir={compartir.opciones}
          onCerrar={cerrarOpciones}
        >
          {user && <small className="store-actions-group-label">Más</small>}
          {propio
            ? <button type="button" className="store-actions-option" onClick={editar}><PenLine size={18} /> <span>Editar mi taller</span></button>
            : reporte('store-actions-option is-danger')}
        </HojaOpciones>
      )}

      <div className="container">
        <PerfilPestanas id="taller-pestanas" etiqueta="Secciones del taller" elegida={seccion} pestanas={[
          pestana('inicio', Home, 'Inicio'),
          pestana('servicios', Wrench, conCantidad('Servicios', taller.services.length)),
          pestana('galeria', Image, conCantidad('Fotos', imagenes.length)),
          pestana('opiniones', Star, conCantidad('Opiniones', taller.reviewsCount)),
          pestana('informacion', Info, 'Información del taller'),
          pestana('preguntas', MessagesSquare, 'Preguntas'),
        ]} />
      </div>

      <div className="container tp-cuerpo">
        <div className="tp-principal">
          {seccion === 'inicio' && (
            <>
              <TiendaSobre key={taller.id} nombre={taller.name} descripcion={taller.description} foto={taller.photos[0] || '/workshop-hero-mechanic.webp'}
                presentacion={`${taller.name} es un servicio automotriz${taller.commune ? ` de ${taller.commune}` : ''}, verificado por RepuesTop.`} />
              {compra && (
                <section className="tp-compra" data-testid="taller-para-tu-compra" aria-label="Te sirve para tu compra">
                  <strong>Te sirve para tu compra</strong>
                  <small>{compra.repuestos.join(', ')}</small>
                  {compra.marca && <span>Especialista en {compra.marca}</span>}
                  {compra.servicio && <span>Hace: {compra.servicio}</span>}
                  {agenda && !propio && <button type="button" className="tp-compra__agendar" onClick={contactos[0].elegir}>Agendar la instalación</button>}
                </section>
              )}
              <TallerServiciosInicio servicios={taller.services} onElegir={(s) => abrir('servicios', { servicio: s.id })} onVerTodos={() => abrir('servicios')} />
              {taller.banner && <img className="tp-banner" src={taller.banner} alt={`Promociones de ${taller.name}`} loading="lazy" />}
              <TallerCategorias categorias={taller.categories} servicios={taller.services} onElegir={(area) => abrir('servicios', { area })} onVerTodos={() => abrir('servicios')} />
              <TallerMarcas marcas={taller.specialistBrands} />
              {porQue}
              {!taller.banner && !propio && (agenda || (taller.is24Hours && llamar)) && (
                <div className="tp-promos tf-promos">
                  {taller.is24Hours && llamar && (
                    <button type="button" className="tp-promo is-roja" onClick={llamar.elegir}>
                      <span><strong>Urgencias <br />24/7</strong><small>{taller.services24h.slice(0, 3).join(', ') || 'Te atienden a toda hora'}</small><em>Llamar ahora</em></span>
                      <Siren size={120} strokeWidth={1.2} aria-hidden="true" />
                    </button>
                  )}
                  {agenda && (
                    <button type="button" className="tp-promo is-azul" onClick={contactos[0].elegir}>
                      <span><strong>Agenda tu hora <small>Gratis y en línea</small></strong><small>Elige el día que te acomode</small><em>Agendar hora</em></span>
                      <CalendarCheck size={120} strokeWidth={1.2} aria-hidden="true" />
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          {seccion === 'servicios' && (
            <TallerServicios key={params.get('servicio') || 'todos'} tallerId={taller.id} servicios={taller.services} categorias={taller.categories}
              categoria={params.get('area')} onCategoria={(area) => abrir('servicios', { area })} abierto={params.get('servicio')} />
          )}

          {seccion === 'galeria' && <TiendaGaleria contenedor="" nombre={taller.name} imagenes={imagenes} />}

          {seccion === 'opiniones' && (
            <OpinionesEnPagina kind="workshop" id={taller.id} title="Opiniones del taller" emptyText="Las dejan los clientes después de su cita." />
          )}

          {seccion === 'informacion' && (
            <>
              <FichaDatos titulo="Información del taller" filas={[
                [Clock, 'Horario de atención', taller.only24Hours ? 'Las 24 horas, todos los días' : taller.hours],
                [AlarmClock, 'Urgencias 24/7', taller.is24Hours && !taller.only24Hours && (taller.services24h.join(', ') || 'A toda hora')],
                [Phone, 'Teléfono', taller.phone && formatWhatsappDisplay(taller.phone)],
                [MessageCircle, 'WhatsApp', taller.whatsapp && formatWhatsappDisplay(taller.whatsapp)],
                [Award, 'Experiencia', experiencia ? `${anios(experiencia)} en el rubro` : null],
                [ShieldCheck, 'Garantía', taller.info?.warranty],
                [Home, 'A domicilio', taller.homeService ? `Sí, dentro de ${taller.commune || 'su comuna'}` : 'Atiende en el taller'],
                [Wrench, 'Áreas', areas.join(', ')],
                [Tag, 'Marcas especialistas', taller.specialistBrands.join(', ')],
                [BadgeCheck, 'En RepuesTop', mesYAnio(taller.memberSince)],
              ]} />
              {ubicacion && (
                <section className="tp-tarjeta tf-mapa" aria-label="Ubicación">
                  <header className="tp-titulo">
                    <h2><MapPin size={22} aria-hidden="true" /> Ubicación</h2>
                    <a href={mapa} target="_blank" rel="noopener noreferrer">Abrir en Google Maps <ExternalLink size={15} aria-hidden="true" /></a>
                  </header>
                  <p>{ubicacion}</p>
                  {taller.address
                    ? <iframe title={`Mapa de ${taller.name}`} src={`https://maps.google.com/maps?q=${lugar}&z=15&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
                    : <p className="tf-apagado">{propio ? 'Tu dirección exacta se muestra con tu servicio activo.' : 'Por ahora este taller muestra solo su comuna.'}</p>}
                </section>
              )}
              {porQue}
              <TiendaComparte contenedor="" titulo="Comparte este taller" nombre={taller.name} onCopiar={compartir.copiar} onCompartir={compartir.compartir} />
            </>
          )}

          {seccion === 'preguntas' && <TallerPreguntas taller={taller} agenda={agenda} propio={propio} contactos={contactos} onServicios={() => abrir('servicios')} />}
        </div>

        <TallerLateral
          taller={taller}
          contactos={contactos}
          agenda={agenda}
          propio={propio}
          bloqueo={bloqueo}
          mapa={mapa}
          onOpiniones={() => abrir('opiniones')}
          onComoLlegar={() => abrir('informacion')}
          reportar={!propio && !isMobile && reporte('tp-enlace')}
        />
      </div>

      {!propio && contactos.length > 0 && (
        <MobileStickyBar
          label={taller.priceFrom != null ? 'Servicios desde' : 'Servicios'}
          value={taller.priceFrom != null ? `$${taller.priceFrom.toLocaleString('es-CL')}` : 'A cotizar'}
          watchSelector=".tp-acciones .tp-boton"
          ariaLabel="Contactar al taller"
        >
          {contactos.slice(0, 2).map(({ clave, texto, Icono, elegir }, i) => (
            <button key={clave} type="button" onClick={elegir} aria-label={i ? texto : undefined}
              className={`mobile-sticky-bar__btn ${clave === 'whatsapp' ? 'is-whatsapp' : ''} ${i ? 'is-secondary' : ''}`}>
              <Icono size={18} />{i === 0 && ` ${texto}`}
            </button>
          ))}
        </MobileStickyBar>
      )}

      <PerfilAviso texto={compartir.aviso} />
      {/* El auto con que se llegó (del Garage o consultado por patente en el directorio) viene puesto en la reserva. */}
      {agendando && (
        <BookingModal taller={taller} garageVehicleId={autoCita.garageVehicleId} patenteInicial={autoCita.patente || compra?.cita.patente || ''}
          vehiculoInicial={compra?.cita.vehiculo || ''} comentarioInicial={compra?.cita.comentario || ''}
          purchaseContext={compra ? { motivo: compra.cita.motivo, parts: compra.cita.parts } : null}
          fechaInicial={leerFechaCita(params)} onClose={() => setAgendando(false)} />
      )}
    </div>
  );
}
