import React from 'react';
import { ArrowRight, Clapperboard, Flame, PackagePlus, Rocket, ShoppingBag, Sparkles, Star } from 'lucide-react';
import { usePerfil } from '../vista/VistaPerfil';
import { abrirTiendita } from './Tiendita';
import TienditaDibujo from './TienditaDibujo';
import useOfertas from './useOfertas';
import './tiendita.css';

const OFRECE = {
  seller: [[Rocket, 'Tu tienda en la portada', 'perfil'], [Star, 'Promociona un repuesto', 'repuesto'], [Clapperboard, 'Reels publicitarios', 'reels'], [PackagePlus, '+500 repuestos', 'extras']],
  workshop: [[Rocket, 'Tu taller en la portada', 'perfil'], [Flame, 'Primero al comprar un repuesto', 'perfil'], [Clapperboard, 'Reels publicitarios', 'reels'], [PackagePlus, '+10 citas', 'extras', 'citas']],
  dealer: [[Rocket, 'Tu automotora en la portada', 'perfil'], [Sparkles, 'Tu negocio en la Comunidad', 'perfil'], [Clapperboard, 'Reels publicitarios', 'reels'], [PackagePlus, '+5 autos', 'extras']],
  buyer: [[Flame, 'Tu encargo primero', 'prioridad'], [Sparkles, 'Tu falla primero', 'prioridad'], [PackagePlus, 'Otro auto en tu Garage', 'extras'], [Star, 'Pack Lo Necesito Ya', 'resumen']],
};

/**
 * «Planes y precios»: la invitación a la Tiendita. `compacta` es la franja de abajo del catálogo.
 */
export default function ExtraPlanes({ compacta = false }) {
  const perfil = usePerfil();
  const ofertas = useOfertas();
  // Lo que hoy no se vende (las citas, con el tope apagado) no se anuncia.
  const ofrece = (OFRECE[perfil] || OFRECE.seller).filter(([, , , id]) => !id || ofertas.some((o) => o.id === id));
  if (compacta) {
    return (
      <button type="button" className="tt-extra-franja" onClick={() => abrirTiendita('extras')}>
        <img src="/planes/repuestin-saluda.webp" alt="" />
        <span><strong>¿Tu plan te queda corto?</strong><small>Agrándalo con un extra, sin cambiarte de plan.</small></span>
        <b>Ir a la Tiendita <ArrowRight size={18} aria-hidden="true" /></b>
      </button>
    );
  }
  return (
    <section className="tt-extra" aria-labelledby="tt-extra-titulo">
      <div className="tt-extra-texto">
        <span className="tt-extra-chapa"><Sparkles size={14} aria-hidden="true" /> Nuevo · Tiendita RepuesTop</span>
        <h3 id="tt-extra-titulo">¿Necesitas un <em>extra?</em></h3>
        <p>{perfil === 'buyer' ? 'Tu plan es la base. En la Tiendita le sumas solo lo que te falta.' : 'Tu plan es la base. En la Tiendita compras visibilidad en las mejores vitrinas y extras sueltos.'}</p>
        <ul>
          {ofrece.map(([Icono, texto, ir], i) => (
            <li key={texto} style={{ '--i': i }}><button type="button" onClick={() => abrirTiendita(ir)}><Icono size={16} aria-hidden="true" /> {texto}</button></li>
          ))}
        </ul>
        <button type="button" className="tt-extra-boton" onClick={() => abrirTiendita('resumen')}>
          <ShoppingBag size={20} aria-hidden="true" /> Entrar a la Tiendita <ArrowRight size={20} aria-hidden="true" />
        </button>
      </div>
      <TienditaDibujo className="tt-extra-dibujo" />
    </section>
  );
}
