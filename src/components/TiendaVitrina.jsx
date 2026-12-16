import React from 'react';
import {
  BadgeCheck, Banknote, Calendar, Clock, Copy, Megaphone, Package,
  Share2, ShieldCheck, Tag, Truck,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { usePartAssistant } from '../context/PartAssistantContext';
import { RepuestinAvatar } from './assistant/AssistantBits';
import '../styles/tienda-vitrina.css';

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

/** Lo que la tienda (o el taller) destaca de si misma. `children` va debajo. */
export function TiendaPorQue({ nombre, atributos, children }) {
  if (!atributos?.length && !children) return null;

  return (
    <section className="tn-tarjeta tn-porque" aria-label={`Por qué elegir ${nombre}`}>
      <h2>Por qué elegir {nombre}</h2>
      {atributos?.length > 0 && <ul>{atributos.map((texto) => <li key={texto}><BadgeCheck size={26} aria-hidden="true" /> {texto}</li>)}</ul>}
      {children}
    </section>
  );
}

/** Repuestín pregunta qué necesita y se lo deja por mensaje a esta tienda. Una cuenta de tienda no encarga. */
export function TiendaAyuda({ tienda }) {
  const { open, canAsk } = usePartAssistant();

  return (
    <aside className="tn-tarjeta tn-ayuda" aria-label="Ayuda para encontrar tu repuesto">
      <RepuestinAvatar size={56} />
      <h2>¿No encuentras tu repuesto?</h2>
      <p>Cuéntale a Repuestín qué necesitas y se lo pide directo a {tienda.nombre}.</p>
      <button
        type="button"
        className="tn-boton"
        disabled={!canAsk}
        onClick={() => open({ tiendaId: tienda.id, tiendaNombre: tienda.nombre, tiendaLogo: tienda.logoUrl })}
      >
        Encargar repuesto
      </button>
      {!canAsk && <small>Disponible para compradores y talleres.</small>}
    </aside>
  );
}

/** Datos declarados, con su icono: [Icono, título, valor]. Uno vacio no ocupa fila. */
export function FichaDatos({ titulo, filas, children }) {
  return (
    <section className="tn-tarjeta tn-info" aria-label={titulo}>
      <h2>{titulo}</h2>
      <dl>
        {filas.filter(([, , valor]) => Boolean(valor)).map(([Icono, nombre, valor]) => (
          <div key={nombre}>
            <Icono size={18} aria-hidden="true" />
            <dt>{nombre}</dt>
            <dd>{valor}</dd>
          </div>
        ))}
      </dl>
      {children}
    </section>
  );
}

export function TiendaInfo({ horario, anioInicio, productos, envios, minimo, respuesta, marcas, registro }) {
  return (
    <FichaDatos titulo="Información de la tienda" filas={[
      [Clock, 'Horario de atención', horario],
      [Calendar, 'En el rubro', anioInicio ? `Desde ${anioInicio}` : null],
      [Package, 'Productos publicados', productos],
      [Truck, 'Entrega', envios],
      [Banknote, 'Mínimo de despacho', minimo],
      [Clock, 'Tiempo de respuesta', respuesta],
      [Tag, 'Marcas especialistas', marcas],
      [ShieldCheck, 'En RepuesTop', registro],
    ]} />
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
            <input type="text" readOnly value={enlace} aria-label="Enlace de esta página" onFocus={(e) => e.target.select()} />
            <button type="button" className="tn-boton is-claro" onClick={onCopiar}><Copy size={16} aria-hidden="true" /> Copiar</button>
            <button type="button" className="tn-boton" onClick={onCompartir}><Share2 size={16} aria-hidden="true" /> Compartir</button>
          </div>
        </div>
        <QRCodeSVG className="tn-qr" value={enlace} size={96} marginSize={1} title={`Código QR de ${nombre}`} />
      </section>
    </div>
  );
}
