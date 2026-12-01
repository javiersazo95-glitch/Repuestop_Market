import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, CheckCircle2, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';
import { resolveMediaUrl } from '../services/api';
import { useSobreTienda } from '../hooks/useSobreTienda';
import '../styles/tienda-personalizada.css';

/** Sobre este largo el texto se corta y aparece «Ver más». */
const LARGO_VISIBLE = 160;

function Datos({ sobre }) {
  const atributos = sobre.atributos || [];
  if (!sobre.anioInicio && !sobre.horario && atributos.length === 0) return null;
  return (
    <ul className="ts-datos">
      {sobre.anioInicio && <li><Calendar size={14} aria-hidden="true" /> En el rubro desde {sobre.anioInicio}</li>}
      {sobre.horario && <li><Clock size={14} aria-hidden="true" /> {sobre.horario}</li>}
      {atributos.map((texto) => <li key={texto}><CheckCircle2 size={14} aria-hidden="true" /> {texto}</li>)}
    </ul>
  );
}

function Detalle({ nombre, descripcion, sobre, fotos, inicial, onCerrar }) {
  const [actual, setActual] = useState(inicial);
  const mover = (paso) => setActual((n) => (n + paso + fotos.length) % fotos.length);

  useEffect(() => {
    const alPresionar = (evento) => { if (evento.key === 'Escape') onCerrar(); };
    document.addEventListener('keydown', alPresionar);
    return () => document.removeEventListener('keydown', alPresionar);
  }, [onCerrar]);

  return createPortal(
    <div className="pt-fondo" onClick={onCerrar}>
      <div className="pt-selector ts-detalle" role="dialog" aria-modal="true" aria-label={`Sobre ${nombre}`} onClick={(e) => e.stopPropagation()}>
        <header>
          <h3>Sobre {nombre}</h3>
          <button type="button" className="pt-cerrar" onClick={onCerrar} aria-label="Cerrar" autoFocus><X size={20} /></button>
        </header>
        <div className="ts-cuerpo">
          {fotos.length > 0 && (
            <figure className="ts-visor">
              <img src={fotos[actual]} alt={`Foto ${actual + 1} de ${nombre}`} />
              {fotos.length > 1 && (
                <figcaption>
                  <button type="button" className="pt-cerrar" onClick={() => mover(-1)} aria-label="Foto anterior"><ChevronLeft size={18} /></button>
                  Foto {actual + 1} de {fotos.length}
                  <button type="button" className="pt-cerrar" onClick={() => mover(1)} aria-label="Foto siguiente"><ChevronRight size={18} /></button>
                </figcaption>
              )}
            </figure>
          )}
          {descripcion && <p className="ts-texto">{descripcion}</p>}
          <Datos sobre={sobre} />
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Quien es la tienda, en una tarjeta baja: texto corto, datos clave y sus fotos. */
export default function TiendaSobre({ storeId, nombre, descripcion }) {
  const [abierta, setAbierta] = useState(null);
  const { data, isLoading } = useSobreTienda(storeId);
  if (isLoading) return null;

  // Si la consulta falla, la descripcion igual se muestra.
  const sobre = data || { atributos: [], fotos: [] };
  const fotos = (sobre.fotos || []).map(resolveMediaUrl).filter(Boolean);
  const hayDatos = sobre.anioInicio || sobre.horario || (sobre.atributos || []).length > 0;
  if (!descripcion && !hayDatos && fotos.length === 0) return null;

  return (
    <div className="container">
      <section className="ts-tarjeta" aria-label="Sobre la tienda">
        <div className="ts-principal">
          <h2>Sobre la tienda</h2>
          {descripcion && <p className="ts-texto corto">{descripcion}</p>}
          {(descripcion?.length > LARGO_VISIBLE || fotos.length > 0) && (
            <button type="button" className="ts-mas" onClick={() => setAbierta(0)}>Ver más</button>
          )}
          <Datos sobre={sobre} />
        </div>
        {fotos.length > 0 && (
          <div className="ts-miniaturas">
            {fotos.map((url, posicion) => (
              <button key={url} type="button" onClick={() => setAbierta(posicion)} aria-label={`Ver foto ${posicion + 1}`}>
                <img src={url} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}
        {abierta !== null && (
          <Detalle nombre={nombre} descripcion={descripcion} sobre={sobre} fotos={fotos} inicial={abierta}
            onCerrar={() => setAbierta(null)} />
        )}
      </section>
    </div>
  );
}
