import { registrarVisitaTaller } from '../../services/visitasTaller';
import React, { useEffect, useMemo, useState } from 'react';
import TallerRating from './TallerRating';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ChevronLeft, ChevronRight, Heart, Share2, MapPin, BadgeCheck,
  ShieldCheck, Phone, MessageCircle, Calendar, CalendarCheck, Clock, ExternalLink, Home,
  ListChecks, FileText, AlarmClock, CheckCircle2, Wrench, Tag, Lock, Image, Info, Star
} from 'lucide-react';
import { SERVICE_CATEGORIES } from '../../data/talleresData';
import { useTallerOwnership } from './useTallerOwnership';
import { OpinionesEnPagina } from '../reviews/ProductReviewsSection';
import BookingModal from './BookingModal';
import ContextualReportButton from '../ContextualReportButton';
import { ROUTES } from '../../routes/paths';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useSavedMarketplaceItems } from '../../hooks/useSavedMarketplaceItems';
import VehicleBrandLogo from '../VehicleBrandLogo';
import { confirmWhatsappContact } from '../../utils/whatsappContact';
import { canBookTaller } from '../../utils/tallerBooking';
import MobileStickyBar from '../MobileStickyBar';
import TallerProfileMobile from './TallerProfileMobile';
import { useIsMobile } from '../../hooks/useIsMobile';
import { TiendaCarrusel, TiendaCinta, TiendaComparte, TiendaGaleria } from '../TiendaVitrina';
import '../../styles/tienda-vistas.css';
import './ad-detail.css';
import './taller-profile.css';
import '../../styles/tienda-personalizada.css';
import '../../styles/home-sections.css';

const formatMonthYear = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const label = d.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
};

const formatPrice = (service) => (
  service.priceFrom != null ? `$${Number(service.priceFrom).toLocaleString('es-CL')}` : 'A cotizar'
);

/** Secciones del perfil en el computador. La elegida vive en la direccion. */
const SECCIONES = [
  ['resumen', 'Resumen', Home],
  ['galeria', 'Galería', Image],
  ['opiniones', 'Opiniones', Star],
  ['informacion', 'Información', Info],
];

const HOW_IT_WORKS = [
  'Escoge el día y la hora disponibles.',
  'Indica tu vehículo y confirma tus datos.',
  'El taller confirma tu cita y te avisamos.',
];

