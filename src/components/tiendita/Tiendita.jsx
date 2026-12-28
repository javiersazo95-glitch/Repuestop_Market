import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Award, CalendarPlus, CarFront, Check, Clapperboard, Expand, Eye, Files, FileSearch, FileText, Flame, Gift, Home, Info, LayoutGrid, ListOrdered, Lock, MapPin, MessageCircle,
  MessagesSquare, Package, PackagePlus, Play, Rocket, Route, ShoppingBag, Siren, Sparkles, Star, Tag, Users, Wrench, X, Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getMisComprasTienditaApi } from '../../services/api';
import { perfilDeCuenta } from '../../data/guiasPerfil';
import { profilePath, ROUTES } from '../../routes/paths';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import Escena from './Escenas';
import TienditaDibujo from './TienditaDibujo';
import { categoriasDe, choques, diaMes, dinero, porId } from './catalogo';
import CajaTiendita from './CajaTiendita';
import useOfertas from './useOfertas';
import './tiendita.css';

/** Abre la Tiendita desde cualquier parte: `abrirTiendita('reels')`. Falso si esta vista no la tiene (el Garage en el celular). */
export const abrirTiendita = (categoria = 'resumen') => {
  window.dispatchEvent(new CustomEvent('repuestop:tiendita', { detail: categoria }));
  return botones.length > 0;
};

const ICONOS = { resumen: Gift, perfil: Rocket, repuesto: Star, reels: Clapperboard, prioridad: Flame, extras: PackagePlus };
/** El ícono de cada oferta; sin el suyo, el de su menú. */
const ICONO_OFERTA = {
  'perfil-home': Home, 'perfil-comunidad': MessagesSquare, 'perfil-personas': Users, 'perfil-directorio': ListOrdered, 'taller-compra': Wrench,
  'repuesto-home': LayoutGrid, 'repuesto-top': Award, 'repuesto-top-3': Award, reel: Clapperboard, 'reel-home': Play, encargo: Package, falla: Siren,
  productos: PackagePlus, citas: CalendarPlus, autos: CarFront, 'informe-dealer': FileText, vehiculo: CarFront, informe: FileSearch, 'pack-informes': Files, 'pack-informes-dealer': Files, viajes: Route, conversaciones: MessageCircle,
};
const TONOS = { resumen: '#e11d74', perfil: '#ff8a1f', repuesto: '#f2a000', reels: '#7c3aed', prioridad: '#c8141b', extras: '#0e8a52' };
const PORTADA = { seller: '/repuestos_warehouse_bg.jpg', workshop: '/workshop-hero-mechanic.webp', dealer: '/automotora/portada-panel.webp', buyer: '/garage/banner-garage.webp' };

/** Lo que Repuestín dice arriba de cada menú. */
const DICE = {
  resumen: (p) => (p === 'buyer' ? '¡Bienvenido! Estos combos salen más baratos que comprar cada cosa por separado.' : '¡Bienvenido a mi tiendita! Los packs salen más baratos que comprar cada cosa por separado.'),
  perfil: () => 'Elige dónde quieres que te vean. Toca una opción y te muestro cómo quedaría tu perfil ahí.',
  repuesto: () => 'Elige qué repuesto sale primero. Te muestro cómo lo verán los compradores antes de pagar.',
  reels: () => 'Me mandas fotos o un video corto y te armamos un reel vertical de 15 segundos. ¡Mira cómo se ve!',
  prioridad: () => 'Si estás apurado, tu caso pasa primero y te responden antes.',
  extras: () => '¿Tu plan te queda corto? Agrándalo como un combo: sumas solo lo que te falta, sin cambiar de plan.',
};

function useYo(perfil, user) {
  return useMemo(() => {
    const nombre = { seller: user?.storeName, workshop: user?.workshopName, dealer: user?.dealerName }[perfil] || user?.name || user?.nombre || (perfil === 'buyer' ? 'Tú' : 'Tu negocio');
    return {
      nombre,
      foto: user?.logoUrl || user?.userProfileUrl || null,
      portada: user?.coverUrl || PORTADA[perfil],
      comuna: user?.comuna || 'Santiago',
      iniciales: String(nombre).split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase(),
      slug: String(nombre).toLowerCase().normalize('NFD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-'),
    };
  }, [perfil, user]);
}

