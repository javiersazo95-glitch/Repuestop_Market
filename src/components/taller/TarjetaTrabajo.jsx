import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarClock, Check, Home, Loader2, MessageCircle, PackageCheck, Star, TriangleAlert, Wrench, X } from 'lucide-react';
import { etiquetaCitaVigente, formatAgendaDateLong, toIsoDate } from '../../data/agendaConfig';
import { formatKm } from '../../utils/garage/garage';
import { notaDeCita, servicioDeCita } from '../../utils/textosCita';
import { estadoDelAvance } from '../../utils/avanceTrabajo';
import { autoDeCita, momentoDeCita } from '../../utils/trabajoTaller';
import AuctionAvatar from '../AuctionAvatar';
import FotoAuto from '../garage/FotoAuto';
import { Placa } from '../garage/comun';
import { BarraVida, Estado, useInclinar } from '../vista';
import { useMesa } from './useMesa';
import '../../styles/mesa-trabajo.css';

/** Cómo se muestra cada momento de la cita: [tono, estado, botón]. */
export const MOMENTO = {
  responder: ['ambar', 'Te pide hora', 'Ver el auto'],
  preparar: ['azul', 'Confirmada', 'Preparar el trabajo'],
  trabajar: ['verde', 'En tu taller ahora', 'Trabajar en el auto'],
  cerrar: ['rojo', 'Falta registrar el trabajo', 'Registrar el trabajo'],
  cerrada: ['gris', 'Terminada', 'Ver el trabajo'],
};

const mayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);
export const cuandoEs = (cita, ahora) => {
  const hora = String(cita.time).split('-')[0].trim();
  return cita.date === toIsoDate(ahora) ? `Hoy, ${hora}` : mayuscula(`${formatAgendaDateLong(cita.date).split(' de ').slice(0, 2).join(' de ')}, ${hora}`);
};

/** El dueño del auto, con su nota si otros ya lo calificaron. */
export function Dueno({ cita, children }) {
  return (
    <div className="mt-dueno">
      <AuctionAvatar className="vg-cara" src={cita.customerPhotoUrl} name={cita.customerName || 'Cliente'} />
      <span><small>Dueño del auto</small><strong>{cita.customerName || 'Cliente'}</strong></span>
      {cita.customerRating && <b title={`${cita.customerRatingCount} ${cita.customerRatingCount === 1 ? 'opinión' : 'opiniones'}`}><Star size={15} fill="currentColor" aria-hidden="true" /> {cita.customerRating.toFixed(1).replace('.', ',')}</b>}
      {children}
    </div>
  );
}

/**
 * Una cita del taller como el auto que llega: su foto, sus datos, su dueño y lo que toca hacer. Abre la mesa de trabajo.
 * `al`: { confirmar, rechazar, mensaje }, cada una recibe la cita; sin ellas solo se puede abrir. `extra`: más botones al pie.
 */
