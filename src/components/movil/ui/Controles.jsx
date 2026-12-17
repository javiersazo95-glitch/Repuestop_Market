import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Ico from './Ico';
import Txt from './Txt';

/** Lo que se toca: enlace si lleva `to` (o `href`), botón si no. */
export function Tocable({ to, href, children, ...resto }) {
  if (to) return <Link to={to} {...resto}>{children}</Link>;
  if (href) return <a href={href} {...resto}>{children}</a>;
  return <button type="button" {...resto}>{children}</button>;
}

/**
 * Botón de la app: `tipo` primario, tonal, borde, plano o peligro; `alto` sm (40), md (48) o lg (52). `falta`: se ve gris y, al tocarlo, explica qué
 * falta en vez de actuar.
 */
export function Boton({ tipo = 'primario', alto = 'md', ancho, icono, iconoFin, cargando, disabled, falta, onFalta, className = '', onClick, children, ...resto }) {
  const [explica, setExplica] = useState(null);
  const gris = !cargando && Boolean(falta);
  const boton = (
    <Tocable {...resto} disabled={disabled || cargando || undefined} aria-busy={cargando || undefined} aria-disabled={gris || undefined} className={`ap-boton is-${tipo} es-${alto} ${ancho ? 'a-lo-ancho' : ''} ${gris ? 'esta-gris' : ''} ${className}`} onClick={gris ? () => { setExplica(falta); onFalta?.(); } : onClick}>
      {cargando ? <span className="ap-giro" aria-label="Un momento" /> : <>{icono && <Ico n={icono} s={20} />}<span>{children}</span>{iconoFin && <Ico n={iconoFin} s={20} />}</>}
    </Tocable>
  );
  if (falta === undefined) return boton;
  return <div className={`ap-boton-caja ${ancho ? 'a-lo-ancho' : ''}`}>{boton}{gris && explica === falta && <p className="ap-falta" role="alert"><Ico n="information-circle-outline" s={18} /> <Txt v="caption">{falta}</Txt></p>}</div>;
}

/** Globo rojo con número. Sin nada que avisar no se dibuja. */
export const Contador = ({ n, className = '' }) => (n > 0 ? <em className={`ap-contador ${className}`}>{n > 99 ? '99+' : n}</em> : null);

/**
 * Pestañas en una pista gris, con la elegida en blanco (`PrimaryTabs`). `items`: { id, texto, cuantos, aviso, icono }.
 * `compacto`: letra más chica, para tres nombres largos. `delimitado`: cada una con su borde e icono.
 */
export function Pestanas({ items, activa, onElegir, etiqueta, compacto, delimitado }) {
  return (
    <div className={delimitado ? 'ap-pestanas-borde' : `ap-pestanas ${compacto ? 'es-compacto' : ''}`} role="tablist" aria-label={etiqueta}>
      {items.map((p) => (
        <button key={p.id} type="button" role="tab" aria-selected={p.id === activa} onClick={() => onElegir(p.id)}>
          {delimitado && p.icono && <Ico n={p.icono} s={18} />}
          <span>{p.texto}</span>{p.cuantos !== undefined && <i>{p.cuantos}</i>}<Contador n={p.aviso} />
        </button>
      ))}
    </div>
  );
}

/** Chip de 36 px: filtro que se prende y se apaga; `abre` si despliega algo, `quitar` si al tocarlo se va. */
export function Chip({ activo, icono, abre, quitar, cuantos, children, ...resto }) {
  return <button type="button" className="ap-chip" aria-pressed={abre || quitar ? undefined : Boolean(activo)} data-activo={activo || undefined} {...resto}>{icono && <Ico n={icono} s={16} />}<span>{children}{cuantos !== undefined && <small> ({cuantos})</small>}</span>{abre && <Ico n="chevron-down" s={14} />}{quitar && <Ico n="close-circle" s={16} />}</button>;
}

/** Píldora de estado: `tono` amber, blue, green, purple, red o neutral. */
export function Estado({ tono = 'neutral', icono, chico, borde, children }) {
  return <span className={`ap-estado es-${tono} ${chico ? 'es-chico' : ''} ${borde ? 'con-borde' : ''}`}>{icono && <Ico n={icono} s={chico ? 12 : 14} />}{children}</span>;
}

/** Buscador de 44 px con lupa y botón para limpiar. Lo demás va al `input`. */
export function Buscador({ valor, onCambio, placeholder = 'Buscar', onBuscar, children, ...resto }) {
  return (
    <form className="ap-buscador" role="search" onSubmit={(e) => { e.preventDefault(); onBuscar?.(valor); }}>
      <label><Ico n="search" s={20} /><input type="text" inputMode="search" enterKeyHint="search" value={valor} onChange={(e) => onCambio(e.target.value)} placeholder={placeholder} aria-label={placeholder} {...resto} />{valor && <button type="button" aria-label="Limpiar búsqueda" onClick={() => onCambio('')}><Ico n="close-circle" s={18} /></button>}</label>
      {children}
    </form>
  );
}

/** Campo con su nombre arriba y su ayuda o error abajo. `children` es el control, o una función que recibe { id, aria-* }. */
export function Campo({ etiqueta, ayuda, error, opcional, children }) {
  const id = React.useId();
  const nota = error || ayuda;
  const props = { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': nota ? `${id}-n` : undefined };
  return (
    <div className={`ap-campo ${error ? 'esta-mal' : ''}`}>
      <label htmlFor={id}><Txt v="label">{etiqueta}{opcional && <small> (opcional)</small>}</Txt></label>
      {typeof children === 'function' ? children(props) : React.cloneElement(children, props)}
      {nota && <Txt v="caption" c={error ? 'error' : 'muted'} id={`${id}-n`}>{nota}</Txt>}
    </div>
  );
}

/** Interruptor de encendido y apagado. */
export const Interruptor = ({ activo, onCambiar, etiqueta, disabled }) => <button type="button" role="switch" aria-checked={activo} aria-label={etiqueta} disabled={disabled} className="ap-interruptor" onClick={() => onCambiar(!activo)}><i /></button>;
