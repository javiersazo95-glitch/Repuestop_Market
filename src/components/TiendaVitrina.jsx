import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck, Banknote, Calendar, ChevronLeft, ChevronRight, Clock, Copy, Megaphone, Package, PackageSearch,
  Share2, ShieldCheck, Tag, Truck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import CategoryIconTile from './CategoryIconTile';
import { findCategoryBySlugOrName, useCategories } from '../data/categories';
import { ROUTES } from '../routes/paths';
import '../styles/tienda-vitrina.css';

/** Las categorias que caben en una fila del computador; el resto se ve en «Todos los repuestos». */
const CATEGORIAS_A_LA_VISTA = 6;

/**
 * El aviso de la tienda, como cinta que corre sobre la portada. El texto va repetido en dos mitades iguales para que
 * el giro no tenga corte; el lector de pantalla lo lee una sola vez.
 */
export function TiendaCinta({ texto, etiqueta = 'Aviso de la tienda' }) {
  if (!texto) return null;
  // Un aviso corto se repite mas veces, para que cada mitad llene la pantalla.
  const copias = Math.max(2, Math.ceil(200 / texto.length));
  const mitad = (oculta) => (
    <div className="tn-cinta-mitad" aria-hidden={oculta || undefined}>
      {Array.from({ length: copias }, (_, i) => (
        <span key={i} aria-hidden={i > 0 || undefined}><Megaphone size={15} aria-hidden="true" /> {texto}</span>
      ))}
    </div>
  );

  return (
    <aside className="tn-cinta" aria-label={etiqueta}>
      <div className="tn-cinta-pista" style={{ animationDuration: `${Math.round((copias * (texto.length + 8)) / 7)}s` }}>
        {mitad(false)}
        {mitad(true)}
      </div>
    </aside>
  );
}

/**
 * La portada y las fotos del local, una a la vez: se deslizan con el dedo o con las flechas. Las direcciones llegan
 * ya resueltas. Si una imagen no carga, se descarta.
 */