export default function TarjetaTrabajo({ cita, ahora = new Date(), ocupada, al = {}, marcada, id, alAbrir, extra }) {
  const inclinar = useInclinar(2);
  const auto = autoDeCita(cita);
  const momento = momentoDeCita(cita, ahora);
  const [tono, estado, boton] = MOMENTO[momento];
  const responder = momento === 'responder' && al.confirmar;
  // Confirmada o en el taller, el auto se abre en sus fases: ahí se prepara y se sigue el trabajo.
  const mesa = useMesa();
  const ruta = mesa.ruta(cita) + (mesa.abierta(cita) && (momento === 'preparar' || momento === 'trabajar') ? '?ver=fases' : '');
  const fases = cita.progress && momento !== 'responder' ? estadoDelAvance(cita.progress) : null;
  const datos = [auto.anio, auto.color, auto.combustible, auto.kmActual != null && formatKm(auto.kmActual)].filter(Boolean);
  const vigente = ['responder', 'preparar', 'trabajar'].includes(momento);
  return (
    <article id={id} className={`mt-tarjeta is-${tono} es-${momento} ${marcada ? 'is-marcada' : ''}`} {...inclinar}>
      <Link className="mt-foto" to={ruta} onClick={alAbrir} aria-label={`${boton}: ${auto.nombre} de ${cita.customerName || 'tu cliente'}`}>
        <FotoAuto auto={auto} alt="" />
        <span className="mt-foto-arriba"><Estado tono={tono}>{estado}</Estado>{auto.patente && <Placa patente={auto.patente} />}</span>
      </Link>
      <div className="mt-cuerpo">
        <header>
          <h4><Link to={ruta} onClick={alAbrir}>{auto.nombre}</Link></h4>
          {datos.length > 0 && <ul className="mt-datos">{datos.map((d) => <li key={d}>{d}</li>)}</ul>}
        </header>
        <Dueno cita={cita} />
        <ul className="mt-motivo">
          <li><CalendarClock size={18} aria-hidden="true" /><span><strong>{cuandoEs(cita, ahora)}</strong>{vigente && ` · ${etiquetaCitaVigente(cita.date, cita.time)}`}</span></li>
          <li>{cita.fallaTitle ? <TriangleAlert size={18} aria-hidden="true" /> : <Wrench size={18} aria-hidden="true" />}<span>{cita.fallaTitle ? <><strong>Falla:</strong> {cita.fallaTitle}</> : cita.stage === 'ARREGLO' ? 'Vuelve con los repuestos que le pediste' : servicioDeCita(cita)}</span></li>
          {cita.parts?.length > 0 && <li><PackageCheck size={18} aria-hidden="true" /><span>Trae {cita.parts.length === 1 ? cita.parts[0].name : `${cita.parts.length} repuestos`}</span></li>}
          {cita.homeService && <li><Home size={18} aria-hidden="true" /><span>A domicilio{cita.homeAddress ? `: ${cita.homeAddress}` : ''}</span></li>}
        </ul>
        {fases?.empezado && (
          <div className={`av-mini ${fases.listo ? 'is-listo' : ''}`}>
            <span><strong>{fases.listo ? 'Todas las fases listas' : `Fase ${fases.indice + 1} de ${fases.total}: ${fases.actual.nombre}`}</strong><small>{fases.porcentaje}%</small></span>
            <BarraVida valor={fases.porcentaje} color={fases.listo ? '#12945a' : '#0F4EC2'} etiqueta={`Avance del trabajo: ${fases.porcentaje}%`} />
          </div>
        )}
        {notaDeCita(cita) && <p className="mt-cita">«{notaDeCita(cita)}»</p>}
        <footer>
          {responder ? (
            <>
              <button type="button" className="vp-boton is-verde" disabled={ocupada} onClick={() => al.confirmar(cita)}>{ocupada ? <Loader2 size={17} className="spin-icon" aria-hidden="true" /> : <Check size={17} aria-hidden="true" />} Confirmar</button>
              <button type="button" className="vp-boton is-peligro" disabled={ocupada} onClick={() => al.rechazar(cita)}><X size={17} aria-hidden="true" /> No puedo</button>
              <Link className="vp-enlace" to={ruta} onClick={alAbrir}>{boton}</Link>
            </>
          ) : <Link className={`vp-boton ${momento === 'cerrada' ? 'is-suave' : ''}`} to={ruta} onClick={alAbrir}>{boton} <ArrowRight size={18} aria-hidden="true" /></Link>}
          {al.mensaje && vigente && cita.chatAvailable !== false && (
            <button type="button" className={`vp-boton is-suave mt-mensaje ${cita.unreadMessages > 0 ? 'is-puesto' : ''}`} onClick={() => al.mensaje(cita)} aria-label={cita.unreadMessages > 0 ? `Mensajes, ${cita.unreadMessages} sin leer` : 'Enviar mensaje'}>
              <MessageCircle size={18} aria-hidden="true" />{cita.unreadMessages > 0 && <b>{cita.unreadMessages > 9 ? '9+' : cita.unreadMessages}</b>}
            </button>
          )}
          {extra}
        </footer>
      </div>
    </article>
  );
}
