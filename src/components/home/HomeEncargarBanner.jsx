import React, { useEffect, useState } from 'react';
import { ArrowRight, BadgeCheck, Search, Store, Tag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../routes/paths';
import { sinMovimiento } from '../vista/Vivo';

const PASOS = [
  { icono: Search, titulo: 'Cuenta qué buscas', texto: 'El repuesto y tu auto. Toma un minuto.' },
  { icono: Tag, titulo: 'Las tiendas te ofrecen', texto: 'Recibes precios de casas verificadas.' },
  { icono: BadgeCheck, titulo: 'Eliges la mejor', texto: 'Pagas protegido y te llega a casa.' },
];
const PASOS_TIENDA = [
  { icono: Search, titulo: 'Mira qué buscan', texto: 'Compradores con su auto y su repuesto.' },
  { icono: Tag, titulo: 'Envía tu oferta', texto: 'Pon tu precio y tu plazo de entrega.' },
  { icono: BadgeCheck, titulo: 'Cierra la venta', texto: 'Si te eligen, despachas y cobras.' },
];
const OFERTAS = [['Tienda A', '$48.000'], ['Tienda B', '$42.500'], ['Tienda C', '$51.900']];
const PAUSA_MS = 3600;

/** Cómo se ve un encargo en cada paso. Es un ejemplo y así se rotula. */
function Ejemplo({ paso }) {
  return (
    <div className="hb-ejemplo" aria-hidden="true">
      <small>Ejemplo</small>
      <p className="hb-ejemplo-pedido"><Search size={19} /> <span><b>Foco delantero derecho</b>Toyota Yaris 2018</span></p>
      <ul className={`va-en-${paso}`}>
        {OFERTAS.map(([tienda, precio], i) => <li key={tienda} className={i === 1 ? 'es-mejor' : ''}><Store size={18} /><span>{tienda}</span><b>{precio}</b></li>)}
      </ul>
    </div>
  );
}

/** Inicio · Encargar repuesto: publica lo que buscas y las tiendas ofertan. Los pasos avanzan solos hasta que se tocan. */
export default function HomeEncargarBanner({ isSeller = false }) {
  const navigate = useNavigate();
  const [paso, setPaso] = useState(0);
  const [detenido, setDetenido] = useState(false);
  const pasos = isSeller ? PASOS_TIENDA : PASOS;
  useEffect(() => {
    if (detenido || sinMovimiento()) return undefined;
    const reloj = setInterval(() => setPaso((p) => (p + 1) % PASOS.length), PAUSA_MS);
    return () => clearInterval(reloj);
  }, [detenido]);

  return (
    <section className="hb-encargar" aria-labelledby="home-encargar-title" onMouseEnter={() => setDetenido(true)} onMouseLeave={() => setDetenido(false)} onFocus={() => setDetenido(true)} onBlur={() => setDetenido(false)}>
      <div className="hb-encargar-copy">
        <h2 id="home-encargar-title">
          {isSeller ? 'Atiende encargos' : '¿No encuentras tu repuesto?'}
          <em>{isSeller ? 'y vende más' : 'Nosotros lo conseguimos'}</em>
        </h2>
        <button type="button" className="hb-btn is-sol" onClick={() => navigate(ROUTES.auctions)}>
          {isSeller ? 'Atender encargos' : 'Encargar repuesto'} <ArrowRight size={19} aria-hidden="true" />
        </button>
      </div>
      <ol className="hb-encargar-pasos">
        {pasos.map(({ icono: Icono, titulo, texto }, i) => (
          <li key={titulo}>
            <button type="button" aria-pressed={paso === i} onClick={() => { setPaso(i); setDetenido(true); }}>
              <i><Icono size={22} aria-hidden="true" /></i><span><strong>{titulo}</strong><small>{texto}</small></span>
            </button>
          </li>
        ))}
      </ol>
      <Ejemplo paso={paso} />
    </section>
  );
}