export function TiendaCarrusel({ nombre, imagenes }) {
  const pista = useRef(null);
  const [actual, setActual] = useState(0);
  const [rotas, setRotas] = useState([]);
  const urls = imagenes.filter((url) => url && !rotas.includes(url));

  const irA = (posicion) => {
    const destino = (posicion + urls.length) % urls.length;
    setActual(destino);
    pista.current?.scrollTo({ left: destino * pista.current.clientWidth, behavior: 'smooth' });
  };

  return (
    <section className="tn-carrusel" aria-label={`Fotos de ${nombre}`}>
      <ul ref={pista} className="tn-pista"
        onScroll={(e) => setActual(Math.round(e.currentTarget.scrollLeft / (e.currentTarget.clientWidth || 1)))}>
        {urls.map((url, posicion) => (
          <li key={url}>
            {/* La misma foto desenfocada al fondo: una vertical se ve entera sin franjas vacias. */}
            <span className="tn-fondo" style={{ backgroundImage: `url("${url}")` }} aria-hidden="true" />
            <img src={url} alt={`Foto ${posicion + 1} de ${nombre}`} loading={posicion ? 'lazy' : undefined}
              onError={() => setRotas((antes) => [...antes, url])} />
          </li>
        ))}
      </ul>
      {urls.length > 1 && (
        <>
          <button type="button" className="tn-flecha is-anterior" onClick={() => irA(actual - 1)} aria-label="Foto anterior"><ChevronLeft size={20} /></button>
          <button type="button" className="tn-flecha is-siguiente" onClick={() => irA(actual + 1)} aria-label="Foto siguiente"><ChevronRight size={20} /></button>
          <div className="tn-puntos">
            {urls.map((url, posicion) => (
              <button key={url} type="button" aria-label={`Ver foto ${posicion + 1}`} aria-current={posicion === actual ? 'true' : undefined} onClick={() => irA(posicion)} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

/** Todas las fotos a la vista, para conocer la tienda. Cada una se abre en grande en otra pestaña. */
export function TiendaGaleria({ nombre, imagenes, contenedor = 'container' }) {
  return (
    <div className={contenedor}>
      <section className="tn-tarjeta" aria-label={`Galería de ${nombre}`}>
        <h2>Galería</h2>
        <ul className="tn-galeria">
          {imagenes.filter(Boolean).map((url, posicion) => (
            <li key={url}>
              <a href={url} target="_blank" rel="noopener noreferrer">
                <img src={url} alt={`Foto ${posicion + 1} de ${nombre}`} loading="lazy" />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** Lo que la tienda destaca de si misma. */
export function TiendaPorQue({ nombre, atributos }) {
  if (!atributos?.length) return null;

  return (
    <div className="container">
      <section className="tn-tarjeta tn-porque" aria-label={`Por qué elegir ${nombre}`}>
        <h2>Por qué elegir {nombre}</h2>
        <ul>
          {atributos.map((texto) => <li key={texto}><BadgeCheck size={26} aria-hidden="true" /> {texto}</li>)}
        </ul>
      </section>
    </div>
  );
}

export function TiendaAyuda() {
  return (
    <aside className="tn-tarjeta tn-ayuda" aria-label="Ayuda para encontrar tu repuesto">
      <PackageSearch size={28} aria-hidden="true" />
      <h2>¿No encuentras tu repuesto?</h2>
      <p>Publica un encargo y las casas de repuestos te envían ofertas.</p>
      <Link className="tn-boton" to={ROUTES.auctions}>Encargar repuesto</Link>
    </aside>
  );
}

export function TiendaCategorias({ categorias, onElegir, onVerTodas }) {
  const catalogo = useCategories();
  if (!categorias?.length) return null;

  return (
    <div className="container">
      <nav className="tn-categorias" aria-label="Categorías de la tienda">
        {categorias.slice(0, CATEGORIAS_A_LA_VISTA).map((categoria) => {
          const conocida = findCategoryBySlugOrName(catalogo, categoria);
          const visual = conocida ? catalogo.CATEGORY_VISUALS[conocida.id] : null;
          return (
            <button key={categoria.id} type="button" className="tn-categoria" onClick={() => onElegir(categoria)}>
              <CategoryIconTile iconName={visual?.iconName} iconUrl={visual?.iconUrl} color={visual?.color} size={18} />
              <span>{categoria.nombre}</span>
            </button>
          );
        })}
        <button type="button" className="tn-enlace" onClick={onVerTodas}>Ver todas <ChevronRight size={15} aria-hidden="true" /></button>
      </nav>
    </div>
  );
}

/** Solo lo que la tienda tiene declarado: un dato vacio no ocupa fila. */
export function TiendaInfo({ horario, anioInicio, productos, envios, minimo, respuesta, marcas, registro }) {
  const filas = [
    [Clock, 'Horario de atención', horario],
    [Calendar, 'En el rubro', anioInicio ? `Desde ${anioInicio}` : null],
    [Package, 'Productos publicados', productos],
    [Truck, 'Envíos a todo Chile', envios],
    [Banknote, 'Mínimo de despacho', minimo],
    [Clock, 'Tiempo de respuesta', respuesta],
    [Tag, 'Marcas especialistas', marcas],
    [ShieldCheck, 'En RepuesTop', registro],
  ].filter(([, , valor]) => Boolean(valor));

  return (
    <section className="tn-tarjeta tn-info" aria-label="Información de la tienda">
      <h2>Información de la tienda</h2>
      <dl>
        {filas.map(([Icono, titulo, valor]) => (
          <div key={titulo}>
            <Icono size={18} aria-hidden="true" />
            <dt>{titulo}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function TiendaComparte({ nombre, onCompartir, onCopiar, titulo = 'Comparte esta tienda', contenedor = 'container' }) {
  const enlace = `${window.location.origin}${window.location.pathname}`;

  return (
    <div className={contenedor}>
      <section className="tn-tarjeta tn-comparte" aria-label={titulo}>
        <div className="tn-comparte-texto">
          <h2>{titulo}</h2>
          <p>Invita a otros a conocer {nombre}.</p>
          <div className="tn-comparte-fila">
            <input type="text" readOnly value={enlace} aria-label="Enlace de la tienda" onFocus={(e) => e.target.select()} />
            <button type="button" className="tn-boton is-claro" onClick={onCopiar}><Copy size={16} aria-hidden="true" /> Copiar</button>
            <button type="button" className="tn-boton" onClick={onCompartir}><Share2 size={16} aria-hidden="true" /> Compartir</button>
          </div>
        </div>
        <QRCodeSVG className="tn-qr" value={enlace} size={96} marginSize={1} title={`Código QR de ${nombre}`} />
      </section>
    </div>
  );
}