function Precio({ oferta, grande = false }) {
  const { suelto } = oferta;
  return (
    <div className={`tt-precio ${grande ? 'is-grande' : ''}`}>
      {suelto && <span className="tt-precio-antes"><s>{dinero(suelto)}</s> <em>Ahorras {dinero(suelto - oferta.precio)}</em></span>}
      <span><b>{dinero(oferta.precio)}</b> <small>{oferta.periodo}</small></span>
    </div>
  );
}

function Producto({ oferta, elegido, enBolsa, choca, onVer, onLlevar, i }) {
  const Icono = ICONO_OFERTA[oferta.id] || ICONOS[oferta.categoria];
  return (
    <article className={`tt-producto ${elegido ? 'is-elegido' : ''} ${oferta.incluye ? 'es-pack' : ''}`} style={{ '--tono': oferta.tono, '--i': i }}>
      {oferta.sello && <span className="tt-cinta">{oferta.sello}</span>}
      <button type="button" className="tt-producto-ver" onClick={onVer} aria-pressed={elegido}>
        <span className="tt-producto-icono"><Icono size={24} aria-hidden="true" /></span>
        <strong>{oferta.titulo}</strong>
        <p>{oferta.gancho}</p>
        {oferta.incluye ? (
          <ul>{oferta.incluye.map((id) => <li key={id}><Check size={14} strokeWidth={3} aria-hidden="true" /> {porId(id).titulo}</li>)}</ul>
        ) : (
          <span className="tt-zona"><MapPin size={13} aria-hidden="true" /> {oferta.zona}</span>
        )}
        {oferta.gratis > 0 && <span className="tt-gratis">Tienes {oferta.gratis} sin usar: promociona gratis desde tus repuestos</span>}
        <span className="tt-producto-mirar"><Eye size={15} aria-hidden="true" /> {elegido ? 'Mirando' : 'Ver cómo se ve'}</span>
      </button>
      <footer>
        <Precio oferta={oferta} />
        <BotonLlevar enBolsa={enBolsa} choca={choca} onLlevar={onLlevar} />
      </footer>
    </article>
  );
}

/** «Lo quiero», «En tu bolsa» o, si se cruza con algo, por qué (al tocarlo Repuestín lo explica y ofrece cambiar). */
function BotonLlevar({ enBolsa, choca, onLlevar, grande = false }) {
  if (enBolsa) {
    return <button type="button" className={`tt-llevar is-adentro ${grande ? 'is-grande' : ''}`} onClick={onLlevar} aria-pressed="true"><Check size={grande ? 19 : 17} strokeWidth={3} aria-hidden="true" /> En tu bolsa</button>;
  }
  if (choca) {
    return <button type="button" className={`tt-llevar is-choca ${grande ? 'is-grande' : ''}`} onClick={onLlevar} title={choca}><Info size={grande ? 18 : 16} aria-hidden="true" /> {choca}</button>;
  }
  return <button type="button" className={`tt-llevar ${grande ? 'is-grande' : ''}`} onClick={onLlevar} aria-pressed="false"><ShoppingBag size={grande ? 19 : 17} aria-hidden="true" /> Lo quiero</button>;
}

