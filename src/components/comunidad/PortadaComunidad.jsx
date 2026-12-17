import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowRight, Check, LogIn } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import '../../styles/vista-perfil.css';
import { SECCIONES } from '../../data/seccionesComunidad';
import ZonaComunidad from './ZonaComunidad';

const TEXTOS = {
  publicaciones: {
    titulo: 'Pregunta. Alguien ya pasó por eso.',
    bajada: 'Conductores, tiendas y talleres de todo Chile conversando de autos.',
    puntos: ['Cuenta tu problema con fotos', 'Las tiendas te dicen si tienen el repuesto', 'Los talleres te orientan con el diagnóstico'],
    globo: '¿Un ruido raro? Cuéntalo aquí y te ayudamos entre todos.',
  },
  concursos: {
    titulo: 'Participa y gana premios para tu auto.',
    bajada: 'Cada concurso muestra su premio, sus bases y cuánto tiempo queda.',
    puntos: ['Participar es gratis', 'Ves las bases antes de entrar', 'El ganador se publica aquí mismo'],
    globo: 'Entra con tu cuenta y te digo qué concurso está abierto.',
  },
  vehiculos: {
    titulo: 'Compra un auto sabiendo cómo está.',
    bajada: 'Autos de personas y de automotoras verificadas, con su estado mecánico a la vista.',
    puntos: ['Compara el precio con el del mercado', 'Pregunta, oferta y conversa sin dar tu teléfono', 'Pide el historial del auto antes de decidir'],
    globo: 'Antes de comprar, revisa la salud del auto. Yo te la muestro.',
  },
  personas: {
    titulo: 'Encuentra a quien sabe de tu auto.',
    bajada: 'Sigue a conductores, tiendas, talleres y automotoras.',
    puntos: ['Mira sus publicaciones', 'Pide ver su Garage', 'Sigue a los que te ayudan'],
    globo: '¿Buscas a alguien con tu mismo modelo? Seguro está aquí.',
  },
};

/** Lo que ve alguien sin cuenta: qué hay en cada sección y la invitación a entrar. */
export default function PortadaComunidad({ seccion }) {
  const { openAuthModal } = useMarketplace();
  const location = useLocation();
  const [vista, setVista] = useState(seccion);
  const actual = TEXTOS[vista] || TEXTOS.publicaciones;
  // Al entrar vuelve a la dirección que quería ver (un aviso compartido, por ejemplo).
  const entrar = (opciones) => openAuthModal({ ...opciones, redirectTo: `${location.pathname}${location.search}` });

  return (
    <ZonaComunidad seccion={seccion}>
      <section className="vp zc-portada">
        <div className="zc-portada-texto">
          <h1>{actual.titulo}</h1>
          <p>{actual.bajada}</p>
          <ul key={vista}>{actual.puntos.map((punto) => <li key={punto}><Check size={18} aria-hidden="true" /> {punto}</li>)}</ul>
          <div className="zc-portada-acciones">
            <button type="button" className="vp-guia-boton" onClick={() => entrar({ initialStep: 'select_role', isRegistrationFlow: true })}>Crear cuenta gratis <ArrowRight size={18} aria-hidden="true" /></button>
            <button type="button" className="zc-entrar" onClick={() => entrar()}><LogIn size={18} aria-hidden="true" /> Ya tengo cuenta</button>
          </div>
        </div>
        <div className="zc-portada-guia">
          <span className="zc-portada-cara"><RepuestinAvatar size={190} /></span>
          <p key={vista} role="status">{actual.globo}</p>
        </div>
      </section>
      <div className="vp zc-tarjetas">
        {SECCIONES.map(({ id, nombre, icono: Icono }) => (
          <button key={id} type="button" className={`zc-tarjeta is-${id}`} aria-pressed={id === vista} onClick={() => setVista(id)} onMouseEnter={() => setVista(id)}>
            <span><Icono size={26} aria-hidden="true" /></span><b>{nombre}</b><small>{TEXTOS[id].bajada}</small>
          </button>
        ))}
      </div>
    </ZonaComunidad>
  );
}