export default function TallerProfileView({ taller, onBack, backLabel = 'Volver a talleres' }) {
  useEffect(() => { registrarVisitaTaller(taller.id); }, [taller.id]);
  const isMobile = useIsMobile();
  const [searchParams, setSearchParams] = useSearchParams();
  const vista = searchParams.get('vista');
  const seccion = SECCIONES.some(([clave]) => clave === vista) ? vista : 'resumen';
  const [logoFailed, setLogoFailed] = useState(false);
  const [shareMsg, setShareMsg] = useState('');
  const [booking, setBooking] = useState(false);
  const [blockNotice, setBlockNotice] = useState(null);
  const { user, isLoggedIn } = useAuth();
  const { openAuthModal } = useMarketplace();
  const { isTallerSaved, toggleTaller } = useSavedMarketplaceItems(user?.userId ?? user?.id);
  const isSaved = isTallerSaved(taller.id);
  const { isOwn, blockIfOwnTaller } = useTallerOwnership();
  const isOwnTaller = isOwn(taller);

  const canBook = canBookTaller(taller);
  const canWhatsapp = Boolean(taller.whatsapp);

  // La portada va primera; despues las fotos del taller, sin repetir.
  const imagenes = [...new Set([taller.cover, ...(taller.photos || [])].filter(Boolean))];
  const categoryLabels = useMemo(() => taller.categories
    .map((id) => SERVICE_CATEGORIES.find((category) => category.id === id)?.label)
    .filter(Boolean), [taller.categories]);
  const initials = (taller.name || 'T').split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase();

  // Calle, número y mapa solo los entrega el backend si el taller tiene el servicio activo (pagado, ganado o regalado) o es su
  // dueño quien mira; sin eso el perfil trae solo comuna y región. Con la cita siempre llega la dirección exacta.
  const hasExactAddress = Boolean(taller.address);
  const locationText = [taller.address, taller.commune, taller.region].filter(Boolean).join(', ')
    || taller.commune || 'Ubicación a confirmar';
  const mapsQuery = encodeURIComponent(
    taller.latitude != null && taller.longitude != null ? `${taller.latitude},${taller.longitude}` : locationText
  );
  const memberSince = formatMonthYear(taller.memberSince);

  const facts = [
    { Icon: Clock, label: 'Horario', value: taller.is24Hours && taller.only24Hours ? 'Atención 24 horas, todos los días' : taller.hours },
    { Icon: Phone, label: 'Teléfono', value: taller.phone },
    { Icon: MessageCircle, label: 'WhatsApp', value: canWhatsapp ? 'Contacto directo disponible' : null },
    { Icon: Wrench, label: 'En RepuesTop desde', value: memberSince },
  ].filter((fact) => fact.value);

  // Lo que el taller ofrece además de sus servicios y precios (lo que completa en Mi taller): va en "Por qué elegir"
  // y no se repite en "Atención".
  const offerings = [
    taller.homeService && { Icon: Home, title: 'Servicio a domicilio', text: `Vamos donde está tu vehículo, dentro de ${taller.commune || 'nuestra comuna'}.` },
    taller.is24Hours && {
      Icon: AlarmClock,
      title: taller.only24Hours ? 'Atención 24 horas' : 'Urgencias 24/7',
      text: taller.services24h.length > 0 ? `A toda hora: ${taller.services24h.join(', ')}.` : 'Atendemos a toda hora, todos los días.'
    },
    canBook && { Icon: CalendarCheck, title: 'Agenda en línea gratis', text: 'Reserva tu hora sin costo, en el día y horario que te acomode.' }
  ].filter(Boolean);

  const guard = (action, run) => {
    const blocked = blockIfOwnTaller(taller, action);
    if (blocked) { setBlockNotice(blocked.message); return; }
    setBlockNotice(null);
    run();
  };
  const handlePhone = () => guard('call', () => {
    if (taller.phone) window.location.href = `tel:${taller.phone.replace(/\s+/g, '')}`;
  });
  const handleWhatsApp = () => guard('whatsapp', () => {
    if (!confirmWhatsappContact(taller.name, taller.whatsapp)) return;
    const text = encodeURIComponent(`Hola ${taller.name}, vi su perfil en RepuesTop y quiero consultar por sus servicios.`);
    window.open(`https://wa.me/${String(taller.whatsapp).replace(/[^0-9]/g, '')}?text=${text}`, '_blank', 'noopener,noreferrer');
  });
  // La cita se pide siempre en general: no se agenda desde un servicio puntual.
  const handleBooking = () => guard('booking', () => setBooking(true));

  const copiarEnlace = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setShareMsg('Enlace copiado');
      setTimeout(() => setShareMsg(''), 2000);
    } catch {
      setShareMsg('No se pudo copiar el enlace');
    }
  };

  const irA = (clave) => setSearchParams((actual) => {
    const siguiente = new URLSearchParams(actual);
    if (clave === 'resumen') siguiente.delete('vista');
    else siguiente.set('vista', clave);
    return siguiente;
  });

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: taller.name, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareMsg('Enlace copiado');
      setTimeout(() => setShareMsg(''), 2000);
    } catch {
      /* el usuario canceló el diálogo de compartir */
    }
  };

  // Celular: la ficha de la app (`TallerPerfilScreen.tsx`); el escritorio conserva la de siempre.
  if (isMobile) {
    return (
      <>
        <TallerProfileMobile
          taller={taller}
          photos={imagenes}
          isSaved={isSaved}
          onToggleSaved={() => { if (!isLoggedIn) { openAuthModal(); return; } toggleTaller(taller); }}
          onShare={handleShare}
          shareMsg={shareMsg}
          onBack={onBack}
          canBook={canBook}
          canWhatsapp={canWhatsapp}
          isOwnTaller={isOwnTaller}
          onBook={handleBooking}
          onPhone={handlePhone}
          onWhatsApp={handleWhatsApp}
          onMap={() => window.open(`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`, '_blank', 'noopener,noreferrer')}
          blockNotice={blockNotice}
          memberSince={memberSince}
        />
        {booking && <BookingModal taller={taller} onClose={() => setBooking(false)} />}
      </>
    );
  }

  const priceCaption = taller.priceFrom != null ? 'Servicios desde' : 'Servicios';
  const priceValue = taller.priceFrom != null ? `$${Number(taller.priceFrom).toLocaleString('es-CL')}` : 'A cotizar';

  const sobre = (taller.description || taller.info?.yearsExperience != null || taller.info?.warranty) && (
    <section className="ad-detail-card ad-detail-desc">
      <h2><FileText size={17} /> Sobre el taller</h2>
      {/* Ordenado por preguntas: cada dato bajo su subtítulo, en dos columnas. */}
      <div className="taller-about">
        {taller.description && (
          <div className="taller-about__block is-wide">
            <h3>¿Quiénes somos?</h3>
            <p>{taller.description}</p>
          </div>
        )}
        {taller.info?.yearsExperience != null && (
          <div className="taller-about__block">
            <h3>¿Cuánta experiencia tenemos?</h3>
            <p><Clock size={14} /> <strong>{taller.info.yearsExperience === 1 ? '1 año' : `${taller.info.yearsExperience} años`}</strong> atendiendo vehículos</p>
          </div>
        )}
        {taller.info?.warranty && (
          <div className="taller-about__block">
            <h3>¿Ofrecemos garantía?</h3>
            <p><ShieldCheck size={14} /> {taller.info.warranty === 'Sin garantía' ? 'Sin garantía por ahora' : <><strong>Garantía de {taller.info.warranty}</strong> en nuestros trabajos</>}</p>
          </div>
        )}
      </div>
    </section>
  );

  const porQue = (taller.highlights.length > 0 || offerings.length > 0 || taller.info?.equipment?.length > 0) && (
    <section className="ad-detail-card ad-detail-desc">
      <h2><BadgeCheck size={17} /> Por qué elegir {taller.name}</h2>
      <div className="taller-about">
        {/* Lo que el taller eligio destacar va primero. */}
        {taller.highlights.length > 0 && (
          <div className="taller-about__block is-wide">
            <ul className="taller-about__equipment taller-about__destaca">
              {taller.highlights.map((texto) => <li key={texto}><BadgeCheck size={17} /> {texto}</li>)}
            </ul>
          </div>
        )}
        {offerings.length > 0 && (
          <div className="taller-about__block is-wide">
            <ul className="taller-about__offers">
              {offerings.map(({ Icon, title, text }) => (
                <li key={title}>
                  <span><Icon size={16} /></span>
                  <div><strong>{title}</strong><small>{text}</small></div>
                </li>
              ))}
            </ul>
          </div>
        )}
        {taller.info?.equipment?.length > 0 && (
          <div className="taller-about__block is-wide">
            <h3>¿Con qué equipamiento trabajamos?</h3>
            <ul className="taller-about__equipment">
              {taller.info.equipment.map((item) => <li key={item}><CheckCircle2 size={15} /> {item}</li>)}
            </ul>
          </div>
        )}
      </div>
    </section>
  );

  const marcas = (
    <>
              {taller.specialistBrands.length > 0 && (
                <section className="ad-detail-card">
                  <h2><BadgeCheck size={17} /> Especialista en</h2>
                  <div className="ad-detail-company-brands">
                    <div>
                      {taller.specialistBrands.map((brand) => (
                        <span className="ad-detail-company-brand" key={brand}>
                          <VehicleBrandLogo brand={brand} />
                          <small>{brand}</small>
                        </span>
                      ))}
                    </div>
                  </div>
                </section>
              )}
    </>
  );

  return (
    <main className="ad-detail-page taller-profile">
      <TiendaCinta texto={taller.notice} etiqueta="Aviso del taller" />
      {taller.banner && <div className="container"><img className="pt-banner" src={taller.banner} alt={`Promociones de ${taller.name}`} /></div>}
      <div className="container">
        <nav className="ad-detail-breadcrumb" aria-label="Ruta de navegación">
          <Link to={ROUTES.home}>Inicio</Link>
          <ChevronRight size={13} />
          <Link to={ROUTES.talleres}>Talleres</Link>
          <ChevronRight size={13} />
          <span>{taller.name}</span>
        </nav>

        {/* Portada: a la izquierda quien es el taller y a la derecha sus fotos. */}
        <header className="tn-portada">
          <div className="tn-identidad">
            <div className="store-avatar-box">
              {taller.logo && !logoFailed
                ? <img src={taller.logo} alt={`Logo de ${taller.name}`} className="store-avatar-img" onError={() => setLogoFailed(true)} />
                : <div className="store-avatar-fallback"><span>{initials}</span></div>}
            </div>
            <div className="tn-identidad-texto">
              <div className="store-title-badge-row">
                <h1>{taller.name}</h1>
                <span className="badge-official-store">Taller verificado</span>
              </div>
              {categoryLabels.length > 0 && <p>{categoryLabels.slice(0, 3).join(' · ')}</p>}
              <div className="store-hero-reputacion">
                <button type="button" onClick={() => irA('opiniones')} title="Ver opiniones de clientes">
                  <TallerRating rating={taller.rating} count={taller.reviewsCount} />
                </button>
                {taller.info?.yearsExperience != null && (
                  <span><Wrench size={14} /> {taller.info.yearsExperience === 1 ? '1 año' : `${taller.info.yearsExperience} años`} de experiencia</span>
                )}
              </div>
              <div className="taller-profile__chips">
                {taller.is24Hours && <span className="is-24h"><AlarmClock size={13} /> {taller.only24Hours ? '24 horas' : 'Urgencias 24/7'}</span>}
                {taller.homeService && <span><Home size={13} /> A domicilio</span>}
                {canBook && <span className="is-book"><Calendar size={13} /> Agenda en línea</span>}
              </div>
            </div>

            <div className="store-action-buttons">
              <button
                type="button"
                className={`btn-follow-store ${isSaved ? 'following' : ''}`}
                onClick={() => {
                  if (!isLoggedIn) { openAuthModal(); return; }
                  toggleTaller(taller);
                }}
                aria-pressed={isSaved}
              >
                <Heart size={16} className={isSaved ? 'fill-current' : ''} />
                <span>{isSaved ? 'Taller guardado' : 'Guardar taller'}</span>
              </button>
              <button type="button" className="btn-share-store" onClick={handleShare}>
                <Share2 size={16} /> <span>Compartir</span>
              </button>
              {!isOwnTaller && (
                <ContextualReportButton tipoObjeto="TALLER" objetoId={taller.id} objetoTitulo={taller.name} className="btn-report-store" />
              )}
              {shareMsg && <span role="status">{shareMsg}</span>}
            </div>
          </div>

          <div className="tn-portada-fotos">
            <TiendaCarrusel key={taller.id} nombre={taller.name} imagenes={imagenes} />
          </div>
        </header>

        <nav className="tv-barra" aria-label="Secciones del taller">
          <div className="tv-pestanas">
            {SECCIONES.map(([clave, texto, Icono]) => (
              <button key={clave} type="button" className="tv-pestana" aria-current={seccion === clave ? 'page' : undefined} onClick={() => irA(clave)}>
                <Icono size={17} aria-hidden="true" /> {texto}
              </button>
            ))}
          </div>
        </nav>

        <div className="ad-detail-layout">
          {/* ---- Columna principal ---- */}
          <div className="ad-detail-main">
            {seccion === 'resumen' && (
              <>
                {/* Lo principal son los servicios y sus precios: van primero. */}
                {/* Servicios y precios: el corazon del perfil */}
                <section className="ad-detail-card taller-services" aria-labelledby="taller-services-title">
                  <h2 id="taller-services-title"><ListChecks size={17} /> Servicios y precios referenciales</h2>
                  <p className="taller-services__note">
                    <Tag size={14} />
                    <span><strong>Agendar es gratis.</strong> Estos valores son referenciales («desde») y sirven para orientarte: el valor final lo confirma el taller según tu vehículo y el trabajo que realice. Si el problema resulta ser de otra área, el valor puede cambiar.</span>
                  </p>
                  {taller.services.length > 0 ? (
                    <table className="taller-services__table">
                      <thead>
                        <tr>
                          <th scope="col">Servicio</th>
                          <th scope="col" className="is-price">Precio referencial</th>
                        </tr>
                      </thead>
                      <tbody>
                        {taller.services.map((service) => {
                          const category = SERVICE_CATEGORIES.find((item) => item.id === service.category);
                          return (
                            <tr key={service.name}>
                              <td>
                                <div className="taller-services__name">
                                  <strong>{service.name}{service.featured && <span className="hb-store-tag taller-destacado">Destacado</span>}</strong>
                                  {category && <small>{category.label}</small>}
                                </div>
                              </td>
                              <td className="is-price">
                                {service.priceFrom != null && <em>desde</em>}
                                <strong>{formatPrice(service)}</strong>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  ) : (
                    <p className="taller-services__empty">Este taller aún no publica su lista de servicios.</p>
                  )}
                </section>

                {sobre}
                {marcas}
                {porQue}
                <TiendaComparte contenedor="taller-profile__comparte" titulo="Comparte este taller" nombre={taller.name}
                  onCopiar={copiarEnlace} onCompartir={handleShare} />
              </>
            )}

            {seccion === 'galeria' && (imagenes.length > 0
              ? <TiendaGaleria contenedor="taller-profile__galeria" nombre={taller.name} imagenes={imagenes} />
              : <p className="ad-detail-card">Este taller aún no publica fotos.</p>)}

            {seccion === 'opiniones' && (
              <OpinionesEnPagina kind="workshop" id={taller.id} title="Opiniones del taller" emptyText="Las dejan los clientes después de su cita." />
            )}

            {seccion === 'informacion' && (
              <>
              <section className="ad-detail-card">
                <h2><Clock size={17} /> Atención</h2>
                <dl className="ad-detail-facts">
                  {facts.map(({ Icon, label, value }) => (
                    <div key={label}>
                      <dt><Icon size={14} /> {label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
                <div className="ad-detail-side-card">
                  <h2 className="ad-detail-side-title"><MapPin size={16} /> Ubicación</h2>
                  <p className="ad-detail-address">{locationText}</p>
                  {hasExactAddress ? (
                    <>
                      <a
                        className="ad-detail-mapslink"
                        href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Ver en Google Maps <ExternalLink size={13} />
                      </a>
                      <div className="ad-detail-map">
                        <iframe
                          title={`Mapa de ${taller.name}`}
                          src={`https://maps.google.com/maps?q=${mapsQuery}&z=15&output=embed`}
                          loading="lazy"
                          referrerPolicy="no-referrer-when-downgrade"
                        />
                      </div>
                    </>
                  ) : (
                    <p className="ad-detail-address-note">
                      <Lock size={13} /> Este taller no tiene su servicio activo por ahora: la dirección y el mapa no están disponibles.
                    </p>
                  )}
                </div>
                {sobre}
                {marcas}
              </>
            )}

            <p className="ad-detail-foot">
              <ShieldCheck size={14} />
              Taller acreditado y verificado por RepuesTop
            </p>
          </div>

          {/* Solo móvil: la columna lateral queda al final. */}
          {!isOwnTaller && (canWhatsapp || canBook || taller.phone) && (
            <MobileStickyBar label={priceCaption} value={priceValue} watchSelector=".ad-detail-side .ad-detail-btn" ariaLabel="Contactar al taller">
              {canBook && <button type="button" className="mobile-sticky-bar__btn" onClick={() => handleBooking()}><Calendar size={18} /> Agendar gratis</button>}
              {canWhatsapp && <button type="button" className={`mobile-sticky-bar__btn is-whatsapp ${canBook ? 'is-secondary' : ''}`} onClick={handleWhatsApp} aria-label="WhatsApp"><MessageCircle size={18} />{!canBook && ' WhatsApp'}</button>}
              {taller.phone && (!canBook || !canWhatsapp) && <button type="button" className="mobile-sticky-bar__btn is-secondary" onClick={handlePhone} aria-label="Llamar al taller"><Phone size={18} />{!canBook && !canWhatsapp && ' Llamar'}</button>}
            </MobileStickyBar>
          )}

          {/* ---- Columna lateral ---- */}
          <aside className="ad-detail-side">
            <div className="ad-detail-side-card">
              <div className="ad-detail-price">
                <strong>{priceValue}</strong>
                <span>{priceCaption}</span>
              </div>

              {canBook && (
                <button type="button" className="ad-detail-btn is-book" onClick={() => handleBooking()}>
                  <Calendar size={17} /> Agendar hora gratis
                </button>
              )}
              {canWhatsapp && (
                <button type="button" className="ad-detail-btn is-whatsapp" onClick={handleWhatsApp}>
                  <MessageCircle size={17} /> WhatsApp
                </button>
              )}
              {taller.phone && (
                <button
                  type="button"
                  className={`ad-detail-btn ${canBook || canWhatsapp ? 'is-ghost' : 'is-book'}`}
                  onClick={handlePhone}
                >
                  <Phone size={17} /> {taller.only24Hours ? 'Llamar ahora' : 'Llamar'}
                </button>
              )}
              {blockNotice && <p className="ad-detail-block" role="status">{blockNotice}</p>}

              {canBook && (
                <ol className="taller-profile__steps" aria-label="Cómo agendar">
                  {HOW_IT_WORKS.map((step, index) => (
                    <li key={step}><span>{index + 1}</span>{step}</li>
                  ))}
                </ol>
              )}

              <ul className="taller-profile__donde">
                <li><MapPin size={15} /> {[taller.commune, taller.region].filter(Boolean).join(', ') || 'Chile'}</li>
                {facts[0]?.label === 'Horario' && <li><Clock size={15} /> {facts[0].value}</li>}
              </ul>
            </div>

            <button type="button" className="ad-detail-back" onClick={onBack}>
              <ChevronLeft size={15} /> {backLabel}
            </button>
          </aside>
        </div>
      </div>

      {booking && (
        <BookingModal taller={taller} onClose={() => setBooking(false)} />
      )}
    </main>
  );
}