function Vista({ oferta, perfil, yo, enBolsa, choca, onLlevar }) {
  const [paso, setPaso] = useState(0);
  const [quieto, setQuieto] = useState(false);
  const total = oferta.incluye?.length || 0;
  useEffect(() => {
    if (!total || quieto || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const reloj = setInterval(() => setPaso((p) => (p + 1) % total), 4200);
    return () => clearInterval(reloj);
  }, [total, quieto]);
  const [grande, setGrande] = useState(false);
  const actual = oferta.incluye ? porId(oferta.incluye[paso]) : oferta;
  const cuenta = actual.escena === 'extra';
  useEffect(() => {
    if (!grande) return undefined;
    const tecla = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); setGrande(false); } };
    document.addEventListener('keydown', tecla, true);
    return () => document.removeEventListener('keydown', tecla, true);
  }, [grande]);
  return (
    <aside className="tt-vista" aria-label="Vista previa" style={{ '--tono': oferta.tono }}>
      <header>
        <span className="tt-vivo"><i aria-hidden="true" /> {cuenta ? 'En tu cuenta' : 'Así te verían'}</span>
        <small>Vista de ejemplo</small>
      </header>
      <h3>{oferta.titulo}</h3>
      {oferta.incluye && (
        <div className="tt-pasos" role="tablist" aria-label="Lo que trae el pack">
          {oferta.incluye.map((id, j) => (
            <button key={id} type="button" role="tab" aria-selected={j === paso} onClick={() => { setPaso(j); setQuieto(true); }}>
              <b>{j + 1}</b> {porId(id).titulo}
              {j === paso && !quieto && <i className="tt-pasos-reloj" aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
      {!cuenta && (
        <div className="tt-donde">
          <span><MapPin size={14} aria-hidden="true" /> {actual.zona}</span>
          <button type="button" onClick={() => { setGrande(true); setQuieto(true); }}><Expand size={14} aria-hidden="true" /> Ver en grande</button>
        </div>
      )}
      <Escena oferta={oferta} perfil={perfil} yo={yo} paso={paso} />
      {grande && (
        <div className="tt-grande" role="dialog" aria-modal="true" aria-label={`${actual.titulo}: vista en grande`} onMouseDown={(e) => { if (e.target === e.currentTarget) setGrande(false); }}>
          <div className="tt-grande-caja">
            <header>
              <span className="tt-vivo"><i aria-hidden="true" /> Así te verían</span>
              <strong>{actual.titulo} <small>· {actual.zona}</small></strong>
              <button type="button" className="tt-cerrar" onClick={() => setGrande(false)} aria-label="Cerrar la vista en grande" autoFocus><X size={20} /></button>
            </header>
            <Escena oferta={oferta} perfil={perfil} yo={yo} paso={paso} />
          </div>
        </div>
      )}
      <div className="tt-vista-dice">
        <RepuestinAvatar size={46} />
        <p key={actual.id}>{actual.gancho}</p>
      </div>
      <footer>
        <Precio oferta={oferta} grande />
        <BotonLlevar enBolsa={enBolsa} choca={choca} onLlevar={onLlevar} grande />
      </footer>
    </aside>
  );
}

/** Dónde se resuelve que el negocio no se vea, según lo que diga el servidor. */
const RESOLVER = {
  PLAN_TIENDA: { texto: 'Ir a mi plan', ruta: ROUTES.activateStore },
  PLAN_TALLER: { texto: 'Ver los planes', ruta: profilePath('planes') },
  SERVICIOS_TALLER: { texto: 'Agregar servicio', ruta: profilePath('servicios_taller') },
};

/** Tu negocio no se ve: Repuestín dice por qué no vale la pena pagar todavía y lleva a resolverlo. */
function SinVerse({ bloqueo, onIr, onCerrar }) {
  const resolver = RESOLVER[bloqueo.accion];
  return (
    <div className="tt-choque" role="alertdialog" aria-live="assertive" aria-label={bloqueo.motivo}>
      <RepuestinAvatar size={48} />
      <p><b>{bloqueo.motivo}</b>{bloqueo.detalle}</p>
      <div>
        {resolver && <button type="button" className="tt-choque-cambiar" onClick={() => onIr(resolver.ruta)}>{resolver.texto}</button>}
        <button type="button" className="tt-choque-dejar" onClick={onCerrar}>{resolver ? 'Ahora no' : 'Entendido'}</button>
      </div>
    </div>
  );
}

/**
 * Repuestín explica por qué algo no entra a la bolsa: lo que ya viene en otro pack (ofrece cambiarlo) o lo que ya tiene activo
 * (no hace falta pagarlo de nuevo).
 */
function Choque({ choque, onCambiar, onCerrar }) {
  const { oferta, lista, servidor } = choque;
  const vigente = lista.find((c) => c.hasta);
  const titulos = [...new Set(lista.map((c) => `«${c.titulo}»`))].join(' y ');
  const conQue = [...new Set(lista.filter((c) => c.con).map((c) => c.con.titulo))].join(' y ');
  const texto = vigente
    ? `Ya tienes ${titulos} activo hasta el ${diaMes(vigente.hasta)}. No hace falta pagarlo de nuevo: cuando venza, vuelves a comprarlo aquí.`
    : `«${oferta.titulo}» trae ${titulos}, y eso ya viene en ${conQue}, que está en tu bolsa. Si lo agregas, pagarías dos veces lo mismo.`;
  return (
    <div className="tt-choque" role="alertdialog" aria-live="assertive" aria-label="Algo se repite en tu bolsa">
      <RepuestinAvatar size={48} />
      <p><b>{servidor ? 'Antes de cobrar, revisé tu bolsa' : '¡Ojo! Esto se repite'}</b>{texto}</p>
      <div>
        {!vigente && <button type="button" className="tt-choque-cambiar" onClick={onCambiar}>Cambiar por «{oferta.titulo}»</button>}
        <button type="button" className="tt-choque-dejar" onClick={onCerrar}>{vigente ? 'Entendido' : 'Dejarlo así'}</button>
      </div>
    </div>
  );
}

export function Tiendita({ categoriaInicial, perfil, user, onClose }) {
  const navegar = useNavigate();
  const ofertas = useOfertas();
  const disponibles = useMemo(() => ofertas.filter((o) => o.perfiles.includes(perfil)), [ofertas, perfil]);
  const categorias = useMemo(() => categoriasDe(perfil).filter((c) => disponibles.some((o) => o.categoria === c.id)), [perfil, disponibles]);
  const inicial = categorias.some((c) => c.id === categoriaInicial) ? categoriaInicial : 'resumen';
  const [categoria, setCategoria] = useState(inicial);
  const primera = (id) => disponibles.find((o) => o.categoria === id);
  const [elegidaId, setElegidaId] = useState(() => primera(inicial)?.id);
  const elegida = disponibles.find((o) => o.id === elegidaId) || primera(categoria);
  const [bolsa, setBolsa] = useState([]);
  const [salto, setSalto] = useState(0);
  const yo = useYo(perfil, user);
  const caja = useRef(null);
  const contenido = useRef(null);
  // Escape cierra primero lo que esté encima (la caja de pago o el aviso), y recién después la Tiendita.
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    const antes = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    caja.current?.focus();
    const tecla = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); onCloseRef.current(); }
      if (e.key !== 'Tab') return;
      const focos = [...(caja.current?.querySelectorAll('button:not([disabled]), [href], input:not([disabled])') || [])];
      if (!focos.length) return;
      const [a, z] = [focos[0], focos[focos.length - 1]];
      if (e.shiftKey && (document.activeElement === a || document.activeElement === caja.current)) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('keydown', tecla); document.body.style.overflow = overflow; antes?.focus?.(); };
  }, [onClose]);

  const irA = (id) => { setCategoria(id); setElegidaId(primera(id)?.id); contenido.current?.scrollTo({ top: 0, behavior: 'smooth' }); };
  const ver = (o) => {
    setElegidaId(o.id);
    if (window.innerWidth <= 980) requestAnimationFrame(() => caja.current?.querySelector('.tt-vista')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  // Lo que la cuenta ya tiene activo (pieza -> hasta cuándo): no se vende dos veces el mismo lugar.
  const { data: misCompras } = useQuery({
    queryKey: ['tiendita', 'mis-compras'],
    queryFn: ({ signal }) => getMisComprasTienditaApi({ signal }),
    staleTime: 30 * 1000,
    retry: false,
  });
  const vigentes = useMemo(() => {
    const salida = {};
    (Array.isArray(misCompras) ? misCompras : []).filter((c) => c.activa && c.vigenteHasta).forEach((c) => {
      (c.piezas || []).forEach((p) => { if (!salida[p] || salida[p] < c.vigenteHasta) salida[p] = c.vigenteHasta; });
    });
    return salida;
  }, [misCompras]);
  const [choque, setChoque] = useState(null);
  const [pagoAbierto, setPagoAbierto] = useState(false);
  onCloseRef.current = () => {
    if (pagoAbierto) setPagoAbierto(false);
    else if (choque) setChoque(null);
    else onClose();
  };

  /** Por qué no se agrega, en pocas palabras para el botón; null si se puede. */
  const chocaCon = (o) => {
    if (bolsa.includes(o.id)) return null;
    if (o.bloqueo) return o.bloqueo.motivo;
    const [primero] = choques(o, bolsa, vigentes);
    if (!primero) return null;
    return primero.hasta ? `Lo tienes hasta el ${diaMes(primero.hasta)}` : `Ya viene en ${primero.con.titulo}`;
  };
  const llevar = (o) => {
    if (bolsa.includes(o.id)) {
      setBolsa((b) => b.filter((x) => x !== o.id));
      setChoque(null);
      return;
    }
    if (o.bloqueo) { setChoque({ oferta: o, bloqueo: o.bloqueo }); return; }
    const lista = choques(o, bolsa, vigentes);
    if (lista.length) { setChoque({ oferta: o, lista }); return; }
    setBolsa((b) => [...b, o.id]);
    setSalto((n) => n + 1);
    setChoque(null);
  };
  /** Saca de la bolsa lo que se cruza y deja la oferta nueva. */
  const cambiar = () => {
    const fuera = new Set(choque.lista.map((c) => c.con?.id).filter(Boolean));
    setBolsa((b) => [...b.filter((x) => !fuera.has(x)), choque.oferta.id]);
    setSalto((n) => n + 1);
    setChoque(null);
  };
  /** El backend encontró algo repetido al cobrar (otra pestaña, una compra recién pagada): se explica igual. */
  const repetidasDelServidor = (repetidas) => {
    setPagoAbierto(false);
    const oferta = porId(repetidas[0]?.oferta) || porId(bolsa[0]);
    setChoque({
      oferta,
      lista: repetidas.map((r) => ({ pieza: r.pieza, titulo: r.titulo, con: r.conOferta ? porId(r.conOferta) : null, hasta: r.vigenteHasta })),
      servidor: true,
    });
  };

  const enBolsa = bolsa.map((id) => disponibles.find((o) => o.id === id)).filter(Boolean);
  const total = enBolsa.reduce((s, o) => s + o.precio, 0);
  const ahorro = enBolsa.reduce((s, o) => s + ((o.suelto || o.precio) - o.precio), 0);
  const lista = disponibles.filter((o) => o.categoria === categoria);
  const favoritos = categoria === 'resumen' ? disponibles.filter((o) => o.popular).sort((a, b) => a.popular - b.popular).slice(0, 4) : [];
  const actual = categorias.find((c) => c.id === categoria);
  const tarjeta = (o, i) => <Producto key={o.id} i={i} oferta={o} elegido={elegida?.id === o.id} enBolsa={bolsa.includes(o.id)} choca={chocaCon(o)} onVer={() => ver(o)} onLlevar={() => llevar(o)} />;

  return createPortal(
    <div className="tt-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="tt-local" role="dialog" aria-modal="true" aria-labelledby="tt-titulo" tabIndex={-1} ref={caja}>
        <header className="tt-cabeza">
          <div className="tt-toldo" aria-hidden="true" />
          <div className="tt-cabeza-fila">
            <img className="tt-cabeza-repuestin" src="/planes/repuestin-saluda.webp" alt="" />
            <div className="tt-letrero">
              <span className="tt-letrero-chapa"><Sparkles size={13} aria-hidden="true" /> Nuevo</span>
              <h2 id="tt-titulo">Tiendita <em>RepuesTop</em></h2>
              <p>{perfil === 'buyer' ? 'Extras para tu Garage y tus consultas, sin cambiar de plan.' : 'Visibilidad en las mejores vitrinas de RepuesTop y extras para tu plan.'}</p>
            </div>
            <div className={`tt-bolsa ${enBolsa.length ? 'is-llena' : ''}`} key={salto} aria-live="polite">
              <ShoppingBag size={22} aria-hidden="true" />
              <b>{enBolsa.length}</b>
              <span>{enBolsa.length ? dinero(total) : 'Tu bolsa'}</span>
            </div>
            <button className="tt-cerrar" type="button" onClick={onClose} aria-label="Cerrar la Tiendita"><X size={22} /></button>
          </div>
          <span className="tt-chispa" aria-hidden="true" /><span className="tt-chispa is-2" aria-hidden="true" /><span className="tt-chispa is-3" aria-hidden="true" />
        </header>

        <div className="tt-cuerpo">
          <nav className="tt-menu" aria-label="Pasillos de la Tiendita">
            <small>Pasillos</small>
            {categorias.map(({ id, nombre, bajada }) => {
              const Icono = ICONOS[id];
              return (
                <button key={id} type="button" className={categoria === id ? 'is-activa' : ''} aria-current={categoria === id ? 'page' : undefined} onClick={() => irA(id)} style={{ '--tono': TONOS[id] }}>
                  <i><Icono size={20} aria-hidden="true" /></i>
                  <span><b>{nombre}</b><small>{bajada}</small></span>
                </button>
              );
            })}
            <div className="tt-menu-combo">
              <Zap size={20} aria-hidden="true" />
              <b>¿Lo agrandamos?</b>
              <small>Como en un combo: tu plan es la base y aquí le sumas lo que te falte.</small>
            </div>
          </nav>

          <main className="tt-vitrina" ref={contenido}>
            <div className="tt-dice" key={categoria}>
              <RepuestinAvatar size={58} />
              <p><b>{actual?.nombre}</b>{DICE[categoria](perfil)}</p>
            </div>

            {categoria === 'resumen' && <h3 className="tt-subtitulo"><Gift size={20} aria-hidden="true" /> Packs con descuento</h3>}
            <div className="tt-productos">{lista.map(tarjeta)}</div>

            {favoritos.length > 0 && (
              <>
                <h3 className="tt-subtitulo"><Flame size={20} aria-hidden="true" /> Recomendados</h3>
                <div className="tt-productos">{favoritos.map((o, i) => tarjeta(o, i + lista.length))}</div>
              </>
            )}
            <p className="tt-aviso"><Tag size={14} aria-hidden="true" /> Precios en pesos chilenos con IVA. Pagas seguro con Flow y lo comprado se activa apenas se confirma el pago. Los packs no se cruzan en tu bolsa: si algo ya viene incluido, te aviso.</p>
          </main>

          {elegida && <Vista key={elegida.id} oferta={elegida} perfil={perfil} yo={yo} enBolsa={bolsa.includes(elegida.id)} choca={chocaCon(elegida)} onLlevar={() => llevar(elegida)} />}
        </div>

        {choque?.bloqueo && <SinVerse bloqueo={choque.bloqueo} onIr={(ruta) => { onClose(); navegar(ruta); }} onCerrar={() => setChoque(null)} />}
        {choque && !choque.bloqueo && <Choque choque={choque} onCambiar={cambiar} onCerrar={() => setChoque(null)} />}

        {pagoAbierto && enBolsa.length > 0 && (
          <CajaTiendita bolsa={enBolsa} perfil={perfil} onVolver={() => setPagoAbierto(false)} onRepetidas={repetidasDelServidor} />
        )}

        {enBolsa.length > 0 && (
          <footer className="tt-caja">
            <span className="tt-caja-items">{enBolsa.map((o) => <span key={o.id} style={{ '--tono': o.tono }}>{o.titulo}<button type="button" onClick={() => llevar(o)} aria-label={`Quitar ${o.titulo}`}><X size={13} /></button></span>)}</span>
            <span className="tt-caja-total"><small>{enBolsa.length} {enBolsa.length === 1 ? 'extra' : 'extras'}{ahorro > 0 && <em> · ahorras {dinero(ahorro)}</em>}</small><b>{dinero(total)}</b></span>
            <button type="button" className="tt-pagar" onClick={() => { setChoque(null); setPagoAbierto(true); }}><Lock size={16} aria-hidden="true" /> Pagar</button>
          </footer>
        )}
      </section>
    </div>,
    document.body,
  );
}

const botones = [];

/** El botón de la cabecera (en lugar del monedero) que abre la Tiendita. Solo con la sesión iniciada. */
export default function TienditaBoton({ variant = 'header' }) {
  const { isLoggedIn, user, role } = useAuth();
  const [categoria, setCategoria] = useState(null);
  const yo = useRef({});
  useEffect(() => {
    // Puede haber dos botones a la vez (cabecera y barra de la cuenta): abre solo el primero que se montó.
    const quien = yo.current;
    botones.push(quien);
    const abrir = (e) => { if (isLoggedIn && botones[0] === quien) setCategoria(e.detail || 'resumen'); };
    window.addEventListener('repuestop:tiendita', abrir);
    return () => { window.removeEventListener('repuestop:tiendita', abrir); botones.splice(botones.indexOf(quien), 1); };
  }, [isLoggedIn]);
  const cerrar = useCallback(() => setCategoria(null), []);
  if (!isLoggedIn) return null;
  return (
    <>
      <button type="button" className={`tt-boton tt-boton--${variant}`} onClick={() => setCategoria('resumen')} aria-label="Abrir la Tiendita RepuesTop">
        <span className="tt-boton-toldo" aria-hidden="true" />
        <ShoppingBag size={18} aria-hidden="true" />
        <span className="tt-boton-texto">Tiendita</span>
        <Sparkles className="tt-boton-chispa" size={13} aria-hidden="true" />
      </button>
      {categoria && <Tiendita categoriaInicial={categoria} perfil={perfilDeCuenta(role, user)} user={user} onClose={cerrar} />}
    </>
  );
}

