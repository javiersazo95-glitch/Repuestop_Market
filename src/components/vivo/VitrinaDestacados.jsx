import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, CalendarCheck, Clock, Crown, MapPin, Package, Star } from 'lucide-react';
import CarruselDestacados from '../home/CarruselDestacados';
import { useInclinar } from '../vista/Vivo';
import { useDestacados } from '../../hooks/useDestacados';
import { tallerCoverPosition } from '../../services/adapters';
import { ROUTES, storePath, tallerPath } from '../../routes/paths';
import { isModifiedClick } from '../../utils/linkClick';
import { SERVICE_CATEGORIES } from '../../data/talleresData';
import '../../styles/home-sections.css';
import '../../styles/vitrina-destacados.css';

const nf = new Intl.NumberFormat('es-CL');
const pesos = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });

/** Lo que muestra cada tarjeta, igual para una tienda que para un taller. */
function deTienda(s) {
  return {
    id: s.id,
    nombre: s.nombre,
    portada: s.coverUrl,
    foto: s.logoUrl || s.userProfileUrl || s.imagenUrl,
    iniciales: s.initials || String(s.nombre || 'RT').slice(0, 2).toUpperCase(),
    color: s.bgColor,
    verificada: s.verificada,
    nota: s.rating,
    opiniones: s.reviewCount,
    lugar: s.comuna || String(s.ciudad || '').split(',')[0],
    horario: s.horario,
    chips: (s.marcasEspecialistas || []).slice(0, 3).map((m) => m.nombre),
    dato: s.totalPublicaciones > 0 ? [Package, `${nf.format(s.totalPublicaciones)} ${s.totalPublicaciones === 1 ? 'repuesto' : 'repuestos'} con stock`] : null,
    href: storePath(s),
    boton: 'Ver tienda',
    original: s,
  };
}

function deTaller(t) {
  const categoria = SERVICE_CATEGORIES.find((c) => c.id === t.categories?.[0])?.label;
  return {
    id: t.id,
    nombre: t.name,
    portada: t.banner || t.cover,
    encuadre: tallerCoverPosition(t.banner || t.cover),
    foto: t.logo,
    iniciales: String(t.name || 'T').replace(/^taller\s+/i, '').slice(0, 2).toUpperCase(),
    color: '#0e7a4b',
    verificada: true,
    nota: t.rating,
    opiniones: t.reviewsCount,
    lugar: t.commune,
    horario: t.only24Hours ? 'Atiende 24 horas' : t.hours,
    chips: [...new Set([categoria, ...(t.specialistBrands || []).slice(0, 2)].filter(Boolean))],
    dato: t.hasOnlineBooking ? [CalendarCheck, 'Agenda en línea'] : t.priceFrom > 0 ? [CalendarCheck, `Desde ${pesos.format(t.priceFrom)}`] : null,
    href: tallerPath({ id: t.id, name: t.name }),
    boton: 'Ver taller',
    original: t,
  };
}

const TEXTOS = {
  tiendas: {
    titulo: 'Tiendas', fuerte: 'promocionadas', sello: 'Promocionadas',
    bajada: 'Pagan por aparecer primero. Todas están verificadas por RepuesTop.',
    rotulo: 'Promocionada', cupo: '¿Tienes una casa de repuestos? Promociónala aquí', a: ROUTES.benefitsStores,
  },
  talleres: {
    titulo: 'Talleres', fuerte: 'promocionados', sello: 'Promocionados',
    bajada: 'Pagan por aparecer primero. Todos están verificados por RepuesTop.',
    rotulo: 'Promocionado', cupo: '¿Tienes un taller? Promociónalo aquí', a: ROUTES.benefitsWorkshops,
  },
};

