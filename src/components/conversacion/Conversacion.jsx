import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, Download, ImagePlus, Loader2, Lock, Maximize2, Send, Store, User } from 'lucide-react';
import ChatImagePreview from '../ChatImagePreview';
import { HojaVista } from '../vista';
import '../../styles/vista-conversaciones.css';

/** Las piezas de las conversaciones de la cuenta (cotizaciones, preguntas, soporte). Prefijo `vc-`. */

export const pesos = (valor) => `$${Number(valor || 0).toLocaleString('es-CL')}`;

export function fechaHora(valor) {
  const fecha = new Date(valor || NaN);
  return Number.isNaN(fecha.getTime()) ? '' : fecha.toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function fechaCorta(valor) {
  const fecha = new Date(valor || NaN);
  return Number.isNaN(fecha.getTime()) ? '' : fecha.toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Foto de la otra parte; sin foto o si no carga, un icono de tienda o de persona. */
export function Cara({ foto, tienda, chica, children }) {
  const [falla, setFalla] = useState(false);
  const Icono = tienda ? Store : User;
  return (
    <span className={`vc-cara ${chica ? 'is-chica' : ''}`} aria-hidden="true">
      {foto && !falla ? <img src={foto} alt="" referrerPolicy="no-referrer" onError={() => setFalla(true)} /> : children || <Icono size={chica ? 16 : 22} />}
    </span>
  );
}

/** El hilo de mensajes. Parte abajo y baja cuando llega uno nuevo. */
export function Hilo({ cantidad, cargando, arriba, children }) {
  const ref = useRef(null);
  useEffect(() => { if (ref.current) ref.current.scrollTop = ref.current.scrollHeight; }, [cantidad, cargando]);
  return (
    <div className="vc-hilo" ref={ref} role="log" aria-label="Mensajes" tabIndex={0}>
      {arriba}
      {cargando ? <p className="vc-cargando" role="status"><Loader2 size={20} className="spin-icon" aria-hidden="true" /> Cargando la conversación…</p> : children}
    </div>
  );
}

/** Un mensaje. `mio` va a la derecha; `etiqueta` lo distingue (la consulta inicial); `imagen` se abre grande. */
export function Globo({ mio, autor, cara, hora, etiqueta, tono, imagen, onImagen, children }) {
  return (
    <div className={`vc-mensaje ${mio ? 'is-mio' : ''}`}>
      {!mio && cara}
      <div className={`vc-globo ${tono ? `is-${tono}` : ''}`}>
        <small className="vc-autor">{mio ? 'Tú' : autor}</small>
        {etiqueta && <b className="vc-sello">{etiqueta}</b>}
        {imagen && <button type="button" className="vc-foto" onClick={onImagen} aria-label="Ver la foto completa"><img src={imagen} alt="" loading="lazy" /><i><Maximize2 size={15} aria-hidden="true" /></i></button>}
        {typeof children === 'string' ? <p>{children}</p> : children}
        {hora && <time>{hora}</time>}
      </div>
    </div>
  );
}

/** Qué sigue: siempre a la vista, arriba de los mensajes. `total` es el precio; `acciones`, los botones. */
export function QueSigue({ tono = 'azul', icono: Icono, titulo, children, total, totalNota, acciones, onDetalle, textoDetalle = 'Ver detalle' }) {
  return (
    <section className={`vc-sigue is-${tono}`} aria-label="Qué sigue" aria-live="polite">
      {Icono && <i><Icono size={22} aria-hidden="true" /></i>}
      <div className="vc-sigue-texto"><strong>{titulo}</strong>{children && <div>{children}</div>}</div>
      {total && <div className="vc-sigue-total"><strong>{total}</strong>{totalNota && <small>{totalNota}</small>}</div>}
      {(acciones || onDetalle) && (
        <div className="vc-sigue-acciones">
          {acciones}
          {onDetalle && <button type="button" className="vp-enlace" onClick={onDetalle}>{textoDetalle} <ChevronRight size={17} aria-hidden="true" /></button>}
        </div>
      )}
    </section>
  );
}

/**
 * Donde se escribe. `foto` (opcional) agrega adjuntar imagen: { vista, nombre, peso, quitar, elegir, puede, ayuda, inputRef }.
 * `extra` son botones antes del texto; `enter` envía con Enter (Mayús + Enter baja de línea).
 */
export function Escribir({ valor, onCambio, onEnviar, enviando, subiendo, maximo, ayuda, bloqueado, nota, foto, extra, enter }) {
  return (
    <form className="vc-escribir" onSubmit={onEnviar}>
      {foto && <ChatImagePreview previewUrl={foto.vista} fileName={foto.nombre} fileSize={foto.peso} onRemove={foto.quitar} />}
      <div>
        {extra}
        {foto && (
          <>
            <input type="file" accept="image/*" ref={foto.inputRef} hidden onChange={foto.elegir} />
            <button type="button" className="vc-icono" onClick={() => foto.inputRef.current?.click()} disabled={enviando || Boolean(foto.vista) || !foto.puede} aria-label={foto.ayuda || 'Agregar una foto'} title={foto.ayuda || 'Agregar una foto'}><ImagePlus size={22} aria-hidden="true" /></button>
          </>
        )}
        <textarea
          value={valor} onChange={(event) => onCambio(event.target.value)} placeholder={ayuda} aria-label={ayuda} maxLength={maximo} rows={1} disabled={bloqueado}
          onKeyDown={enter ? (event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form.requestSubmit(); } } : undefined}
        />
        <button type="submit" className="vp-boton" disabled={enviando || (!valor.trim() && !foto?.vista)}>
          {enviando ? <Loader2 size={18} className="spin-icon" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}<span>{subiendo ? 'Subiendo…' : 'Enviar'}</span>
        </button>
      </div>
      <small>{nota}<span>{valor.length}/{maximo}</span></small>
    </form>
  );
}

/** Ya no se puede escribir, y por qué. */
export const Cerrada = ({ children }) => <p className="vc-cerrada"><Lock size={17} aria-hidden="true" /><span>{children}</span></p>;

/** Resultado de lo último que se hizo, arriba de los mensajes. */
export function Respuesta({ estado, onCerrar }) {
  if (!estado) return null;
  const mal = estado.type === 'error';
  return <p className={`vc-respuesta ${mal ? 'is-rojo' : 'is-verde'}`} role={mal ? 'alert' : 'status'}><span>{estado.text}</span>{onCerrar && <button type="button" className="vp-enlace" onClick={onCerrar}>Entendido</button>}</p>;
}

export function FotoGrande({ src, onCerrar }) {
  return (
    <HojaVista ancha titulo="Foto de la conversación" onCerrar={onCerrar} pie={<a className="vp-boton is-suave" href={src} download target="_blank" rel="noreferrer"><Download size={17} aria-hidden="true" /> Descargar</a>}>
      <img className="vc-foto-grande" src={src} alt="Foto enviada en la conversación" />
    </HojaVista>
  );
}

export const SinLeer = ({ cuantos }) => <span className="vc-sin-leer">{cuantos === 1 ? '1 mensaje nuevo' : `${cuantos > 99 ? '99+' : cuantos} mensajes nuevos`}</span>;
