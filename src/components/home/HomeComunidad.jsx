import React, { useState } from 'react';
import { ArrowRight, MessagesSquare, Trophy } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { COMUNIDAD_ACTIVA } from '../../config/comunidad';
import { useAuth } from '../../context/AuthContext';
import { useAutomotora } from '../../hooks/useAutomotora';
import { compararPlanesPath, contestPath, profilePath, ROUTES } from '../../routes/paths';
import { listarConcursos } from '../../services/comunidadApi';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import CuentaRegresiva from '../comunidad/CuentaRegresiva';
import { useCuentaId } from '../comunidad/usarComunidad';
import '../../styles/comunidad.css';
import '../../styles/home-comunidad.css';
import useTieneGarage from '../../hooks/useTieneGarage';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import Candado from '../planes/Candado';
import { garageDirecto } from '../../hooks/useEntradaDirecta';

/** El concurso abierto que cierra antes. Sin sesión el servidor no los entrega. */
function useConcursoAbierto() {
  const cuenta = useCuentaId();
  const { isLoggedIn } = useAuth();
  const { data } = useQuery({ queryKey: ['comunidad', cuenta, 'concursos'], queryFn: listarConcursos, staleTime: 60_000, enabled: COMUNIDAD_ACTIVA && isLoggedIn });
  return (data || []).filter((c) => c.estado === 'VIGENTE').sort((a, b) => a.terminaEn.localeCompare(b.terminaEn))[0] || null;
}

/** Entrada a la Comunidad en la primera pantalla, bajo el buscador de patente. */
export function TiraComunidad() {
  const concurso = useConcursoAbierto();
  return (
    <aside className="hc-tira" aria-label="Comunidad RepuesTop">
      <span className="hc-sello"><RepuestinAvatar size={74} /></span>
      <p><b>{concurso ? `Gana: ${concurso.premio}` : '¿Dudas con tu auto? Pregúntale a la Comunidad'}</b><small>{concurso ? 'Hay un concurso abierto. Participar es gratis.' : 'Conductores, tiendas y talleres de todo Chile te responden.'}</small></p>
      <span className="hc-tira-botones">
        <Link to={ROUTES.community} className="hc-entrar"><MessagesSquare size={19} aria-hidden="true" /> Comunidad</Link>
        <Link to={ROUTES.contests} className="hc-entrar is-sol"><Trophy size={19} aria-hidden="true" /> Concursos</Link>
      </span>
    </aside>
  );
}

const puertas = (esAutomotora, tieneGarage, garageCerrado) => [
  { id: 'publicaciones', titulo: 'Publicaciones', texto: 'Pregunta y comparte lo que sabes', foto: '/garage/viaje-banner.webp', ruta: ROUTES.community, dice: '¿Un ruido raro? Cuéntalo y te ayudamos entre todos.' },
  { id: 'concursos', titulo: 'Concursos', texto: 'Premios para tu auto, gratis', foto: '/iconos/premios.png', icono: true, ruta: ROUTES.contests, dice: 'Mira el premio, publica tu participación y espera el cierre. ¡Suerte!' },
  { id: 'vehiculos', titulo: 'Autos en venta', texto: 'De personas y automotoras', foto: '/automotora/portada-panel.webp', ruta: ROUTES.vehicles, dice: 'Antes de comprar, revisa la salud del auto. Yo te la muestro.' },
  esAutomotora
    ? { id: 'garage', titulo: 'Mi flota', texto: 'Publica y vende tus autos', foto: '/garage/agregar-auto.webp', ruta: profilePath('flota'), dice: 'Ten tus autos con fotos y precio: así se venden antes.' }
    : !tieneGarage
      ? { id: 'garage', titulo: 'Consultar un Garage', texto: 'El historial de un auto', foto: '/garage/agregar-auto.webp', ruta: ROUTES.garageConsult, dice: 'Si su dueño te deja, verás sus piezas, mantenciones y arreglos.' }
    : garageCerrado
      ? { id: 'garage', titulo: 'Conoce el plan Garage', texto: 'La salud de tu auto, al día', foto: '/garage/agregar-auto.webp', ruta: compararPlanesPath(), pide: 'garage.acceso', dice: 'Guarda tu auto con sus mantenciones, viajes y documentos, y véndelo con su historial.' }
    : { id: 'garage', titulo: 'Mi Garage', texto: 'La salud de tu auto, al día', foto: '/garage/agregar-auto.webp', ruta: garageDirecto(profilePath('garage')), dice: 'Te aviso qué pieza toca cambiar antes de que te deje botado.' },
];

/** Inicio · las cuatro puertas de la Comunidad. Repuestín comenta la que se mira. */
export default function HomeComunidad() {
  const { esAutomotora } = useAutomotora();
  const concurso = useConcursoAbierto();
  const [mirando, setMirando] = useState(null);
  const lista = puertas(esAutomotora, useTieneGarage(), !usePermisosCuenta().permitido('garage.acceso'));
  return (
    <section className="hc" aria-labelledby="hc-titulo">
      <div className="hc-lado">
        <h2 id="hc-titulo">Tu auto también <em>tiene comunidad</em></h2>
        <div className="hc-repuestin">
          <span className="hc-sello"><RepuestinAvatar size={116} /></span>
          <p key={mirando || 'inicio'}>{lista.find((p) => p.id === mirando)?.dice || 'Entra, pregunta y participa. Yo te acompaño.'}</p>
        </div>
        {concurso && (
          <Link className="hc-concurso" to={contestPath(concurso.id)}>
            <span><small>Concurso abierto</small><b>{concurso.titulo}</b></span>
            <CuentaRegresiva iso={concurso.terminaEn} etiqueta="Cierra en" />
          </Link>
        )}
        <Link className="hc-boton" to={ROUTES.community}>Entrar a la Comunidad <ArrowRight size={20} aria-hidden="true" /></Link>
      </div>
      <nav className="hc-puertas" aria-label="Secciones de la Comunidad" onMouseLeave={() => setMirando(null)}>
        {lista.map(({ id, titulo, texto, foto, icono, ruta, pide }) => (
          <Link key={id} to={ruta} className={`is-${id}`} onMouseEnter={() => setMirando(id)} onFocus={() => setMirando(id)}>
            <img src={foto} alt="" loading="lazy" className={icono ? 'es-icono' : ''} />
            <span><b>{titulo}</b><small>{texto}</small>{pide && <Candado clave={pide} />}</span>
            <i><ArrowRight size={20} aria-hidden="true" /></i>
          </Link>
        ))}
      </nav>
    </section>
  );
}