function TarjetaPremium({ item, rotulo, alAbrir, indice }) {
  const inclinar = useInclinar(5);
  const [portadaRota, setPortadaRota] = useState(false);
  const [fotoRota, setFotoRota] = useState(false);
  const DatoIcono = item.dato?.[0];
  return (
    <article className="vd-tarjeta" style={{ '--marca': item.color || '#0F4EC2', '--i': indice }} {...inclinar}>
      <a
        className="vd-enlace"
        href={item.href}
        aria-label={`${item.boton}: ${item.nombre}`}
        onClick={(evento) => {
          if (!alAbrir || isModifiedClick(evento)) return;
          evento.preventDefault();
          alAbrir(item.original);
        }}
      >
        <div className="vd-portada">
          {item.portada && !portadaRota
            ? <img src={item.portada} alt="" loading="lazy" referrerPolicy="no-referrer" style={item.encuadre ? { objectPosition: item.encuadre } : undefined} onError={() => setPortadaRota(true)} />
            : <span className="vd-portada-vacia" aria-hidden="true" />}
          <span className="vd-rotulo"><Crown size={14} aria-hidden="true" /> {rotulo}</span>
          <span className="vd-brillo" aria-hidden="true" />
        </div>
        <div className="vd-cuerpo">
          <span className="vd-logo">
            {item.foto && !fotoRota ? <img src={item.foto} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFotoRota(true)} /> : <b>{item.iniciales}</b>}
          </span>
          <h3 title={item.nombre}><span>{item.nombre}</span>{item.verificada && <BadgeCheck size={18} aria-label="Verificada por RepuesTop" />}</h3>
          <p className="vd-nota">
            {item.opiniones > 0
              ? <><Star size={15} fill="currentColor" aria-hidden="true" /> <b>{Number(item.nota).toFixed(1)}</b> <em>({nf.format(item.opiniones)} {item.opiniones === 1 ? 'opinión' : 'opiniones'})</em></>
              : <em>Nueva en RepuesTop</em>}
          </p>
          <ul className="vd-datos">
            {item.lugar && <li><MapPin size={14} aria-hidden="true" /> {item.lugar}</li>}
            {item.horario && <li><Clock size={14} aria-hidden="true" /> {item.horario}</li>}
            {item.dato && <li className="is-ok"><DatoIcono size={14} aria-hidden="true" /> {item.dato[1]}</li>}
          </ul>
          {item.chips.length > 0 && <span className="vd-chips">{item.chips.map((c) => <span key={c}>{c}</span>)}</span>}
          <span className="vd-boton">{item.boton} <ArrowRight size={16} aria-hidden="true" /></span>
        </div>
      </a>
    </article>
  );
}

/**
 * Vitrina de los destacados del directorio de tiendas o de talleres: una franja oscura con brillo dorado, tarjetas grandes
 * que se inclinan y rotan solas, y al final el cupo para quien quiera estar ahí. Sin destacados no aparece.
 */
export default function VitrinaDestacados({ tipo, alAbrir }) {
  const { lista } = useDestacados(tipo);
  if (lista.length === 0) return null;
  const textos = TEXTOS[tipo];
  const items = lista.map(tipo === 'tiendas' ? deTienda : deTaller);
  const id = `vd-${tipo}-titulo`;
  return (
    <section className={`vd is-${tipo}`} aria-labelledby={id}>
      <span className="vd-luz" aria-hidden="true" />
      <header className="vd-cabeza">
        <span className="vd-sello"><Crown size={15} aria-hidden="true" /> {textos.sello}</span>
        <h2 id={id}>{textos.titulo} <em>{textos.fuerte}</em></h2>
        <p>{textos.bajada}</p>
      </header>
      <CarruselDestacados>
        {items.map((item, i) => <TarjetaPremium key={item.id} item={item} rotulo={textos.rotulo} alAbrir={alAbrir} indice={i} />)}
      </CarruselDestacados>
      <Link className="vd-cupo" to={textos.a}><Crown size={14} aria-hidden="true" /> {textos.cupo} <ArrowRight size={14} aria-hidden="true" /></Link>
    </section>
  );
}
